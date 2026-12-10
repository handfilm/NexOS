#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const TEMPLATE_PATH = path.join(ROOT_DIR, 'index.template.html');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const DIST_INDEX_PATH = path.join(DIST_DIR, 'index.html');
const ROOT_INDEX_PATH = path.join(ROOT_DIR, 'index.html');

function isExternalUrl(url) {
  return /^(?:https?:)?\/\//i.test(url) || url.startsWith('data:');
}

function resolveLocalAssetPath(rawUrl) {
  const clean = rawUrl.split('#')[0].split('?')[0].replace(/^\/+/, '');
  return path.join(ROOT_DIR, clean);
}

function escapeStylePayload(css) {
  return css.replace(/<\/style/gi, '<\\/style');
}

function escapeScriptPayload(js) {
  // Prevent HTML parser premature </script> closing or <!-- double-escaped state
  return js
    .replace(/<\/script/gi, '<\\/script')
    .replace(/<!--/g, '\\x3c!--');
}

function buildSingleFile() {
  if (!fs.existsSync(TEMPLATE_PATH)) {
    throw new Error(`Missing source template: ${TEMPLATE_PATH}`);
  }

  let html = fs.readFileSync(TEMPLATE_PATH, 'utf8');
  let inlinedCssCount = 0;
  let inlinedJsCount = 0;

  // 1. Inline local stylesheet <link> tags
  const linkRegex = /<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi;
  html = html.replace(linkRegex, (tag) => {
    const hrefMatch = tag.match(/\bhref=["']([^"']+)["']/i);
    if (!hrefMatch) return tag;
    const href = hrefMatch[1].trim();
    if (!href || isExternalUrl(href)) return tag;

    const absPath = resolveLocalAssetPath(href);
    if (!fs.existsSync(absPath)) {
      throw new Error(`Local stylesheet referenced in template not found: ${href} (${absPath})`);
    }

    let css = fs.readFileSync(absPath, 'utf8');
    if (!href.endsWith('.min.css')) {
      const transformed = esbuild.transformSync(css, {
        loader: 'css',
        minify: true,
        charset: 'utf8',
      });
      css = transformed.code;
    }

    css = escapeStylePayload(css.trim());
    inlinedCssCount += 1;
    return `<style data-inlined="${href}">\n${css}\n</style>`;
  });

  // 2. Inline local <script src="..."> tags
  const scriptRegex = /<script\b([^>]*)\ssrc=["']([^"']+)["']([^>]*)>\s*<\/script>/gi;
  html = html.replace(scriptRegex, (fullTag, _preAttrs, rawSrc) => {
    const src = rawSrc.trim();
    if (!src || isExternalUrl(src)) return fullTag;

    const absPath = resolveLocalAssetPath(src);
    if (!fs.existsSync(absPath)) {
      throw new Error(`Local script referenced in template not found: ${src} (${absPath})`);
    }

    let code = fs.readFileSync(absPath, 'utf8');
    const cleanRel = src.split('#')[0].split('?')[0];
    const isPreMinified =
      cleanRel.endsWith('.min.js') ||
      cleanRel.endsWith('react-app.bundle.js') ||
      cleanRel.endsWith('.bundle.js');

    if (!isPreMinified) {
      const transformed = esbuild.transformSync(code, {
        loader: 'js',
        minify: true,
        charset: 'utf8',
        target: ['chrome100', 'firefox100', 'safari15'],
      });
      code = transformed.code;
    }

    // Syntax check raw JS before HTML escaping
    new vm.Script(code, { filename: cleanRel });

    const safeCode = escapeScriptPayload(code.trim());
    inlinedJsCount += 1;
    // IMPORTANT: callback replacer returns literal string; safe even if JS contains $$ / $& / $'
    return `<script data-inlined="${cleanRel}">\n${safeCode}\n</script>`;
  });

  // 3. Verify zero unbundled local /js/* or /css/* asset tags remain
  const leftoverLocalScript = html.match(/<script\b[^>]*\ssrc=["'](?!https?:|\/\/|data:)[^"']+["']/gi);
  if (leftoverLocalScript) {
    throw new Error(`Found leftover external local <script> tags: ${leftoverLocalScript.join(', ')}`);
  }

  const leftoverLocalCss = html.match(/<link\b[^>]*\shref=["'](?!https?:|\/\/|data:)(?:\/?css\/)[^"']+["']/gi);
  if (leftoverLocalCss) {
    throw new Error(`Found leftover external local <link> CSS tags: ${leftoverLocalCss.join(', ')}`);
  }

  // 4. Verify every <script> block in the generated HTML has balanced tags & valid JS syntax
  const inlineBlocks = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
  for (let i = 0; i < inlineBlocks.length; i++) {
    const openTag = inlineBlocks[i][0].slice(0, inlineBlocks[i][0].indexOf('>') + 1);
    if (/\bsrc=/i.test(openTag)) continue; // external CDN script
    const body = inlineBlocks[i][1];
    if (/<\/script/i.test(body)) {
      throw new Error(`Unsafe </script> substring detected inside inline script #${i}`);
    }
    try {
      new vm.Script(body, { filename: `inline-script-${i}.js` });
    } catch (err) {
      throw new Error(`Syntax error in generated inline script #${i} (${openTag}): ${err.message}`);
    }
  }

  // 5. Add self-contained marker comment cleanly at EOF
  const finalHtml = html.replace(
    /<!-- END OF FILE: index\.html -->[\s\S]*$/i,
    `<!-- SELF-CONTAINED SINGLE-FILE BUILD: ${inlinedCssCount} CSS + ${inlinedJsCount} JS inlined -->\n`
  );

  if (!fs.existsSync(DIST_DIR)) {
    fs.mkdirSync(DIST_DIR, { recursive: true });
  }
  fs.writeFileSync(DIST_INDEX_PATH, finalHtml, 'utf8');
  fs.writeFileSync(ROOT_INDEX_PATH, finalHtml, 'utf8');

  const sizeMb = (Buffer.byteLength(finalHtml, 'utf8') / (1024 * 1024)).toFixed(2);
  console.log(
    `[SingleFileBuild] OK: Inlined ${inlinedCssCount} CSS + ${inlinedJsCount} JS files -> dist/index.html & index.html (${sizeMb} MB, ${inlineBlocks.length} script tags verified)`
  );
}

buildSingleFile();

/**
 * Safely converts any thrown value, JSON API error payload, or response body
 * into a concise human-readable string. Never produces "[object Object]".
 */
export function formatSafeError(err: unknown, fallback = 'Unexpected error'): string {
  if (err === null || err === undefined) return fallback;

  if (typeof err === 'string') {
    const trimmed = err.trim();
    if (!trimmed || trimmed === '[object Object]' || trimmed === '[object Error]') {
      return fallback;
    }
    if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
      try {
        const parsed = JSON.parse(trimmed) as unknown;
        const inner = formatSafeError(parsed, '');
        if (inner) return inner;
      } catch {
        // Keep raw trimmed text if not valid JSON
      }
    }
    return trimmed;
  }

  if (typeof err === 'number' || typeof err === 'boolean') {
    return String(err);
  }

  if (err instanceof Error) {
    return formatSafeError(err.message, fallback);
  }

  if (typeof err === 'object') {
    const rec = err as Record<string, unknown>;
    const candidateKeys = [
      'message',
      'error',
      'detail',
      'details',
      'error_description',
      'reason',
      'msg',
      'statusText',
    ];
    for (const key of candidateKeys) {
      if (rec[key] !== undefined && rec[key] !== null) {
        const extracted = formatSafeError(rec[key], '');
        if (extracted) return extracted;
      }
    }
    if (Array.isArray(rec['errors']) && rec['errors'].length > 0) {
      const first = formatSafeError(rec['errors'][0], '');
      if (first) return first;
    }
    try {
      const json = JSON.stringify(err);
      if (json && json !== '{}' && json !== '[]') {
        return json.length > 260 ? `${json.slice(0, 257)}...` : json;
      }
    } catch {
      return fallback;
    }
  }

  return fallback;
}

export function parseJsonSafely<T = Record<string, unknown>>(rawText: string): T | null {
  if (!rawText || typeof rawText !== 'string') return null;
  const trimmed = rawText.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    return null;
  }
}

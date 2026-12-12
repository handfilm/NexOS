import { OsVisualMode } from '../../types/builder';

export interface ShellTokens {
  isDark: boolean;
  canvasBg: string;
  surfaceBg: string;
  surfaceElevatedBg: string;
  railBg: string;
  topBarBg: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  rowHover: string;
  inputBg: string;
  navActiveBg: string;
  navHoverBg: string;
  primaryBtn: string;
  secondaryBtn: string;
}

/**
 * Unified Dark Obsidian Token System (#050507, #09090e, #0e0e15).
 * Classic OS restores the original dark Shopify Admin command workspace (never light/white).
 * Cinematic OS increases border/surface depth for high-contrast visual matrix views.
 */
export function getShellTokens(mode: OsVisualMode): ShellTokens {
  const isCinematicOrBuilder = mode !== 'Classic OS';

  return {
    isDark: true,
    canvasBg: 'bg-[#050507] text-[#F4F4F5]',
    surfaceBg: isCinematicOrBuilder ? 'bg-[#09090e]' : 'bg-[#09090e]',
    surfaceElevatedBg: isCinematicOrBuilder ? 'bg-[#0e0e15]' : 'bg-[#0e0e15]',
    railBg: 'bg-[#050507]',
    topBarBg: 'bg-[#050507]',
    border: isCinematicOrBuilder ? 'border-white/15' : 'border-white/10',
    borderStrong: 'border-white/25',
    textPrimary: 'text-[#F4F4F5]',
    textSecondary: 'text-[#A1A1AA]',
    textMuted: 'text-[#71717A]',
    rowHover: 'hover:bg-[#0e0e15]',
    inputBg: 'bg-[#0e0e15] text-[#F4F4F5] border-white/15',
    navActiveBg: isCinematicOrBuilder
      ? 'bg-[#0e0e15] text-white border border-[#e11d48]/50'
      : 'bg-[#0e0e15] text-white border border-white/15',
    navHoverBg: 'hover:bg-[#0e0e15] hover:text-white',
    primaryBtn: 'bg-[#e11d48] hover:bg-[#be123c] text-white border border-[#e11d48]',
    secondaryBtn: 'bg-[#0e0e15] hover:bg-[#161622] text-[#F4F4F5] border border-white/15',
  };
}

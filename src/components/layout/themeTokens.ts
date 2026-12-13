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
 * Brutalist-Editorial Obsidian Token System (#08080e, #0d0d16) with hairline 9% borders.
 */
export function getShellTokens(_mode: OsVisualMode): ShellTokens {
  return {
    isDark: true,
    canvasBg: 'bg-[#06060b] text-zinc-100',
    surfaceBg: 'bg-[#08080e]',
    surfaceElevatedBg: 'bg-[#0d0d16]',
    railBg: 'bg-[#08080e]',
    topBarBg: 'bg-[#08080e]',
    border: 'border-white/[0.09]',
    borderStrong: 'border-white/[0.16]',
    textPrimary: 'text-zinc-100',
    textSecondary: 'text-zinc-400',
    textMuted: 'text-zinc-500',
    rowHover: 'hover:bg-white/[0.035]',
    inputBg: 'bg-[#0d0d16] text-zinc-100 border-white/[0.09]',
    navActiveBg: 'bg-white/[0.08] text-zinc-100 border border-white/[0.12]',
    navHoverBg: 'hover:bg-white/[0.045] hover:text-zinc-100',
    primaryBtn: 'bg-zinc-100 hover:bg-white text-zinc-950 border border-zinc-200',
    secondaryBtn: 'bg-[#0d0d16] hover:bg-white/[0.06] text-zinc-200 border border-white/[0.09]',
  };
}

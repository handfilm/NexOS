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
 * Subtle Matte Obsidian Token System (#07070a, #0c0c11, #121219).
 * Restrained neutral surfaces with crisp contrast and quiet accent discipline.
 */
export function getShellTokens(mode: OsVisualMode): ShellTokens {
  const isExtended = mode !== 'Classic OS';

  return {
    isDark: true,
    canvasBg: 'bg-[#07070a] text-zinc-100',
    surfaceBg: 'bg-[#0c0c11]',
    surfaceElevatedBg: 'bg-[#121219]',
    railBg: 'bg-[#08080c]',
    topBarBg: 'bg-[#08080c]',
    border: isExtended ? 'border-white/[0.09]' : 'border-white/[0.08]',
    borderStrong: 'border-white/[0.16]',
    textPrimary: 'text-zinc-100',
    textSecondary: 'text-zinc-400',
    textMuted: 'text-zinc-500',
    rowHover: 'hover:bg-white/[0.04]',
    inputBg: 'bg-[#121219] text-zinc-100 border-white/[0.10]',
    navActiveBg: 'bg-white/[0.09] text-zinc-100 border border-white/[0.12]',
    navHoverBg: 'hover:bg-white/[0.05] hover:text-zinc-100',
    primaryBtn: 'bg-zinc-100 hover:bg-white text-zinc-950 border border-zinc-200',
    secondaryBtn: 'bg-[#121219] hover:bg-white/[0.07] text-zinc-200 border border-white/[0.10]',
  };
}

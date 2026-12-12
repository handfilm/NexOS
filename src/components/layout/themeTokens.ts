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

export function getShellTokens(mode: OsVisualMode): ShellTokens {
  const isDark = mode !== 'Classic OS';

  if (isDark) {
    return {
      isDark: true,
      canvasBg: 'bg-[#050507] text-[#F4F4F5]',
      surfaceBg: 'bg-[#0C0C10]',
      surfaceElevatedBg: 'bg-[#14141B]',
      railBg: 'bg-[#09090D]',
      topBarBg: 'bg-[#050507]',
      border: 'border-white/10',
      borderStrong: 'border-white/20',
      textPrimary: 'text-[#F4F4F5]',
      textSecondary: 'text-[#A1A1AA]',
      textMuted: 'text-[#71717A]',
      rowHover: 'hover:bg-[#14141B]',
      inputBg: 'bg-[#14141B] text-[#F4F4F5] border-white/15',
      navActiveBg: 'bg-[#14141B] text-white border border-white/15',
      navHoverBg: 'hover:bg-white/5 hover:text-white',
      primaryBtn: 'bg-[#e11d48] hover:bg-[#be123c] text-white border border-[#e11d48]',
      secondaryBtn: 'bg-[#14141B] hover:bg-[#1C1C26] text-[#F4F4F5] border border-white/15',
    };
  }

  return {
    isDark: false,
    canvasBg: 'bg-[#F4F4F6] text-[#18181B]',
    surfaceBg: 'bg-white',
    surfaceElevatedBg: 'bg-[#FAFAFA]',
    railBg: 'bg-[#EAEAEF]',
    topBarBg: 'bg-[#111115]',
    border: 'border-[#E4E4E7]',
    borderStrong: 'border-[#D4D4D8]',
    textPrimary: 'text-[#18181B]',
    textSecondary: 'text-[#52525B]',
    textMuted: 'text-[#71717A]',
    rowHover: 'hover:bg-[#F4F4F5]',
    inputBg: 'bg-white text-[#18181B] border-[#D4D4D8]',
    navActiveBg: 'bg-white text-[#18181B] border border-[#D4D4D8] shadow-xs',
    navHoverBg: 'hover:bg-black/5 hover:text-[#18181B]',
    primaryBtn: 'bg-[#18181B] hover:bg-[#27272A] text-white border border-[#18181B]',
    secondaryBtn: 'bg-white hover:bg-[#F4F4F5] text-[#18181B] border border-[#D4D4D8]',
  };
}

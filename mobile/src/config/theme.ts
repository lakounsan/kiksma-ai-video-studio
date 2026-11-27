/** KIKSMA premium dark design system: navy canvas, purple-blue gradients. */

export const colors = {
  bg: '#0A0F1E',
  bgSoft: '#0E1526',
  card: '#131C33',
  cardAlt: '#182342',
  border: 'rgba(120, 140, 220, 0.14)',
  borderStrong: 'rgba(120, 140, 220, 0.30)',
  text: '#F2F5FF',
  textDim: '#9AA5C8',
  textFaint: '#5F6B92',
  accent: '#7C5CFC',
  accent2: '#4E7CFF',
  accentSoft: 'rgba(124, 92, 252, 0.16)',
  success: '#34D399',
  successSoft: 'rgba(52, 211, 153, 0.14)',
  warning: '#F5B84C',
  warningSoft: 'rgba(245, 184, 76, 0.14)',
  danger: '#F87171',
  dangerSoft: 'rgba(248, 113, 113, 0.14)',
  white: '#FFFFFF',
} as const;

export const gradients = {
  primary: ['#7C5CFC', '#4E7CFF'],
  hero: ['#1B2647', '#0A0F1E'],
  success: ['#0EA976', '#34D399'],
  danger: ['#F87171', '#DC4B4B'],
  gold: ['#F5B84C', '#E88E2D'],
  voice: ['#5E8BFF', '#7C5CFC'],
} as const;

export const radii = { xs: 8, sm: 12, md: 16, lg: 22, xl: 28, full: 999 } as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;

export const fonts = {
  en: 'Inter_400Regular',
  enMed: 'Inter_500Medium',
  enSemi: 'Inter_600SemiBold',
  enBold: 'Inter_700Bold',
  km: 'NotoSansKhmer_400Regular',
  kmSemi: 'NotoSansKhmer_600SemiBold',
  kmBold: 'NotoSansKhmer_700Bold',
} as const;

const KHMER_RE = /[\u1780-\u17FF\u17E0-\u17F9]/;

/** Pick the right font family for a string (Khmer vs Latin). */
export function autoFont(text: string, latin: string = fonts.en, khmer: string = fonts.km): string {
  return KHMER_RE.test(text) ? khmer : latin;
}

/** Pick a semibold family for a string (Khmer vs Latin). */
export function autoFontSemi(text: string, latin: string = fonts.enSemi, khmer: string = fonts.kmSemi): string {
  return KHMER_RE.test(text) ? khmer : latin;
}

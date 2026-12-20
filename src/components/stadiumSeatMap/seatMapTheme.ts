import { getDarkModeAccentText, getLightModeAccentText, hexToRgb, normalizeHexColor } from '../../utils/teamColors';

export const STADIUM_SEATMAP_DARK_COLORS = {
  base: 'var(--stadium-dark-base, #020403)',
  surface: 'var(--stadium-dark-surface, #07100c)',
  raised: 'var(--stadium-dark-raised, #0d1a14)',
  border: 'var(--stadium-dark-border, rgba(126, 211, 179, 0.18))',
  borderStrong: 'var(--stadium-dark-border-strong, rgba(126, 211, 179, 0.32))',
  text: 'var(--stadium-dark-text, #f5faf7)',
  muted: 'var(--stadium-dark-muted, #a9b8b1)',
  accent: 'var(--stadium-dark-accent, #7ed3b3)',
} as const;

/**
 * Zone colors are map fills, picked to tell zones apart, not to carry text. Raw, white text on them
 * reached 2.4-4.1:1 (cyan, violet, blue, red) and the zone hue as text on its own tint 2.2-4.4:1.
 */
/** Background for white text: the same hue, darkened until white reaches 4.5:1. */
export const seatAccentFill = (accent: string): string => getLightModeAccentText(accent, '#FFFFFF');

/**
 * Text in the zone hue, on a light tint of that zone (light) or on the raised dark surface tinted by it
 * (dark). The background is estimated a little darker/lighter than the real tint so the 4.5:1 holds.
 */
export const seatAccentInk = (accent: string, mode: 'light' | 'dark'): string => (mode === 'dark'
  ? getDarkModeAccentText(accent, mixHex(accent, '#0d1a14', 0.3))
  : getLightModeAccentText(accent, mixHex(accent, '#F1F5F9', 0.2)));

const mixHex = (hex: string, base: string, weight: number): string => {
  const a = hexToRgb(normalizeHexColor(hex));
  const b = hexToRgb(base);
  const mix = (x: number, y: number) => Math.round(x * weight + y * (1 - weight)).toString(16).padStart(2, '0');
  return `#${mix(a.r, b.r)}${mix(a.g, b.g)}${mix(a.b, b.b)}`;
};

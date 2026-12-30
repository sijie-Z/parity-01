import type { Parity } from '../core/types';

export const COLORS = {
  bg: '#05080f',
  zero: '#3ff2d2',
  zeroRgb: '63, 242, 210',
  one: '#ffb454',
  oneRgb: '255, 180, 84',
  danger: '#ff4d7a',
  dangerRgb: '255, 77, 122',
  exit: '#c9ff5e',
  exitRgb: '201, 255, 94',
  portal: '#b48cff',
  portalRgb: '180, 140, 255',
  linked: '#9fc2ff',
  linkedRgb: '159, 194, 255',
  mirror: '#f78be0',
  mirrorRgb: '247, 139, 224',
  text: '#eaf2ff',
  muted: '#8595b4',
  dim: '#3d4b66',
  white: '#ffffff',
  shard: '#e6fbff',
  mote: '#9cbcff',
} as const;

export function parityColor(parity: Parity): string {
  return parity === 0 ? COLORS.zero : COLORS.one;
}

export function parityRgb(parity: Parity): string {
  return parity === 0 ? COLORS.zeroRgb : COLORS.oneRgb;
}

export function parityAlpha(parity: Parity, alpha: number): string {
  return `rgba(${parityRgb(parity)}, ${alpha})`;
}

export const FONT_DISPLAY =
  '"Bahnschrift", "DIN Alternate", "Arial Narrow", "Segoe UI", "Microsoft YaHei UI", sans-serif';
export const FONT_MONO =
  '"Cascadia Mono", "JetBrains Mono", "SFMono-Regular", Consolas, "Liberation Mono", monospace';

import { SITE_URL } from '@data/seo';

export const DEFAULT_QR_TEXT = SITE_URL;
export const DEFAULT_QR_SIZE = 320;
export const MIN_QR_SIZE = 200;
export const MAX_QR_SIZE = 440;
export const MAX_QR_LENGTH = 500;

export interface QrColorPreset {
  id: string;
  fg: string;
  bg: string;
}

export const QR_COLOR_PRESETS: readonly QrColorPreset[] = [
  { id: 'classic', fg: '#0f172a', bg: '#ffffff' },
  { id: 'indigo', fg: '#312e81', bg: '#ffffff' },
  { id: 'ocean', fg: '#0c4a6e', bg: '#ffffff' },
  { id: 'forest', fg: '#065f46', bg: '#ffffff' },
  { id: 'berry', fg: '#831843', bg: '#ffffff' },
];

export const sanitizeQrText = (value: string): string =>
  value.trim().slice(0, MAX_QR_LENGTH);

const parseHexColor = (hex: string): [number, number, number] | null => {
  const match = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const num = parseInt(match[1], 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
};

const toLinearChannel = (channel: number): number => {
  const srgb = channel / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
};

const getRelativeLuminance = ([r, g, b]: [number, number, number]): number =>
  0.2126 * toLinearChannel(r) + 0.7152 * toLinearChannel(g) + 0.0722 * toLinearChannel(b);

export const getContrastRatio = (hexA: string, hexB: string): number => {
  const rgbA = parseHexColor(hexA);
  const rgbB = parseHexColor(hexB);
  if (!rgbA || !rgbB) return 21;
  const lumA = getRelativeLuminance(rgbA);
  const lumB = getRelativeLuminance(rgbB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
};

export const hasScanContrastIssue = (fgColor: string, bgColor: string): boolean =>
  getContrastRatio(fgColor, bgColor) < 3;

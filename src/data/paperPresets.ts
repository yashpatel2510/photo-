import type { MarginsMm, MarginPresetId, PaperPreset } from '../types';

export const PAPER_PRESETS: PaperPreset[] = [
  { id: 'a4', name: 'A4 (210 × 297 mm)', widthMm: 210, heightMm: 297, category: 'iso' },
  { id: 'a3', name: 'A3 (297 × 420 mm)', widthMm: 297, heightMm: 420, category: 'iso' },
  { id: 'a5', name: 'A5 (148 × 210 mm)', widthMm: 148, heightMm: 210, category: 'iso' },
  { id: 'a6', name: 'A6 (105 × 148 mm)', widthMm: 105, heightMm: 148, category: 'iso' },
  { id: '4r', name: '4R / 4 × 6 in (101.6 × 152.4 mm)', widthMm: 101.6, heightMm: 152.4, category: 'photo' },
  { id: '5r', name: '5R / 5 × 7 in (127 × 177.8 mm)', widthMm: 127, heightMm: 177.8, category: 'photo' },
  { id: '6x8', name: '6 × 8 in (152.4 × 203.2 mm)', widthMm: 152.4, heightMm: 203.2, category: 'photo' },
  { id: '8x10', name: '8 × 10 in (203.2 × 254 mm)', widthMm: 203.2, heightMm: 254, category: 'photo' },
  { id: 'letter', name: 'US Letter (215.9 × 279.4 mm)', widthMm: 215.9, heightMm: 279.4, category: 'north-america' },
  { id: 'legal', name: 'US Legal (215.9 × 355.6 mm)', widthMm: 215.9, heightMm: 355.6, category: 'north-america' },
  { id: 'custom', name: 'Custom Paper Size', widthMm: 210, heightMm: 297, category: 'custom' },
];

export const MARGIN_PRESETS: Record<
  Exclude<MarginPresetId, 'custom'>,
  {
    label: string;
    topMm: number;
    rightMm: number;
    bottomMm: number;
    leftMm: number;
    gapMm: number;
    linked: boolean;
  }
> = {
  standard: {
    label: 'Standard (5 mm margin, 2 mm gap)',
    topMm: 5,
    rightMm: 5,
    bottomMm: 5,
    leftMm: 5,
    gapMm: 2,
    linked: true,
  },
  compact: {
    label: 'Compact (3 mm margin, 1 mm gap)',
    topMm: 3,
    rightMm: 3,
    bottomMm: 3,
    leftMm: 3,
    gapMm: 1,
    linked: true,
  },
  'easy-cutting': {
    label: 'Easy Cutting (8 mm margin, 4 mm gap)',
    topMm: 8,
    rightMm: 8,
    bottomMm: 8,
    leftMm: 8,
    gapMm: 4,
    linked: true,
  },
  'inkjet-safe': {
    label: 'Inkjet Safe (5 mm T/L/R, 14 mm Bottom)',
    topMm: 5,
    rightMm: 5,
    bottomMm: 14,
    leftMm: 5,
    gapMm: 2,
    linked: false,
  },
  borderless: {
    label: 'Borderless (0 mm margin, 2 mm gap)',
    topMm: 0,
    rightMm: 0,
    bottomMm: 0,
    leftMm: 0,
    gapMm: 2,
    linked: true,
  },
};

export function createMarginsFromPreset(
  preset: Exclude<MarginPresetId, 'custom'>
): MarginsMm {
  const cfg = MARGIN_PRESETS[preset];
  return {
    top: cfg.topMm,
    right: cfg.rightMm,
    bottom: cfg.bottomMm,
    left: cfg.leftMm,
    linked: cfg.linked,
    preset,
  };
}

export function getPaperById(id: string): PaperPreset {
  return PAPER_PRESETS.find((p) => p.id === id) ?? PAPER_PRESETS[0];
}

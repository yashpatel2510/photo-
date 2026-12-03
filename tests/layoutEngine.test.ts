import { describe, expect, it } from 'vitest';
import { createMarginsFromPreset } from '../src/data/paperPresets';
import { calculatePrintLayout } from '../src/utils/layoutEngine';
import { detectSlotOverlaps, packMixedStudioJobs } from '../src/utils/mixedPacking';

const A4_STANDARD_BASE = {
  paperWidthMm: 210,
  paperHeightMm: 297,
  orientation: 'portrait' as const,
  margins: createMarginsFromPreset('standard'), // 5 mm all sides
  gapXMm: 2,
  gapYMm: 2,
  alignment: 'center' as const,
  quantityMode: 'fill-page' as const,
  requestedCopies: 1,
};

describe('Millimetre Layout Engine — Page 6 A4 Grid Fixtures', () => {
  const fixtures: Array<{
    w: number;
    h: number;
    cols: number;
    rows: number;
    copies: number;
  }> = [
    { w: 25, h: 35, cols: 7, rows: 7, copies: 49 },
    { w: 30, h: 40, cols: 6, rows: 6, copies: 36 },
    { w: 35, h: 35, cols: 5, rows: 7, copies: 35 },
    { w: 35, h: 45, cols: 5, rows: 6, copies: 30 },
    { w: 33, h: 48, cols: 5, rows: 5, copies: 25 },
    { w: 40, h: 50, cols: 4, rows: 5, copies: 20 },
    { w: 50.8, h: 50.8, cols: 3, rows: 5, copies: 15 },
    { w: 50, h: 70, cols: 3, rows: 4, copies: 12 },
  ];

  it.each(fixtures)(
    'computes exact A4 upright capacity for $w × $h mm -> $cols × $rows ($copies)',
    ({ w, h, cols, rows, copies }) => {
      const res = calculatePrintLayout({
        ...A4_STANDARD_BASE,
        photoWidthMm: w,
        photoHeightMm: h,
      });

      expect(res.valid).toBe(true);
      expect(res.cols).toBe(cols);
      expect(res.rows).toBe(rows);
      expect(res.capacityPerPage).toBe(copies);
      expect(res.slots).toHaveLength(copies);
      expect(detectSlotOverlaps(res.slots).size).toBe(0);

      // Verify no slot overflows margin boundaries
      for (const s of res.slots) {
        expect(s.xMm).toBeGreaterThanOrEqual(5 - 1e-4);
        expect(s.yMm).toBeGreaterThanOrEqual(5 - 1e-4);
        expect(s.xMm + s.widthMm).toBeLessThanOrEqual(210 - 5 + 1e-4);
        expect(s.yMm + s.heightMm).toBeLessThanOrEqual(297 - 5 + 1e-4);
      }
    }
  );

  it('updates capacity on landscape orientation and custom margins/gaps', () => {
    const landscape = calculatePrintLayout({
      ...A4_STANDARD_BASE,
      orientation: 'landscape',
      photoWidthMm: 35,
      photoHeightMm: 45,
    });
    expect(landscape.valid).toBe(true);
    expect(landscape.paperWidthMm).toBe(297);
    expect(landscape.paperHeightMm).toBe(210);
    expect(landscape.cols).toBe(7);
    expect(landscape.rows).toBe(4);
    expect(landscape.capacityPerPage).toBe(28);
  });

  it('produces 30 + 30 + 15 across 3 pages for 75 requested copies at capacity 30', () => {
    const res = calculatePrintLayout({
      ...A4_STANDARD_BASE,
      photoWidthMm: 35,
      photoHeightMm: 45,
      quantityMode: 'custom',
      requestedCopies: 75,
      fillFinalPage: false,
    });

    expect(res.valid).toBe(true);
    expect(res.pagesRequired).toBe(3);
    expect(res.totalCopies).toBe(75);
    expect(res.slots.filter((s) => s.pageIndex === 0)).toHaveLength(30);
    expect(res.slots.filter((s) => s.pageIndex === 1)).toHaveLength(30);
    expect(res.slots.filter((s) => s.pageIndex === 2)).toHaveLength(15);
  });

  it('emits warning for zero borderless margins', () => {
    const res = calculatePrintLayout({
      ...A4_STANDARD_BASE,
      margins: createMarginsFromPreset('borderless'),
      photoWidthMm: 35,
      photoHeightMm: 45,
    });
    expect(res.valid).toBe(true);
    expect(res.warnings.some((w) => w.toLowerCase().includes('zero margins'))).toBe(true);
  });

  it('rejects negative margins/gaps, non-finite values, and zero-capacity sizes', () => {
    expect(
      calculatePrintLayout({
        ...A4_STANDARD_BASE,
        photoWidthMm: 35,
        photoHeightMm: 45,
        gapXMm: -1,
      }).valid
    ).toBe(false);

    expect(
      calculatePrintLayout({
        ...A4_STANDARD_BASE,
        photoWidthMm: 35,
        photoHeightMm: 45,
        margins: { top: -2, right: 5, bottom: 5, left: 5 },
      }).valid
    ).toBe(false);

    expect(
      calculatePrintLayout({
        ...A4_STANDARD_BASE,
        photoWidthMm: Number.NaN,
        photoHeightMm: 45,
      }).valid
    ).toBe(false);

    expect(
      calculatePrintLayout({
        ...A4_STANDARD_BASE,
        photoWidthMm: 250,
        photoHeightMm: 320,
      }).valid
    ).toBe(false);
  });

  it('skips first N Page 1 slots on fill-page and custom multi-page jobs for half-used paper', () => {
    const fillSkipped = calculatePrintLayout({
      ...A4_STANDARD_BASE,
      photoWidthMm: 35,
      photoHeightMm: 45,
      quantityMode: 'fill-page',
      skipFirstSlots: 10,
    });

    expect(fillSkipped.valid).toBe(true);
    expect(fillSkipped.pagesRequired).toBe(1);
    expect(fillSkipped.totalCopies).toBe(20);
    expect(fillSkipped.slots).toHaveLength(20);
    expect(fillSkipped.skippedSlots).toHaveLength(10);
    expect(fillSkipped.slots[0]?.row).toBe(2);
    expect(fillSkipped.slots[0]?.col).toBe(0);

    const multiPageSkipped = calculatePrintLayout({
      ...A4_STANDARD_BASE,
      photoWidthMm: 35,
      photoHeightMm: 45,
      quantityMode: 'custom',
      requestedCopies: 35,
      skipFirstSlots: 10,
    });

    expect(multiPageSkipped.valid).toBe(true);
    expect(multiPageSkipped.pagesRequired).toBe(2);
    expect(multiPageSkipped.totalCopies).toBe(35);
    expect(multiPageSkipped.slots.filter((s) => s.pageIndex === 0)).toHaveLength(20);
    expect(multiPageSkipped.slots.filter((s) => s.pageIndex === 1)).toHaveLength(15);

    const invalidSkip = calculatePrintLayout({
      ...A4_STANDARD_BASE,
      photoWidthMm: 35,
      photoHeightMm: 45,
      skipFirstSlots: 30,
    });
    expect(invalidSkip.valid).toBe(false);
  });
});

describe('Mixed Studio Packing', () => {
  it('packs mixed photo sizes without overlaps', () => {
    const res = packMixedStudioJobs({
      items: [
        { customerId: 'c1', widthMm: 35, heightMm: 45, copies: 6, allowRotate: true },
        { customerId: 'c2', widthMm: 50.8, heightMm: 50.8, copies: 4, allowRotate: false },
      ],
      paperWidthMm: 210,
      paperHeightMm: 297,
      margins: { top: 5, right: 5, bottom: 5, left: 5 },
      gapXMm: 2,
      gapYMm: 2,
    });

    expect(res.valid).toBe(true);
    expect(res.slots).toHaveLength(10);
    expect(res.hasOverlap).toBe(false);
  });

  it('computes Inkjet Safe bottom margin (14 mm bottom) and 4R 2-person split packing', () => {
    const inkjetMargins = createMarginsFromPreset('inkjet-safe');
    expect(inkjetMargins.bottom).toBe(14);
    expect(inkjetMargins.top).toBe(5);
    expect(inkjetMargins.linked).toBe(false);

    const a4Safe = calculatePrintLayout({
      ...A4_STANDARD_BASE,
      margins: inkjetMargins,
      photoWidthMm: 35,
      photoHeightMm: 45,
    });
    expect(a4Safe.valid).toBe(true);
    expect(a4Safe.cols).toBe(5);
    expect(a4Safe.rows).toBe(5);
    expect(a4Safe.capacityPerPage).toBe(25);

    const split4R = packMixedStudioJobs({
      items: [
        { customerId: 'person-a', widthMm: 35, heightMm: 45, copies: 4, allowRotate: true },
        { customerId: 'person-b', widthMm: 35, heightMm: 45, copies: 4, allowRotate: true },
      ],
      paperWidthMm: 152.4,
      paperHeightMm: 101.6,
      margins: createMarginsFromPreset('compact'),
      gapXMm: 2,
      gapYMm: 2,
    });
    expect(split4R.valid).toBe(true);
    expect(split4R.pagesRequired).toBe(1);
    expect(split4R.slots).toHaveLength(8);
    expect(split4R.hasOverlap).toBe(false);
  });
});

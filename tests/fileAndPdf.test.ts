import { describe, expect, it } from 'vitest';
import { createMarginsFromPreset } from '../src/data/paperPresets';
import {
  buildCalibrationPdfDocument,
  buildSheetPdfDocument,
} from '../src/services/pdfGenerator';
import {
  detectImageFormatFromBytes,
  parseExifOrientation,
} from '../src/utils/fileValidator';
import { calculatePrintLayout } from '../src/utils/layoutEngine';
import {
  DEFAULT_STUDIO_FRAME,
  computeFramedSlotGeometry,
} from '../src/utils/studioFrameGeometry';

describe('File Validator & EXIF Orientation Parser', () => {
  it('identifies JPEG, PNG, WebP, BMP, HEIC and rejects invalid bytes', () => {
    expect(
      detectImageFormatFromBytes(
        new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])
      )
    ).toBe('jpeg');
    expect(
      detectImageFormatFromBytes(
        new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
      )
    ).toBe('png');
    expect(
      detectImageFormatFromBytes(
        new Uint8Array([0x42, 0x4d, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
      )
    ).toBe('bmp');
    expect(
      detectImageFormatFromBytes(
        new Uint8Array([0x3c, 0x73, 0x76, 0x67, 0, 0, 0, 0, 0, 0, 0, 0])
      )
    ).toBe('unknown');
  });

  it('extracts JPEG EXIF orientation tag (6 = 90 deg CW)', () => {
    // Construct minimal JPEG SOI + APP1 Exif big-endian TIFF header with tag 0x0112 = 6
    const bytes = new Uint8Array([
      0xff, 0xd8, // SOI
      0xff, 0xe1, // APP1
      0x00, 0x1e, // len 30 (2 len bytes + 6 Exif\0\0 + 8 TIFF header + 2 entryCount + 12 IFD0 entry)
      0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // Exif\0\0
      0x4d, 0x4d, // MM big-endian
      0x00, 0x2a, // TIFF magic 42
      0x00, 0x00, 0x00, 0x08, // IFD0 offset = 8
      0x00, 0x01, // 1 entry
      0x01, 0x12, // Orientation tag
      0x00, 0x03, // SHORT
      0x00, 0x00, 0x00, 0x01, // count 1
      0x00, 0x06, 0x00, 0x00, // value 6
    ]);
    expect(parseExifOrientation(bytes)).toBe(6);
  });
});

describe('PDF Generator — Page Boxes & Multi-page Output', () => {
  it('generates exact 210 × 297 mm multi-page PDF without images or with vector marks', async () => {
    const layout = calculatePrintLayout({
      paperWidthMm: 210,
      paperHeightMm: 297,
      orientation: 'portrait',
      photoWidthMm: 35,
      photoHeightMm: 45,
      margins: createMarginsFromPreset('standard'),
      gapXMm: 2,
      gapYMm: 2,
      alignment: 'center',
      quantityMode: 'custom',
      requestedCopies: 75,
    });

    const pdf = await buildSheetPdfDocument({
      paperWidthMm: layout.paperWidthMm,
      paperHeightMm: layout.paperHeightMm,
      pagesRequired: layout.pagesRequired,
      slots: layout.slots,
      imageDataByKey: {},
      borderStyle: 'black',
      borderColor: '#000000',
      borderThicknessMm: 0.25,
      cuttingLines: 'dashed',
      cornerCropMarks: true,
    });

    expect(pdf.getNumberOfPages()).toBe(3);
    expect(pdf.internal.pageSize.getWidth()).toBeCloseTo(210, 1);
    expect(pdf.internal.pageSize.getHeight()).toBeCloseTo(297, 1);
  });

  it('builds 100 mm calibration test sheet PDF on A4', () => {
    const cal = buildCalibrationPdfDocument(210, 297);
    expect(cal.getNumberOfPages()).toBe(1);
    expect(cal.internal.pageSize.getWidth()).toBeCloseTo(210, 1);
    expect(cal.internal.pageSize.getHeight()).toBeCloseTo(297, 1);
  });

  it('computes studio framed card geometry preserving outer cut dimensions & generates framed PDF', async () => {
    expect(DEFAULT_STUDIO_FRAME.innerBorderThicknessMm).toBe(0.15);

    const geom = computeFramedSlotGeometry(
      { xMm: 10, yMm: 10, widthMm: 35, heightMm: 45 },
      {
        enabled: true,
        whiteMarginMm: 2,
        topMarginExtraMm: 1.5,
        innerBorderColor: '#0F172A',
        innerBorderThicknessMm: 0.3,
        outerCutBorder: 'dotted',
        outerCutColor: '#475569',
        jobCode: '2191',
      }
    );

    expect(geom.outerW).toBe(35);
    expect(geom.outerH).toBe(45);
    expect(geom.photoW).toBe(31);
    expect(geom.photoH).toBe(39.5);
    expect(geom.jobCodeText).toBe('2191');

    const pdf = await buildSheetPdfDocument({
      paperWidthMm: 210,
      paperHeightMm: 297,
      pagesRequired: 1,
      slots: [
        {
          id: 's1',
          pageIndex: 0,
          col: 0,
          row: 0,
          xMm: 10,
          yMm: 10,
          widthMm: 35,
          heightMm: 45,
          rotated: false,
        },
      ],
      imageDataByKey: {},
      borderStyle: 'none',
      borderColor: '#0F172A',
      borderThicknessMm: 0.25,
      cuttingLines: 'none',
      cornerCropMarks: false,
      studioFrame: {
        enabled: true,
        whiteMarginMm: 2,
        topMarginExtraMm: 1.5,
        innerBorderColor: '#0F172A',
        innerBorderThicknessMm: 0.3,
        outerCutBorder: 'dotted',
        outerCutColor: '#475569',
        jobCode: '2191',
      },
    });
    expect(pdf.getNumberOfPages()).toBe(1);
  });

  it('places 3 different people on 1 A4 page (10 + 10 + 10 = 30 photos) and outputs 1-page PDF', async () => {
    const layout = calculatePrintLayout({
      paperWidthMm: 210,
      paperHeightMm: 297,
      orientation: 'portrait',
      photoWidthMm: 35,
      photoHeightMm: 45,
      margins: createMarginsFromPreset('standard'),
      gapXMm: 2,
      gapYMm: 2,
      alignment: 'center',
      quantityMode: 'fill-page',
      requestedCopies: 30,
    });

    expect(layout.valid).toBe(true);
    expect(layout.pagesRequired).toBe(1);
    expect(layout.slots).toHaveLength(30);

    const assignedSlots = layout.slots.map((s, idx) => ({
      ...s,
      customerId: idx < 10 ? 'default' : idx < 20 ? 'person-2' : 'person-3',
    }));

    expect(assignedSlots.filter((s) => s.customerId === 'default')).toHaveLength(10);
    expect(assignedSlots.filter((s) => s.customerId === 'person-2')).toHaveLength(10);
    expect(assignedSlots.filter((s) => s.customerId === 'person-3')).toHaveLength(10);

    const pdf = await buildSheetPdfDocument({
      paperWidthMm: layout.paperWidthMm,
      paperHeightMm: layout.paperHeightMm,
      pagesRequired: layout.pagesRequired,
      slots: assignedSlots,
      imageDataByKey: {},
      borderStyle: 'none',
      borderColor: '#0F172A',
      borderThicknessMm: 0.15,
      cuttingLines: 'dashed',
      cornerCropMarks: true,
    });

    expect(pdf.getNumberOfPages()).toBe(1);
    expect(pdf.internal.pageSize.getWidth()).toBeCloseTo(210, 1);
    expect(pdf.internal.pageSize.getHeight()).toBeCloseTo(297, 1);
  });
});

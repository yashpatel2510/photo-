import { describe, expect, it } from 'vitest';
import {
  calculateEffectiveSourceDpi,
  mmToPixels,
  validateOutputRasterDimensions,
} from '../src/utils/dpiCalculator';
import { setJpegDpiBytes, setPngDpiBytes } from '../src/utils/dpiMetadata';
import { toMm } from '../src/utils/unitConverter';

describe('Unit Conversions & Exact DPI Raster Math', () => {
  it('converts 2 inches to exact 50.8 mm', () => {
    expect(toMm(2, 'in')).toBeCloseTo(50.8, 6);
  });

  it('computes exact paper pixel dimensions at 300 and 600 DPI', () => {
    expect(mmToPixels(210, 300)).toBe(2480);
    expect(mmToPixels(297, 300)).toBe(3508);

    expect(mmToPixels(210, 600)).toBe(4961);
    expect(mmToPixels(297, 600)).toBe(7016);

    expect(mmToPixels(297, 300)).toBe(3508);
    expect(mmToPixels(420, 300)).toBe(4961);

    expect(mmToPixels(101.6, 300)).toBe(1200);
    expect(mmToPixels(152.4, 300)).toBe(1800);
  });

  it('matches all 8 photo pixel dimensions at 300 DPI from specification page 6', () => {
    expect([mmToPixels(25, 300), mmToPixels(35, 300)]).toEqual([295, 413]);
    expect([mmToPixels(30, 300), mmToPixels(40, 300)]).toEqual([354, 472]);
    expect([mmToPixels(35, 300), mmToPixels(35, 300)]).toEqual([413, 413]);
    expect([mmToPixels(35, 300), mmToPixels(45, 300)]).toEqual([413, 531]);
    expect([mmToPixels(33, 300), mmToPixels(48, 300)]).toEqual([390, 567]);
    expect([mmToPixels(40, 300), mmToPixels(50, 300)]).toEqual([472, 591]);
    expect([mmToPixels(50.8, 300), mmToPixels(50.8, 300)]).toEqual([600, 600]);
    expect([mmToPixels(50, 300), mmToPixels(70, 300)]).toEqual([591, 827]);
  });

  it('detects low effective source DPI and unsafe canvas memory bounds', () => {
    const low = calculateEffectiveSourceDpi(180, 230, 35, 45);
    expect(low.effectiveDpi).toBeLessThan(150);

    const safe = validateOutputRasterDimensions(210, 297, 300);
    expect(safe.valid).toBe(true);

    const huge = validateOutputRasterDimensions(420, 594, 1200);
    expect(huge.valid).toBe(false);
  });
});

describe('Physical DPI Metadata Writer', () => {
  it('writes JFIF APP0 DPI=300 into JPEG bytes', () => {
    // Minimal SOI + SOS stub
    const stubJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0x00, 0x02, 0xff, 0xd9]);
    const patched = setJpegDpiBytes(stubJpeg, 300);

    expect(patched[2]).toBe(0xff);
    expect(patched[3]).toBe(0xe0);
    expect(patched[13]).toBe(1); // units = DPI
    const xDpi = (patched[14] << 8) | patched[15];
    const yDpi = (patched[16] << 8) | patched[17];
    expect(xDpi).toBe(300);
    expect(yDpi).toBe(300);
  });

  it('writes PNG pHYs chunk with exact pixels-per-metre for 300 DPI', () => {
    // Minimal PNG: Signature + IHDR (13 bytes) + IEND (0 bytes)
    const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    const ihdr = [
      0x00, 0x00, 0x00, 0x0d, // len 13
      0x49, 0x48, 0x44, 0x52, // IHDR
      ...new Array(13).fill(0),
      0x00, 0x00, 0x00, 0x00, // dummy CRC
    ];
    const iend = [
      0x00, 0x00, 0x00, 0x00,
      0x49, 0x45, 0x4e, 0x44,
      0xae, 0x42, 0x60, 0x82,
    ];
    const stubPng = new Uint8Array([...sig, ...ihdr, ...iend]);
    const patched = setPngDpiBytes(stubPng, 300);

    // pHYs chunk starts immediately after IHDR (8 + 25 = 33)
    const chunkType = String.fromCharCode(
      patched[37],
      patched[38],
      patched[39],
      patched[40]
    );
    expect(chunkType).toBe('pHYs');
    const ppm =
      ((patched[41] << 24) |
        (patched[42] << 16) |
        (patched[43] << 8) |
        patched[44]) >>>
      0;
    expect(ppm).toBe(Math.round(300 / 0.0254));
    expect(patched[49]).toBe(1); // metre unit
  });
});

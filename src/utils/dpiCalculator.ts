import { MM_PER_INCH } from './unitConverter';

export const SUPPORTED_DPIS = [150, 200, 300, 400, 600] as const;
export const MIN_SAFE_DPI = 72;
export const MAX_SAFE_DPI = 1200;
export const MAX_CANVAS_SIDE_PX = 12000;
export const MAX_CANVAS_PIXELS = 64_000_000; // 64 MP safe browser memory bound

/**
 * Exact millimeter-to-pixel conversion:
 * Pixels = round(mm * DPI / 25.4)
 */
export function mmToPixels(mm: number, dpi: number): number {
  if (!Number.isFinite(mm) || !Number.isFinite(dpi) || mm <= 0 || dpi <= 0) {
    return 0;
  }
  return Math.round((mm * dpi) / MM_PER_INCH);
}

export function pixelsToMm(pixels: number, dpi: number): number {
  if (
    !Number.isFinite(pixels) ||
    !Number.isFinite(dpi) ||
    pixels <= 0 ||
    dpi <= 0
  ) {
    return 0;
  }
  return (pixels * MM_PER_INCH) / dpi;
}

/**
 * Computes effective source DPI from actual cropped pixels and physical mm size.
 */
export function calculateEffectiveSourceDpi(
  croppedWidthPx: number,
  croppedHeightPx: number,
  widthMm: number,
  heightMm: number
): { horizontalDpi: number; verticalDpi: number; effectiveDpi: number } {
  if (
    !Number.isFinite(croppedWidthPx) ||
    !Number.isFinite(croppedHeightPx) ||
    !Number.isFinite(widthMm) ||
    !Number.isFinite(heightMm) ||
    croppedWidthPx <= 0 ||
    croppedHeightPx <= 0 ||
    widthMm <= 0 ||
    heightMm <= 0
  ) {
    return { horizontalDpi: 0, verticalDpi: 0, effectiveDpi: 0 };
  }

  const horizontalDpi = Math.round((croppedWidthPx * MM_PER_INCH) / widthMm);
  const verticalDpi = Math.round((croppedHeightPx * MM_PER_INCH) / heightMm);
  return {
    horizontalDpi,
    verticalDpi,
    effectiveDpi: Math.min(horizontalDpi, verticalDpi),
  };
}

export function validateOutputRasterDimensions(
  paperWidthMm: number,
  paperHeightMm: number,
  dpi: number
): {
  valid: boolean;
  widthPx: number;
  heightPx: number;
  reason?: string;
} {
  if (!Number.isFinite(dpi) || dpi < MIN_SAFE_DPI || dpi > MAX_SAFE_DPI) {
    return {
      valid: false,
      widthPx: 0,
      heightPx: 0,
      reason: `DPI must be between ${MIN_SAFE_DPI} and ${MAX_SAFE_DPI}.`,
    };
  }

  const widthPx = mmToPixels(paperWidthMm, dpi);
  const heightPx = mmToPixels(paperHeightMm, dpi);

  if (widthPx <= 0 || heightPx <= 0) {
    return {
      valid: false,
      widthPx,
      heightPx,
      reason: 'Computed pixel dimensions must be positive.',
    };
  }

  if (widthPx > MAX_CANVAS_SIDE_PX || heightPx > MAX_CANVAS_SIDE_PX) {
    return {
      valid: false,
      widthPx,
      heightPx,
      reason: `Raster dimension (${widthPx}×${heightPx} px) exceeds safe browser canvas side limit (${MAX_CANVAS_SIDE_PX} px). Lower DPI or use PDF export.`,
    };
  }

  if (widthPx * heightPx > MAX_CANVAS_PIXELS) {
    return {
      valid: false,
      widthPx,
      heightPx,
      reason: `Total raster size exceeds safe memory limit (${Math.round(MAX_CANVAS_PIXELS / 1_000_000)} MP). Lower DPI or use vector PDF export.`,
    };
  }

  return { valid: true, widthPx, heightPx };
}

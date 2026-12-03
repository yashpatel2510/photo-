import { jsPDF } from 'jspdf';
import type {
  BorderStyle,
  CuttingLineStyle,
  PlacedPhotoSlot,
  StudioFrameSettings,
} from '../types';
import { sanitizeFilename } from '../utils/fileValidator';
import { computeFramedSlotGeometry } from '../utils/studioFrameGeometry';

export interface PdfGenerationParams {
  paperWidthMm: number;
  paperHeightMm: number;
  pagesRequired: number;
  slots: PlacedPhotoSlot[];
  /** Map of customerId (or 'default') -> dataUrl (JPEG/PNG) */
  imageDataByKey: Record<string, string>;
  borderStyle: BorderStyle;
  borderColor: string;
  borderThicknessMm: number;
  cuttingLines: CuttingLineStyle;
  cornerCropMarks: boolean;
  studioFrame?: StudioFrameSettings;
  /** Optional calibration scale applied ONLY when user explicitly triggers calibrated sheet */
  calibrationScaleX?: number;
  calibrationScaleY?: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [0, 0, 0];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return [0, 0, 0];
  return [r, g, b];
}

function rotateDataUrl90(dataUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalHeight;
      c.height = img.naturalWidth;
      const ctx = c.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.translate(c.width / 2, c.height / 2);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      resolve(c.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('Failed to rotate image asset.'));
    img.src = dataUrl;
  });
}

function fitDataUrlToAspect(dataUrl: string, targetAspect: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const srcAspect = img.naturalWidth / img.naturalHeight;
      if (Math.abs(srcAspect - targetAspect) < 0.004) {
        resolve(dataUrl);
        return;
      }
      let sx = 0;
      let sy = 0;
      let sw = img.naturalWidth;
      let sh = img.naturalHeight;
      if (srcAspect > targetAspect) {
        sw = Math.round(sh * targetAspect);
        sx = Math.round((img.naturalWidth - sw) / 2);
      } else {
        sh = Math.round(sw / targetAspect);
        sy = Math.round((img.naturalHeight - sh) / 2);
      }
      const c = document.createElement('canvas');
      c.width = Math.max(1, sw);
      c.height = Math.max(1, sh);
      const ctx = c.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('Failed to load image for PDF framing.'));
    img.src = dataUrl;
  });
}

function drawSlotMarksOnPdf(
  pdf: jsPDF,
  pageSlots: PlacedPhotoSlot[],
  paperWidthMm: number,
  paperHeightMm: number,
  params: Pick<
    PdfGenerationParams,
    | 'borderStyle'
    | 'borderColor'
    | 'borderThicknessMm'
    | 'cuttingLines'
    | 'cornerCropMarks'
    | 'studioFrame'
  > & { scaleX?: number; scaleY?: number }
): void {
  const sx = params.scaleX ?? 1;
  const sy = params.scaleY ?? 1;

  // 1. Inner photo border (for Studio Card Frame) OR standard slot border
  if (params.studioFrame?.enabled && params.studioFrame.innerBorderThicknessMm > 0) {
    const rgb = hexToRgb(params.studioFrame.innerBorderColor);
    pdf.setDrawColor(rgb[0], rgb[1], rgb[2]);
    pdf.setLineWidth(params.studioFrame.innerBorderThicknessMm);
    pdf.setLineDashPattern([], 0);
    for (const s of pageSlots) {
      const geom = computeFramedSlotGeometry(s, params.studioFrame);
      pdf.rect(
        geom.photoX * sx,
        geom.photoY * sy,
        Math.max(0.1, geom.photoW * sx),
        Math.max(0.1, geom.photoH * sy),
        'S'
      );
    }
  } else if (params.borderStyle !== 'none' && params.borderThicknessMm > 0) {
    const color =
      params.borderStyle === 'black'
        ? [15, 23, 42]
        : params.borderStyle === 'grey'
          ? [148, 163, 184]
          : hexToRgb(params.borderColor);
    pdf.setDrawColor(color[0], color[1], color[2]);
    pdf.setLineWidth(params.borderThicknessMm);
    pdf.setLineDashPattern([], 0);

    for (const s of pageSlots) {
      const half = params.borderThicknessMm / 2;
      pdf.rect(
        (s.xMm + half) * sx,
        (s.yMm + half) * sy,
        Math.max(0.1, (s.widthMm - params.borderThicknessMm) * sx),
        Math.max(0.1, (s.heightMm - params.borderThicknessMm) * sy),
        'S'
      );
    }
  }

  // 1b. Outer cutting border around full cut card bounds
  const outerCut = params.studioFrame?.outerCutBorder ?? 'none';
  if (outerCut !== 'none' && pageSlots.length > 0) {
    const rgb = hexToRgb(params.studioFrame?.outerCutColor ?? '#64748B');
    pdf.setDrawColor(rgb[0], rgb[1], rgb[2]);
    pdf.setLineWidth(0.12);
    if (outerCut === 'dotted') {
      pdf.setLineDashPattern([0.45, 0.75], 0);
    } else if (outerCut === 'dashed') {
      pdf.setLineDashPattern([1.6, 1.2], 0);
    } else {
      pdf.setLineDashPattern([], 0);
    }
    for (const s of pageSlots) {
      pdf.rect(
        s.xMm * sx,
        s.yMm * sy,
        s.widthMm * sx,
        s.heightMm * sy,
        'S'
      );
    }
    pdf.setLineDashPattern([], 0);
  }

  // 2. Cutting lines (drawn along slot edges, clipped outside photos where possible or dashed thin hairlines)
  if (params.cuttingLines !== 'none' && pageSlots.length > 0) {
    pdf.setDrawColor(100, 116, 139);
    pdf.setLineWidth(0.15);
    if (params.cuttingLines === 'dashed') {
      pdf.setLineDashPattern([1.5, 1.5], 0);
    } else {
      pdf.setLineDashPattern([], 0);
    }

    const xCoords = new Set<number>();
    const yCoords = new Set<number>();
    for (const s of pageSlots) {
      xCoords.add(Number(s.xMm.toFixed(3)));
      xCoords.add(Number((s.xMm + s.widthMm).toFixed(3)));
      yCoords.add(Number(s.yMm.toFixed(3)));
      yCoords.add(Number((s.yMm + s.heightMm).toFixed(3)));
    }

    const minY = Math.max(0, Math.min(...pageSlots.map((s) => s.yMm)) - 4);
    const maxY = Math.min(
      paperHeightMm,
      Math.max(...pageSlots.map((s) => s.yMm + s.heightMm)) + 4
    );
    const minX = Math.max(0, Math.min(...pageSlots.map((s) => s.xMm)) - 4);
    const maxX = Math.min(
      paperWidthMm,
      Math.max(...pageSlots.map((s) => s.xMm + s.widthMm)) + 4
    );

    // Draw cut ticks in margins & gaps rather than crossing through photos
    for (const x of xCoords) {
      pdf.line(x, minY, x, minY + 3);
      pdf.line(x, maxY - 3, x, maxY);
    }
    for (const y of yCoords) {
      pdf.line(minX, y, minX + 3, y);
      pdf.line(maxX - 3, y, maxX, y);
    }

    // Also draw full gap lines between adjacent rows/columns if gaps > 0
    for (const s of pageSlots) {
      // Short top/bottom/left/right guides at slot edges
      const tick = 1.2;
      if (s.yMm - tick >= 0) {
        pdf.line(s.xMm, s.yMm - tick, s.xMm, s.yMm);
        pdf.line(s.xMm + s.widthMm, s.yMm - tick, s.xMm + s.widthMm, s.yMm);
      }
      if (s.yMm + s.heightMm + tick <= paperHeightMm) {
        pdf.line(s.xMm, s.yMm + s.heightMm, s.xMm, s.yMm + s.heightMm + tick);
        pdf.line(
          s.xMm + s.widthMm,
          s.yMm + s.heightMm,
          s.xMm + s.widthMm,
          s.yMm + s.heightMm + tick
        );
      }
    }
    pdf.setLineDashPattern([], 0);
  }

  // 3. Corner crop marks
  if (params.cornerCropMarks && pageSlots.length > 0) {
    pdf.setDrawColor(15, 23, 42);
    pdf.setLineWidth(0.18);
    pdf.setLineDashPattern([], 0);
    const markLen = 1.6;
    const offset = 0.3;

    for (const s of pageSlots) {
      const x0 = s.xMm;
      const y0 = s.yMm;
      const x1 = s.xMm + s.widthMm;
      const y1 = s.yMm + s.heightMm;

      // Top-left
      if (x0 - markLen >= 0) pdf.line(x0 - markLen, y0, x0 - offset, y0);
      if (y0 - markLen >= 0) pdf.line(x0, y0 - markLen, x0, y0 - offset);
      // Top-right
      if (x1 + markLen <= paperWidthMm) pdf.line(x1 + offset, y0, x1 + markLen, y0);
      if (y0 - markLen >= 0) pdf.line(x1, y0 - markLen, x1, y0 - offset);
      // Bottom-left
      if (x0 - markLen >= 0) pdf.line(x0 - markLen, y1, x0 - offset, y1);
      if (y1 + markLen <= paperHeightMm) pdf.line(x0, y1 + offset, x0, y1 + markLen);
      // Bottom-right
      if (x1 + markLen <= paperWidthMm) pdf.line(x1 + offset, y1, x1 + markLen, y1);
      if (y1 + markLen <= paperHeightMm) pdf.line(x1, y1 + offset, x1, y1 + markLen);
    }
  }
}

/**
 * Generates an exact-millimetre vector PDF sheet with reusable embedded image assets.
 */
export async function buildSheetPdfDocument(
  params: PdfGenerationParams
): Promise<jsPDF> {
  const { paperWidthMm, paperHeightMm, pagesRequired, slots, imageDataByKey } =
    params;

  const orientation = paperWidthMm > paperHeightMm ? 'landscape' : 'portrait';
  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: [paperWidthMm, paperHeightMm],
    compress: true,
  });

  const scaleX = params.calibrationScaleX ?? 1;
  const scaleY = params.calibrationScaleY ?? 1;

  // Pre-build rotated or frame-fitted assets if needed
  const rotatedCache: Record<string, string> = {};
  const fittedCache: Record<string, string> = {};
  for (const slot of slots) {
    const key = slot.customerId ?? 'default';
    if (slot.rotated && !rotatedCache[key] && imageDataByKey[key]) {
      rotatedCache[key] = await rotateDataUrl90(imageDataByKey[key]);
    }
    const baseUrl = slot.rotated ? rotatedCache[key] : imageDataByKey[key];
    if (baseUrl && params.studioFrame?.enabled) {
      const geom = computeFramedSlotGeometry(slot, params.studioFrame);
      const cacheKey = `${key}-${slot.rotated ? 'r' : 'u'}-${geom.photoW.toFixed(2)}x${geom.photoH.toFixed(2)}`;
      if (!fittedCache[cacheKey]) {
        fittedCache[cacheKey] = await fitDataUrlToAspect(baseUrl, geom.photoW / geom.photoH);
      }
    }
  }

  for (let page = 0; page < pagesRequired; page++) {
    if (page > 0) {
      pdf.addPage([paperWidthMm, paperHeightMm], orientation);
    }

    // Preserve pure white background
    pdf.setFillColor(255, 255, 255);
    pdf.rect(0, 0, paperWidthMm, paperHeightMm, 'F');

    const pageSlots = slots.filter((s) => s.pageIndex === page);

    for (const s of pageSlots) {
      const key = s.customerId ?? 'default';
      const geom = computeFramedSlotGeometry(s, params.studioFrame);
      const baseUrl = s.rotated ? rotatedCache[key] : imageDataByKey[key];
      const fitKey = `${key}-${s.rotated ? 'r' : 'u'}-${geom.photoW.toFixed(2)}x${geom.photoH.toFixed(2)}`;
      const rawUrl = params.studioFrame?.enabled ? fittedCache[fitKey] ?? baseUrl : baseUrl;

      if (rawUrl) {
        const format = rawUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
        const alias = `${fitKey}`;
        const drawW = geom.photoW * scaleX;
        const drawH = geom.photoH * scaleY;
        const drawX = geom.photoX * scaleX;
        const drawY = geom.photoY * scaleY;

        pdf.addImage(
          rawUrl,
          format,
          drawX,
          drawY,
          drawW,
          drawH,
          alias,
          format === 'PNG' ? 'FAST' : 'NONE'
        );
      }

      // Optional top-left studio reference / job code inside white frame
      if (geom.hasWhiteFrame && geom.jobCodeText) {
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(6.5);
        pdf.setTextColor(30, 41, 59);
        pdf.text(geom.jobCodeText, geom.jobCodeX * scaleX, geom.jobCodeY * scaleY);
      }

      // Optional non-official caption placed strictly OUTSIDE photo bounds
      if (s.caption) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(6.5);
        pdf.setTextColor(71, 85, 105);
        const safeCaption = sanitizeFilename(s.caption).replace(/-/g, ' ').slice(0, 28);
        pdf.text(safeCaption, s.xMm * scaleX, (s.yMm + s.heightMm + 2.6) * scaleY, {
          maxWidth: s.widthMm * scaleX,
        });
      }
    }

    drawSlotMarksOnPdf(pdf, pageSlots, paperWidthMm, paperHeightMm, {
      ...params,
      scaleX,
      scaleY,
    });
  }

  return pdf;
}

/**
 * Generates a 100 mm horizontal/vertical ruler + 50 × 50 mm square printer calibration PDF.
 */
export function buildCalibrationPdfDocument(
  paperWidthMm = 210,
  paperHeightMm = 297
): jsPDF {
  const orientation = paperWidthMm > paperHeightMm ? 'landscape' : 'portrait';
  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: [paperWidthMm, paperHeightMm],
  });

  pdf.setFillColor(255, 255, 255);
  pdf.rect(0, 0, paperWidthMm, paperHeightMm, 'F');

  pdf.setTextColor(15, 23, 42);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.text('PassportPrint Pro — Printer Calibration Sheet', 20, 22);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  pdf.setTextColor(51, 65, 85);
  pdf.text(
    'Print at 100% scale / Actual Size (disable Fit to Page). Measure the 100 mm rulers and 50 × 50 mm square physically with a ruler.',
    20,
    29,
    { maxWidth: paperWidthMm - 40 }
  );

  // Horizontal 100 mm ruler starting at (25, 50)
  const rx = 25;
  const ry = 50;
  pdf.setDrawColor(15, 23, 42);
  pdf.setLineWidth(0.3);
  pdf.line(rx, ry, rx + 100, ry);
  for (let mm = 0; mm <= 100; mm++) {
    const tickH = mm % 10 === 0 ? 5 : mm % 5 === 0 ? 3.5 : 2;
    pdf.line(rx + mm, ry, rx + mm, ry - tickH);
    if (mm % 10 === 0) {
      pdf.setFontSize(7);
      pdf.text(`${mm}`, rx + mm - 1.5, ry + 4);
    }
  }
  pdf.setFontSize(9);
  pdf.text('100 mm Horizontal Ruler', rx, ry + 11);

  // Vertical 100 mm ruler starting at (25, 75)
  const vx = 25;
  const vy = 75;
  pdf.line(vx, vy, vx, vy + 100);
  for (let mm = 0; mm <= 100; mm++) {
    const tickW = mm % 10 === 0 ? 5 : mm % 5 === 0 ? 3.5 : 2;
    pdf.line(vx, vy + mm, vx - tickW, vy + mm);
    if (mm % 10 === 0) {
      pdf.setFontSize(7);
      pdf.text(`${mm}`, vx + 2.5, vy + mm + 1);
    }
  }
  pdf.setFontSize(9);
  pdf.text('100 mm Vertical Ruler', vx + 10, vy + 52);

  // 50 x 50 mm verification square at (85, 85)
  const sx = 85;
  const sy = 85;
  pdf.setDrawColor(37, 99, 235);
  pdf.setLineWidth(0.4);
  pdf.rect(sx, sy, 50, 50, 'S');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.setTextColor(37, 99, 235);
  pdf.text('50 × 50 mm', sx + 14, sy + 24);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(51, 65, 85);
  pdf.text('Measure both sides physically', sx + 6, sy + 30);

  return pdf;
}

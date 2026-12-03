import JSZip from 'jszip';
import type {
  BorderStyle,
  CuttingLineStyle,
  PlacedPhotoSlot,
  StudioFrameSettings,
} from '../types';
import { validateOutputRasterDimensions } from '../utils/dpiCalculator';
import { injectDpiMetadataBlob } from '../utils/dpiMetadata';
import { loadImageElement } from '../utils/imageProcessor';
import { sanitizeFilename } from '../utils/fileValidator';
import { computeFramedSlotGeometry } from '../utils/studioFrameGeometry';

export interface SheetRasterParams {
  paperWidthMm: number;
  paperHeightMm: number;
  dpi: number;
  pagesRequired: number;
  slots: PlacedPhotoSlot[];
  imageDataByKey: Record<string, string>;
  borderStyle: BorderStyle;
  borderColor: string;
  borderThicknessMm: number;
  cuttingLines: CuttingLineStyle;
  cornerCropMarks: boolean;
  studioFrame?: StudioFrameSettings;
  format: 'jpeg' | 'png';
  jpegQuality?: number;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = sanitizeFilename(filename);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Shares a generated file via the native Web Share API (e.g., WhatsApp, print shop, email)
 * on supported devices, and cleanly falls back to a standard download when unsupported.
 */
export async function shareFileOrDownloadFallback(params: {
  blob: Blob;
  filename: string;
  title?: string;
  text?: string;
}): Promise<'shared' | 'cancelled' | 'downloaded'> {
  const safeName = sanitizeFilename(params.filename);
  const mime = params.blob.type || 'application/octet-stream';
  const file =
    typeof File !== 'undefined' ? new File([params.blob], safeName, { type: mime }) : null;

  if (
    file &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function'
  ) {
    let canShareFiles = false;
    try {
      canShareFiles = navigator.canShare({ files: [file] });
    } catch {
      canShareFiles = false;
    }

    if (canShareFiles) {
      try {
        await navigator.share({
          files: [file],
          title: params.title ?? safeName,
          text: params.text,
        });
        return 'shared';
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return 'cancelled';
        }
        triggerBlobDownload(params.blob, safeName);
        return 'downloaded';
      }
    }
  }

  triggerBlobDownload(params.blob, safeName);
  return 'downloaded';
}

/**
 * Renders a single high-resolution sheet page canvas at exact output DPI.
 */
export async function renderSheetPageToCanvas(params: {
  paperWidthMm: number;
  paperHeightMm: number;
  dpi: number;
  pageIndex: number;
  slots: PlacedPhotoSlot[];
  loadedImages: Record<string, HTMLImageElement>;
  borderStyle: BorderStyle;
  borderColor: string;
  borderThicknessMm: number;
  cuttingLines: CuttingLineStyle;
  cornerCropMarks: boolean;
  studioFrame?: StudioFrameSettings;
}): Promise<HTMLCanvasElement> {
  const {
    paperWidthMm,
    paperHeightMm,
    dpi,
    pageIndex,
    slots,
    loadedImages,
    borderStyle,
    borderColor,
    borderThicknessMm,
    cuttingLines,
    cornerCropMarks,
    studioFrame,
  } = params;

  const check = validateOutputRasterDimensions(paperWidthMm, paperHeightMm, dpi);
  if (!check.valid) {
    throw new Error(check.reason ?? 'Invalid raster dimensions.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = check.widthPx;
  canvas.height = check.heightPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable.');

  const pxPerMmX = check.widthPx / paperWidthMm;
  const pxPerMmY = check.heightPx / paperHeightMm;

  // White page background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, check.widthPx, check.heightPx);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const pageSlots = slots.filter((s) => s.pageIndex === pageIndex);

  for (const s of pageSlots) {
    const key = s.customerId ?? 'default';
    const img = loadedImages[key];
    const geom = computeFramedSlotGeometry(s, studioFrame);

    const outerXPx = geom.outerX * pxPerMmX;
    const outerYPx = geom.outerY * pxPerMmY;
    const outerWPx = geom.outerW * pxPerMmX;
    const outerHPx = geom.outerH * pxPerMmY;

    const xPx = geom.photoX * pxPerMmX;
    const yPx = geom.photoY * pxPerMmY;
    const wPx = geom.photoW * pxPerMmX;
    const hPx = geom.photoH * pxPerMmY;

    if (img) {
      // Aspect-preserving cover draw so face proportions are never stretched
      const srcW = s.rotated ? img.naturalHeight : img.naturalWidth;
      const srcH = s.rotated ? img.naturalWidth : img.naturalHeight;
      const srcRatio = srcW / srcH;
      const destRatio = wPx / hPx;
      let cropW = img.naturalWidth;
      let cropH = img.naturalHeight;
      let cropX = 0;
      let cropY = 0;
      if (Math.abs(srcRatio - destRatio) >= 0.004) {
        if (s.rotated) {
          if (srcRatio > destRatio) {
            cropH = img.naturalHeight * (destRatio / srcRatio);
            cropY = (img.naturalHeight - cropH) / 2;
          } else {
            cropW = img.naturalWidth * (srcRatio / destRatio);
            cropX = (img.naturalWidth - cropW) / 2;
          }
        } else {
          if (srcRatio > destRatio) {
            cropW = img.naturalHeight * destRatio;
            cropX = (img.naturalWidth - cropW) / 2;
          } else {
            cropH = img.naturalWidth / destRatio;
            cropY = (img.naturalHeight - cropH) / 2;
          }
        }
      }

      if (s.rotated) {
        ctx.save();
        ctx.translate(xPx + wPx / 2, yPx + hPx / 2);
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(img, cropX, cropY, cropW, cropH, -hPx / 2, -wPx / 2, hPx, wPx);
        ctx.restore();
      } else {
        ctx.drawImage(img, cropX, cropY, cropW, cropH, xPx, yPx, wPx, hPx);
      }
    }

    if (geom.hasWhiteFrame && geom.jobCodeText) {
      ctx.fillStyle = '#1E293B';
      ctx.font = `bold ${Math.max(11, Math.round(2.1 * pxPerMmY))}px Inter, sans-serif`;
      ctx.fillText(geom.jobCodeText, geom.jobCodeX * pxPerMmX, geom.jobCodeY * pxPerMmY);
    }

    if (studioFrame?.enabled && studioFrame.innerBorderThicknessMm > 0) {
      const strokeW = Math.max(0.75, studioFrame.innerBorderThicknessMm * pxPerMmX);
      ctx.strokeStyle = studioFrame.innerBorderColor;
      ctx.lineWidth = strokeW;
      ctx.setLineDash([]);
      ctx.strokeRect(xPx, yPx, Math.max(1, wPx), Math.max(1, hPx));
    } else if (borderStyle !== 'none' && borderThicknessMm > 0) {
      const strokeW = Math.max(0.75, borderThicknessMm * pxPerMmX);
      ctx.strokeStyle =
        borderStyle === 'black'
          ? '#0F172A'
          : borderStyle === 'grey'
            ? '#94A3B8'
            : borderColor;
      ctx.lineWidth = strokeW;
      ctx.setLineDash([]);
      ctx.strokeRect(
        outerXPx + strokeW / 2,
        outerYPx + strokeW / 2,
        Math.max(1, outerWPx - strokeW),
        Math.max(1, outerHPx - strokeW)
      );
    }

    const outerCut = studioFrame?.outerCutBorder ?? 'none';
    if (outerCut !== 'none') {
      ctx.strokeStyle = studioFrame?.outerCutColor ?? '#64748B';
      ctx.lineWidth = Math.max(0.65, 0.12 * pxPerMmX);
      ctx.setLineDash(
        outerCut === 'dotted'
          ? [0.5 * pxPerMmX, 0.75 * pxPerMmX]
          : outerCut === 'dashed'
            ? [1.6 * pxPerMmX, 1.2 * pxPerMmX]
            : []
      );
      ctx.strokeRect(outerXPx, outerYPx, outerWPx, outerHPx);
      ctx.setLineDash([]);
    }

    if (s.caption) {
      ctx.fillStyle = '#475569';
      ctx.font = `${Math.max(12, Math.round(2.3 * pxPerMmY))}px Inter, sans-serif`;
      ctx.fillText(s.caption.slice(0, 28), outerXPx, outerYPx + outerHPx + 2.6 * pxPerMmY, outerWPx);
    }
  }

  // Cutting lines
  if (cuttingLines !== 'none' && pageSlots.length > 0) {
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = Math.max(1, 0.15 * pxPerMmX);
    ctx.setLineDash(cuttingLines === 'dashed' ? [1.5 * pxPerMmX, 1.5 * pxPerMmX] : []);

    const minY = Math.max(0, (Math.min(...pageSlots.map((s) => s.yMm)) - 4) * pxPerMmY);
    const maxY = Math.min(
      check.heightPx,
      (Math.max(...pageSlots.map((s) => s.yMm + s.heightMm)) + 4) * pxPerMmY
    );
    const minX = Math.max(0, (Math.min(...pageSlots.map((s) => s.xMm)) - 4) * pxPerMmX);
    const maxX = Math.min(
      check.widthPx,
      (Math.max(...pageSlots.map((s) => s.xMm + s.widthMm)) + 4) * pxPerMmX
    );

    const xCoords = new Set<number>();
    const yCoords = new Set<number>();
    for (const s of pageSlots) {
      xCoords.add(s.xMm * pxPerMmX);
      xCoords.add((s.xMm + s.widthMm) * pxPerMmX);
      yCoords.add(s.yMm * pxPerMmY);
      yCoords.add((s.yMm + s.heightMm) * pxPerMmY);
    }

    const tick = 3 * pxPerMmX;
    for (const x of xCoords) {
      ctx.beginPath();
      ctx.moveTo(x, minY);
      ctx.lineTo(x, minY + tick);
      ctx.moveTo(x, maxY - tick);
      ctx.lineTo(x, maxY);
      ctx.stroke();
    }
    for (const y of yCoords) {
      ctx.beginPath();
      ctx.moveTo(minX, y);
      ctx.lineTo(minX + tick, y);
      ctx.moveTo(maxX - tick, y);
      ctx.lineTo(maxX, y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  // Corner crop marks
  if (cornerCropMarks && pageSlots.length > 0) {
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = Math.max(1, 0.18 * pxPerMmX);
    ctx.setLineDash([]);
    const markLen = 1.6 * pxPerMmX;
    const offset = 0.3 * pxPerMmX;

    for (const s of pageSlots) {
      const x0 = s.xMm * pxPerMmX;
      const y0 = s.yMm * pxPerMmY;
      const x1 = (s.xMm + s.widthMm) * pxPerMmX;
      const y1 = (s.yMm + s.heightMm) * pxPerMmY;

      ctx.beginPath();
      ctx.moveTo(x0 - markLen, y0);
      ctx.lineTo(x0 - offset, y0);
      ctx.moveTo(x0, y0 - markLen);
      ctx.lineTo(x0, y0 - offset);

      ctx.moveTo(x1 + offset, y0);
      ctx.lineTo(x1 + markLen, y0);
      ctx.moveTo(x1, y0 - markLen);
      ctx.lineTo(x1, y0 - offset);

      ctx.moveTo(x0 - markLen, y1);
      ctx.lineTo(x0 - offset, y1);
      ctx.moveTo(x0, y1 + offset);
      ctx.lineTo(x0, y1 + markLen);

      ctx.moveTo(x1 + offset, y1);
      ctx.lineTo(x1 + markLen, y1);
      ctx.moveTo(x1, y1 + offset);
      ctx.lineTo(x1, y1 + markLen);
      ctx.stroke();
    }
  }

  return canvas;
}

/**
 * Exports single sheet image or ZIP archive of all pages with exact DPI metadata.
 */
export async function exportSheetImages(params: SheetRasterParams): Promise<{
  blob: Blob;
  isZip: boolean;
  filename: string;
}> {
  const loadedImages: Record<string, HTMLImageElement> = {};
  for (const [k, url] of Object.entries(params.imageDataByKey)) {
    if (url) loadedImages[k] = await loadImageElement(url);
  }

  const mime = params.format === 'jpeg' ? 'image/jpeg' : 'image/png';
  const ext = params.format === 'jpeg' ? 'jpg' : 'png';
  const quality = params.jpegQuality ?? 0.95;

  const renderPageBlob = async (pageIdx: number): Promise<Blob> => {
    const canvas = await renderSheetPageToCanvas({
      ...params,
      pageIndex: pageIdx,
      loadedImages,
    });
    const rawBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, mime, params.format === 'jpeg' ? quality : undefined)
    );
    if (!rawBlob) throw new Error('Failed to encode sheet image.');
    return injectDpiMetadataBlob(rawBlob, params.format, params.dpi);
  };

  if (params.pagesRequired <= 1) {
    const blob = await renderPageBlob(0);
    return {
      blob,
      isZip: false,
      filename: `passport-a4-page-01.${ext}`,
    };
  }

  const zip = new JSZip();
  for (let p = 0; p < params.pagesRequired; p++) {
    const blob = await renderPageBlob(p);
    const num = String(p + 1).padStart(2, '0');
    zip.file(`passport-a4-page-${num}.${ext}`, blob);
  }
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  return {
    blob: zipBlob,
    isZip: true,
    filename: `passport-sheets-${params.pagesRequired}pages-${params.dpi}dpi.zip`,
  };
}

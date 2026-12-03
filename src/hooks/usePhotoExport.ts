import { useCallback, useRef, useState } from 'react';
import type { LayoutEngineResult, PrintSheetSettings } from '../types';
import {
  buildCalibrationPdfDocument,
  buildSheetPdfDocument,
} from '../services/pdfGenerator';
import {
  exportSheetImages,
  shareFileOrDownloadFallback,
  triggerBlobDownload,
} from '../services/imageExporter';
import { injectDpiMetadataBlob } from '../utils/dpiMetadata';
import { mmToPixels } from '../utils/dpiCalculator';
import { loadImageElement } from '../utils/imageProcessor';

export function usePhotoExport() {
  const [isExporting, setIsExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const activeJobRef = useRef(false);

  const runJob = useCallback(async (fn: () => Promise<void>) => {
    if (activeJobRef.current) return;
    activeJobRef.current = true;
    setIsExporting(true);
    setExportError(null);
    setExportStatus('Preparing export…');
    try {
      await fn();
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export failed.');
      setExportStatus(null);
    } finally {
      activeJobRef.current = false;
      setIsExporting(false);
    }
  }, []);

  const downloadSheetPdf = useCallback(
    (params: {
      layout: LayoutEngineResult;
      settings: PrintSheetSettings;
      processedDataUrl: string;
      imageDataByKey?: Record<string, string>;
      paperId: string;
    }) =>
      runJob(async () => {
        const { layout, settings, processedDataUrl, imageDataByKey, paperId } = params;
        if (!layout.valid) throw new Error(layout.error ?? 'Invalid sheet layout.');

        const pdf = await buildSheetPdfDocument({
          paperWidthMm: layout.paperWidthMm,
          paperHeightMm: layout.paperHeightMm,
          pagesRequired: layout.pagesRequired,
          slots: layout.slots,
          imageDataByKey: imageDataByKey ?? { default: processedDataUrl },
          borderStyle: settings.borderStyle,
          borderColor: settings.borderColor,
          borderThicknessMm: settings.borderThicknessMm,
          cuttingLines: settings.cuttingLines,
          cornerCropMarks: settings.cornerCropMarks,
          studioFrame: settings.studioFrame,
        });

        const filename = `passport-${paperId}-${layout.totalCopies}copies-${settings.dpi}dpi.pdf`;
        pdf.save(filename);
        setExportStatus(
          `Downloaded ${filename} (${layout.pagesRequired} page${layout.pagesRequired > 1 ? 's' : ''}, ${layout.totalCopies} photos).`
        );
      }),
    [runJob]
  );

  const downloadSheetImages = useCallback(
    (params: {
      layout: LayoutEngineResult;
      settings: PrintSheetSettings;
      processedDataUrl: string;
      imageDataByKey?: Record<string, string>;
      format: 'jpeg' | 'png';
      jpegQuality?: number;
    }) =>
      runJob(async () => {
        const {
          layout,
          settings,
          processedDataUrl,
          imageDataByKey,
          format,
          jpegQuality = 0.95,
        } = params;
        if (!layout.valid) throw new Error(layout.error ?? 'Invalid sheet layout.');

        const result = await exportSheetImages({
          paperWidthMm: layout.paperWidthMm,
          paperHeightMm: layout.paperHeightMm,
          dpi: settings.dpi,
          pagesRequired: layout.pagesRequired,
          slots: layout.slots,
          imageDataByKey: imageDataByKey ?? { default: processedDataUrl },
          borderStyle: settings.borderStyle,
          borderColor: settings.borderColor,
          borderThicknessMm: settings.borderThicknessMm,
          cuttingLines: settings.cuttingLines,
          cornerCropMarks: settings.cornerCropMarks,
          studioFrame: settings.studioFrame,
          format,
          jpegQuality,
        });

        triggerBlobDownload(result.blob, result.filename);
        setExportStatus(`Downloaded ${result.filename} at ${settings.dpi} DPI.`);
      }),
    [runJob]
  );

  const downloadSinglePhoto = useCallback(
    (params: {
      processedDataUrl: string;
      photoWidthMm: number;
      photoHeightMm: number;
      dpi: number;
      format: 'jpeg' | 'png';
      nativeResolution?: boolean;
      jpegQuality?: number;
    }) =>
      runJob(async () => {
        const {
          processedDataUrl,
          photoWidthMm,
          photoHeightMm,
          dpi,
          format,
          nativeResolution = false,
          jpegQuality = 0.98,
        } = params;
        const img = await loadImageElement(processedDataUrl);
        const wPx = nativeResolution ? img.naturalWidth : mmToPixels(photoWidthMm, dpi);
        const hPx = nativeResolution ? img.naturalHeight : mmToPixels(photoHeightMm, dpi);

        const canvas = document.createElement('canvas');
        canvas.width = wPx;
        canvas.height = hPx;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas context unavailable.');

        if (format === 'jpeg') {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, wPx, hPx);
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, wPx, hPx);

        const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
        const raw = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, mime, format === 'jpeg' ? jpegQuality : undefined)
        );
        if (!raw) throw new Error('Image encoding failed.');

        const tagged = await injectDpiMetadataBlob(raw, format, dpi);
        const ext = format === 'jpeg' ? 'jpg' : 'png';
        const suffix = nativeResolution ? '-fullres' : '';
        const filename = `passport-photo-${photoWidthMm}x${photoHeightMm}mm${suffix}.${ext}`;
        triggerBlobDownload(tagged, filename);
        setExportStatus(`Downloaded ${filename} (${wPx} × ${hPx} px, ${dpi} DPI).`);
      }),
    [runJob]
  );

  const downloadCalibrationPdf = useCallback(
    (paperWidthMm = 210, paperHeightMm = 297) =>
      runJob(async () => {
        const pdf = buildCalibrationPdfDocument(paperWidthMm, paperHeightMm);
        pdf.save('passport-printer-calibration-100mm.pdf');
        setExportStatus('Downloaded printer calibration test sheet (100 mm rulers + 50 × 50 mm square).');
      }),
    [runJob]
  );

  const shareSheetPdf = useCallback(
    (params: {
      layout: LayoutEngineResult;
      settings: PrintSheetSettings;
      processedDataUrl: string;
      imageDataByKey?: Record<string, string>;
      paperId: string;
    }) =>
      runJob(async () => {
        const { layout, settings, processedDataUrl, imageDataByKey, paperId } = params;
        if (!layout.valid) throw new Error(layout.error ?? 'Invalid sheet layout.');

        const pdf = await buildSheetPdfDocument({
          paperWidthMm: layout.paperWidthMm,
          paperHeightMm: layout.paperHeightMm,
          pagesRequired: layout.pagesRequired,
          slots: layout.slots,
          imageDataByKey: imageDataByKey ?? { default: processedDataUrl },
          borderStyle: settings.borderStyle,
          borderColor: settings.borderColor,
          borderThicknessMm: settings.borderThicknessMm,
          cuttingLines: settings.cuttingLines,
          cornerCropMarks: settings.cornerCropMarks,
          studioFrame: settings.studioFrame,
        });

        const filename = `passport-${paperId}-${layout.totalCopies}copies-${settings.dpi}dpi.pdf`;
        const rawBlob = pdf.output('blob');
        const pdfBlob =
          rawBlob.type === 'application/pdf'
            ? rawBlob
            : new Blob([rawBlob], { type: 'application/pdf' });

        const outcome = await shareFileOrDownloadFallback({
          blob: pdfBlob,
          filename,
          title: `Passport Photo Print Sheet (${layout.totalCopies} copies)`,
          text: `${layout.paperWidthMm}×${layout.paperHeightMm} mm print sheet (${settings.dpi} DPI). Print at 100% / Actual Size.`,
        });

        if (outcome === 'shared') {
          setExportStatus(`Shared ${filename}.`);
        } else if (outcome === 'cancelled') {
          setExportStatus('Share cancelled.');
        } else {
          setExportStatus(
            `Browser share unavailable — downloaded ${filename} so you can send it in WhatsApp or email.`
          );
        }
      }),
    [runJob]
  );

  const shareSheetImage = useCallback(
    (params: {
      layout: LayoutEngineResult;
      settings: PrintSheetSettings;
      processedDataUrl: string;
      imageDataByKey?: Record<string, string>;
      format: 'jpeg' | 'png';
      jpegQuality?: number;
    }) =>
      runJob(async () => {
        const {
          layout,
          settings,
          processedDataUrl,
          imageDataByKey,
          format,
          jpegQuality = 0.95,
        } = params;
        if (!layout.valid) throw new Error(layout.error ?? 'Invalid sheet layout.');

        const result = await exportSheetImages({
          paperWidthMm: layout.paperWidthMm,
          paperHeightMm: layout.paperHeightMm,
          dpi: settings.dpi,
          pagesRequired: layout.pagesRequired,
          slots: layout.slots,
          imageDataByKey: imageDataByKey ?? { default: processedDataUrl },
          borderStyle: settings.borderStyle,
          borderColor: settings.borderColor,
          borderThicknessMm: settings.borderThicknessMm,
          cuttingLines: settings.cuttingLines,
          cornerCropMarks: settings.cornerCropMarks,
          studioFrame: settings.studioFrame,
          format,
          jpegQuality,
        });

        const outcome = await shareFileOrDownloadFallback({
          blob: result.blob,
          filename: result.filename,
          title: `Passport Photo Sheet (${settings.dpi} DPI)`,
          text: `${layout.totalCopies} passport photos on ${layout.paperWidthMm}×${layout.paperHeightMm} mm sheet.`,
        });

        if (outcome === 'shared') {
          setExportStatus(`Shared ${result.filename}.`);
        } else if (outcome === 'cancelled') {
          setExportStatus('Share cancelled.');
        } else {
          setExportStatus(
            `Browser share unavailable — downloaded ${result.filename} so you can attach it anywhere.`
          );
        }
      }),
    [runJob]
  );

  return {
    isExporting,
    exportStatus,
    exportError,
    clearExportMessages: () => {
      setExportStatus(null);
      setExportError(null);
    },
    downloadSheetPdf,
    downloadSheetImages,
    downloadSinglePhoto,
    downloadCalibrationPdf,
    shareSheetPdf,
    shareSheetImage,
  };
}

import React from 'react';
import { Download, FileImage, FileText, Share2, X } from 'lucide-react';
import type { LayoutEngineResult, PrintSheetSettings } from '../types';
import { mmToPixels } from '../utils/dpiCalculator';

interface ExportDialogProps {
  dialogRef: React.RefObject<HTMLDialogElement | null>;
  layout: LayoutEngineResult;
  settings: PrintSheetSettings;
  hasPhoto: boolean;
  croppedPixels?: { w: number; h: number };
  isExporting: boolean;
  exportStatus: string | null;
  exportError: string | null;
  onDownloadPdf: () => void;
  onSharePdf?: () => void;
  onDownloadSheetImage: (format: 'jpeg' | 'png', jpegQuality?: number) => void;
  onShareSheetImage?: (format: 'jpeg' | 'png', jpegQuality?: number) => void;
  onDownloadSinglePhoto: (format: 'jpeg' | 'png', nativeResolution?: boolean) => void;
}

export const ExportDialog: React.FC<ExportDialogProps> = ({
  dialogRef,
  layout,
  settings,
  hasPhoto,
  croppedPixels,
  isExporting,
  exportStatus,
  exportError,
  onDownloadPdf,
  onSharePdf,
  onDownloadSheetImage,
  onShareSheetImage,
  onDownloadSinglePhoto,
}) => {
  const sheetWpx = mmToPixels(layout.paperWidthMm, settings.dpi);
  const sheetHpx = mmToPixels(layout.paperHeightMm, settings.dpi);
  const singleWpx = mmToPixels(layout.photoWidthMm, settings.dpi);
  const singleHpx = mmToPixels(layout.photoHeightMm, settings.dpi);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="export-dialog-title"
      className="m-auto w-full max-w-lg rounded-2xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 p-0 text-[#0F172A] dark:text-slate-100 shadow-xl backdrop:bg-slate-900/60"
    >
      <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-slate-800 px-5 py-3.5">
        <h1 id="export-dialog-title" className="text-base font-bold">
          Export Print Sheet & Single Photo
        </h1>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close export dialog"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-3 p-5 text-xs">
        {!hasPhoto && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
            Upload and crop a photograph first before exporting.
          </div>
        )}

        {/* Primary PDF */}
        <div className="rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-950/30 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-[#0F172A] dark:text-slate-100">
                Print-Ready Exact-Size PDF (Recommended)
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                {layout.paperWidthMm} × {layout.paperHeightMm} mm · {layout.pagesRequired} page{layout.pagesRequired > 1 ? 's' : ''} · {layout.totalCopies} photos · Lossless PNG image + Vector marks
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!hasPhoto || !layout.valid || isExporting}
                onClick={onDownloadPdf}
                autoFocus
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                Download PDF
              </button>
              {onSharePdf && (
                <button
                  type="button"
                  disabled={!hasPhoto || !layout.valid || isExporting}
                  onClick={onSharePdf}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 disabled:opacity-50"
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Share PDF
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Full-sheet JPG / PNG */}
        <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-700 p-3.5 space-y-2">
          <p className="font-semibold text-[#0F172A] dark:text-slate-100">
            Full-Sheet Image ({sheetWpx} × {sheetHpx} px @ {settings.dpi} DPI)
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">
            Includes embedded physical DPI metadata ({settings.dpi} DPI). Multi-page jobs download as a ZIP archive.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={!hasPhoto || !layout.valid || isExporting}
              onClick={() => onDownloadSheetImage('png')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#16A34A]/40 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-1.5 text-xs font-semibold text-[#16A34A] hover:bg-emerald-100/70 disabled:opacity-50"
            >
              <FileImage className="h-3.5 w-3.5" aria-hidden="true" />
              Sheet PNG (Lossless)
            </button>
            <button
              type="button"
              disabled={!hasPhoto || !layout.valid || isExporting}
              onClick={() => onDownloadSheetImage('jpeg', 0.95)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
            >
              <FileImage className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
              Sheet JPG (95%)
            </button>
            <button
              type="button"
              disabled={!hasPhoto || !layout.valid || isExporting}
              onClick={() => onDownloadSheetImage('jpeg', 0.99)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
            >
              <FileImage className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
              Sheet JPG (Max 99%)
            </button>
            {onShareSheetImage && (
              <button
                type="button"
                disabled={!hasPhoto || !layout.valid || isExporting}
                onClick={() => onShareSheetImage('png')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 disabled:opacity-50"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                Share Sheet PNG
              </button>
            )}
          </div>
        </div>

        {/* Single Photo */}
        <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-700 p-3.5 space-y-2">
          <p className="font-semibold text-[#0F172A] dark:text-slate-100">
            Single Cropped Photo ({singleWpx} × {singleHpx} px @ {settings.dpi} DPI
            {croppedPixels && croppedPixels.w > 0
              ? ` · Native crop ${croppedPixels.w} × ${croppedPixels.h} px`
              : ''}
            )
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!hasPhoto || isExporting}
              onClick={() => onDownloadSinglePhoto('png', true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#16A34A]/40 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-1.5 text-xs font-semibold text-[#16A34A] hover:bg-emerald-100/70 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Full Native Lossless PNG
            </button>
            <button
              type="button"
              disabled={!hasPhoto || isExporting}
              onClick={() => onDownloadSinglePhoto('png', false)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Single PNG ({settings.dpi} DPI)
            </button>
            <button
              type="button"
              disabled={!hasPhoto || isExporting}
              onClick={() => onDownloadSinglePhoto('jpeg', false)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Single JPG (98%)
            </button>
          </div>
        </div>

        <div aria-live="polite" className="min-h-[20px]">
          {isExporting && (
            <p className="text-xs font-medium text-[#2563EB]">Exporting… please wait.</p>
          )}
          {exportStatus && !isExporting && (
            <p className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs font-medium text-[#16A34A]">
              {exportStatus}
            </p>
          )}
          {exportError && (
            <p role="alert" className="rounded-lg bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs font-medium text-[#DC2626]">
              {exportError}
            </p>
          )}
        </div>
      </div>
    </dialog>
  );
};

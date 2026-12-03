import React, { useState } from 'react';
import { Printer, X } from 'lucide-react';
import type { CalibrationPreference, LayoutEngineResult } from '../types';

interface PrintDialogProps {
  dialogRef: React.RefObject<HTMLDialogElement | null>;
  layout: LayoutEngineResult;
  hasPhoto: boolean;
  instructions: string[];
  calibration: CalibrationPreference;
  onApplyCalibrationChange: (enabled: boolean) => void;
  onTriggerPrint: () => Promise<void>;
  onDownloadPdfInstead: () => void;
}

export const PrintDialog: React.FC<PrintDialogProps> = ({
  dialogRef,
  layout,
  hasPhoto,
  instructions,
  calibration,
  onApplyCalibrationChange,
  onTriggerPrint,
  onDownloadPdfInstead,
}) => {
  const [isPreparing, setIsPreparing] = useState(false);

  const handlePrint = async () => {
    setIsPreparing(true);
    try {
      await onTriggerPrint();
    } finally {
      setIsPreparing(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="print-dialog-title"
      className="m-auto w-full max-w-lg rounded-2xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 p-0 text-[#0F172A] dark:text-slate-100 shadow-xl backdrop:bg-slate-900/60"
    >
      <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-slate-800 px-5 py-3.5">
        <h1 id="print-dialog-title" className="text-base font-bold">
          Direct Print Checklist ({layout.paperWidthMm} × {layout.paperHeightMm} mm)
        </h1>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close print dialog"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-3.5 p-5 text-xs">
        <div className="rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/70 dark:bg-blue-950/30 p-3.5">
          <p className="font-semibold text-[#0F172A] dark:text-slate-100">
            Follow these 6 steps in your browser print dialog:
          </p>
          <ol className="mt-2 list-decimal space-y-1 pl-4 text-slate-700 dark:text-slate-300">
            {instructions.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </div>

        <p className="text-[11px] text-slate-600 dark:text-slate-400">
          Note: Browsers and printer drivers can override paper dimensions, scaling, and non-printable margins. If browser printing scales inconsistently, download and print the{' '}
          <button
            type="button"
            onClick={() => {
              dialogRef.current?.close();
              onDownloadPdfInstead();
            }}
            className="font-semibold text-[#2563EB] underline"
          >
            exact-size PDF
          </button>{' '}
          from a desktop PDF viewer set to <strong>Actual Size</strong>.
        </p>

        {(calibration.scaleX !== 1 || calibration.scaleY !== 1) && (
          <label className="flex items-start gap-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 p-3">
            <input
              type="checkbox"
              checked={calibration.enabled}
              onChange={(e) => onApplyCalibrationChange(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-[#2563EB]"
            />
            <span>
              Apply saved printer calibration ({calibration.printerLabel}: X ×{' '}
              {calibration.scaleX.toFixed(4)}, Y × {calibration.scaleY.toFixed(4)}) to direct browser print
            </span>
          </label>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 px-3.5 py-2 text-xs font-medium"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!hasPhoto || !layout.valid || isPreparing}
            autoFocus
            onClick={() => void handlePrint()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            {isPreparing ? 'Preparing Images…' : 'Open Print Dialog'}
          </button>
        </div>
      </div>
    </dialog>
  );
};

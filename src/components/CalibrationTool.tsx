import React, { useState } from 'react';
import { Ruler, X } from 'lucide-react';
import type { CalibrationPreference } from '../types';

interface CalibrationToolProps {
  dialogRef: React.RefObject<HTMLDialogElement | null>;
  calibration: CalibrationPreference;
  onSaveCalibration: (next: CalibrationPreference) => void;
  onDownloadCalibrationPdf: () => void;
}

export const CalibrationTool: React.FC<CalibrationToolProps> = ({
  dialogRef,
  calibration,
  onSaveCalibration,
  onDownloadCalibrationPdf,
}) => {
  const [measuredW, setMeasuredW] = useState(calibration.measuredWidthMm);
  const [measuredH, setMeasuredH] = useState(calibration.measuredHeightMm);
  const [printerLabel, setPrinterLabel] = useState(calibration.printerLabel);
  const [enabled, setEnabled] = useState(calibration.enabled);
  const [savedBanner, setSavedBanner] = useState(false);

  const computedScaleX =
    measuredW > 50 && measuredW < 150 ? Number((100 / measuredW).toFixed(5)) : 1;
  const computedScaleY =
    measuredH > 50 && measuredH < 150 ? Number((100 / measuredH).toFixed(5)) : 1;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCalibration({
      enabled,
      scaleX: computedScaleX,
      scaleY: computedScaleY,
      measuredWidthMm: measuredW,
      measuredHeightMm: measuredH,
      printerLabel: printerLabel.trim() || 'Default Printer',
    });
    setSavedBanner(true);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="cal-dialog-title"
      className="m-auto w-full max-w-lg rounded-2xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 p-0 text-[#0F172A] dark:text-slate-100 shadow-xl backdrop:bg-slate-900/60"
    >
      <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-slate-800 px-5 py-3.5">
        <h1 id="cal-dialog-title" className="text-base font-bold">
          Printer Calibration Tool (100 mm Rulers)
        </h1>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close calibration dialog"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSave} className="space-y-4 p-5 text-xs">
        <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3.5 space-y-2">
          <p className="font-semibold">Step 1: Print Calibration Test Sheet</p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">
            Contains 100 mm horizontal and vertical rulers plus a 50 × 50 mm verification square. Print at <strong>Actual Size (100%)</strong> and measure physically with a ruler.
          </p>
          <button
            type="button"
            onClick={onDownloadCalibrationPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
            Download 100 mm Calibration PDF
          </button>
        </div>

        <div className="space-y-2">
          <p className="font-semibold">Step 2: Optional Explicit Printer Scale Compensation</p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">
            First try fixing printer driver scaling (disable Fit to Page / Borderless Enlargement). If your driver still scales consistently, enter your physical measurements of the 100 mm rulers below. This never silently alters normal PDF exports.
          </p>

          <div className="grid grid-cols-3 gap-2 pt-1">
            <div>
              <label htmlFor="cal-printer" className="block text-[10px] text-slate-500">
                Printer Name
              </label>
              <input
                id="cal-printer"
                type="text"
                value={printerLabel}
                onChange={(e) => {
                  setPrinterLabel(e.target.value);
                  setSavedBanner(false);
                }}
                className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs"
              />
            </div>
            <div>
              <label htmlFor="cal-w" className="block text-[10px] text-slate-500">
                Measured 100 mm Horiz.
              </label>
              <input
                id="cal-w"
                type="number"
                step={0.2}
                min={80}
                max={120}
                value={measuredW}
                onChange={(e) => {
                  setMeasuredW(Number(e.target.value) || 100);
                  setSavedBanner(false);
                }}
                className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs"
              />
            </div>
            <div>
              <label htmlFor="cal-h" className="block text-[10px] text-slate-500">
                Measured 100 mm Vert.
              </label>
              <input
                id="cal-h"
                type="number"
                step={0.2}
                min={80}
                max={120}
                value={measuredH}
                onChange={(e) => {
                  setMeasuredH(Number(e.target.value) || 100);
                  setSavedBanner(false);
                }}
                className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs"
              />
            </div>
          </div>

          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
            Computed compensation factors: X = {computedScaleX.toFixed(4)} · Y ={' '}
            {computedScaleY.toFixed(4)}
          </p>

          <label className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => {
                setEnabled(e.target.checked);
                setSavedBanner(false);
              }}
              className="h-4 w-4 rounded accent-[#2563EB]"
            />
            Enable explicit compensation for direct browser printing
          </label>
        </div>

        {savedBanner && (
          <p className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs font-medium text-[#16A34A]">
            Calibration preference saved.
          </p>
        )}

        <div className="flex justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setMeasuredW(100);
              setMeasuredH(100);
              setEnabled(false);
              onSaveCalibration({
                enabled: false,
                scaleX: 1,
                scaleY: 1,
                measuredWidthMm: 100,
                measuredHeightMm: 100,
                printerLabel: 'Default Printer',
              });
              setSavedBanner(true);
            }}
            className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 px-3 py-1.5 text-xs font-medium"
          >
            Reset 1:1
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 px-3 py-1.5 text-xs font-medium"
            >
              Close
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#2563EB] px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Save Calibration
            </button>
          </div>
        </div>
      </form>
    </dialog>
  );
};

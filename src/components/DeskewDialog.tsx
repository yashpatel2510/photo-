import React, { useRef, useState } from 'react';
import { ScanLine, X } from 'lucide-react';
import { applyPaperWhitenToImageData } from '../utils/imageEffects';
import { loadImageElement } from '../utils/imageProcessor';
import { type QuadCorners, warpPerspectiveCanvas } from '../utils/perspectiveWarp';

interface DeskewDialogProps {
  dialogRef: React.RefObject<HTMLDialogElement | null>;
  imageUrl: string | null;
  onApplyDeskewedFile: (file: File) => Promise<void>;
}

const DEFAULT_CORNERS: QuadCorners = [
  { x: 0.12, y: 0.12 },
  { x: 0.88, y: 0.12 },
  { x: 0.88, y: 0.88 },
  { x: 0.12, y: 0.88 },
];

const CORNER_LABELS = ['Top-Left', 'Top-Right', 'Bottom-Right', 'Bottom-Left'] as const;

export const DeskewDialog: React.FC<DeskewDialogProps> = ({
  dialogRef,
  imageUrl,
  onApplyDeskewedFile,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [corners, setCorners] = useState<QuadCorners>(DEFAULT_CORNERS);
  const [activeCorner, setActiveCorner] = useState<number | null>(null);
  const [whitenIndoorCast, setWhitenIndoorCast] = useState(true);
  const [isWarping, setIsWarping] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const updateCornerFromPointer = (e: React.PointerEvent, index: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0.01, Math.min(0.99, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0.01, Math.min(0.99, (e.clientY - rect.top) / rect.height));
    setCorners((prev) => {
      const next = [...prev] as QuadCorners;
      next[index] = { x: Number(x.toFixed(4)), y: Number(y.toFixed(4)) };
      return next;
    });
  };

  const applyFlatten = async () => {
    if (!imageUrl) return;
    setIsWarping(true);
    setErrorMsg(null);
    try {
      const img = await loadImageElement(imageUrl);
      const srcCanvas = document.createElement('canvas');
      srcCanvas.width = img.naturalWidth;
      srcCanvas.height = img.naturalHeight;
      const ctx = srcCanvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable.');
      ctx.drawImage(img, 0, 0);

      const warped = warpPerspectiveCanvas(srcCanvas, corners);
      if (whitenIndoorCast) {
        const wCtx = warped.getContext('2d');
        if (wCtx) {
          const imgData = wCtx.getImageData(0, 0, warped.width, warped.height);
          applyPaperWhitenToImageData(imgData);
          wCtx.putImageData(imgData, 0, 0);
        }
      }
      const blob = await new Promise<Blob | null>((resolve) =>
        warped.toBlob(resolve, 'image/png')
      );
      if (!blob) throw new Error('Failed to encode straightened photo.');

      const file = new File([blob], `deskewed-photo-${Date.now()}.png`, {
        type: 'image/png',
      });
      await onApplyDeskewedFile(file);
      dialogRef.current?.close();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Perspective flatten failed.');
    } finally {
      setIsWarping(false);
    }
  };

  const polygonPoints = corners
    .map((c) => `${c.x * 100},${c.y * 100}`)
    .join(' ');

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="deskew-title"
      className="m-auto w-full max-w-2xl rounded-2xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 p-0 text-[#0F172A] dark:text-slate-100 shadow-xl backdrop:bg-slate-900/60"
    >
      <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-slate-800 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <ScanLine className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
          <h1 id="deskew-title" className="text-base font-bold">
            Scan &amp; Deskew Printed Photo (4-Corner Flatten)
          </h1>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close deskew dialog"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-3 p-5 text-xs">
        <p className="text-slate-600 dark:text-slate-400">
          Drag the 4 corner handles onto the edges of a photographed printed card to straighten perspective distortion locally in your browser.
        </p>

        {imageUrl && (
          <div
            ref={containerRef}
            onPointerMove={(e) => {
              if (activeCorner !== null) updateCornerFromPointer(e, activeCorner);
            }}
            onPointerUp={() => setActiveCorner(null)}
            onPointerLeave={() => setActiveCorner(null)}
            className="relative mx-auto w-fit max-w-full overflow-hidden rounded-xl border border-slate-300 bg-slate-950 select-none touch-none"
          >
            <img
              src={imageUrl}
              alt="Source photo for 4-corner deskew"
              className="block max-h-[360px] w-auto object-contain"
              draggable={false}
            />

            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <polygon
                points={polygonPoints}
                fill="rgba(37,99,235,0.14)"
                stroke="#2563EB"
                strokeWidth="0.6"
              />
            </svg>

            {corners.map((c, idx) => (
              <button
                key={CORNER_LABELS[idx]}
                type="button"
                aria-label={`${CORNER_LABELS[idx]} corner handle`}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setActiveCorner(idx);
                }}
                style={{
                  left: `${c.x * 100}%`,
                  top: `${c.y * 100}%`,
                }}
                className="absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-2 border-white bg-[#2563EB] shadow-md active:cursor-grabbing"
              />
            ))}
          </div>
        )}

        {/* Accessible numeric inputs */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {corners.map((c, idx) => (
            <div
              key={CORNER_LABELS[idx]}
              className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 p-2"
            >
              <p className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                {CORNER_LABELS[idx]} (%)
              </p>
              <div className="mt-1 grid grid-cols-2 gap-1">
                <input
                  type="number"
                  aria-label={`${CORNER_LABELS[idx]} X percentage`}
                  min={0}
                  max={100}
                  value={Math.round(c.x * 100)}
                  onChange={(e) => {
                    const x = Math.max(0, Math.min(1, (Number(e.target.value) || 0) / 100));
                    setCorners((prev) => {
                      const next = [...prev] as QuadCorners;
                      next[idx] = { ...next[idx], x };
                      return next;
                    });
                  }}
                  className="w-full rounded border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-1 py-0.5 text-[11px]"
                />
                <input
                  type="number"
                  aria-label={`${CORNER_LABELS[idx]} Y percentage`}
                  min={0}
                  max={100}
                  value={Math.round(c.y * 100)}
                  onChange={(e) => {
                    const y = Math.max(0, Math.min(1, (Number(e.target.value) || 0) / 100));
                    setCorners((prev) => {
                      const next = [...prev] as QuadCorners;
                      next[idx] = { ...next[idx], y };
                      return next;
                    });
                  }}
                  className="w-full rounded border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-1 py-0.5 text-[11px]"
                />
              </div>
            </div>
          ))}
        </div>

        <label className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 px-3 py-2 text-xs font-medium">
          <input
            type="checkbox"
            checked={whitenIndoorCast}
            onChange={(e) => setWhitenIndoorCast(e.target.checked)}
            className="h-4 w-4 rounded accent-[#2563EB]"
          />
          Auto-Whiten Paper &amp; Remove Warm Indoor Lighting Tint
        </label>

        {errorMsg && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-[#DC2626]">
            {errorMsg}
          </p>
        )}

        <div className="flex justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => setCorners(DEFAULT_CORNERS)}
            className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 px-3 py-1.5 font-medium"
          >
            Reset Corners
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 px-3 py-1.5 font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!imageUrl || isWarping}
              onClick={() => void applyFlatten()}
              className="rounded-lg bg-[#2563EB] px-4 py-1.5 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {isWarping ? 'Straightening…' : 'Straighten & Load'}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
};

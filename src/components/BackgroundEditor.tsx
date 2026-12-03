import React, { useEffect, useRef, useState } from 'react';
import { Eraser, Paintbrush, Pipette, RotateCcw } from 'lucide-react';
import type { BackgroundSettings } from '../types';
import { STUDIO_BACKGROUND_PALETTE } from '../services/backgroundRemoval';

interface BackgroundEditorProps {
  background: BackgroundSettings;
  disabled: boolean;
  processedDataUrl: string | null;
  manualMaskCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  onChange: (next: BackgroundSettings) => void;
  onMaskUpdated: () => void;
}

export const BackgroundEditor: React.FC<BackgroundEditorProps> = ({
  background,
  disabled,
  processedDataUrl,
  manualMaskCanvasRef,
  onChange,
  onMaskUpdated,
}) => {
  const [brushMode, setBrushMode] = useState<'none' | 'erase' | 'restore' | 'sample'>('none');
  const [brushSize, setBrushSize] = useState(18);
  const [brushHardness, setBrushHardness] = useState(80);
  const brushCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  useEffect(() => {
    if (!manualMaskCanvasRef.current) {
      const c = document.createElement('canvas');
      c.width = 300;
      c.height = 380;
      manualMaskCanvasRef.current = c;
    }
  }, [manualMaskCanvasRef]);

  const paintAtEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const viewCanvas = brushCanvasRef.current;
    const maskCanvas = manualMaskCanvasRef.current;
    if (!viewCanvas || !maskCanvas || brushMode === 'none') return;

    const rect = viewCanvas.getBoundingClientRect();
    if (brushMode === 'sample') {
      const xNorm = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const yNorm = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      onChange({ ...background, seedPoint: { xNorm, yNorm } });
      return;
    }

    const x = ((e.clientX - rect.left) / rect.width) * maskCanvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * maskCanvas.height;

    const ctx = maskCanvas.getContext('2d');
    if (!ctx) return;

    const radius = (brushSize / rect.width) * maskCanvas.width * 0.5;
    const grad = ctx.createRadialGradient(
      x,
      y,
      radius * (brushHardness / 100),
      x,
      y,
      radius
    );
    const color = brushMode === 'erase' ? 'rgba(255,0,0,1)' : 'rgba(0,255,0,1)';
    const fade = brushMode === 'erase' ? 'rgba(255,0,0,0)' : 'rgba(0,255,0,0)';
    grad.addColorStop(0, color);
    grad.addColorStop(1, fade);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    // Mirror subtle preview stroke on overlay canvas
    const vCtx = viewCanvas.getContext('2d');
    if (vCtx) {
      const vx = ((e.clientX - rect.left) / rect.width) * viewCanvas.width;
      const vy = ((e.clientY - rect.top) / rect.height) * viewCanvas.height;
      vCtx.fillStyle =
        brushMode === 'erase' ? 'rgba(220,38,38,0.35)' : 'rgba(22,163,74,0.35)';
      vCtx.beginPath();
      vCtx.arc(vx, vy, brushSize / 2, 0, Math.PI * 2);
      vCtx.fill();
    }
  };

  if (disabled) {
    return (
      <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200">
        Background replacement is disabled in <strong>Official Document Mode</strong> to prevent invalidating official submissions.
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
          Studio Background Matte (Local)
        </span>
        <button
          type="button"
          onClick={() => {
            if (manualMaskCanvasRef.current) {
              const ctx = manualMaskCanvasRef.current.getContext('2d');
              ctx?.clearRect(
                0,
                0,
                manualMaskCanvasRef.current.width,
                manualMaskCanvasRef.current.height
              );
            }
            onChange({
              mode: 'original',
              colorHex: '#FFFFFF',
              featherPx: 2,
              tolerance: 34,
              seedPoint: null,
            });
            setBrushMode('none');
            onMaskUpdated();
          }}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] hover:underline"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          Restore Original
        </button>
      </div>

      <p className="text-[11px] text-amber-700 dark:text-amber-300">
        Studio tool only: uses local edge-color matte + manual brush refinement. Edits may invalidate official government photos.
      </p>

      {/* Swatches */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Background colour options">
        <button
          type="button"
          onClick={() => onChange({ ...background, mode: 'original' })}
          className={`rounded-lg border px-2 py-1 text-[11px] font-medium ${
            background.mode === 'original'
              ? 'border-[#2563EB] bg-blue-50 text-[#2563EB] dark:bg-blue-950/40'
              : 'border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          Original
        </button>

        {STUDIO_BACKGROUND_PALETTE.map((swatch) => {
          const active =
            background.mode === 'solid' &&
            background.colorHex.toUpperCase() === swatch.hex.toUpperCase();
          return (
            <button
              key={swatch.hex}
              type="button"
              title={swatch.name}
              aria-label={`Background ${swatch.name} ${swatch.hex}`}
              onClick={() =>
                onChange({ ...background, mode: 'solid', colorHex: swatch.hex })
              }
              className={`h-7 w-7 rounded-lg border-2 transition-transform ${
                active
                  ? 'scale-105 border-[#2563EB] ring-2 ring-blue-300'
                  : 'border-slate-300 dark:border-slate-600'
              }`}
              style={{ backgroundColor: swatch.hex }}
            />
          );
        })}

        <label className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-1 text-[11px]">
          <span className="sr-only">Custom HEX color</span>
          <input
            type="color"
            value={background.colorHex}
            aria-label="Custom background colour"
            onChange={(e) =>
              onChange({ ...background, mode: 'solid', colorHex: e.target.value })
            }
            className="h-4 w-5 cursor-pointer border-0 bg-transparent p-0"
          />
          <span className="font-mono text-[10px] text-slate-600 dark:text-slate-300">
            HEX
          </span>
        </label>

        <button
          type="button"
          onClick={() => onChange({ ...background, mode: 'transparent' })}
          className={`rounded-lg border px-2 py-1 text-[11px] font-medium ${
            background.mode === 'transparent'
              ? 'border-[#2563EB] bg-blue-50 text-[#2563EB] dark:bg-blue-950/40'
              : 'border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          Transparent PNG
        </button>
      </div>

      {background.mode !== 'original' && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="bg-tolerance" className="block text-[11px] text-slate-600 dark:text-slate-300">
                Color Tolerance ({background.tolerance})
              </label>
              <input
                id="bg-tolerance"
                type="range"
                min={5}
                max={95}
                value={background.tolerance}
                onChange={(e) =>
                  onChange({ ...background, tolerance: Number(e.target.value) })
                }
                className="min-w-0 w-full accent-[#2563EB]"
              />
            </div>
            <div>
              <label htmlFor="bg-feather" className="block text-[11px] text-slate-600 dark:text-slate-300">
                Edge Feather ({background.featherPx} px)
              </label>
              <input
                id="bg-feather"
                type="range"
                min={0}
                max={6}
                value={background.featherPx}
                onChange={(e) =>
                  onChange({ ...background, featherPx: Number(e.target.value) })
                }
                className="min-w-0 w-full accent-[#2563EB]"
              />
            </div>
          </div>

          {/* Erase / Restore manual brush */}
          <div className="space-y-2 border-t border-[#E2E8F0] dark:border-slate-700 pt-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setBrushMode(brushMode === 'erase' ? 'none' : 'erase')}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                  brushMode === 'erase'
                    ? 'border-[#DC2626] bg-red-50 text-[#DC2626]'
                    : 'border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Eraser className="h-3 w-3" aria-hidden="true" />
                Erase Bg Brush
              </button>
              <button
                type="button"
                onClick={() => setBrushMode(brushMode === 'restore' ? 'none' : 'restore')}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                  brushMode === 'restore'
                    ? 'border-[#16A34A] bg-emerald-50 text-[#16A34A]'
                    : 'border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Paintbrush className="h-3 w-3" aria-hidden="true" />
                Restore Brush
              </button>
              <button
                type="button"
                onClick={() => setBrushMode(brushMode === 'sample' ? 'none' : 'sample')}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                  brushMode === 'sample'
                    ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]'
                    : 'border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Pipette className="h-3 w-3" aria-hidden="true" />
                Pick Bg Spot
              </button>
            </div>

            {brushMode !== 'none' && processedDataUrl && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="brush-size" className="block text-[10px] text-slate-500">
                      Brush Size ({brushSize} px)
                    </label>
                    <input
                      id="brush-size"
                      type="range"
                      min={6}
                      max={48}
                      value={brushSize}
                      onChange={(e) => setBrushSize(Number(e.target.value))}
                      className="min-w-0 w-full accent-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label htmlFor="brush-hard" className="block text-[10px] text-slate-500">
                      Hardness ({brushHardness}%)
                    </label>
                    <input
                      id="brush-hard"
                      type="range"
                      min={10}
                      max={100}
                      value={brushHardness}
                      onChange={(e) => setBrushHardness(Number(e.target.value))}
                      className="min-w-0 w-full accent-[#2563EB]"
                    />
                  </div>
                </div>

                <div className="relative mx-auto w-44 overflow-hidden rounded-lg border border-slate-300 bg-[repeating-conic-gradient(#e2e8f0_0%_25%,#ffffff_0%_50%)] bg-[length:12px_12px]">
                  <img
                    src={processedDataUrl}
                    alt="Brush refinement preview"
                    className="block w-full select-none"
                    draggable={false}
                  />
                  <canvas
                    ref={brushCanvasRef}
                    width={176}
                    height={224}
                    onPointerDown={(e) => {
                      isDrawingRef.current = true;
                      paintAtEvent(e);
                    }}
                    onPointerMove={(e) => {
                      if (isDrawingRef.current) paintAtEvent(e);
                    }}
                    onPointerUp={() => {
                      if (isDrawingRef.current) {
                        isDrawingRef.current = false;
                        const vCtx = brushCanvasRef.current?.getContext('2d');
                        if (vCtx && brushCanvasRef.current) {
                          vCtx.clearRect(
                            0,
                            0,
                            brushCanvasRef.current.width,
                            brushCanvasRef.current.height
                          );
                        }
                        onMaskUpdated();
                      }
                    }}
                    onPointerLeave={() => {
                      if (isDrawingRef.current) {
                        isDrawingRef.current = false;
                        onMaskUpdated();
                      }
                    }}
                    className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
                  />
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react';
import type {
  LayoutEngineResult,
  PlacedPhotoSlot,
  PrintSheetSettings,
} from '../types';
import { computeFramedSlotGeometry } from '../utils/studioFrameGeometry';

interface A4PreviewProps {
  layout: LayoutEngineResult;
  settings: PrintSheetSettings;
  activePage: number;
  onPageChange: (page: number) => void;
  /** Map of key ('default' or customerId) -> dataUrl */
  imageDataByKey: Record<string, string | null>;
  emptySlotsNote: string;
  photosPerPageLabel: string;
  overlappingSlotIds?: Set<string>;
  selectedSlotId?: string | null;
  onSelectSlot?: (slotId: string) => void;
  onSlotMoveMm?: (slotId: string, nextXMm: number, nextYMm: number) => void;
  onSkipFirstSlotsChange?: (nextSkipCount: number) => void;
}

type ZoomMode = number | 'fit-page' | 'fit-width';

const ZOOM_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'fit-page', label: 'Fit Page' },
  { value: 'fit-width', label: 'Fit Width' },
  { value: '0.25', label: '25%' },
  { value: '0.5', label: '50%' },
  { value: '0.75', label: '75%' },
  { value: '1', label: '100%' },
  { value: '1.25', label: '125%' },
  { value: '1.5', label: '150%' },
  { value: '2', label: '200%' },
];

export const A4Preview: React.FC<A4PreviewProps> = ({
  layout,
  settings,
  activePage,
  onPageChange,
  imageDataByKey,
  emptySlotsNote,
  photosPerPageLabel,
  overlappingSlotIds,
  selectedSlotId,
  onSelectSlot,
  onSlotMoveMm,
  onSkipFirstSlotsChange,
}) => {
  const [zoomMode, setZoomMode] = useState<ZoomMode>('fit-page');
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const [wrapSize, setWrapSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const dragStateRef = useRef<{
    slotId: string;
    startClientX: number;
    startClientY: number;
    origXMm: number;
    origYMm: number;
    slotW: number;
    slotH: number;
  } | null>(null);

  useEffect(() => {
    const el = canvasWrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      setWrapSize({ w: el.clientWidth, h: el.clientHeight });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pageSlots: PlacedPhotoSlot[] = useMemo(
    () => layout.slots.filter((s) => s.pageIndex === activePage),
    [layout.slots, activePage]
  );

  const hasNarrowEdgeRisk = useMemo(
    () =>
      layout.valid &&
      pageSlots.some(
        (s) =>
          s.xMm < 4 - 1e-3 ||
          s.yMm < 4 - 1e-3 ||
          s.xMm + s.widthMm > layout.paperWidthMm - 4 + 1e-3 ||
          s.yMm + s.heightMm > layout.paperHeightMm - 4 + 1e-3
      ),
    [layout.valid, layout.paperWidthMm, layout.paperHeightMm, pageSlots]
  );

  // Responsive fit-page & fit-width calculation; falls back cleanly in test/SSR environments
  const pxPerMm = useMemo(() => {
    const rulerW = settings.showRulers ? 28 : 0;
    const rulerH = settings.showRulers ? 24 : 0;
    const availW = wrapSize.w > 80 ? wrapSize.w - 40 - rulerW : 0;
    const availH = wrapSize.h > 80 ? wrapSize.h - 48 - rulerH : 0;

    if (zoomMode === 'fit-page' && availW > 0 && availH > 0 && layout.paperWidthMm > 0 && layout.paperHeightMm > 0) {
      return Math.max(0.75, Math.min(2.6, availW / layout.paperWidthMm, availH / layout.paperHeightMm));
    }
    if (zoomMode === 'fit-width' && availW > 0 && layout.paperWidthMm > 0) {
      return Math.max(0.75, Math.min(3.5, availW / layout.paperWidthMm));
    }
    const numericScale =
      zoomMode === 'fit-page' ? 1 : zoomMode === 'fit-width' ? 1.15 : zoomMode;
    return 2.05 * numericScale;
  }, [zoomMode, wrapSize.w, wrapSize.h, settings.showRulers, layout.paperWidthMm, layout.paperHeightMm]);

  const pagePxW = Math.round(layout.paperWidthMm * pxPerMm);
  const pagePxH = Math.round(layout.paperHeightMm * pxPerMm);

  const hasAnyPhoto = Object.values(imageDataByKey).some(Boolean);

  const borderColor =
    settings.borderStyle === 'black'
      ? '#0F172A'
      : settings.borderStyle === 'grey'
        ? '#94A3B8'
        : settings.borderColor;

  return (
    <div className="flex h-full flex-col">
      {/* Preview Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            aria-live="polite"
            className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-950/50 px-2.5 py-0.5 font-semibold text-[#2563EB] dark:text-blue-300"
          >
            {layout.valid ? `${layout.capacityPerPage} ${photosPerPageLabel}` : 'Invalid layout'}
          </span>
          {layout.valid && (
            <span className="text-[11px] text-slate-600 dark:text-slate-400">
              {layout.cols} × {layout.rows} grid · {layout.totalCopies} total · {layout.unusedAreaPct}% unused
            </span>
          )}
          {hasNarrowEdgeRisk && (
            <span
              title="Some photos sit closer than 4 mm to paper edges. Home inkjet printers may clip edges unless Borderless printing is enabled."
              className="inline-flex items-center rounded-full bg-amber-100 dark:bg-amber-950/60 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300"
            >
              Edge &lt; 4 mm · Enable Borderless print
            </span>
          )}
        </div>

        {/* Zoom & Page Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {layout.pagesRequired > 1 && (
            <div className="mr-2 flex items-center gap-1 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-1.5 py-0.5 text-xs">
              <button
                type="button"
                aria-label="Previous page"
                disabled={activePage <= 0}
                onClick={() => onPageChange(Math.max(0, activePage - 1))}
                className="p-0.5 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="px-1 font-medium tabular-nums">
                Page {activePage + 1} / {layout.pagesRequired}
              </span>
              <button
                type="button"
                aria-label="Next page"
                disabled={activePage >= layout.pagesRequired - 1}
                onClick={() =>
                  onPageChange(Math.min(layout.pagesRequired - 1, activePage + 1))
                }
                className="p-0.5 disabled:opacity-40"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <button
            type="button"
            aria-label="Zoom out preview"
            onClick={() =>
              setZoomMode((z) =>
                typeof z === 'number' ? Math.max(0.25, Number((z - 0.25).toFixed(2))) : 0.75
              )
            }
            className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <select
            aria-label="Preview zoom level"
            value={String(zoomMode)}
            onChange={(e) => {
              const v = e.target.value;
              setZoomMode(
                v === 'fit-page' || v === 'fit-width' ? v : Number(v)
              );
            }}
            className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-medium"
          >
            {ZOOM_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            aria-label="Zoom in preview"
            onClick={() =>
              setZoomMode((z) =>
                typeof z === 'number' ? Math.min(2, Number((z + 0.25).toFixed(2))) : 1.25
              )
            }
            className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Warnings / Errors */}
      {!layout.valid && (
        <div role="alert" className="m-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-[#DC2626]">
          {layout.error}
        </div>
      )}
      {layout.valid && layout.warnings.length > 0 && (
        <div className="mx-3 mt-2 rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 px-3 py-1.5 text-[11px] text-amber-800 dark:text-amber-300">
          {layout.warnings[0]}
        </div>
      )}
      {layout.valid && !hasAnyPhoto && (
        <p className="mx-3 mt-2 text-center text-[11px] text-slate-600 dark:text-slate-400">
          {emptySlotsNote}
        </p>
      )}

      {/* Grey Print Workspace Canvas */}
      <div
        ref={canvasWrapRef}
        className="flex-1 overflow-auto bg-slate-200/85 dark:bg-slate-950 p-3 sm:p-5"
        style={{
          backgroundImage:
            'radial-gradient(circle, rgba(100,116,139,0.16) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
      >
        {layout.valid && (
          <div className="mx-auto flex w-fit flex-col items-center">
            {/* Horizontal Ruler */}
            {settings.showRulers && (
              <div
                aria-hidden="true"
                className="relative mb-1 ml-6 h-4 border-b border-slate-400 text-[9px] text-slate-600 dark:text-slate-400"
                style={{ width: pagePxW }}
              >
                {Array.from(
                  { length: Math.floor(layout.paperWidthMm / 20) + 1 },
                  (_, i) => i * 20
                ).map((mm) => (
                  <div
                    key={mm}
                    className="absolute bottom-0 border-l border-slate-500 pl-0.5 leading-none"
                    style={{ left: `${(mm / layout.paperWidthMm) * 100}%` }}
                  >
                    {mm}
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-start">
              {/* Vertical Ruler */}
              {settings.showRulers && (
                <div
                  aria-hidden="true"
                  className="relative mr-1 w-5 border-r border-slate-400 text-[9px] text-slate-600 dark:text-slate-400"
                  style={{ height: pagePxH }}
                >
                  {Array.from(
                    { length: Math.floor(layout.paperHeightMm / 20) + 1 },
                    (_, i) => i * 20
                  ).map((mm) => (
                    <div
                      key={mm}
                      className="absolute right-0.5 border-t border-slate-500 pt-0.5 leading-none"
                      style={{ top: `${(mm / layout.paperHeightMm) * 100}%` }}
                    >
                      {mm}
                    </div>
                  ))}
                </div>
              )}

              {/* White Paper Sheet */}
              <div
                aria-label={`Paper sheet preview ${layout.paperWidthMm} by ${layout.paperHeightMm} mm`}
                onPointerMove={(e) => {
                  const st = dragStateRef.current;
                  if (!st || !onSlotMoveMm) return;
                  const dxMm = (e.clientX - st.startClientX) / pxPerMm;
                  const dyMm = (e.clientY - st.startClientY) / pxPerMm;
                  const nextX = Math.max(
                    0,
                    Math.min(layout.paperWidthMm - st.slotW, st.origXMm + dxMm)
                  );
                  const nextY = Math.max(
                    0,
                    Math.min(layout.paperHeightMm - st.slotH, st.origYMm + dyMm)
                  );
                  onSlotMoveMm(st.slotId, nextX, nextY);
                }}
                onPointerUp={() => {
                  dragStateRef.current = null;
                }}
                onPointerLeave={() => {
                  dragStateRef.current = null;
                }}
                className="relative bg-white shadow-xl ring-1 ring-slate-300"
                style={{
                  width: pagePxW,
                  height: pagePxH,
                }}
              >
                {/* Margin boundary overlay */}
                {settings.showGridGuides && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute border border-dashed border-sky-400/80"
                    style={{
                      left: `${(settings.margins.left / layout.paperWidthMm) * 100}%`,
                      top: `${(settings.margins.top / layout.paperHeightMm) * 100}%`,
                      width: `${(layout.usableWidthMm / layout.paperWidthMm) * 100}%`,
                      height: `${(layout.usableHeightMm / layout.paperHeightMm) * 100}%`,
                    }}
                  />
                )}

                {/* Screen-only 4 mm printer safe-zone warning guide when slots sit close to paper edge */}
                {hasNarrowEdgeRisk &&
                  layout.paperWidthMm > 12 &&
                  layout.paperHeightMm > 12 && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute z-20 border border-dashed border-rose-400/70"
                      style={{
                        left: `${(4 / layout.paperWidthMm) * 100}%`,
                        top: `${(4 / layout.paperHeightMm) * 100}%`,
                        width: `${((layout.paperWidthMm - 8) / layout.paperWidthMm) * 100}%`,
                        height: `${((layout.paperHeightMm - 8) / layout.paperHeightMm) * 100}%`,
                      }}
                    />
                  )}

                {/* SVG overlay for photo borders, corner crop marks, cutting lines & outer cutting borders */}
                {(settings.cornerCropMarks ||
                  settings.cuttingLines !== 'none' ||
                  settings.studioFrame.outerCutBorder !== 'none' ||
                  settings.studioFrame.enabled ||
                  settings.borderStyle !== 'none') && (
                  <svg
                    aria-hidden="true"
                    viewBox={`0 0 ${layout.paperWidthMm} ${layout.paperHeightMm}`}
                    className="pointer-events-none absolute inset-0 z-10 h-full w-full"
                  >
                    {/* Proportional hairline inner border or simple photo border */}
                    {settings.studioFrame.enabled &&
                      settings.studioFrame.innerBorderThicknessMm > 0 &&
                      pageSlots.map((s) => {
                        const geom = computeFramedSlotGeometry(s, settings.studioFrame);
                        return (
                          <rect
                            key={`iborder-${s.id}`}
                            x={geom.photoX}
                            y={geom.photoY}
                            width={geom.photoW}
                            height={geom.photoH}
                            fill="none"
                            stroke={settings.studioFrame.innerBorderColor}
                            strokeWidth={settings.studioFrame.innerBorderThicknessMm}
                          />
                        );
                      })}
                    {!settings.studioFrame.enabled &&
                      settings.borderStyle !== 'none' &&
                      settings.borderThicknessMm > 0 &&
                      pageSlots.map((s) => (
                        <rect
                          key={`sborder-${s.id}`}
                          x={s.xMm + settings.borderThicknessMm / 2}
                          y={s.yMm + settings.borderThicknessMm / 2}
                          width={Math.max(0.1, s.widthMm - settings.borderThicknessMm)}
                          height={Math.max(0.1, s.heightMm - settings.borderThicknessMm)}
                          fill="none"
                          stroke={borderColor}
                          strokeWidth={settings.borderThicknessMm}
                        />
                      ))}
                    {settings.studioFrame.outerCutBorder !== 'none' &&
                      pageSlots.map((s) => (
                        <rect
                          key={`ocut-${s.id}`}
                          x={s.xMm}
                          y={s.yMm}
                          width={s.widthMm}
                          height={s.heightMm}
                          fill="none"
                          stroke={settings.studioFrame.outerCutColor}
                          strokeWidth={0.14}
                          strokeDasharray={
                            settings.studioFrame.outerCutBorder === 'dotted'
                              ? '0.45 0.75'
                              : settings.studioFrame.outerCutBorder === 'dashed'
                                ? '1.6 1.2'
                                : undefined
                          }
                        />
                      ))}
                    {settings.cuttingLines !== 'none' &&
                      pageSlots.map((s) => (
                        <g
                          key={`cut-${s.id}`}
                          stroke="#64748B"
                          strokeWidth={0.2}
                          strokeDasharray={
                            settings.cuttingLines === 'dashed' ? '1.4 1.4' : undefined
                          }
                        >
                          <line x1={s.xMm} y1={Math.max(0, s.yMm - 2)} x2={s.xMm} y2={s.yMm} />
                          <line
                            x1={s.xMm + s.widthMm}
                            y1={Math.max(0, s.yMm - 2)}
                            x2={s.xMm + s.widthMm}
                            y2={s.yMm}
                          />
                          <line
                            x1={s.xMm}
                            y1={s.yMm + s.heightMm}
                            x2={s.xMm}
                            y2={Math.min(layout.paperHeightMm, s.yMm + s.heightMm + 2)}
                          />
                          <line
                            x1={s.xMm + s.widthMm}
                            y1={s.yMm + s.heightMm}
                            x2={s.xMm + s.widthMm}
                            y2={Math.min(layout.paperHeightMm, s.yMm + s.heightMm + 2)}
                          />
                        </g>
                      ))}

                    {settings.cornerCropMarks &&
                      pageSlots.map((s) => {
                        const x0 = s.xMm;
                        const y0 = s.yMm;
                        const x1 = s.xMm + s.widthMm;
                        const y1 = s.yMm + s.heightMm;
                        const L = 1.6;
                        const off = 0.3;
                        return (
                          <g key={`crop-${s.id}`} stroke="#0F172A" strokeWidth={0.22}>
                            <line x1={x0 - L} y1={y0} x2={x0 - off} y2={y0} />
                            <line x1={x0} y1={y0 - L} x2={x0} y2={y0 - off} />
                            <line x1={x1 + off} y1={y0} x2={x1 + L} y2={y0} />
                            <line x1={x1} y1={y0 - L} x2={x1} y2={y0 - off} />
                            <line x1={x0 - L} y1={y1} x2={x0 - off} y2={y1} />
                            <line x1={x0} y1={y1 + off} x2={x0} y2={y1 + L} />
                            <line x1={x1 + off} y1={y1} x2={x1 + L} y2={y1} />
                            <line x1={x1} y1={y1 + off} x2={x1} y2={y1 + L} />
                          </g>
                        );
                      })}
                  </svg>
                )}

                {/* Screen-only markers for skipped Page 1 slots (never exported/printed) */}
                {activePage === 0 &&
                  (layout.skippedSlots ?? []).map((s, idx) => (
                    <button
                      key={`skipped-${s.id}`}
                      type="button"
                      onClick={() => onSkipFirstSlotsChange?.(idx)}
                      title={
                        onSkipFirstSlotsChange
                          ? `Skipped slot #${idx + 1} (click to keep ${idx} skipped)`
                          : `Skipped slot #${idx + 1}`
                      }
                      style={{
                        position: 'absolute',
                        left: `${(s.xMm / layout.paperWidthMm) * 100}%`,
                        top: `${(s.yMm / layout.paperHeightMm) * 100}%`,
                        width: `${(s.widthMm / layout.paperWidthMm) * 100}%`,
                        height: `${(s.heightMm / layout.paperHeightMm) * 100}%`,
                        boxSizing: 'border-box',
                      }}
                      className="flex flex-col items-center justify-center border border-dashed border-amber-400/80 bg-amber-50/60 text-[8px] font-semibold text-amber-700 hover:bg-amber-100/80"
                    >
                      <span>Skipped</span>
                      <span className="text-[7px] opacity-80">#{idx + 1}</span>
                    </button>
                  ))}

                {/* Photo Slots */}
                {pageSlots.map((s, slotIdx) => {
                  const key = s.customerId ?? 'default';
                  const src = imageDataByKey[key] ?? null;
                  const isOverlapping = overlappingSlotIds?.has(s.id);
                  const isSelected = selectedSlotId === s.id;
                  const canDrag = Boolean(onSlotMoveMm && !s.locked);
                  const canTapToSkip =
                    activePage === 0 && Boolean(onSkipFirstSlotsChange) && !onSelectSlot;
                  const skippedBefore = layout.skippedSlots?.length ?? 0;
                  const skipTargetCount = Math.min(
                    Math.max(0, layout.capacityPerPage - 1),
                    skippedBefore + slotIdx + 1
                  );
                  const handleSlotTap = () => {
                    if (canTapToSkip && onSkipFirstSlotsChange && skipTargetCount > skippedBefore) {
                      onSkipFirstSlotsChange(skipTargetCount);
                    }
                  };
                  const tapTitle = canTapToSkip
                    ? `Tap to skip first ${skipTargetCount} slot${skipTargetCount > 1 ? 's' : ''} (reuse half-used paper)`
                    : undefined;
                  const geom = computeFramedSlotGeometry(s, settings.studioFrame);

                  const startDrag = (e: React.PointerEvent) => {
                    onSelectSlot?.(s.id);
                    if (!canDrag) return;
                    e.stopPropagation();
                    dragStateRef.current = {
                      slotId: s.id,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      origXMm: s.xMm,
                      origYMm: s.yMm,
                      slotW: s.widthMm,
                      slotH: s.heightMm,
                    };
                  };

                  if (geom.hasWhiteFrame) {
                    const padL = ((geom.photoX - geom.outerX) / geom.outerW) * 100;
                    const padT = ((geom.photoY - geom.outerY) / geom.outerH) * 100;
                    const innerW = (geom.photoW / geom.outerW) * 100;
                    const innerH = (geom.photoH / geom.outerH) * 100;
                    return (
                      <div
                        key={s.id}
                        onPointerDown={startDrag}
                        onClick={handleSlotTap}
                        title={tapTitle}
                        style={{
                          position: 'absolute',
                          left: `${(s.xMm / layout.paperWidthMm) * 100}%`,
                          top: `${(s.yMm / layout.paperHeightMm) * 100}%`,
                          width: `${(s.widthMm / layout.paperWidthMm) * 100}%`,
                          height: `${(s.heightMm / layout.paperHeightMm) * 100}%`,
                          boxSizing: 'border-box',
                          backgroundColor: '#FFFFFF',
                          cursor: canDrag ? 'grab' : canTapToSkip ? 'pointer' : undefined,
                          outline: isSelected ? '2px solid #2563EB' : undefined,
                          border: isOverlapping ? '2px solid #DC2626' : undefined,
                        }}
                      >
                        {geom.jobCodeText && (
                          <span
                            style={{
                              position: 'absolute',
                              left: `${padL}%`,
                              top: `${Math.max(1, padT * 0.16)}%`,
                              fontSize: `${Math.max(6, Math.round(2.1 * pxPerMm))}px`,
                              lineHeight: 1,
                            }}
                            className="font-bold text-slate-800 select-none"
                          >
                            {geom.jobCodeText}
                          </span>
                        )}
                        <div
                          style={{
                            position: 'absolute',
                            left: `${padL}%`,
                            top: `${padT}%`,
                            width: `${innerW}%`,
                            height: `${innerH}%`,
                            boxSizing: 'border-box',
                          }}
                          className={`overflow-hidden ${!src ? 'bg-slate-50 flex items-center justify-center' : ''}`}
                        >
                          {src ? (
                            <img
                              src={src}
                              alt={`Passport photo slot ${s.row + 1}-${s.col + 1}`}
                              className="h-full w-full object-cover"
                              style={
                                s.rotated
                                  ? { transform: 'rotate(90deg) scale(1)' }
                                  : undefined
                              }
                              draggable={false}
                            />
                          ) : (
                            <span className="text-[7px] font-medium text-slate-400">
                              {s.widthMm}×{s.heightMm}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={s.id}
                      onPointerDown={startDrag}
                      onClick={handleSlotTap}
                      title={tapTitle}
                      style={{
                        position: 'absolute',
                        left: `${(s.xMm / layout.paperWidthMm) * 100}%`,
                        top: `${(s.yMm / layout.paperHeightMm) * 100}%`,
                        width: `${(s.widthMm / layout.paperWidthMm) * 100}%`,
                        height: `${(s.heightMm / layout.paperHeightMm) * 100}%`,
                        boxSizing: 'border-box',
                        cursor: canDrag ? 'grab' : canTapToSkip ? 'pointer' : undefined,
                        outline: isSelected ? '2px solid #2563EB' : undefined,
                        border:
                          isOverlapping
                            ? '2px solid #DC2626'
                            : !src && settings.borderStyle === 'none'
                              ? '1px dashed #CBD5E1'
                              : undefined,
                      }}
                      className={`overflow-hidden ${!src ? 'bg-slate-50 flex items-center justify-center' : ''}`}
                    >
                      {src ? (
                        <img
                          src={src}
                          alt={`Passport photo slot ${s.row + 1}-${s.col + 1}`}
                          className="h-full w-full object-fill"
                          style={
                            s.rotated
                              ? { transform: 'rotate(90deg) scale(1)' }
                              : undefined
                          }
                          draggable={false}
                        />
                      ) : (
                        <span className="text-[8px] font-medium text-slate-400">
                          {s.widthMm}×{s.heightMm}
                        </span>
                      )}
                    </div>
                  );
                })}

                {/* Outside-photo non-official captions */}
                {pageSlots
                  .filter((s) => Boolean(s.caption))
                  .map((s) => (
                    <div
                      key={`cap-${s.id}`}
                      style={{
                        position: 'absolute',
                        left: `${(s.xMm / layout.paperWidthMm) * 100}%`,
                        top: `${((s.yMm + s.heightMm + 0.4) / layout.paperHeightMm) * 100}%`,
                        width: `${(s.widthMm / layout.paperWidthMm) * 100}%`,
                      }}
                      className="truncate text-[8px] leading-tight text-slate-600"
                    >
                      {s.caption}
                    </div>
                  ))}
              </div>
            </div>

            <p className="mt-2 text-center text-[11px] text-slate-600 dark:text-slate-400">
              {layout.paperWidthMm} × {layout.paperHeightMm} mm · Zoom does not affect export geometry
              {activePage === 0 && onSkipFirstSlotsChange && !onSelectSlot
                ? ' · Tap any Page 1 spot to skip used paper'
                : ''}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

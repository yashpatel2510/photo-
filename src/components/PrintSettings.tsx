import React, { useState } from 'react';
import { ChevronDown, Link2, Link2Off, RotateCw } from 'lucide-react';
import {
  MARGIN_PRESETS,
  PAPER_PRESETS,
  createMarginsFromPreset,
} from '../data/paperPresets';
import type {
  BorderStyle,
  CuttingLineStyle,
  GridAlignment,
  LayoutEngineResult,
  MarginPresetId,
  OuterCutBorderStyle,
  PrintSheetSettings,
  Unit,
} from '../types';
import { SUPPORTED_DPIS } from '../utils/dpiCalculator';
import { fromMm, roundToDecimals, toMm } from '../utils/unitConverter';

interface PrintSettingsProps {
  settings: PrintSheetSettings;
  onChange: React.Dispatch<React.SetStateAction<PrintSheetSettings>>;
  layout: LayoutEngineResult;
  oppositeOrientationCapacity: number;
  unit: Unit;
  isOfficialMode: boolean;
  simpleMode?: boolean;
}

const QUANTITY_CHIPS = [2, 4, 6, 8, 10, 12, 20, 30, 50, 100] as const;

const SettingsAccordionSection: React.FC<{
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}> = ({ title, subtitle, defaultOpen = true, children }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900/60 overflow-hidden">
      <h3 className="m-0">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
        >
          <span className="min-w-0">
            <span className="block text-xs font-bold text-[#0F172A] dark:text-slate-100">
              {title}
            </span>
            {subtitle && (
              <span className="block truncate text-[10px] font-medium text-slate-500 dark:text-slate-400">
                {subtitle}
              </span>
            )}
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
              open ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>
      </h3>
      {open && (
        <div className="space-y-2.5 border-t border-[#E2E8F0] dark:border-slate-800 p-3">
          {children}
        </div>
      )}
    </section>
  );
};

export const PrintSettings: React.FC<PrintSettingsProps> = ({
  settings,
  onChange,
  layout,
  oppositeOrientationCapacity,
  unit,
  isOfficialMode,
  simpleMode = false,
}) => {
  const updateMargin = (side: 'top' | 'right' | 'bottom' | 'left', inputVal: number) => {
    const mm = Math.max(0, roundToDecimals(toMm(inputVal, unit), 2));
    if (!Number.isFinite(mm)) return;
    onChange((prev) => ({
      ...prev,
      margins: prev.margins.linked
        ? { top: mm, right: mm, bottom: mm, left: mm, linked: true, preset: 'custom' }
        : { ...prev.margins, [side]: mm, preset: 'custom' },
    }));
  };

  const updateGap = (axis: 'x' | 'y', inputVal: number) => {
    const mm = Math.max(0, roundToDecimals(toMm(inputVal, unit), 2));
    if (!Number.isFinite(mm)) return;
    onChange((prev) => ({
      ...prev,
      gaps: prev.gaps.linked
        ? { x: mm, y: mm, linked: true }
        : { ...prev.gaps, [axis]: mm },
    }));
  };

  return (
    <div className="space-y-2.5 text-xs">
      {/* 1. Paper & Orientation */}
      <SettingsAccordionSection
        title="1. Paper & Print Quality"
        subtitle={`${settings.paperId.toUpperCase()} · ${settings.orientation} · ${settings.dpi} DPI`}
        defaultOpen={true}
      >

        <div>
          <label htmlFor="paper-select" className="block text-[11px] font-medium text-slate-700 dark:text-slate-300">
            Paper Size
          </label>
          <select
            id="paper-select"
            value={settings.paperId}
            onChange={(e) =>
              onChange((p) => ({
                ...p,
                paperId: e.target.value,
                manualCols: null,
                manualRows: null,
              }))
            }
            className="mt-1 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium"
          >
            {PAPER_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        {settings.paperId === 'custom' && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="custom-paper-w" className="block text-[10px] text-slate-500">
                Paper Width (mm)
              </label>
              <input
                id="custom-paper-w"
                type="number"
                min={30}
                max={1200}
                value={settings.customPaperWidthMm}
                onChange={(e) =>
                  onChange((p) => ({
                    ...p,
                    customPaperWidthMm: Math.max(10, Number(e.target.value) || 210),
                  }))
                }
                className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
              />
            </div>
            <div>
              <label htmlFor="custom-paper-h" className="block text-[10px] text-slate-500">
                Paper Height (mm)
              </label>
              <input
                id="custom-paper-h"
                type="number"
                min={30}
                max={1200}
                value={settings.customPaperHeightMm}
                onChange={(e) =>
                  onChange((p) => ({
                    ...p,
                    customPaperHeightMm: Math.max(10, Number(e.target.value) || 297),
                  }))
                }
                className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-1.5">
          {(['portrait', 'landscape'] as const).map((orient) => (
            <button
              key={orient}
              type="button"
              onClick={() =>
                onChange((p) => ({
                  ...p,
                  orientation: orient,
                  manualCols: null,
                  manualRows: null,
                }))
              }
              className={`rounded-lg border px-2 py-1.5 text-xs font-semibold capitalize ${
                settings.orientation === orient
                  ? 'border-[#2563EB] bg-blue-50 text-[#2563EB] dark:bg-blue-950/40'
                  : 'border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {orient}
            </button>
          ))}
        </div>

        {/* Portrait vs Landscape comparison */}
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Opposite orientation ({settings.orientation === 'portrait' ? 'landscape' : 'portrait'}) fits{' '}
          <strong className="text-[#0F172A] dark:text-slate-200">{oppositeOrientationCapacity}</strong> photos/sheet.
        </p>

        {/* DPI selector */}
        <div>
          <label htmlFor="dpi-select" className="block text-[11px] font-medium text-slate-700 dark:text-slate-300">
            Output Resolution (DPI)
          </label>
          <div className="mt-1 flex gap-1.5">
            <select
              id="dpi-select"
              value={SUPPORTED_DPIS.includes(settings.dpi as (typeof SUPPORTED_DPIS)[number]) ? settings.dpi : 'custom'}
              onChange={(e) => {
                if (e.target.value !== 'custom') {
                  onChange((p) => ({ ...p, dpi: Number(e.target.value) }));
                }
              }}
              className="flex-1 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs font-medium"
            >
              {SUPPORTED_DPIS.map((d) => (
                <option key={d} value={d}>
                  {d} DPI {d === 300 ? '(Default)' : ''}
                </option>
              ))}
              <option value="custom">Custom DPI</option>
            </select>
            {!simpleMode && (
              <input
                type="number"
                aria-label="Custom DPI value"
                min={72}
                max={1200}
                value={settings.dpi}
                onChange={(e) => {
                  const v = Math.max(72, Math.min(1200, Number(e.target.value) || 300));
                  onChange((p) => ({ ...p, dpi: v }));
                }}
                className="w-20 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs"
              />
            )}
          </div>
        </div>
      </SettingsAccordionSection>

      {/* 4. Margins & Gaps */}
      {!simpleMode && (
      <SettingsAccordionSection
        title="4. Margins, Gaps & Grid"
        subtitle={`${settings.margins.preset} · ${settings.alignment}`}
        defaultOpen={false}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Margins & Spacing ({unit})
          </h3>
          <button
            type="button"
            onClick={() =>
              onChange((p) => ({
                ...p,
                margins: { ...p.margins, linked: !p.margins.linked },
              }))
            }
            aria-label={settings.margins.linked ? 'Unlink margins' : 'Link all margins'}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB]"
          >
            {settings.margins.linked ? (
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Link2Off className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {settings.margins.linked ? 'Linked' : 'Independent'}
          </button>
        </div>

        <select
          aria-label="Margin preset"
          value={settings.margins.preset}
          onChange={(e) => {
            const preset = e.target.value as MarginPresetId;
            if (preset === 'custom') return;
            const m = createMarginsFromPreset(preset);
            const g = MARGIN_PRESETS[preset].gapMm;
            onChange((p) => ({
              ...p,
              margins: m,
              gaps: { x: g, y: g, linked: true },
              manualCols: null,
              manualRows: null,
            }));
          }}
          className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs"
        >
          {Object.entries(MARGIN_PRESETS).map(([id, cfg]) => (
            <option key={id} value={id}>
              {cfg.label}
            </option>
          ))}
          <option value="custom">Custom Margins</option>
        </select>

        <div className="grid grid-cols-4 gap-1.5">
          {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
            <div key={side}>
              <label htmlFor={`margin-${side}`} className="block text-[10px] capitalize text-slate-500">
                {side}
              </label>
              <input
                id={`margin-${side}`}
                type="number"
                min={0}
                max={100}
                step={unit === 'mm' ? 0.5 : 0.05}
                value={roundToDecimals(fromMm(settings.margins[side], unit), unit === 'mm' ? 1 : 2)}
                onChange={(e) => updateMargin(side, Number(e.target.value))}
                className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-1 text-xs"
              />
            </div>
          ))}
        </div>

        {/* Gaps */}
        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
            Photo Gaps ({unit})
          </span>
          <button
            type="button"
            onClick={() =>
              onChange((p) => ({ ...p, gaps: { ...p.gaps, linked: !p.gaps.linked } }))
            }
            className="text-[11px] font-medium text-[#2563EB]"
          >
            {settings.gaps.linked ? 'Linked' : 'Independent'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="gap-x" className="block text-[10px] text-slate-500">
              Horizontal Gap
            </label>
            <input
              id="gap-x"
              type="number"
              min={0}
              max={50}
              step={unit === 'mm' ? 0.5 : 0.05}
              value={roundToDecimals(fromMm(settings.gaps.x, unit), unit === 'mm' ? 1 : 2)}
              onChange={(e) => updateGap('x', Number(e.target.value))}
              className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
            />
          </div>
          <div>
            <label htmlFor="gap-y" className="block text-[10px] text-slate-500">
              Vertical Gap
            </label>
            <input
              id="gap-y"
              type="number"
              min={0}
              max={50}
              step={unit === 'mm' ? 0.5 : 0.05}
              value={roundToDecimals(fromMm(settings.gaps.y, unit), unit === 'mm' ? 1 : 2)}
              onChange={(e) => updateGap('y', Number(e.target.value))}
              className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
            />
          </div>
        </div>

        {/* Alignment & optional manual rows/cols (given full clean rows to prevent overlap) */}
        <div className="space-y-2 pt-1">
          <div>
            <label htmlFor="grid-align" className="block text-[10px] text-slate-500">
              Sheet Alignment
            </label>
            <select
              id="grid-align"
              value={settings.alignment}
              onChange={(e) =>
                onChange((p) => ({ ...p, alignment: e.target.value as GridAlignment }))
              }
              className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs"
            >
              <option value="center">Centered (Default)</option>
              <option value="top-center">Top-Center</option>
              <option value="top-left">Top-Left</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="manual-cols" className="block text-[10px] text-slate-500">
                Max Columns (Auto: {layout.maxCols || '-'})
              </label>
              <input
                id="manual-cols"
                type="number"
                min={1}
                max={Math.max(1, layout.maxCols)}
                placeholder={`${layout.maxCols || '-'}`}
                value={settings.manualCols ?? ''}
                onChange={(e) =>
                  onChange((p) => ({
                    ...p,
                    manualCols: e.target.value ? Number(e.target.value) : null,
                  }))
                }
                className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs"
              />
            </div>
            <div>
              <label htmlFor="manual-rows" className="block text-[10px] text-slate-500">
                Max Rows (Auto: {layout.maxRows || '-'})
              </label>
              <input
                id="manual-rows"
                type="number"
                min={1}
                max={Math.max(1, layout.maxRows)}
                placeholder={`${layout.maxRows || '-'}`}
                value={settings.manualRows ?? ''}
                onChange={(e) =>
                  onChange((p) => ({
                    ...p,
                    manualRows: e.target.value ? Number(e.target.value) : null,
                  }))
                }
                className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs"
              />
            </div>
          </div>
        </div>

        <label className="flex items-center gap-2 pt-1 text-[11px] font-medium text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={settings.allowRotatedPacking}
            onChange={(e) =>
              onChange((p) => ({ ...p, allowRotatedPacking: e.target.checked }))
            }
            className="h-4 w-4 rounded accent-[#2563EB]"
          />
          <RotateCw className="h-3 w-3 text-[#2563EB]" aria-hidden="true" />
          Allow rotated extra strip packing when space permits
        </label>
      </SettingsAccordionSection>
      )}

      {/* 2. Quantities */}
      <SettingsAccordionSection
        title="2. How Many Copies"
        subtitle={
          layout.valid
            ? `${layout.totalCopies} copies · ${layout.pagesRequired} page${layout.pagesRequired > 1 ? 's' : ''}${
                settings.skipFirstSlots > 0 ? ` · skip ${settings.skipFirstSlots}` : ''
              }`
            : 'Check layout'
        }
        defaultOpen={true}
      >

        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => onChange((p) => ({ ...p, quantityMode: 'fill-page' }))}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
              settings.quantityMode === 'fill-page'
                ? 'border-[#2563EB] bg-blue-50 text-[#2563EB] dark:bg-blue-950/40'
                : 'border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800'
            }`}
          >
            Fill Page (
            {Math.max(
              1,
              layout.capacityPerPage -
                Math.min(settings.skipFirstSlots, Math.max(0, layout.capacityPerPage - 1))
            )}
            )
          </button>

          {QUANTITY_CHIPS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() =>
                onChange((p) => ({
                  ...p,
                  quantityMode: 'custom',
                  requestedCopies: q,
                }))
              }
              className={`rounded-lg border px-2 py-1 text-[11px] font-medium ${
                settings.quantityMode === 'custom' && settings.requestedCopies === q
                  ? 'border-[#2563EB] bg-blue-50 text-[#2563EB] dark:bg-blue-950/40'
                  : 'border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800'
              }`}
            >
              {q}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="custom-copies" className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
            Custom Copies:
          </label>
          <input
            id="custom-copies"
            type="number"
            min={1}
            max={1000}
            value={
              settings.quantityMode === 'fill-page'
                ? Math.max(
                    1,
                    layout.capacityPerPage -
                      Math.min(settings.skipFirstSlots, Math.max(0, layout.capacityPerPage - 1))
                  )
                : settings.requestedCopies
            }
            onChange={(e) =>
              onChange((p) => ({
                ...p,
                quantityMode: 'custom',
                requestedCopies: Math.max(1, Math.min(1000, Number(e.target.value) || 1)),
              }))
            }
            className="w-20 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
          />
          {settings.quantityMode === 'custom' && layout.pagesRequired > 1 && (
            <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={settings.fillFinalPage}
                onChange={(e) =>
                  onChange((p) => ({ ...p, fillFinalPage: e.target.checked }))
                }
                className="rounded accent-[#2563EB]"
              />
              Fill final page
            </label>
          )}
        </div>

        {/* Reuse Half-Used Photo Paper: Skip First N Slots on Page 1 */}
        <div className="space-y-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="skip-first-slots"
              className="text-[11px] font-semibold text-[#0F172A] dark:text-slate-200"
            >
              Skip First Slots (Page 1)
            </label>
            {settings.skipFirstSlots > 0 && (
              <button
                type="button"
                onClick={() => onChange((p) => ({ ...p, skipFirstSlots: 0 }))}
                className="text-[11px] font-semibold text-[#2563EB] hover:underline"
              >
                Reset (0)
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-label="Decrease skipped slots"
              disabled={settings.skipFirstSlots <= 0}
              onClick={() =>
                onChange((p) => ({
                  ...p,
                  skipFirstSlots: Math.max(0, p.skipFirstSlots - 1),
                }))
              }
              className="h-7 w-7 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold disabled:opacity-40"
            >
              −
            </button>
            <input
              id="skip-first-slots"
              type="number"
              min={0}
              max={Math.max(0, layout.capacityPerPage - 1)}
              value={settings.skipFirstSlots}
              onChange={(e) => {
                const maxSkip = Math.max(0, layout.capacityPerPage - 1);
                const next = Math.max(
                  0,
                  Math.min(maxSkip, Math.floor(Number(e.target.value) || 0))
                );
                onChange((p) => ({ ...p, skipFirstSlots: next }));
              }}
              className="w-16 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-center text-xs font-semibold tabular-nums"
            />
            <button
              type="button"
              aria-label="Increase skipped slots"
              disabled={
                layout.capacityPerPage <= 1 ||
                settings.skipFirstSlots >= layout.capacityPerPage - 1
              }
              onClick={() =>
                onChange((p) => {
                  const maxSkip = Math.max(0, layout.capacityPerPage - 1);
                  return {
                    ...p,
                    skipFirstSlots: Math.min(maxSkip, p.skipFirstSlots + 1),
                  };
                })
              }
              className="h-7 w-7 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold disabled:opacity-40"
            >
              +
            </button>
            <span className="ml-1 text-[10px] text-slate-500 dark:text-slate-400">
              {layout.capacityPerPage > 0
                ? `${Math.max(1, layout.capacityPerPage - Math.min(settings.skipFirstSlots, Math.max(0, layout.capacityPerPage - 1)))} left on p.1`
                : ''}
            </span>
          </div>
          <p className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">
            Reuse half-cut paper: skips already-used spots on Page 1 (left blank in PDF/print).
          </p>
        </div>
      </SettingsAccordionSection>

      {/* 3. Borders & Cut Guides */}
      <SettingsAccordionSection
        title="3. Photo Borders & Cut Lines"
        subtitle={
          settings.studioFrame.enabled
            ? `Studio Frame (${settings.studioFrame.innerBorderThicknessMm} mm) · ${settings.studioFrame.outerCutBorder}`
            : settings.borderStyle !== 'none'
              ? `${settings.borderStyle} border (${settings.borderThicknessMm} mm)`
              : 'Borderless'
        }
        defaultOpen={true}
      >

        {/* Studio Photo Border + White Margin + Outer Cutting Border */}
        <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-slate-100">
              <input
                type="checkbox"
                checked={settings.studioFrame.enabled}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  onChange((p) => ({
                    ...p,
                    studioFrame: {
                      ...p.studioFrame,
                      enabled,
                      outerCutBorder:
                        enabled && p.studioFrame.outerCutBorder === 'none'
                          ? 'dotted'
                          : enabled
                            ? p.studioFrame.outerCutBorder
                            : 'none',
                    },
                  }));
                }}
                className="h-4 w-4 rounded accent-[#2563EB]"
              />
              Studio Photo Frame &amp; Cut Border
            </label>
            <span className="rounded bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 text-[10px] font-semibold text-[#2563EB] dark:text-blue-300">
              Double Border
            </span>
          </div>

          <p className="text-[10px] text-slate-600 dark:text-slate-400">
            Adds an inner photo border, white margin, optional top-left print code, and outer cutting border inside the exact cut dimensions.
            {isOfficialMode ? ' Official Mode defaults to borderless photos.' : ''}
          </p>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="outer-cut-border" className="block text-[10px] text-slate-500">
                Outer Cutting Border
              </label>
              <select
                id="outer-cut-border"
                value={settings.studioFrame.outerCutBorder}
                onChange={(e) =>
                  onChange((p) => ({
                    ...p,
                    studioFrame: {
                      ...p.studioFrame,
                      outerCutBorder: e.target.value as OuterCutBorderStyle,
                    },
                  }))
                }
                className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
              >
                <option value="none">None</option>
                <option value="dotted">Dotted Cut Border</option>
                <option value="dashed">Dashed Cut Border</option>
                <option value="solid">Solid Cut Border</option>
              </select>
            </div>
            <div>
              <label htmlFor="studio-job-code" className="block text-[10px] text-slate-500">
                Top-Left Print # (Optional)
              </label>
              <input
                id="studio-job-code"
                type="text"
                maxLength={14}
                disabled={!settings.studioFrame.enabled}
                placeholder="e.g. 2191"
                value={settings.studioFrame.jobCode}
                onChange={(e) =>
                  onChange((p) => ({
                    ...p,
                    studioFrame: { ...p.studioFrame, jobCode: e.target.value },
                  }))
                }
                className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs disabled:opacity-50"
              />
            </div>
          </div>

          {!simpleMode && settings.studioFrame.enabled && (
            <div className="grid grid-cols-3 gap-1.5 pt-0.5">
              <div>
                <label htmlFor="frame-margin-mm" className="block text-[10px] text-slate-500">
                  White Mat (mm)
                </label>
                <input
                  id="frame-margin-mm"
                  type="number"
                  min={0.5}
                  max={5}
                  step={0.25}
                  value={settings.studioFrame.whiteMarginMm}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      studioFrame: {
                        ...p.studioFrame,
                        whiteMarginMm: Math.max(0.5, Math.min(5, Number(e.target.value) || 2)),
                      },
                    }))
                  }
                  className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-1 text-xs"
                />
              </div>
              <div>
                <label htmlFor="frame-border-mm" className="block text-[10px] text-slate-500">
                  Photo Border (mm)
                </label>
                <input
                  id="frame-border-mm"
                  type="number"
                  min={0}
                  max={1.0}
                  step={0.05}
                  value={settings.studioFrame.innerBorderThicknessMm}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      studioFrame: {
                        ...p.studioFrame,
                        innerBorderThicknessMm: Math.max(
                          0,
                          Math.min(1.0, Number(e.target.value) || 0)
                        ),
                      },
                    }))
                  }
                  className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-1 text-xs"
                />
              </div>
              <div>
                <label htmlFor="frame-border-color" className="block text-[10px] text-slate-500">
                  Inner Color
                </label>
                <input
                  id="frame-border-color"
                  type="color"
                  value={settings.studioFrame.innerBorderColor}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      studioFrame: {
                        ...p.studioFrame,
                        innerBorderColor: e.target.value,
                      },
                    }))
                  }
                  className="mt-0.5 h-7 w-full cursor-pointer rounded border border-slate-300"
                />
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="border-style" className="block text-[10px] text-slate-500">
              Simple Border {isOfficialMode ? '(Official: Borderless)' : ''}
            </label>
            <select
              id="border-style"
              value={settings.borderStyle}
              onChange={(e) =>
                onChange((p) => ({ ...p, borderStyle: e.target.value as BorderStyle }))
              }
              className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
            >
              <option value="none">No Border (Default)</option>
              <option value="black">Black</option>
              <option value="grey">Light Grey</option>
              <option value="custom">Custom Colour</option>
            </select>
          </div>
          <div>
            <label htmlFor="cutting-lines" className="block text-[10px] text-slate-500">
              Cutting Lines
            </label>
            <select
              id="cutting-lines"
              value={settings.cuttingLines}
              onChange={(e) =>
                onChange((p) => ({
                  ...p,
                  cuttingLines: e.target.value as CuttingLineStyle,
                }))
              }
              className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
            >
              <option value="none">None (Default)</option>
              <option value="dashed">Dashed Guides</option>
              <option value="solid">Solid Guides</option>
            </select>
          </div>
        </div>

        {settings.borderStyle !== 'none' && (
          <div className="flex flex-wrap items-center gap-2">
            {settings.borderStyle === 'custom' && (
              <input
                type="color"
                aria-label="Custom border color"
                value={settings.borderColor}
                onChange={(e) =>
                  onChange((p) => ({ ...p, borderColor: e.target.value }))
                }
                className="h-7 w-9 cursor-pointer rounded border border-slate-300"
              />
            )}
            <label htmlFor="border-thick" className="text-[11px] text-slate-600 dark:text-slate-300">
              Hairline Thickness (mm):
            </label>
            <input
              id="border-thick"
              type="number"
              min={0.05}
              max={1.0}
              step={0.05}
              value={settings.borderThicknessMm}
              onChange={(e) =>
                onChange((p) => ({
                  ...p,
                  borderThicknessMm: Math.max(0.05, Math.min(1.0, Number(e.target.value) || 0.15)),
                }))
              }
              className="w-16 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
            />
          </div>
        )}

        <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1">
          <label className="flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={settings.cornerCropMarks}
              onChange={(e) =>
                onChange((p) => ({ ...p, cornerCropMarks: e.target.checked }))
              }
              className="h-4 w-4 rounded accent-[#2563EB]"
            />
            Corner crop marks
          </label>
          <label className="flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={settings.showGridGuides}
              onChange={(e) =>
                onChange((p) => ({ ...p, showGridGuides: e.target.checked }))
              }
              className="h-4 w-4 rounded accent-[#2563EB]"
            />
            Margin boundaries
          </label>
          <label className="flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={settings.showRulers}
              onChange={(e) =>
                onChange((p) => ({ ...p, showRulers: e.target.checked }))
              }
              className="h-4 w-4 rounded accent-[#2563EB]"
            />
            Physical mm rulers
          </label>
        </div>
      </SettingsAccordionSection>
    </div>
  );
};

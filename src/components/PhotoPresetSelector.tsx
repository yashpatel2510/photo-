import React, { useMemo, useState } from 'react';
import { ExternalLink, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  GENERAL_STUDIO_PRESETS,
  OFFICIAL_REFERENCE_PRESETS,
} from '../data/photoPresets';
import type { PhotoPreset, Unit, WorkspaceMode } from '../types';
import { fromMm, roundToDecimals, toMm } from '../utils/unitConverter';

interface PhotoPresetSelectorProps {
  mode: WorkspaceMode;
  onModeChange: (mode: WorkspaceMode) => void;
  selectedPreset: PhotoPreset;
  onSelectPreset: (preset: PhotoPreset) => void;
  customWidthMm: number;
  customHeightMm: number;
  isCustomSize: boolean;
  onCustomDimensionsChange: (widthMm: number, heightMm: number, isCustom: boolean) => void;
  unit: Unit;
  onUnitChange: (unit: Unit) => void;
  officialLabel: string;
  studioLabel: string;
}

export const PhotoPresetSelector: React.FC<PhotoPresetSelectorProps> = ({
  mode,
  onModeChange,
  selectedPreset,
  onSelectPreset,
  customWidthMm,
  customHeightMm,
  isCustomSize,
  onCustomDimensionsChange,
  unit,
  onUnitChange,
  officialLabel,
  studioLabel,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const list = mode === 'official' ? OFFICIAL_REFERENCE_PRESETS : GENERAL_STUDIO_PRESETS;

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.country.toLowerCase().includes(q) ||
        p.documentType.toLowerCase().includes(q) ||
        p.applicationChannel.toLowerCase().includes(q)
    );
  }, [list, searchQuery]);

  const hasRange =
    selectedPreset.minWidthMm != null &&
    selectedPreset.maxWidthMm != null &&
    selectedPreset.minHeightMm != null &&
    selectedPreset.maxHeightMm != null;

  return (
    <div className="space-y-3">
      {/* Mode Switch */}
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1" role="group" aria-label="Workflow mode">
        <button
          type="button"
          onClick={() => onModeChange('official')}
          className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${
            mode === 'official'
              ? 'bg-white dark:bg-slate-900 text-[#2563EB] shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          {officialLabel}
        </button>
        <button
          type="button"
          onClick={() => onModeChange('studio')}
          className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${
            mode === 'studio'
              ? 'bg-white dark:bg-slate-900 text-[#2563EB] shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
          {studioLabel}
        </button>
      </div>

      {/* Searchable Preset Picker */}
      <div>
        <label htmlFor="preset-search" className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
          Search Country / Document Template
        </label>
        <div className="relative mt-1">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <input
            id="preset-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={mode === 'official' ? 'India, USA, UK, Canada, 35x45…' : '35x45, 2x2 in, school, exam…'}
            className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 py-1.5 pl-8 pr-2.5 text-xs text-[#0F172A] dark:text-slate-100"
          />
        </div>
      </div>

      <div>
        <label htmlFor="preset-select" className="sr-only">
          Select photo preset
        </label>
        <select
          id="preset-select"
          value={isCustomSize ? '__custom__' : selectedPreset.id}
          onChange={(e) => {
            if (e.target.value === '__custom__') {
              onCustomDimensionsChange(customWidthMm, customHeightMm, true);
              return;
            }
            const found = list.find((p) => p.id === e.target.value);
            if (found) {
              onSelectPreset(found);
            }
          }}
          className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs font-medium text-[#0F172A] dark:text-slate-100"
        >
          {filtered.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
          {mode === 'studio' && <option value="__custom__">Custom Width × Height…</option>}
        </select>
      </div>

      {/* Selected Preset Metadata & Verification Banner */}
      {!isCustomSize && (
        <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 text-[11px] space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[#0F172A] dark:text-slate-100">
              {selectedPreset.widthMm} × {selectedPreset.heightMm} mm
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                selectedPreset.verificationStatus === 'verified-reference'
                  ? 'bg-emerald-100 text-[#16A34A]'
                  : selectedPreset.verificationStatus === 'unverified-candidate'
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
              }`}
            >
              {selectedPreset.verificationStatus === 'unverified-candidate'
                ? 'Reference candidate — verify authority'
                : selectedPreset.verificationStatus === 'verified-reference'
                  ? `Verified ${selectedPreset.verificationDate ?? ''}`
                  : 'General studio template'}
            </span>
          </div>
          <p className="text-slate-600 dark:text-slate-400">
            Channel: {selectedPreset.applicationChannel}
          </p>
          {selectedPreset.sourceUrl && (
            <a
              href={selectedPreset.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#2563EB] hover:underline"
            >
              Authority reference ({selectedPreset.verificationDate})
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
          {selectedPreset.warnings[0] && (
            <p className="text-amber-800 dark:text-amber-300">{selectedPreset.warnings[0]}</p>
          )}
        </div>
      )}

      {/* Custom or Permitted Range Dimensions */}
      {(isCustomSize || hasRange) && (
        <div className="space-y-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 p-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#0F172A] dark:text-slate-100">
              {hasRange
                ? `Permitted Range (${selectedPreset.minWidthMm}–${selectedPreset.maxWidthMm} × ${selectedPreset.minHeightMm}–${selectedPreset.maxHeightMm} mm)`
                : 'Custom Photo Dimensions'}
            </span>
            <select
              aria-label="Measurement unit"
              value={unit}
              onChange={(e) => onUnitChange(e.target.value as Unit)}
              className="rounded border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-0.5 text-[11px]"
            >
              <option value="mm">mm</option>
              <option value="cm">cm</option>
              <option value="in">in</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="photo-w-input" className="block text-[10px] text-slate-500">
                Width ({unit})
              </label>
              <input
                id="photo-w-input"
                type="number"
                step={unit === 'mm' ? 0.5 : 0.05}
                min={unit === 'mm' ? 10 : 0.4}
                max={unit === 'mm' ? 300 : 12}
                value={roundToDecimals(fromMm(customWidthMm, unit), unit === 'mm' ? 2 : 3)}
                onChange={(e) => {
                  const mm = toMm(Number(e.target.value), unit);
                  if (Number.isFinite(mm) && mm > 0) {
                    onCustomDimensionsChange(roundToDecimals(mm, 2), customHeightMm, isCustomSize);
                  }
                }}
                className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
              />
            </div>
            <div>
              <label htmlFor="photo-h-input" className="block text-[10px] text-slate-500">
                Height ({unit})
              </label>
              <input
                id="photo-h-input"
                type="number"
                step={unit === 'mm' ? 0.5 : 0.05}
                min={unit === 'mm' ? 10 : 0.4}
                max={unit === 'mm' ? 300 : 12}
                value={roundToDecimals(fromMm(customHeightMm, unit), unit === 'mm' ? 2 : 3)}
                onChange={(e) => {
                  const mm = toMm(Number(e.target.value), unit);
                  if (Number.isFinite(mm) && mm > 0) {
                    onCustomDimensionsChange(customWidthMm, roundToDecimals(mm, 2), isCustomSize);
                  }
                }}
                className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

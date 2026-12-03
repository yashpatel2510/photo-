import React from 'react';
import { RotateCcw } from 'lucide-react';
import {
  MARGIN_PRESETS,
  PAPER_PRESETS,
  createMarginsFromPreset,
} from '../data/paperPresets';
import { ALL_PRINT_PRESETS } from '../data/photoPresets';
import type {
  CuttingLineStyle,
  LanguageCode,
  MarginPresetId,
  PageOrientation,
  ThemePreference,
  Unit,
  UserPreferences,
} from '../types';
import { SUPPORTED_DPIS } from '../utils/dpiCalculator';

interface SettingsPageProps {
  preferences: UserPreferences;
  onUpdate: (
    updater: Partial<UserPreferences> | ((prev: UserPreferences) => UserPreferences)
  ) => void;
  onReset: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  preferences,
  onUpdate,
  onReset,
}) => {
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-[#0F172A] dark:text-slate-100">
              Preferences & Defaults
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Only non-sensitive UI defaults are stored locally. Photos and face data are never saved to LocalStorage.
            </p>
          </div>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset to Defaults
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
          <div>
            <label htmlFor="pref-lang" className="block font-semibold">
              Language
            </label>
            <select
              id="pref-lang"
              value={preferences.language}
              onChange={(e) =>
                onUpdate({ language: e.target.value as LanguageCode })
              }
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2"
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
              <option value="gu">ગુજરાતી (Gujarati)</option>
            </select>
          </div>

          <div>
            <label htmlFor="pref-theme" className="block font-semibold">
              Appearance Theme
            </label>
            <select
              id="pref-theme"
              value={preferences.theme}
              onChange={(e) =>
                onUpdate({ theme: e.target.value as ThemePreference })
              }
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2"
            >
              <option value="system">System Default</option>
              <option value="light">Light Mode</option>
              <option value="dark">Dark Mode</option>
            </select>
          </div>

          <div>
            <label htmlFor="pref-unit" className="block font-semibold">
              Display Units (Internal calculations always use mm)
            </label>
            <select
              id="pref-unit"
              value={preferences.unit}
              onChange={(e) => onUpdate({ unit: e.target.value as Unit })}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2"
            >
              <option value="mm">Millimetres (mm)</option>
              <option value="cm">Centimetres (cm)</option>
              <option value="in">Inches (in)</option>
            </select>
          </div>

          <div>
            <label htmlFor="pref-dpi" className="block font-semibold">
              Default Output DPI
            </label>
            <select
              id="pref-dpi"
              value={preferences.defaultDpi}
              onChange={(e) =>
                onUpdate({ defaultDpi: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2"
            >
              {SUPPORTED_DPIS.map((d) => (
                <option key={d} value={d}>
                  {d} DPI
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pref-paper" className="block font-semibold">
              Default Paper Size
            </label>
            <select
              id="pref-paper"
              value={preferences.defaultPaperId}
              onChange={(e) => onUpdate({ defaultPaperId: e.target.value })}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2"
            >
              {PAPER_PRESETS.filter((p) => p.id !== 'custom').map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pref-preset" className="block font-semibold">
              Default Photo Template
            </label>
            <select
              id="pref-preset"
              value={preferences.defaultPresetId}
              onChange={(e) => onUpdate({ defaultPresetId: e.target.value })}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2"
            >
              {ALL_PRINT_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pref-orient" className="block font-semibold">
              Default Orientation
            </label>
            <select
              id="pref-orient"
              value={preferences.defaultOrientation}
              onChange={(e) =>
                onUpdate({ defaultOrientation: e.target.value as PageOrientation })
              }
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2"
            >
              <option value="portrait">Portrait</option>
              <option value="landscape">Landscape</option>
            </select>
          </div>

          <div>
            <label htmlFor="pref-margin-preset" className="block font-semibold">
              Default Margins &amp; Gaps
            </label>
            <select
              id="pref-margin-preset"
              value={preferences.defaultMargins.preset}
              onChange={(e) => {
                const preset = e.target.value as MarginPresetId;
                if (preset === 'custom') return;
                const g = MARGIN_PRESETS[preset].gapMm;
                onUpdate({
                  defaultMargins: createMarginsFromPreset(preset),
                  defaultGaps: { x: g, y: g, linked: true },
                });
              }}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2"
            >
              {Object.entries(MARGIN_PRESETS).map(([id, cfg]) => (
                <option key={id} value={id}>
                  {cfg.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pref-cut-lines" className="block font-semibold">
              Default Cutting Guides
            </label>
            <select
              id="pref-cut-lines"
              value={preferences.defaultCuttingLines}
              onChange={(e) =>
                onUpdate({ defaultCuttingLines: e.target.value as CuttingLineStyle })
              }
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2"
            >
              <option value="none">None</option>
              <option value="dashed">Dashed Guides</option>
              <option value="solid">Solid Guides</option>
            </select>
          </div>

          <div className="flex items-end pb-1">
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={preferences.defaultCornerCropMarks}
                onChange={(e) =>
                  onUpdate({ defaultCornerCropMarks: e.target.checked })
                }
                className="h-4 w-4 rounded accent-[#2563EB]"
              />
              Enable Corner Crop Marks by Default
            </label>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-3.5 text-xs">
          <p className="font-semibold">Saved Printer Calibration</p>
          <p className="mt-1 text-slate-600 dark:text-slate-400">
            Printer: {preferences.calibration.printerLabel} · Status:{' '}
            {preferences.calibration.enabled ? 'Enabled for direct browser print' : 'Disabled (1:1 exact mm)'} · Scale X: {preferences.calibration.scaleX.toFixed(4)}, Y: {preferences.calibration.scaleY.toFixed(4)}
          </p>
        </div>
      </div>
    </div>
  );
};

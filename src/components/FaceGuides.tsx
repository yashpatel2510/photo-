import React from 'react';
import type { FaceGuideState, HeadGeometryRule } from '../types';

interface FaceGuidesProps {
  guides: FaceGuideState;
  headGeometry: HeadGeometryRule;
  onChange: (next: FaceGuideState) => void;
}

export const FaceGuidesOverlay: React.FC<{ guides: FaceGuideState }> = ({ guides }) => {
  if (!guides.visible) return null;

  const crownPct = guides.crownRatio * 100;
  const eyePct = guides.eyeRatio * 100;
  const chinPct = guides.chinRatio * 100;
  const centerLeft = 50 + guides.centerOffsetPct;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
    >
      {/* Head-height band */}
      <div
        className="absolute inset-x-0 border-y border-blue-400/70 bg-blue-500/10"
        style={{
          top: `${crownPct}%`,
          height: `${Math.max(5, chinPct - crownPct)}%`,
        }}
      />

      {/* Crown line */}
      <div
        className="absolute inset-x-0 border-t border-dashed border-emerald-400"
        style={{ top: `${crownPct}%` }}
      >
        <span className="ml-1.5 rounded bg-emerald-600/85 px-1 py-0.5 text-[9px] font-semibold text-white">
          Crown
        </span>
      </div>

      {/* Eye line */}
      <div
        className="absolute inset-x-0 border-t border-amber-400"
        style={{ top: `${eyePct}%` }}
      >
        <span className="ml-1.5 rounded bg-amber-600/85 px-1 py-0.5 text-[9px] font-semibold text-white">
          Eyes
        </span>
      </div>

      {/* Chin line */}
      <div
        className="absolute inset-x-0 border-t border-dashed border-emerald-400"
        style={{ top: `${chinPct}%` }}
      >
        <span className="ml-1.5 rounded bg-emerald-600/85 px-1 py-0.5 text-[9px] font-semibold text-white">
          Chin
        </span>
      </div>

      {/* Center vertical axis */}
      <div
        className="absolute inset-y-0 border-l border-dashed border-sky-300/85"
        style={{ left: `${centerLeft}%` }}
      />
    </div>
  );
};

export const FaceGuidesControls: React.FC<FaceGuidesProps> = ({
  guides,
  headGeometry,
  onChange,
}) => {
  const headSpanPct = Math.round((guides.chinRatio - guides.crownRatio) * 100);

  return (
    <div className="space-y-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-xs font-medium text-[#0F172A] dark:text-slate-100">
          <input
            type="checkbox"
            checked={guides.visible}
            onChange={(e) => onChange({ ...guides, visible: e.target.checked })}
            className="h-4 w-4 rounded accent-[#2563EB]"
          />
          Show Crown / Eyes / Chin Guides (Editor Only)
        </label>
        <span className="shrink-0 text-[11px] font-medium text-slate-600 dark:text-slate-300">
          Head band: {headSpanPct}%
        </span>
      </div>

      <p className="text-[11px] text-slate-600 dark:text-slate-400">{headGeometry.notes}</p>

      {guides.visible && (
        <div className="grid grid-cols-3 gap-2 pt-1">
          <div>
            <label htmlFor="guide-crown" className="block text-[10px] font-medium text-slate-600 dark:text-slate-400">
              Crown ({Math.round(guides.crownRatio * 100)}%)
            </label>
            <input
              id="guide-crown"
              type="range"
              min={3}
              max={30}
              value={Math.round(guides.crownRatio * 100)}
              onChange={(e) =>
                onChange({ ...guides, crownRatio: Number(e.target.value) / 100 })
              }
              className="w-full accent-[#2563EB]"
            />
          </div>
          <div>
            <label htmlFor="guide-eyes" className="block text-[10px] font-medium text-slate-600 dark:text-slate-400">
              Eyes ({Math.round(guides.eyeRatio * 100)}%)
            </label>
            <input
              id="guide-eyes"
              type="range"
              min={25}
              max={65}
              value={Math.round(guides.eyeRatio * 100)}
              onChange={(e) =>
                onChange({ ...guides, eyeRatio: Number(e.target.value) / 100 })
              }
              className="w-full accent-[#2563EB]"
            />
          </div>
          <div>
            <label htmlFor="guide-chin" className="block text-[10px] font-medium text-slate-600 dark:text-slate-400">
              Chin ({Math.round(guides.chinRatio * 100)}%)
            </label>
            <input
              id="guide-chin"
              type="range"
              min={55}
              max={95}
              value={Math.round(guides.chinRatio * 100)}
              onChange={(e) =>
                onChange({ ...guides, chinRatio: Number(e.target.value) / 100 })
              }
              className="w-full accent-[#2563EB]"
            />
          </div>
        </div>
      )}
    </div>
  );
};

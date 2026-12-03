import React, { useMemo, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import {
  DIGITAL_ONLY_PRESETS,
  GENERAL_STUDIO_PRESETS,
  OFFICIAL_REFERENCE_PRESETS,
} from '../data/photoPresets';
import { OFFICIAL_SOURCES } from '../data/officialSources';

export const SizeGuide: React.FC<{ onLaunchEditor: () => void }> = ({
  onLaunchEditor,
}) => {
  const [query, setQuery] = useState('');

  const filteredOfficial = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return OFFICIAL_REFERENCE_PRESETS;
    return OFFICIAL_REFERENCE_PRESETS.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.country.toLowerCase().includes(q) ||
        p.applicationChannel.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A] dark:text-slate-100">
            Passport & ID Photo Size Guide & Official Reference Register
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Exact physical millimetre dimensions, head-height framing guidance, digital pixel presets, and authority source links.
          </p>
        </div>
        <button
          type="button"
          onClick={onLaunchEditor}
          className="rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
        >
          Open Photo Maker
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
        <input
          type="search"
          aria-label="Search country or document size"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search country, passport, visa, 35x45, 50.8…"
          className="w-full rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 py-2 pl-9 pr-3 text-xs"
        />
      </div>

      {/* Official Reference Candidates */}
      <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
        <div className="border-b border-[#E2E8F0] dark:border-slate-800 px-5 py-3">
          <h2 className="text-sm font-bold text-[#0F172A] dark:text-slate-100">
            Official Reference Candidates (Verify Current Authority Rules Before Printing)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <caption className="sr-only">
              Official reference passport and visa photo dimensions
            </caption>
            <thead className="bg-[#0F172A] text-white">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-semibold">Document / Application</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Width × Height (mm)</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Framing & Head Geometry</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Status & Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
              {filteredOfficial.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-semibold text-[#0F172A] dark:text-slate-100">
                    <div>{p.name}</div>
                    <div className="text-[11px] font-normal text-slate-500">
                      {p.applicationChannel}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold whitespace-nowrap">
                    {p.minWidthMm != null
                      ? `${p.minWidthMm}–${p.maxWidthMm} × ${p.minHeightMm}–${p.maxHeightMm} mm`
                      : `${p.widthMm} × ${p.heightMm} mm`}
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    {p.headGeometry.notes}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                      Reference Candidate ({p.verificationDate})
                    </span>
                    {p.sourceUrl && (
                      <div className="mt-1">
                        <a
                          href={p.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] hover:underline"
                        >
                          Source
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Digital-Only Presets */}
      <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
        <div className="border-b border-[#E2E8F0] dark:border-slate-800 px-5 py-3">
          <h2 className="text-sm font-bold text-[#0F172A] dark:text-slate-100">
            Digital-Only Portal Presets (Separate From Physical Print Sheets)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 dark:bg-slate-800 text-[#0F172A] dark:text-slate-100">
              <tr>
                <th scope="col" className="px-4 py-2 font-semibold">Application</th>
                <th scope="col" className="px-4 py-2 font-semibold">Initial Pixel Requirement</th>
                <th scope="col" className="px-4 py-2 font-semibold">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
              {DIGITAL_ONLY_PRESETS.map((d) => (
                <tr key={d.id}>
                  <td className="px-4 py-2.5 font-semibold">{d.name}</td>
                  <td className="px-4 py-2.5 font-mono">
                    {d.digitalRequirement
                      ? `${d.digitalRequirement.widthPx} × ${d.digitalRequirement.heightPx} px`
                      : 'Custom'}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                    {d.digitalRequirement?.notes}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* General Studio Templates */}
      <section className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs space-y-3">
        <h2 className="text-sm font-bold text-[#0F172A] dark:text-slate-100">
          General-Purpose Studio Templates (Not Official Government Rules)
        </h2>
        <div className="flex flex-wrap gap-1.5">
          {GENERAL_STUDIO_PRESETS.map((g) => (
            <span
              key={g.id}
              className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-medium"
            >
              {g.name}
            </span>
          ))}
        </div>
      </section>

      {/* Full Official Reference Register */}
      <section className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs space-y-3">
        <h2 className="text-sm font-bold text-[#0F172A] dark:text-slate-100">
          Authority Reference Register
        </h2>
        <ul className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {OFFICIAL_SOURCES.map((s) => (
            <li
              key={s.id}
              className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 p-3 text-xs"
            >
              <p className="font-semibold text-[#0F172A] dark:text-slate-100">{s.title}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">{s.channel}</p>
              <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">{s.notes}</p>
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] hover:underline break-all"
              >
                {s.url}
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};

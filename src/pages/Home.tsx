import React from 'react';
import {
  ArrowRight,
  FileText,
  Layers,
  Maximize,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import type { PageRoute } from '../types';

interface HomeProps {
  onNavigate: (route: PageRoute) => void;
}

export const Home: React.FC<HomeProps> = ({ onNavigate }) => {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <section className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-[1.3fr_1fr]">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 dark:bg-blue-950/50 px-3 py-1 text-xs font-semibold text-[#2563EB] dark:text-blue-300">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              100% Client-Side · Exact Millimetre Engine · Zero Watermarks
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A] dark:text-slate-100 sm:text-3xl">
              Upload Once. Print Multiple.
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              PassportPrint Pro turns a single photograph into an exact-size passport or ID sheet—defaulting to 30 identical 35 × 45 mm photos on portrait A4 at 300 DPI—ready for PDF download or Actual Size printing.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('photo-maker')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-blue-700"
              >
                Open Photo Maker
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('print-studio')}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm font-semibold text-[#0F172A] dark:text-slate-100 hover:bg-slate-50"
              >
                Batch Print Studio
              </button>
              <button
                type="button"
                onClick={() => onNavigate('digital-resizer')}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm font-semibold text-[#0F172A] dark:text-slate-100 hover:bg-slate-50"
              >
                Digital KB Resizer
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40 p-3.5">
              <FileText className="h-5 w-5 text-[#2563EB]" aria-hidden="true" />
              <p className="mt-2 font-bold">Exact-Size PDF</p>
              <p className="mt-0.5 text-slate-500">
                Single & multi-page millimetre PDF with vector cut marks.
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40 p-3.5">
              <Layers className="h-5 w-5 text-[#2563EB]" aria-hidden="true" />
              <p className="mt-2 font-bold">Mixed Studio Batch</p>
              <p className="mt-0.5 text-slate-500">
                Combine multiple customers and photo sizes on one A4/A3 sheet.
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40 p-3.5">
              <Maximize className="h-5 w-5 text-[#2563EB]" aria-hidden="true" />
              <p className="mt-2 font-bold">Digital KB Compressor</p>
              <p className="mt-0.5 text-slate-500">
                Exact pixel presets and iterative KB target compression.
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40 p-3.5">
              <Printer className="h-5 w-5 text-[#2563EB]" aria-hidden="true" />
              <p className="mt-2 font-bold">100 mm Calibration</p>
              <p className="mt-0.5 text-slate-500">
                Measure physical ruler test sheets and fine-tune printer scale.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

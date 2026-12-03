import React from 'react';
import { TRANSLATIONS } from '../locales/translations';
import type { LanguageCode } from '../types';

export const HowToUse: React.FC<{ language: LanguageCode }> = ({ language }) => {
  const t = TRANSLATIONS[language];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-3">
        <h1 className="text-xl font-bold text-[#0F172A] dark:text-slate-100">
          How to Use PassportPrint Pro & Printing Guide
        </h1>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Follow this workflow to produce physically accurate passport and ID photo sheets at home, in a photo studio, or at a cyber café.
        </p>

        <ol className="list-decimal space-y-2 pl-5 text-xs text-slate-700 dark:text-slate-300">
          <li>
            <strong>Upload or Capture One Photograph:</strong> Drag & drop, browse, paste (Ctrl/Cmd+V), or capture from webcam. Your untouched original remains only in session memory.
          </li>
          <li>
            <strong>Select Official Document Mode or General Studio Mode:</strong> Choose a country preset or studio template. Official mode locks prohibited retouching and background replacements.
          </li>
          <li>
            <strong>Crop & Align:</strong> Align crown, eye line, and chin using the guides and review advisory quality checks.
          </li>
          <li>
            <strong>Choose Paper & Layout:</strong> Default is A4 portrait (210 × 297 mm), 35 × 45 mm, 5 mm margins, 2 mm gaps = 30 identical photos per sheet (5 × 6 grid).
          </li>
          <li>
            <strong>Download Exact-Size PDF & Print at Actual Size:</strong> Always print at 100% / Actual Size and verify with the 100 mm calibration tool.
          </li>
        </ol>
      </section>

      <section className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-3">
        <h2 className="text-base font-bold text-[#0F172A] dark:text-slate-100">
          Direct Printing Instructions (Actual Size)
        </h2>
        <ol className="list-decimal space-y-1.5 pl-5 text-xs text-slate-700 dark:text-slate-300">
          {t.printInstructions.map((step, idx) => (
            <li key={idx}>{step}</li>
          ))}
        </ol>
      </section>

      <section className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-3 text-xs">
        <h2 className="text-base font-bold text-[#0F172A] dark:text-slate-100">
          Photo Paper, Printers & Safe Cutting Guide
        </h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 p-3">
            <h3 className="font-bold">Paper Finishes</h3>
            <p className="mt-1 text-slate-600 dark:text-slate-400">
              Glossy, matte, and semi-gloss (lustre) photo papers work best. Always check country-specific media rules (for example, Australia or Canada may restrict matte vs glossy finishes).
            </p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 p-3">
            <h3 className="font-bold">Printers & Weight</h3>
            <p className="mt-1 text-slate-600 dark:text-slate-400">
              Inkjet, colour laser, and dye-sublimation printers have different media thickness limits. General 180–260 GSM photo paper is suitable only if your printer feed supports that weight.
            </p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 p-3">
            <h3 className="font-bold">Drying & Cutting</h3>
            <p className="mt-1 text-slate-600 dark:text-slate-400">
              Let inkjet dye prints dry flat for 10–15 minutes before stacking or cutting. Use a sharp rotary trimmer or steel ruler + craft blade along corner crop marks.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-3 text-xs">
        <h2 className="text-base font-bold text-[#0F172A] dark:text-slate-100">
          Frequently Asked Questions (FAQ)
        </h2>
        <dl className="space-y-3">
          <div>
            <dt className="font-bold">Are my photos uploaded to any server?</dt>
            <dd className="mt-0.5 text-slate-600 dark:text-slate-400">
              No. Cropping, adjustments, PDF generation, and image exports happen locally inside your browser session.
            </dd>
          </div>
          <div>
            <dt className="font-bold">Why did my printed photos come out slightly smaller than 35 × 45 mm?</dt>
            <dd className="mt-0.5 text-slate-600 dark:text-slate-400">
              Most printers default to "Fit to Page" or apply borderless enlargement. Download the exact-size PDF, print at 100% / Actual Size, and measure the 100 mm Calibration Sheet.
            </dd>
          </div>
          <div>
            <dt className="font-bold">Does PassportPrint Pro guarantee passport or visa acceptance?</dt>
            <dd className="mt-0.5 text-slate-600 dark:text-slate-400">
              No software can certify official government acceptance. Always verify the latest authority instructions, channel rules (e.g., commercial photographer requirements in Canada), and physical print dimensions.
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
};

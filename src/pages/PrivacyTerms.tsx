import React from 'react';

export const PrivacyTerms: React.FC<{ section: 'privacy' | 'terms' }> = ({
  section,
}) => {
  return (
    <div className="mx-auto max-w-3xl rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-4 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
      {section === 'privacy' ? (
        <>
          <h1 className="text-xl font-bold text-[#0F172A] dark:text-slate-100">
            Privacy Policy — PassportPrint Pro
          </h1>
          <p>
            <strong>Local Browser Processing:</strong> PassportPrint Pro processes uploaded and captured photographs locally inside your browser session using HTML5 Canvas, Web Workers, and client-side PDF/image generation. Photographs are never uploaded to any remote server or third-party AI API.
          </p>
          <p>
            <strong>Session Memory Only:</strong> Original and cropped images are held solely in temporary browser memory and Object URLs. They are never saved to LocalStorage, IndexedDB, cookies, or Service Worker caches. Clicking <em>Clear Session</em>, <em>Remove</em>, or closing your browser tab releases image buffers immediately.
          </p>
          <p>
            <strong>Non-Sensitive Preferences:</strong> LocalStorage is used exclusively for user interface preferences such as default paper size, DPI, margins, units, theme, language, and optional printer calibration ratios.
          </p>
          <p>
            <strong>No Tracking or Biometric Storage:</strong> We do not run analytics trackers, third-party ad scripts, identity recognition, or face landmark persistence. Metadata is stripped from exported images (except physical DPI resolution tags).
          </p>
        </>
      ) : (
        <>
          <h1 className="text-xl font-bold text-[#0F172A] dark:text-slate-100">
            Terms of Use & Official Disclaimer
          </h1>
          <p>
            <strong>No Guarantee of Official Acceptance:</strong> PassportPrint Pro provides layout, cropping, advisory quality checks, and reference dimension templates as productivity tools. Official passport, visa, and ID authorities frequently update photo rules and may require commercial photographers, stamped back-of-print details, specific photographic paper, or unedited original files.
          </p>
          <p>
            <strong>User Verification Responsibility:</strong> You are solely responsible for verifying current authority requirements via the official links in the Size Guide before printing or submitting photographs.
          </p>
          <p>
            <strong>Physical Print Accuracy:</strong> While exported PDFs use exact millimetre geometry, actual physical print dimensions depend on your printer driver scaling, paper tray alignment, and browser print settings. Always measure a calibration test print before producing a batch.
          </p>
        </>
      )}
    </div>
  );
};

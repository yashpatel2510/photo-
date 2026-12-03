# PassportPrint Pro

**Upload Once. Print Multiple.** — A client-side passport photo maker, digital KB resizer, and exact-millimetre A4 print studio built with React, TypeScript, Vite, Tailwind CSS, jsPDF, and Canvas API.

## Key Capabilities

- **Single Millimetre-Based Layout Engine** (`src/utils/layoutEngine.ts`): Computes exact grids, margins, gaps, alignment, multi-page jobs (`PagesRequired = ceil(RequestedCopies / Capacity)`), and rotated extra-strip packing independently of screen DPI.
- **Official Document Mode vs. General Studio Mode**:
  - Official mode preserves real appearance and locks beauty filters, colour tweaks, and digital background alterations.
  - Studio mode provides brightness, contrast, exposure, saturation, temperature, sharpness, grayscale, and a local edge-color background matte + manual erase/restore brushes with feathering.
- **Preset Database & Reference Register** (`src/data/photoPresets.ts`, `src/data/officialSources.ts`): Includes India, USA (exact `50.8 × 50.8 mm` for 2 × 2 in), UK, Germany Schengen, Canada, Australia, China, and Japan reference candidates with source links and country-specific head-height guides, plus general studio templates and separate digital-only presets.
- **Exact-Size Vector PDF & Physical-DPI Raster Exports**:
  - Multi-page PDF export via `jsPDF` with reused image assets and vector cutting/crop marks.
  - Full-sheet JPG/PNG/ZIP and single-photo export with embedded physical DPI metadata (`pHYs` for PNG, `JFIF APP0` for JPEG).
- **Digital Photo Resizer & KB Compressor** (`src/pages/DigitalResizer.tsx`): Iterative binary-search JPEG compression for exact KB/MB targets without changing required pixel dimensions.
- **Direct Printing & 100 mm Calibration Tool**: Dedicated `@media print` sheet view + downloadable 100 mm ruler calibration sheet with optional explicit X/Y printer scale preference.
- **Advanced Studio Batch Mode** (`src/pages/PrintStudio.tsx`): Pack multiple customer photos and mixed sizes onto one sheet with overlap detection, slot locks, and optional outside-photo captions.
- **Privacy & Offline PWA**: Session-memory photo storage (no server uploads, no LocalStorage photo persistence), English / Hindi / Gujarati localization, light/dark/system themes, and offline app-shell caching (`public/sw.js`).

## Installation & Scripts

```bash
npm install
npm run dev       # Start local development server
npm run build     # Type-check and build production bundle into dist/
npm run preview   # Preview production build locally
npm run test:run  # Run Vitest unit & UI test suite
npm run lint      # Run oxlint checks
```

## Deployment

Build the static bundle with `npm run build` and deploy the `dist/` directory to any HTTPS static host (Cloudflare Pages, Netlify, Vercel, GitHub Pages, or Nginx). Ensure HTTPS is enabled for camera capture and Service Worker offline caching.

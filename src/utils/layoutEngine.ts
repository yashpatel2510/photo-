import type {
  GridAlignment,
  LayoutEngineResult,
  MarginsMm,
  PageOrientation,
  PlacedPhotoSlot,
} from '../types';

const EPS = 1e-6;
export const MAX_SAFE_COPIES = 1000;
export const MAX_SAFE_PAGES = 100;

export interface LayoutEngineInput {
  paperWidthMm: number;
  paperHeightMm: number;
  orientation: PageOrientation;
  photoWidthMm: number;
  photoHeightMm: number;
  margins: Pick<MarginsMm, 'top' | 'right' | 'bottom' | 'left'>;
  gapXMm: number;
  gapYMm: number;
  alignment: GridAlignment;
  manualCols?: number | null;
  manualRows?: number | null;
  allowRotatedPacking?: boolean;
  quantityMode: 'fill-page' | 'custom';
  requestedCopies: number;
  fillFinalPage?: boolean;
  skipFirstSlots?: number;
}

function isPositiveFinite(val: number): boolean {
  return Number.isFinite(val) && val > 0;
}

function isNonNegativeFinite(val: number): boolean {
  return Number.isFinite(val) && val >= 0;
}

/**
 * Computes exact upright grid capacity for a given usable area and tile dimensions.
 */
export function computeGridCapacity(
  usableWidthMm: number,
  usableHeightMm: number,
  tileWidthMm: number,
  tileHeightMm: number,
  gapXMm: number,
  gapYMm: number
): { cols: number; rows: number; capacity: number } {
  if (
    !isPositiveFinite(usableWidthMm) ||
    !isPositiveFinite(usableHeightMm) ||
    !isPositiveFinite(tileWidthMm) ||
    !isPositiveFinite(tileHeightMm) ||
    !isNonNegativeFinite(gapXMm) ||
    !isNonNegativeFinite(gapYMm)
  ) {
    return { cols: 0, rows: 0, capacity: 0 };
  }

  if (tileWidthMm > usableWidthMm + EPS || tileHeightMm > usableHeightMm + EPS) {
    return { cols: 0, rows: 0, capacity: 0 };
  }

  const cols = Math.floor((usableWidthMm + gapXMm + EPS) / (tileWidthMm + gapXMm));
  const rows = Math.floor((usableHeightMm + gapYMm + EPS) / (tileHeightMm + gapYMm));

  if (cols <= 0 || rows <= 0) {
    return { cols: 0, rows: 0, capacity: 0 };
  }

  return { cols, rows, capacity: cols * rows };
}

/**
 * Millimetre-based layout engine (single source of truth for preview, image export, PDF, and direct print).
 */
export function calculatePrintLayout(input: LayoutEngineInput): LayoutEngineResult {
  const warnings: string[] = [];

  const rawPW = input.paperWidthMm;
  const rawPH = input.paperHeightMm;
  const pw = input.orientation === 'landscape' ? Math.max(rawPW, rawPH) : rawPW;
  const ph = input.orientation === 'landscape' ? Math.min(rawPW, rawPH) : rawPH;
  // Note: if custom paper is already wider than tall in portrait, respect orientation swap explicitly:
  const orientedPW = input.orientation === 'landscape' ? rawPH : rawPW;
  const orientedPH = input.orientation === 'landscape' ? rawPW : rawPH;
  void pw;
  void ph;

  const w = input.photoWidthMm;
  const h = input.photoHeightMm;
  const { top: mt, right: mr, bottom: mb, left: ml } = input.margins;
  const gx = input.gapXMm;
  const gy = input.gapYMm;

  const makeInvalid = (error: string): LayoutEngineResult => ({
    valid: false,
    error,
    paperWidthMm: Number.isFinite(orientedPW) ? orientedPW : 0,
    paperHeightMm: Number.isFinite(orientedPH) ? orientedPH : 0,
    usableWidthMm: 0,
    usableHeightMm: 0,
    photoWidthMm: Number.isFinite(w) ? w : 0,
    photoHeightMm: Number.isFinite(h) ? h : 0,
    maxCols: 0,
    maxRows: 0,
    cols: 0,
    rows: 0,
    capacityPerPage: 0,
    rotatedCapacityPerPage: 0,
    gridWidthMm: 0,
    gridHeightMm: 0,
    startXMm: 0,
    startYMm: 0,
    totalCopies: 0,
    pagesRequired: 0,
    unusedAreaPct: 100,
    slots: [],
    skippedSlots: [],
    warnings,
  });

  if (!isPositiveFinite(orientedPW) || !isPositiveFinite(orientedPH)) {
    return makeInvalid('Paper dimensions must be positive finite numbers.');
  }
  if (!isPositiveFinite(w) || !isPositiveFinite(h)) {
    return makeInvalid('Photo dimensions must be positive finite numbers.');
  }
  if (
    !isNonNegativeFinite(mt) ||
    !isNonNegativeFinite(mr) ||
    !isNonNegativeFinite(mb) ||
    !isNonNegativeFinite(ml)
  ) {
    return makeInvalid('Margins cannot be negative or non-finite.');
  }
  if (!isNonNegativeFinite(gx) || !isNonNegativeFinite(gy)) {
    return makeInvalid('Horizontal and vertical gaps cannot be negative or non-finite.');
  }

  if (ml === 0 || mr === 0 || mt === 0 || mb === 0) {
    warnings.push(
      'Zero margins may exceed physical printer non-printable areas. Printers vary; measure a test print before a batch.'
    );
  }

  const uw = orientedPW - ml - mr;
  const uh = orientedPH - mt - mb;

  if (uw <= EPS || uh <= EPS) {
    return makeInvalid('Usable paper area is zero or negative after subtracting margins.');
  }

  const upright = computeGridCapacity(uw, uh, w, h, gx, gy);
  const rotatedGrid = computeGridCapacity(uw, uh, h, w, gx, gy);

  if (upright.capacity === 0 && !(input.allowRotatedPacking && rotatedGrid.capacity > 0)) {
    return makeInvalid(
      `Photo size (${w} × ${h} mm) does not fit inside usable paper area (${uw.toFixed(1)} × ${uh.toFixed(1)} mm).`
    );
  }

  // Determine whether we use upright grid or rotated packing if explicitly allowed and upright fails or user chooses rotated
  let tileW = w;
  let tileH = h;
  let tileRotated = false;
  let maxCols = upright.cols;
  let maxRows = upright.rows;

  if (upright.capacity === 0 && input.allowRotatedPacking && rotatedGrid.capacity > 0) {
    tileW = h;
    tileH = w;
    tileRotated = true;
    maxCols = rotatedGrid.cols;
    maxRows = rotatedGrid.rows;
    warnings.push('Rotated 90° grid used because upright orientation does not fit.');
  }

  let cols = maxCols;
  let rows = maxRows;

  if (input.manualCols != null) {
    if (!Number.isInteger(input.manualCols) || input.manualCols < 1) {
      return makeInvalid('Manual columns must be a positive integer.');
    }
    if (input.manualCols > maxCols) {
      return makeInvalid(
        `Manual columns (${input.manualCols}) exceeds maximum fit (${maxCols}) for current margins and gaps.`
      );
    }
    cols = input.manualCols;
  }

  if (input.manualRows != null) {
    if (!Number.isInteger(input.manualRows) || input.manualRows < 1) {
      return makeInvalid('Manual rows must be a positive integer.');
    }
    if (input.manualRows > maxRows) {
      return makeInvalid(
        `Manual rows (${input.manualRows}) exceeds maximum fit (${maxRows}) for current margins and gaps.`
      );
    }
    rows = input.manualRows;
  }

  const gridCapacity = cols * rows;

  // Optional mixed packing: extra rotated strip below/beside main upright grid when enabled
  const extraSlotsTemplate: Array<{ xRel: number; yRel: number; w: number; h: number; rotated: boolean }> = [];
  if (input.allowRotatedPacking && !tileRotated && input.manualCols == null && input.manualRows == null) {
    const mainGridW = cols * tileW + (cols - 1) * gx;
    const mainGridH = rows * tileH + (rows - 1) * gy;
    const remRightW = uw - mainGridW - gx;
    const remBottomH = uh - mainGridH - gy;

    // Check bottom strip for 90-degree rotated photos
    if (remBottomH + EPS >= tileW && uw + EPS >= tileH) {
      const stripCols = Math.floor((uw + gx + EPS) / (tileH + gx));
      const stripRows = Math.floor((remBottomH + gy + EPS) / (tileW + gy));
      for (let r = 0; r < stripRows; r++) {
        for (let c = 0; c < stripCols; c++) {
          extraSlotsTemplate.push({
            xRel: c * (tileH + gx),
            yRel: mainGridH + gy + r * (tileW + gy),
            w: tileH,
            h: tileW,
            rotated: true,
          });
        }
      }
    } else if (remRightW + EPS >= tileH && uh + EPS >= tileW) {
      const stripCols = Math.floor((remRightW + gx + EPS) / (tileH + gx));
      const stripRows = Math.floor((uh + gy + EPS) / (tileW + gy));
      for (let r = 0; r < stripRows; r++) {
        for (let c = 0; c < stripCols; c++) {
          extraSlotsTemplate.push({
            xRel: mainGridW + gy + c * (tileH + gx),
            yRel: r * (tileW + gy),
            w: tileH,
            h: tileW,
            rotated: true,
          });
        }
      }
    }
  }

  const capacityPerPage = gridCapacity + extraSlotsTemplate.length;
  const skipFirstSlots = input.skipFirstSlots ?? 0;

  if (!Number.isInteger(skipFirstSlots) || skipFirstSlots < 0) {
    return makeInvalid('Skipped slots count must be a non-negative integer.');
  }
  if (skipFirstSlots >= capacityPerPage) {
    return makeInvalid(
      `Cannot skip ${skipFirstSlots} slots when page capacity is only ${capacityPerPage}.`
    );
  }

  const firstPageCapacity = capacityPerPage - skipFirstSlots;

  let requestedCopies = firstPageCapacity;
  if (input.quantityMode === 'custom') {
    if (!Number.isInteger(input.requestedCopies) || input.requestedCopies < 1) {
      return makeInvalid('Requested copies must be at least 1.');
    }
    if (input.requestedCopies > MAX_SAFE_COPIES) {
      return makeInvalid(`Requested copies cannot exceed ${MAX_SAFE_COPIES} per job.`);
    }
    requestedCopies = input.requestedCopies;
  }

  const pagesRequired =
    requestedCopies <= firstPageCapacity
      ? 1
      : 1 + Math.ceil((requestedCopies - firstPageCapacity) / capacityPerPage);
  if (pagesRequired > MAX_SAFE_PAGES) {
    return makeInvalid(`Job requires ${pagesRequired} pages, exceeding safe limit (${MAX_SAFE_PAGES}).`);
  }

  const totalCopies =
    input.quantityMode === 'custom' && input.fillFinalPage
      ? pagesRequired === 1
        ? firstPageCapacity
        : firstPageCapacity + (pagesRequired - 1) * capacityPerPage
      : requestedCopies;

  const gridW = cols * tileW + (cols - 1) * gx;
  const gridH = rows * tileH + (rows - 1) * gy;

  // Alignment calculation for the primary grid (or full packed bounding box)
  const packedW =
    extraSlotsTemplate.length > 0
      ? Math.max(gridW, ...extraSlotsTemplate.map((s) => s.xRel + s.w))
      : gridW;
  const packedH =
    extraSlotsTemplate.length > 0
      ? Math.max(gridH, ...extraSlotsTemplate.map((s) => s.yRel + s.h))
      : gridH;

  let startX = ml;
  let startY = mt;

  if (input.alignment === 'center') {
    startX = ml + (uw - packedW) / 2;
    startY = mt + (uh - packedH) / 2;
  } else if (input.alignment === 'top-center') {
    startX = ml + (uw - packedW) / 2;
    startY = mt;
  } else {
    // top-left
    startX = ml;
    startY = mt;
  }

  // Validate boundaries with floating-point tolerance
  if (
    startX < ml - EPS ||
    startY < mt - EPS ||
    startX + packedW > orientedPW - mr + EPS ||
    startY + packedH > orientedPH - mb + EPS
  ) {
    return makeInvalid('Computed photo grid exceeds page margin boundaries.');
  }

  const slots: PlacedPhotoSlot[] = [];
  const skippedSlots: PlacedPhotoSlot[] = [];
  let remaining = totalCopies;
  let remainingToSkip = skipFirstSlots;

  for (let pageIndex = 0; pageIndex < pagesRequired; pageIndex++) {
    let placedOnPage = 0;

    for (
      let row = 0;
      row < rows && (remaining > 0 || (pageIndex === 0 && remainingToSkip > 0));
      row++
    ) {
      for (
        let col = 0;
        col < cols && (remaining > 0 || (pageIndex === 0 && remainingToSkip > 0));
        col++
      ) {
        const xMm = Number((startX + col * (tileW + gx)).toFixed(4));
        const yMm = Number((startY + row * (tileH + gy)).toFixed(4));
        const candidateSlot: PlacedPhotoSlot = {
          id: `p${pageIndex}-r${row}-c${col}`,
          pageIndex,
          col,
          row,
          xMm,
          yMm,
          widthMm: tileW,
          heightMm: tileH,
          rotated: tileRotated,
        };

        if (pageIndex === 0 && remainingToSkip > 0) {
          skippedSlots.push(candidateSlot);
          remainingToSkip--;
        } else if (remaining > 0) {
          slots.push(candidateSlot);
          remaining--;
          placedOnPage++;
        }
      }
    }

    for (
      let idx = 0;
      idx < extraSlotsTemplate.length &&
      (remaining > 0 || (pageIndex === 0 && remainingToSkip > 0));
      idx++
    ) {
      const ext = extraSlotsTemplate[idx];
      const candidateSlot: PlacedPhotoSlot = {
        id: `p${pageIndex}-ext${idx}`,
        pageIndex,
        col: cols + idx,
        row: rows,
        xMm: Number((startX + ext.xRel).toFixed(4)),
        yMm: Number((startY + ext.yRel).toFixed(4)),
        widthMm: ext.w,
        heightMm: ext.h,
        rotated: ext.rotated,
      };

      if (pageIndex === 0 && remainingToSkip > 0) {
        skippedSlots.push(candidateSlot);
        remainingToSkip--;
      } else if (remaining > 0) {
        slots.push(candidateSlot);
        remaining--;
        placedOnPage++;
      }
    }

    void placedOnPage;
  }

  const usedAreaFirstPage = slots
    .filter((s) => s.pageIndex === 0)
    .reduce((acc, s) => acc + s.widthMm * s.heightMm, 0);
  const paperArea = orientedPW * orientedPH;
  const unusedAreaPct = Number(
    Math.max(0, Math.min(100, ((paperArea - usedAreaFirstPage) / paperArea) * 100)).toFixed(1)
  );

  return {
    valid: true,
    paperWidthMm: orientedPW,
    paperHeightMm: orientedPH,
    usableWidthMm: Number(uw.toFixed(4)),
    usableHeightMm: Number(uh.toFixed(4)),
    photoWidthMm: w,
    photoHeightMm: h,
    maxCols,
    maxRows,
    cols,
    rows,
    capacityPerPage,
    rotatedCapacityPerPage: rotatedGrid.capacity,
    gridWidthMm: Number(gridW.toFixed(4)),
    gridHeightMm: Number(gridH.toFixed(4)),
    startXMm: Number(startX.toFixed(4)),
    startYMm: Number(startY.toFixed(4)),
    totalCopies,
    pagesRequired,
    unusedAreaPct,
    slots,
    skippedSlots,
    warnings,
  };
}

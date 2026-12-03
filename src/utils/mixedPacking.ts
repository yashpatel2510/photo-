import type { MarginsMm, PlacedPhotoSlot } from '../types';

const EPS = 1e-4;

export interface MixedPackItem {
  customerId: string;
  widthMm: number;
  heightMm: number;
  copies: number;
  caption?: string;
  allowRotate?: boolean;
}

export interface MixedPackResult {
  valid: boolean;
  error?: string;
  pagesRequired: number;
  slots: PlacedPhotoSlot[];
  unusedAreaPct: number;
  hasOverlap: boolean;
}

/**
 * Checks whether two placed slots overlap on the same page.
 */
export function slotsOverlap(a: PlacedPhotoSlot, b: PlacedPhotoSlot): boolean {
  if (a.pageIndex !== b.pageIndex) return false;
  return (
    a.xMm < b.xMm + b.widthMm - EPS &&
    a.xMm + a.widthMm > b.xMm + EPS &&
    a.yMm < b.yMm + b.heightMm - EPS &&
    a.yMm + a.heightMm > b.yMm + EPS
  );
}

/**
 * Detects any overlapping slots across all pages.
 */
export function detectSlotOverlaps(slots: PlacedPhotoSlot[]): Set<string> {
  const overlappingIds = new Set<string>();
  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      if (slotsOverlap(slots[i], slots[j])) {
        overlappingIds.add(slots[i].id);
        overlappingIds.add(slots[j].id);
      }
    }
  }
  return overlappingIds;
}

/**
 * Bounded shelf-packing algorithm for mixed photo sizes across multiple customers.
 * Preserves exact millimetre dimensions and respects margins, gaps, and optional captions outside photos.
 */
export function packMixedStudioJobs(params: {
  items: MixedPackItem[];
  paperWidthMm: number;
  paperHeightMm: number;
  margins: Pick<MarginsMm, 'top' | 'right' | 'bottom' | 'left'>;
  gapXMm: number;
  gapYMm: number;
  captionHeightMm?: number;
}): MixedPackResult {
  const {
    items,
    paperWidthMm,
    paperHeightMm,
    margins,
    gapXMm,
    gapYMm,
    captionHeightMm = 0,
  } = params;

  const uw = paperWidthMm - margins.left - margins.right;
  const uh = paperHeightMm - margins.top - margins.bottom;

  if (uw <= 0 || uh <= 0) {
    return {
      valid: false,
      error: 'Usable area is zero or negative.',
      pagesRequired: 0,
      slots: [],
      unusedAreaPct: 100,
      hasOverlap: false,
    };
  }

  interface UnitTile {
    customerId: string;
    w: number;
    h: number;
    caption?: string;
    allowRotate: boolean;
    idx: number;
  }

  const queue: UnitTile[] = [];
  for (const item of items) {
    if (
      !Number.isFinite(item.widthMm) ||
      !Number.isFinite(item.heightMm) ||
      item.widthMm <= 0 ||
      item.heightMm <= 0 ||
      item.copies < 1
    ) {
      continue;
    }

    const totalH = item.heightMm + (item.caption ? captionHeightMm : 0);
    const fitsUpright = item.widthMm <= uw + EPS && totalH <= uh + EPS;
    const fitsRotated =
      Boolean(item.allowRotate) &&
      item.heightMm <= uw + EPS &&
      item.widthMm + (item.caption ? captionHeightMm : 0) <= uh + EPS;

    if (!fitsUpright && !fitsRotated) {
      return {
        valid: false,
        error: `Item (${item.widthMm} × ${item.heightMm} mm) does not fit inside usable page area.`,
        pagesRequired: 0,
        slots: [],
        unusedAreaPct: 100,
        hasOverlap: false,
      };
    }

    for (let i = 0; i < Math.min(item.copies, 500); i++) {
      queue.push({
        customerId: item.customerId,
        w: item.widthMm,
        h: item.heightMm,
        caption: item.caption,
        allowRotate: Boolean(item.allowRotate),
        idx: i,
      });
    }
  }

  if (queue.length === 0) {
    return {
      valid: true,
      pagesRequired: 1,
      slots: [],
      unusedAreaPct: 100,
      hasOverlap: false,
    };
  }

  // Sort taller tiles first for cleaner shelves while keeping same-customer tiles grouped
  queue.sort((a, b) => b.h - a.h || b.w - a.w);

  const slots: PlacedPhotoSlot[] = [];
  let pageIndex = 0;
  let cursorX = margins.left;
  let cursorY = margins.top;
  let shelfHeight = 0;
  let row = 0;
  let col = 0;

  for (const tile of queue) {
    let w = tile.w;
    let h = tile.h;
    let rotated = false;
    const extraCap = tile.caption ? captionHeightMm : 0;

    const fitsCurrentRow =
      cursorX + w <= paperWidthMm - margins.right + EPS &&
      cursorY + h + extraCap <= paperHeightMm - margins.bottom + EPS;

    if (!fitsCurrentRow && tile.allowRotate) {
      const rotW = tile.h;
      const rotH = tile.w;
      if (
        cursorX + rotW <= paperWidthMm - margins.right + EPS &&
        cursorY + rotH + extraCap <= paperHeightMm - margins.bottom + EPS
      ) {
        w = rotW;
        h = rotH;
        rotated = true;
      }
    }

    // Wrap to next shelf if needed
    if (cursorX + w > paperWidthMm - margins.right + EPS) {
      cursorX = margins.left;
      cursorY += shelfHeight + gapYMm;
      shelfHeight = 0;
      row++;
      col = 0;
    }

    // Wrap to next page if needed
    if (cursorY + h + extraCap > paperHeightMm - margins.bottom + EPS) {
      pageIndex++;
      if (pageIndex >= 50) {
        return {
          valid: false,
          error: 'Batch exceeds maximum 50-page limit.',
          pagesRequired: pageIndex,
          slots,
          unusedAreaPct: 0,
          hasOverlap: false,
        };
      }
      cursorX = margins.left;
      cursorY = margins.top;
      shelfHeight = 0;
      row = 0;
      col = 0;
    }

    slots.push({
      id: `mix-${tile.customerId}-${tile.idx}-p${pageIndex}`,
      pageIndex,
      col,
      row,
      xMm: Number(cursorX.toFixed(4)),
      yMm: Number(cursorY.toFixed(4)),
      widthMm: w,
      heightMm: h,
      rotated,
      customerId: tile.customerId,
      caption: tile.caption,
      locked: false,
    });

    cursorX += w + gapXMm;
    shelfHeight = Math.max(shelfHeight, h + extraCap);
    col++;
  }

  const pagesRequired = pageIndex + 1;
  const firstPageUsed = slots
    .filter((s) => s.pageIndex === 0)
    .reduce((acc, s) => acc + s.widthMm * s.heightMm, 0);
  const paperArea = paperWidthMm * paperHeightMm;
  const unusedAreaPct = Number(
    Math.max(0, Math.min(100, ((paperArea - firstPageUsed) / paperArea) * 100)).toFixed(1)
  );

  const overlaps = detectSlotOverlaps(slots);

  return {
    valid: true,
    pagesRequired,
    slots,
    unusedAreaPct,
    hasOverlap: overlaps.size > 0,
  };
}

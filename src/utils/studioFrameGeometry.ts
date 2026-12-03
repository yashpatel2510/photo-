import type { StudioFrameSettings } from '../types';

export const DEFAULT_STUDIO_FRAME: StudioFrameSettings = {
  enabled: false,
  whiteMarginMm: 1.8,
  topMarginExtraMm: 1.4,
  innerBorderColor: '#0F172A',
  innerBorderThicknessMm: 0.15,
  outerCutBorder: 'none',
  outerCutColor: '#64748B',
  jobCode: '',
};

export interface FramedSlotGeometry {
  /** Outer cut card bounds (unchanged slot dimensions) */
  outerX: number;
  outerY: number;
  outerW: number;
  outerH: number;
  /** Inner photograph rectangle inside white margin */
  photoX: number;
  photoY: number;
  photoW: number;
  photoH: number;
  /** Top-left white strip baseline position for optional job code */
  jobCodeText: string;
  jobCodeX: number;
  jobCodeY: number;
  hasWhiteFrame: boolean;
}

/**
 * Computes exact inner photo bounds and optional top-left reference code placement
 * inside a slot without altering the physical outer cut dimensions.
 */
export function computeFramedSlotGeometry(
  slot: { xMm: number; yMm: number; widthMm: number; heightMm: number },
  frame?: StudioFrameSettings
): FramedSlotGeometry {
  if (!frame || !frame.enabled) {
    return {
      outerX: slot.xMm,
      outerY: slot.yMm,
      outerW: slot.widthMm,
      outerH: slot.heightMm,
      photoX: slot.xMm,
      photoY: slot.yMm,
      photoW: slot.widthMm,
      photoH: slot.heightMm,
      jobCodeText: '',
      jobCodeX: slot.xMm,
      jobCodeY: slot.yMm,
      hasWhiteFrame: false,
    };
  }

  const jobCodeText = frame.jobCode.trim().slice(0, 14);
  const padX = Math.max(0, Math.min(frame.whiteMarginMm, slot.widthMm * 0.22));
  const padBottom = Math.max(0, Math.min(frame.whiteMarginMm, slot.heightMm * 0.22));
  const padTop = Math.max(
    0,
    Math.min(
      frame.whiteMarginMm + (jobCodeText ? frame.topMarginExtraMm : 0),
      slot.heightMm * 0.28
    )
  );

  const photoW = Math.max(1, slot.widthMm - 2 * padX);
  const photoH = Math.max(1, slot.heightMm - padTop - padBottom);

  return {
    outerX: slot.xMm,
    outerY: slot.yMm,
    outerW: slot.widthMm,
    outerH: slot.heightMm,
    photoX: Number((slot.xMm + padX).toFixed(4)),
    photoY: Number((slot.yMm + padTop).toFixed(4)),
    photoW: Number(photoW.toFixed(4)),
    photoH: Number(photoH.toFixed(4)),
    jobCodeText,
    jobCodeX: Number((slot.xMm + padX).toFixed(4)),
    jobCodeY: Number((slot.yMm + Math.max(1.8, padTop - 0.8)).toFixed(4)),
    hasWhiteFrame: true,
  };
}

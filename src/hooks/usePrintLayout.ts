import { useMemo, useState } from 'react';
import { createMarginsFromPreset, getPaperById } from '../data/paperPresets';
import type { PrintSheetSettings, UserPreferences } from '../types';
import { calculatePrintLayout } from '../utils/layoutEngine';
import { DEFAULT_STUDIO_FRAME } from '../utils/studioFrameGeometry';

export function usePrintLayout(params: {
  photoWidthMm: number;
  photoHeightMm: number;
  initialPreferences: UserPreferences;
  isOfficialMode: boolean;
}) {
  const { photoWidthMm, photoHeightMm, initialPreferences, isOfficialMode } = params;

  const [settings, setSettings] = useState<PrintSheetSettings>(() => ({
    paperId: initialPreferences.defaultPaperId,
    customPaperWidthMm: 210,
    customPaperHeightMm: 297,
    orientation: initialPreferences.defaultOrientation,
    dpi: initialPreferences.defaultDpi,
    margins: initialPreferences.defaultMargins ?? createMarginsFromPreset('standard'),
    gaps: initialPreferences.defaultGaps ?? { x: 2, y: 2, linked: true },
    alignment: 'center',
    manualRows: null,
    manualCols: null,
    allowRotatedPacking: false,
    quantityMode: 'fill-page',
    requestedCopies: 30,
    fillFinalPage: false,
    skipFirstSlots: 0,
    borderStyle: 'none',
    borderColor: '#0F172A',
    borderThicknessMm: 0.15,
    cuttingLines: initialPreferences.defaultCuttingLines,
    cornerCropMarks: initialPreferences.defaultCornerCropMarks,
    showGridGuides: false,
    showRulers: true,
    studioFrame: DEFAULT_STUDIO_FRAME,
  }));

  const [activePage, setActivePage] = useState(0);

  const paper = useMemo(() => getPaperById(settings.paperId), [settings.paperId]);

  const rawPaperWidthMm =
    settings.paperId === 'custom' ? settings.customPaperWidthMm : paper.widthMm;
  const rawPaperHeightMm =
    settings.paperId === 'custom' ? settings.customPaperHeightMm : paper.heightMm;

  const layout = useMemo(() => {
    const baseInput = {
      paperWidthMm: rawPaperWidthMm,
      paperHeightMm: rawPaperHeightMm,
      orientation: settings.orientation,
      photoWidthMm,
      photoHeightMm,
      margins: settings.margins,
      gapXMm: settings.gaps.x,
      gapYMm: settings.gaps.y,
      alignment: settings.alignment,
      manualCols: settings.manualCols,
      manualRows: settings.manualRows,
      allowRotatedPacking: settings.allowRotatedPacking,
      quantityMode: settings.quantityMode,
      requestedCopies: settings.requestedCopies,
      fillFinalPage: settings.fillFinalPage,
    };
    const result = calculatePrintLayout({
      ...baseInput,
      skipFirstSlots: settings.skipFirstSlots,
    });
    if (!result.valid && settings.skipFirstSlots > 0) {
      const unskipped = calculatePrintLayout({
        ...baseInput,
        skipFirstSlots: 0,
      });
      if (unskipped.valid && unskipped.capacityPerPage > 0) {
        const clampedSkip = Math.min(
          settings.skipFirstSlots,
          Math.max(0, unskipped.capacityPerPage - 1)
        );
        return calculatePrintLayout({
          ...baseInput,
          skipFirstSlots: clampedSkip,
        });
      }
    }
    return result;
  }, [rawPaperWidthMm, rawPaperHeightMm, settings, photoWidthMm, photoHeightMm]);

  const oppositeOrientationCapacity = useMemo(() => {
    const opp = settings.orientation === 'portrait' ? 'landscape' : 'portrait';
    const res = calculatePrintLayout({
      paperWidthMm: rawPaperWidthMm,
      paperHeightMm: rawPaperHeightMm,
      orientation: opp,
      photoWidthMm,
      photoHeightMm,
      margins: settings.margins,
      gapXMm: settings.gaps.x,
      gapYMm: settings.gaps.y,
      alignment: settings.alignment,
      allowRotatedPacking: settings.allowRotatedPacking,
      quantityMode: 'fill-page',
      requestedCopies: 1,
    });
    return res.valid ? res.capacityPerPage : 0;
  }, [rawPaperWidthMm, rawPaperHeightMm, settings, photoWidthMm, photoHeightMm]);

  // Clamp activePage whenever pagesRequired shrinks
  const safeActivePage =
    layout.pagesRequired > 0
      ? Math.min(activePage, layout.pagesRequired - 1)
      : 0;

  // Official mode defaults to borderless photos (when user switches to official, caller can also reset borderStyle if desired)
  const effectiveBorderStyle = isOfficialMode ? 'none' : settings.borderStyle;

  return {
    settings,
    setSettings,
    paper,
    layout,
    oppositeOrientationCapacity,
    activePage: safeActivePage,
    setActivePage,
    effectiveBorderStyle,
  };
}

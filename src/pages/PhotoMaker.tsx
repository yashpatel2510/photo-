import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Printer,
  Ruler,
  Share2,
  Zap,
} from 'lucide-react';
import { createMarginsFromPreset } from '../data/paperPresets';
import { getPresetById } from '../data/photoPresets';
import { useImageEditor } from '../hooks/useImageEditor';
import { usePhotoExport } from '../hooks/usePhotoExport';
import { usePrintLayout } from '../hooks/usePrintLayout';
import { TRANSLATIONS } from '../locales/translations';
import type {
  PhotoPreset,
  Unit,
  UserPreferences,
  WorkspaceMode,
} from '../types';
import { PhotoEditor } from '../components/PhotoEditor';
import { A4Preview } from '../components/A4Preview';
import { PhotoPresetSelector } from '../components/PhotoPresetSelector';
import { PrintSettings } from '../components/PrintSettings';
import { ExportDialog } from '../components/ExportDialog';
import { PrintDialog } from '../components/PrintDialog';
import { CalibrationTool } from '../components/CalibrationTool';
import { PrintOnlyView } from '../components/PrintOnlyView';

interface PhotoMakerProps {
  preferences: UserPreferences;
  onUpdatePreferences: (
    updater: Partial<UserPreferences> | ((prev: UserPreferences) => UserPreferences)
  ) => void;
}

export const PhotoMaker: React.FC<PhotoMakerProps> = ({
  preferences,
  onUpdatePreferences,
}) => {
  const t = TRANSLATIONS[preferences.language];

  const [mode, setMode] = useState<WorkspaceMode>('studio');
  const [selectedPreset, setSelectedPreset] = useState<PhotoPreset>(() =>
    getPresetById(preferences.defaultPresetId)
  );
  const [isCustomSize, setIsCustomSize] = useState(false);
  const [customWidthMm, setCustomWidthMm] = useState(selectedPreset.widthMm);
  const [customHeightMm, setCustomHeightMm] = useState(selectedPreset.heightMm);

  const [mobileStep, setMobileStep] = useState<1 | 2 | 3>(1);

  const exportDialogRef = useRef<HTMLDialogElement | null>(null);
  const printDialogRef = useRef<HTMLDialogElement | null>(null);
  const calibrationDialogRef = useRef<HTMLDialogElement | null>(null);

  const activePhotoWidthMm = isCustomSize
    ? customWidthMm
    : selectedPreset.minWidthMm != null
      ? customWidthMm
      : selectedPreset.widthMm;
  const activePhotoHeightMm = isCustomSize
    ? customHeightMm
    : selectedPreset.minHeightMm != null
      ? customHeightMm
      : selectedPreset.heightMm;

  const {
    settings,
    setSettings,
    layout,
    oppositeOrientationCapacity,
    activePage,
    setActivePage,
  } = usePrintLayout({
    photoWidthMm: activePhotoWidthMm,
    photoHeightMm: activePhotoHeightMm,
    initialPreferences: preferences,
    isOfficialMode: mode === 'official',
  });

  const editor = useImageEditor({
    preset: selectedPreset,
    targetWidthMm: activePhotoWidthMm,
    targetHeightMm: activePhotoHeightMm,
    outputDpi: settings.dpi,
    mode,
  });

  const exporter = usePhotoExport();

  // Official mode defaults to borderless photos & disables studio frame
  useEffect(() => {
    if (mode === 'official') {
      setSettings((prev) => ({
        ...prev,
        borderStyle: 'none',
        studioFrame: { ...prev.studioFrame, enabled: false, outerCutBorder: 'none' },
      }));
    }
  }, [mode, setSettings]);

  const handleModeChange = (nextMode: WorkspaceMode) => {
    setMode(nextMode);
    setIsCustomSize(false);
    const nextPreset = getPresetById(
      nextMode === 'official' ? 'in-paper-35x45' : 'studio-mm-35x45'
    );
    setSelectedPreset(nextPreset);
    setCustomWidthMm(nextPreset.widthMm);
    setCustomHeightMm(nextPreset.heightMm);
  };

  const handleSelectPreset = (preset: PhotoPreset) => {
    setIsCustomSize(false);
    setSelectedPreset(preset);
    setCustomWidthMm(preset.widthMm);
    setCustomHeightMm(preset.heightMm);
  };

  const handleCustomDimensions = (w: number, h: number, customFlag: boolean) => {
    setIsCustomSize(customFlag);
    setCustomWidthMm(w);
    setCustomHeightMm(h);
  };

  const triggerDirectPrint = async () => {
    const imgs = Array.from(
      document.querySelectorAll<HTMLImageElement>('#print-only-root img')
    );
    await Promise.all(
      imgs.map((img) =>
        typeof img.decode === 'function'
          ? img.decode().catch(() => undefined)
          : Promise.resolve()
      )
    );
    printDialogRef.current?.close();
    window.print();
  };

  const imageMap = { default: editor.processedDataUrl };

  const applyRecipe = (recipe: 'a4-30' | 'a4-frame' | '4r-8' | '4r-usa-6') => {
    setMode('studio');
    setIsCustomSize(false);
    if (recipe === 'a4-30') {
      const p = getPresetById('studio-mm-35x45');
      setSelectedPreset(p);
      setCustomWidthMm(p.widthMm);
      setCustomHeightMm(p.heightMm);
      setSettings((s) => ({
        ...s,
        paperId: 'a4',
        orientation: 'portrait',
        margins: createMarginsFromPreset('standard'),
        gaps: { x: 2, y: 2, linked: true },
        quantityMode: 'fill-page',
        borderStyle: 'none',
        studioFrame: { ...s.studioFrame, enabled: false, outerCutBorder: 'none' },
      }));
    } else if (recipe === 'a4-frame') {
      const p = getPresetById('studio-mm-35x45');
      setSelectedPreset(p);
      setCustomWidthMm(p.widthMm);
      setCustomHeightMm(p.heightMm);
      setSettings((s) => ({
        ...s,
        paperId: 'a4',
        orientation: 'portrait',
        margins: createMarginsFromPreset('standard'),
        gaps: { x: 2, y: 2, linked: true },
        quantityMode: 'fill-page',
        borderStyle: 'none',
        studioFrame: {
          ...s.studioFrame,
          enabled: true,
          whiteMarginMm: 1.8,
          topMarginExtraMm: 1.4,
          innerBorderColor: '#0F172A',
          innerBorderThicknessMm: 0.15,
          outerCutBorder: 'dotted',
          jobCode: s.studioFrame.jobCode || '2191',
        },
      }));
    } else if (recipe === '4r-8') {
      const p = getPresetById('studio-mm-35x45');
      setSelectedPreset(p);
      setCustomWidthMm(p.widthMm);
      setCustomHeightMm(p.heightMm);
      setSettings((s) => ({
        ...s,
        paperId: '4r',
        orientation: 'landscape',
        margins: createMarginsFromPreset('compact'),
        gaps: { x: 2, y: 2, linked: true },
        quantityMode: 'fill-page',
      }));
    } else {
      const p = getPresetById('studio-in-2x2');
      setSelectedPreset(p);
      setCustomWidthMm(p.widthMm);
      setCustomHeightMm(p.heightMm);
      setSettings((s) => ({
        ...s,
        paperId: '4r',
        orientation: 'landscape',
        margins: { top: 0, right: 0, bottom: 0, left: 0, linked: true, preset: 'borderless' },
        gaps: { x: 0, y: 0, linked: true },
        quantityMode: 'fill-page',
      }));
    }
  };

  return (
    <>
      <div className="no-print flex flex-col gap-3">
        {/* Compact Studio Status & Workflow Bar */}
        <div className="hidden lg:flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs shadow-2xs">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <CheckCircle2
                className={`h-3.5 w-3.5 ${
                  editor.sourceMeta ? 'text-[#16A34A]' : 'text-slate-300 dark:text-slate-600'
                }`}
                aria-hidden="true"
              />
              {t.workspace.stepUpload}
            </span>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <CheckCircle2
                className={`h-3.5 w-3.5 ${
                  layout.valid ? 'text-[#16A34A]' : 'text-slate-300 dark:text-slate-600'
                }`}
                aria-hidden="true"
              />
              {t.workspace.stepLayout}
            </span>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A] dark:text-slate-200">
              {t.workspace.stepExport}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono font-semibold">
              {activePhotoWidthMm} × {activePhotoHeightMm} mm
            </span>
            <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-medium capitalize">
              {settings.paperId.toUpperCase()} · {settings.orientation}
            </span>
            <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono font-medium">
              {settings.dpi} DPI
            </span>
            <span className="rounded-md bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 font-semibold text-[#2563EB] dark:text-blue-300">
              {layout.valid ? `${layout.totalCopies} ${t.workspace.totalCopies}` : '—'}
            </span>
          </div>
        </div>

        {/* Mobile Stepper Indicator */}
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 lg:hidden">
          {(
            [
              [1, '1. Photo'],
              [2, '2. Size & Grid'],
              [3, '3. Print / PDF'],
            ] as const
          ).map(([step, label]) => (
            <button
              key={step}
              type="button"
              onClick={() => setMobileStep(step)}
              className={`min-h-[38px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${
                mobileStep === step
                  ? 'bg-[#2563EB] text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* 3-Panel Compact Studio Dashboard */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[345px_minmax(0,1fr)_340px] lg:items-start">
          {/* LEFT PANEL: Photo Editor */}
          <section
            aria-label={t.workspace.leftTitle}
            className={`${
              mobileStep === 1 ? 'block' : 'hidden'
            } lg:block min-w-0 overflow-hidden rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs`}
          >
            <div className="mb-3 flex items-center justify-between">
              <h1 className="text-sm font-bold text-[#0F172A] dark:text-slate-100">
                {t.workspace.leftTitle}
              </h1>
              {editor.sourceMeta && (
                <button
                  type="button"
                  onClick={editor.clearSession}
                  className="text-[11px] font-medium text-[#DC2626] hover:underline"
                >
                  {t.workspace.clearSession}
                </button>
              )}
            </div>

            <PhotoEditor
              sourceMeta={editor.sourceMeta}
              uploadError={editor.uploadError}
              isDecoding={editor.isDecoding}
              onFileSelected={editor.handleFileUpload}
              onClearSession={editor.clearSession}
              preset={selectedPreset}
              targetWidthMm={activePhotoWidthMm}
              targetHeightMm={activePhotoHeightMm}
              mode={mode}
              allowEdits={editor.allowEdits}
              transform={editor.transform}
              setTransform={editor.setTransform}
              adjustments={editor.adjustments}
              setAdjustments={editor.setAdjustments}
              background={editor.background}
              setBackground={editor.setBackground}
              nameDateStrip={editor.nameDateStrip}
              setNameDateStrip={editor.setNameDateStrip}
              faceGuides={editor.faceGuides}
              setFaceGuides={editor.setFaceGuides}
              processedDataUrl={editor.processedDataUrl}
              faceInfo={editor.faceInfo}
              qualityChecks={editor.qualityChecks}
              showBeforeAfter={editor.showBeforeAfter}
              setShowBeforeAfter={editor.setShowBeforeAfter}
              canUndo={editor.canUndo}
              canRedo={editor.canRedo}
              onUndo={editor.undo}
              onRedo={editor.redo}
              onReset={editor.resetEdits}
              onAutoAlign={editor.autoAlignWithFace}
              onCommitSnapshot={() =>
                editor.pushSnapshot({
                  transform: editor.transform,
                  adjustments: editor.adjustments,
                  background: editor.background,
                })
              }
              manualMaskCanvasRef={editor.manualMaskCanvasRef}
              onMaskUpdated={editor.bumpMaskRevision}
              labels={{
                ...t.workspace,
                qualityLabels: t.qualityLabels,
              }}
            />
          </section>

          {/* CENTRE PANEL: Live Print Preview */}
          <section
            aria-label={t.workspace.centerTitle}
            className={`${
              mobileStep === 3 ? 'flex' : 'hidden'
            } lg:flex min-h-[430px] h-[calc(100dvh-225px)] lg:h-[740px] min-w-0 flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs`}
          >
            <A4Preview
              layout={layout}
              settings={settings}
              activePage={activePage}
              onPageChange={setActivePage}
              imageDataByKey={imageMap}
              emptySlotsNote={t.workspace.emptySlotsNote}
              photosPerPageLabel={t.workspace.photosPerPage}
              onSkipFirstSlotsChange={(nextSkip) =>
                setSettings((prev) => ({ ...prev, skipFirstSlots: nextSkip }))
              }
            />
          </section>

          {/* RIGHT PANEL: Settings & Actions */}
          <aside
            aria-label={t.workspace.rightTitle}
            className={`${
              mobileStep === 2 ? 'block' : 'hidden'
            } lg:block min-w-0 overflow-hidden space-y-4 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs`}
          >
            <h2 className="text-sm font-bold text-[#0F172A] dark:text-slate-100">
              {t.workspace.rightTitle}
            </h2>

            {/* One-Click Studio Print Recipes */}
            <div className="space-y-1.5 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-2.5">
              <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <Zap className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                {t.workspace.quickRecipes}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => applyRecipe('a4-30')}
                  className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-left text-[11px] font-medium hover:border-[#2563EB] hover:text-[#2563EB]"
                >
                  {t.workspace.recipeA430}
                </button>
                <button
                  type="button"
                  onClick={() => applyRecipe('a4-frame')}
                  className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-left text-[11px] font-medium hover:border-[#2563EB] hover:text-[#2563EB]"
                >
                  {t.workspace.recipeA4Frame}
                </button>
                <button
                  type="button"
                  onClick={() => applyRecipe('4r-8')}
                  className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-left text-[11px] font-medium hover:border-[#2563EB] hover:text-[#2563EB]"
                >
                  {t.workspace.recipe4R8}
                </button>
                <button
                  type="button"
                  onClick={() => applyRecipe('4r-usa-6')}
                  className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-left text-[11px] font-medium hover:border-[#2563EB] hover:text-[#2563EB]"
                >
                  {t.workspace.recipeUsa4R6}
                </button>
              </div>
            </div>

            <PhotoPresetSelector
              mode={mode}
              onModeChange={handleModeChange}
              selectedPreset={selectedPreset}
              onSelectPreset={handleSelectPreset}
              customWidthMm={customWidthMm}
              customHeightMm={customHeightMm}
              isCustomSize={isCustomSize}
              onCustomDimensionsChange={handleCustomDimensions}
              unit={preferences.unit}
              onUnitChange={(u: Unit) => onUpdatePreferences({ unit: u })}
              officialLabel={t.workspace.officialMode}
              studioLabel={t.workspace.studioMode}
            />

            <PrintSettings
              settings={settings}
              onChange={setSettings}
              layout={layout}
              oppositeOrientationCapacity={oppositeOrientationCapacity}
              unit={preferences.unit}
              isOfficialMode={mode === 'official'}
            />

            {/* Primary Action Buttons */}
            <div className="space-y-2 border-t border-[#E2E8F0] dark:border-slate-800 pt-3">
              <button
                type="button"
                disabled={!editor.processedDataUrl || !layout.valid || exporter.isExporting}
                onClick={() => {
                  if (editor.processedDataUrl) {
                    void exporter.downloadSheetPdf({
                      layout,
                      settings,
                      processedDataUrl: editor.processedDataUrl,
                      paperId: settings.paperId,
                    });
                  }
                }}
                className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700 disabled:opacity-50"
              >
                <FileText className="h-4 w-4" aria-hidden="true" />
                {t.workspace.downloadPdf}
              </button>

              <button
                type="button"
                disabled={!editor.processedDataUrl || !layout.valid || exporter.isExporting}
                onClick={() => {
                  if (editor.processedDataUrl) {
                    void exporter.shareSheetPdf({
                      layout,
                      settings,
                      processedDataUrl: editor.processedDataUrl,
                      paperId: settings.paperId,
                    });
                  }
                }}
                className="flex w-full min-h-[38px] items-center justify-center gap-2 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100/70 disabled:opacity-50"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                Share to WhatsApp / Print Shop
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!editor.processedDataUrl || !layout.valid}
                  onClick={() => printDialogRef.current?.showModal()}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#0F172A] dark:border-slate-600 bg-[#0F172A] dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.workspace.printSheet}
                </button>

                <button
                  type="button"
                  onClick={() => exportDialogRef.current?.showModal()}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  JPG / PNG
                </button>
              </div>

              <button
                type="button"
                onClick={() => calibrationDialogRef.current?.showModal()}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Ruler className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                {t.workspace.calibration}
              </button>

              <div aria-live="polite" className="min-h-[18px]">
                {exporter.exportStatus && (
                  <p className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1.5 text-[11px] font-medium text-[#16A34A]">
                    {exporter.exportStatus}
                  </p>
                )}
                {exporter.exportError && (
                  <p role="alert" className="rounded-lg bg-red-50 dark:bg-red-950/40 px-2.5 py-1.5 text-[11px] font-medium text-[#DC2626]">
                    {exporter.exportError}
                  </p>
                )}
              </div>
            </div>
          </aside>
        </div>

        {/* Sticky Mobile Bottom Bar */}
        <div className="sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-1.5 border-t border-[#E2E8F0] dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 px-2.5 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] backdrop-blur-sm lg:hidden">
          {mobileStep > 1 && (
            <button
              type="button"
              onClick={() => setMobileStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : 1))}
              className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-[#0F172A] dark:text-slate-100"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </button>
          )}
          {mobileStep < 3 ? (
            <button
              type="button"
              onClick={() => setMobileStep((s) => (s < 3 ? ((s + 1) as 1 | 2 | 3) : 3))}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-bold text-white"
            >
              {mobileStep === 1 ? 'Next: Size & Grid' : 'Next: Preview & Print'}
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={!editor.processedDataUrl || !layout.valid || exporter.isExporting}
                onClick={() => {
                  if (editor.processedDataUrl) {
                    void exporter.downloadSheetPdf({
                      layout,
                      settings,
                      processedDataUrl: editor.processedDataUrl,
                      paperId: settings.paperId,
                    });
                  }
                }}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-3 py-2.5 text-xs font-bold text-white disabled:opacity-50"
              >
                <FileText className="h-4 w-4" aria-hidden="true" />
                Download PDF
              </button>
              <button
                type="button"
                disabled={!editor.processedDataUrl || !layout.valid || exporter.isExporting}
                onClick={() => {
                  if (editor.processedDataUrl) {
                    void exporter.shareSheetPdf({
                      layout,
                      settings,
                      processedDataUrl: editor.processedDataUrl,
                      paperId: settings.paperId,
                    });
                  }
                }}
                aria-label="Share print PDF"
                className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2.5 text-xs font-bold text-emerald-800 dark:text-emerald-300 disabled:opacity-50"
              >
                <Share2 className="h-4 w-4" aria-hidden="true" />
                Share
              </button>
              <button
                type="button"
                disabled={!editor.processedDataUrl || !layout.valid}
                onClick={() => printDialogRef.current?.showModal()}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#0F172A] px-3.5 py-2.5 text-xs font-bold text-white disabled:opacity-50"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                Print
              </button>
            </>
          )}
        </div>
      </div>

      {/* Native <dialog> Modals */}
      <ExportDialog
        dialogRef={exportDialogRef}
        layout={layout}
        settings={settings}
        hasPhoto={Boolean(editor.processedDataUrl)}
        croppedPixels={editor.croppedPixelsSize}
        isExporting={exporter.isExporting}
        exportStatus={exporter.exportStatus}
        exportError={exporter.exportError}
        onDownloadPdf={() => {
          if (editor.processedDataUrl) {
            void exporter.downloadSheetPdf({
              layout,
              settings,
              processedDataUrl: editor.processedDataUrl,
              paperId: settings.paperId,
            });
          }
        }}
        onSharePdf={() => {
          if (editor.processedDataUrl) {
            void exporter.shareSheetPdf({
              layout,
              settings,
              processedDataUrl: editor.processedDataUrl,
              paperId: settings.paperId,
            });
          }
        }}
        onDownloadSheetImage={(format, jpegQuality) => {
          if (editor.processedDataUrl) {
            void exporter.downloadSheetImages({
              layout,
              settings,
              processedDataUrl: editor.processedDataUrl,
              format,
              jpegQuality,
            });
          }
        }}
        onShareSheetImage={(format, jpegQuality) => {
          if (editor.processedDataUrl) {
            void exporter.shareSheetImage({
              layout,
              settings,
              processedDataUrl: editor.processedDataUrl,
              format,
              jpegQuality,
            });
          }
        }}
        onDownloadSinglePhoto={(format, nativeResolution) => {
          if (editor.processedDataUrl) {
            void exporter.downloadSinglePhoto({
              processedDataUrl: editor.processedDataUrl,
              photoWidthMm: activePhotoWidthMm,
              photoHeightMm: activePhotoHeightMm,
              dpi: settings.dpi,
              format,
              nativeResolution,
            });
          }
        }}
      />

      <PrintDialog
        dialogRef={printDialogRef}
        layout={layout}
        hasPhoto={Boolean(editor.processedDataUrl)}
        instructions={t.printInstructions}
        calibration={preferences.calibration}
        onApplyCalibrationChange={(enabled) =>
          onUpdatePreferences((prev) => ({
            ...prev,
            calibration: { ...prev.calibration, enabled },
          }))
        }
        onTriggerPrint={triggerDirectPrint}
        onDownloadPdfInstead={() => {
          if (editor.processedDataUrl) {
            void exporter.downloadSheetPdf({
              layout,
              settings,
              processedDataUrl: editor.processedDataUrl,
              paperId: settings.paperId,
            });
          }
        }}
      />

      <CalibrationTool
        dialogRef={calibrationDialogRef}
        calibration={preferences.calibration}
        onSaveCalibration={(cal) => onUpdatePreferences({ calibration: cal })}
        onDownloadCalibrationPdf={() =>
          void exporter.downloadCalibrationPdf(layout.paperWidthMm, layout.paperHeightMm)
        }
      />

      {/* Dedicated Print-Only View */}
      <PrintOnlyView
        layout={layout}
        settings={settings}
        imageDataByKey={imageMap}
        calibration={preferences.calibration}
      />
    </>
  );
};

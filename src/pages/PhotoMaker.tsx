import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Printer,
  Ruler,
  Share2,
  X,
  Zap,
} from 'lucide-react';
import { createMarginsFromPreset } from '../data/paperPresets';
import { getPresetById } from '../data/photoPresets';
import { useImageEditor } from '../hooks/useImageEditor';
import { usePhotoExport } from '../hooks/usePhotoExport';
import { usePrintLayout } from '../hooks/usePrintLayout';
import { TRANSLATIONS } from '../locales/translations';
import type {
  LayoutEngineResult,
  PhotoPreset,
  RecentSavedJob,
  SheetPersonEntry,
  Unit,
  UserPreferences,
  WorkspaceMode,
} from '../types';
import {
  deleteRecentJob,
  listRecentJobs,
  saveRecentJob,
} from '../services/recentJobsStorage';
import { cropImageFileCenterAspect } from '../utils/imageProcessor';
import { PhotoEditor } from '../components/PhotoEditor';
import { A4Preview } from '../components/A4Preview';
import { PhotoPresetSelector } from '../components/PhotoPresetSelector';
import { PrintSettings } from '../components/PrintSettings';
import { ExportDialog } from '../components/ExportDialog';
import { PrintDialog } from '../components/PrintDialog';
import { CalibrationTool } from '../components/CalibrationTool';
import { PrintOnlyView } from '../components/PrintOnlyView';
import { MultiPersonPanel } from '../components/MultiPersonPanel';
import { RecentJobsBar } from '../components/RecentJobsBar';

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
  const [simpleMode, setSimpleMode] = useState(false);
  const [extraPeople, setExtraPeople] = useState<SheetPersonEntry[]>([]);
  const [isAddingPeople, setIsAddingPeople] = useState(false);
  const [recentJobs, setRecentJobs] = useState<RecentSavedJob[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const hasMountedStepRef = useRef(false);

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

  // Load saved re-print jobs on mount
  useEffect(() => {
    let active = true;
    void listRecentJobs().then((rows) => {
      if (active && rows.length > 0) {
        setRecentJobs(rows);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const activeToast = toastMsg ?? exporter.exportStatus;

  // Auto-dismiss floating status toast
  useEffect(() => {
    if (!activeToast) return;
    const tId = setTimeout(() => {
      setToastMsg(null);
      if (exporter.exportStatus) exporter.clearExportMessages();
    }, 4000);
    return () => clearTimeout(tId);
  }, [activeToast, exporter]);

  // Mobile smooth scroll-to-top when transitioning between steps
  useEffect(() => {
    if (!hasMountedStepRef.current) {
      hasMountedStepRef.current = true;
      return;
    }
    try {
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch {
      // Ignore scroll stubs in headless tests
    }
  }, [mobileStep]);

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

  // Assign multi-person slots when extraPeople are mixed on the sheet
  const effectiveLayout: LayoutEngineResult = useMemo(() => {
    if (!layout.valid || extraPeople.length === 0) return layout;
    const nextSlots = layout.slots.map((s) => ({ ...s }));
    let cursor = nextSlots.length;
    for (let i = extraPeople.length - 1; i >= 0; i--) {
      const person = extraPeople[i];
      const count = Math.min(person.copies, cursor);
      for (let k = 0; k < count; k++) {
        cursor--;
        nextSlots[cursor] = { ...nextSlots[cursor], customerId: person.id };
      }
    }
    return {
      ...layout,
      slots: nextSlots,
    };
  }, [layout, extraPeople]);

  const imageMap = useMemo(() => {
    const map: Record<string, string | null> = { default: editor.processedDataUrl };
    for (const p of extraPeople) {
      map[p.id] = p.dataUrl;
    }
    return map;
  }, [editor.processedDataUrl, extraPeople]);

  const exportImageMap = useMemo(() => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(imageMap)) {
      if (v) out[k] = v;
    }
    return out;
  }, [imageMap]);

  const primaryProcessedUrl =
    editor.processedDataUrl ?? extraPeople[0]?.dataUrl ?? null;
  const hasAnySheetPhoto = Boolean(primaryProcessedUrl);

  // Desktop keyboard shortcuts: Ctrl/Cmd+Z undo, Shift+Ctrl+Z/Ctrl+Y redo, arrows nudge crop, Ctrl/Cmd+P print
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          editor.redo();
        } else {
          editor.undo();
        }
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        editor.redo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'p' && hasAnySheetPhoto && effectiveLayout.valid) {
        e.preventDefault();
        printDialogRef.current?.showModal();
        return;
      }
      if (
        !mod &&
        editor.sourceMeta &&
        (e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight' ||
          e.key === 'ArrowUp' ||
          e.key === 'ArrowDown')
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 2;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        editor.setTransform((prev) => ({
          ...prev,
          crop: { x: prev.crop.x + dx, y: prev.crop.y + dy },
        }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editor, hasAnySheetPhoto, effectiveLayout.valid]);

  const handleSaveCurrentAsPerson = () => {
    if (!editor.processedDataUrl || !layout.valid || extraPeople.length >= 3) return;
    const totalSlots = Math.max(2, layout.slots.length);
    const nextCount = extraPeople.length + 2;
    const evenShare = Math.max(1, Math.floor(totalSlots / nextCount));
    const idx = nextCount;
    setExtraPeople((prev) => [
      ...prev.map((p) => ({ ...p, copies: evenShare })),
      {
        id: `person-${Date.now()}-${idx}`,
        label: `Person ${idx}`,
        dataUrl: editor.processedDataUrl as string,
        copies: evenShare,
      },
    ]);
    setToastMsg(
      `Saved as Person ${idx} (${evenShare} copies each). Now click Replace in Photo Editor to upload Person 1.`
    );
  };

  const handleSplitPeopleEvenly = () => {
    if (extraPeople.length === 0 || !layout.valid) return;
    const count = extraPeople.length + 1;
    const evenShare = Math.max(1, Math.floor(layout.slots.length / count));
    setExtraPeople((prev) => prev.map((p) => ({ ...p, copies: evenShare })));
    setToastMsg(`Split ${layout.slots.length} slots evenly across ${count} people.`);
  };

  const handleUploadExtraPeople = async (fileList: FileList | File[]) => {
    const picked = Array.from(fileList);
    if (picked.length === 0) return;

    setIsAddingPeople(true);
    try {
      let extraFiles = picked;
      // If Person 1 slot in main cropper is empty, fill it first with file[0]
      if (!editor.sourceMeta) {
        const first = picked[0];
        extraFiles = picked.slice(1);
        await editor.handleFileUpload(first);
      }

      const maxSlotsLeft = Math.max(0, 3 - extraPeople.length);
      const toProcess = extraFiles.slice(0, maxSlotsLeft);
      if (toProcess.length === 0) return;

      const aspect =
        activePhotoHeightMm > 0 ? activePhotoWidthMm / activePhotoHeightMm : 35 / 45;
      const newEntries: SheetPersonEntry[] = [];
      let lastError: string | null = null;

      for (let i = 0; i < toProcess.length; i++) {
        const res = await cropImageFileCenterAspect(toProcess[i], aspect);
        if (res.ok) {
          const personNum = extraPeople.length + newEntries.length + 2;
          newEntries.push({
            id: `person-${Date.now()}-${personNum}-${i}`,
            label: res.label || `Person ${personNum}`,
            dataUrl: res.dataUrl,
            copies: 1,
          });
        } else {
          lastError = res.error;
        }
      }

      if (newEntries.length > 0) {
        const totalSlots = Math.max(2, layout.valid ? layout.slots.length : 30);
        const totalPeople = extraPeople.length + newEntries.length + 1;
        const evenShare = Math.max(1, Math.floor(totalSlots / totalPeople));
        setExtraPeople((prev) => [
          ...prev.map((p) => ({ ...p, copies: evenShare })),
          ...newEntries.map((n) => ({ ...n, copies: evenShare })),
        ]);
        setToastMsg(
          `Added ${newEntries.length} person${newEntries.length > 1 ? 's' : ''} (${evenShare} copies each on 1 sheet).`
        );
      } else if (lastError) {
        setToastMsg(lastError);
      }
    } finally {
      setIsAddingPeople(false);
    }
  };

  const handleSwapPersonIntoEditor = async (id: string) => {
    const target = extraPeople.find((p) => p.id === id);
    if (!target || !editor.processedDataUrl) return;
    const prevEditorUrl = editor.processedDataUrl;
    const prevEditorLabel =
      editor.sourceMeta?.fileName.replace(/\.[^.]+$/, '').slice(0, 22) || 'Person 1';

    setExtraPeople((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, dataUrl: prevEditorUrl, label: prevEditorLabel } : p
      )
    );

    const blob = await fetch(target.dataUrl).then((r) => r.blob());
    const file = new File([blob], `${target.label || 'person'}.png`, {
      type: blob.type || 'image/png',
    });
    await editor.handleFileUpload(file);
    setToastMsg(`Loaded "${target.label}" into Photo Editor for cropping.`);
  };

  const handleRenamePerson = (id: string, nextLabel: string) => {
    setExtraPeople((prev) =>
      prev.map((p) => (p.id === id ? { ...p, label: nextLabel } : p))
    );
  };

  const handleUpdatePersonCopies = (id: string, delta: number) => {
    setExtraPeople((prev) => {
      const otherTotal = prev.filter((p) => p.id !== id).reduce((s, p) => s + p.copies, 0);
      return prev.map((p) => {
        if (p.id !== id) return p;
        const maxAllowed = Math.max(1, layout.slots.length - otherTotal);
        return { ...p, copies: Math.max(1, Math.min(maxAllowed, p.copies + delta)) };
      });
    });
  };

  const handleSaveRecentJob = async () => {
    if (!editor.processedDataUrl || !editor.sourceMeta) return;
    const job: RecentSavedJob = {
      id: `job-${Date.now()}`,
      savedAt: Date.now(),
      label: editor.sourceMeta.fileName.replace(/\.[^.]+$/, '') || 'Passport Photo',
      fileName: editor.sourceMeta.fileName,
      presetId: selectedPreset.id,
      paperId: settings.paperId,
      jobCode: settings.studioFrame.jobCode,
      widthMm: activePhotoWidthMm,
      heightMm: activePhotoHeightMm,
      croppedWidthPx: editor.croppedPixelsSize.w,
      croppedHeightPx: editor.croppedPixelsSize.h,
      dataUrl: editor.processedDataUrl,
    };
    const next = await saveRecentJob(job);
    setRecentJobs(next);
    setToastMsg(`Saved "${job.label}" for 1-click re-printing.`);
  };

  const handleLoadRecentJob = async (job: RecentSavedJob) => {
    const preset = getPresetById(job.presetId);
    setMode(preset.category === 'official-reference' ? 'official' : 'studio');
    setIsCustomSize(false);
    setSelectedPreset(preset);
    setCustomWidthMm(job.widthMm);
    setCustomHeightMm(job.heightMm);
    setSettings((prev) => ({
      ...prev,
      paperId: job.paperId || prev.paperId,
      studioFrame: {
        ...prev.studioFrame,
        jobCode: job.jobCode || prev.studioFrame.jobCode,
      },
    }));

    const blob = await fetch(job.dataUrl).then((r) => r.blob());
    const file = new File([blob], job.fileName || 'saved-passport.png', {
      type: blob.type || 'image/png',
    });
    await editor.handleFileUpload(file);
    setToastMsg(`Loaded "${job.label}" (${job.widthMm}×${job.heightMm} mm).`);
  };

  const handleDeleteRecentJob = async (id: string) => {
    const next = await deleteRecentJob(id);
    setRecentJobs(next);
  };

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
            <div className="inline-flex items-center rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5">
              <button
                type="button"
                onClick={() => setSimpleMode(true)}
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  simpleMode
                    ? 'bg-white dark:bg-slate-900 text-[#2563EB] shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Simple View
              </button>
              <button
                type="button"
                onClick={() => setSimpleMode(false)}
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  !simpleMode
                    ? 'bg-white dark:bg-slate-900 text-[#2563EB] shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Pro View
              </button>
            </div>
          </div>
        </div>

        {/* Mobile View Mode + Stepper Indicator */}
        <div className="space-y-1.5 lg:hidden">
          <div className="flex items-center justify-between gap-2 px-0.5 text-[11px]">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              Controls: {simpleMode ? 'Simple (Easy)' : 'Pro (All)'}
            </span>
            <div className="inline-flex rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
              <button
                type="button"
                onClick={() => setSimpleMode(true)}
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  simpleMode ? 'bg-[#2563EB] text-white' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Simple
              </button>
              <button
                type="button"
                onClick={() => setSimpleMode(false)}
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  !simpleMode ? 'bg-[#2563EB] text-white' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Pro
              </button>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5">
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
              simpleMode={simpleMode}
              labels={{
                ...t.workspace,
                qualityLabels: t.qualityLabels,
              }}
            />

            <div className="mt-3 space-y-3">
              <MultiPersonPanel
                extraPeople={extraPeople}
                totalSheetSlots={effectiveLayout.valid ? effectiveLayout.slots.length : 0}
                activePhotoUrl={editor.processedDataUrl}
                isBusy={isAddingPeople}
                onUploadExtraPeople={(files) => void handleUploadExtraPeople(files)}
                onSaveCurrentAsPerson={handleSaveCurrentAsPerson}
                onSwapPersonIntoEditor={(id) => void handleSwapPersonIntoEditor(id)}
                onRenamePerson={handleRenamePerson}
                onUpdatePersonCopies={handleUpdatePersonCopies}
                onSplitEvenly={handleSplitPeopleEvenly}
                onRemovePerson={(id) =>
                  setExtraPeople((prev) => prev.filter((p) => p.id !== id))
                }
              />

              <RecentJobsBar
                jobs={recentJobs}
                canSaveCurrent={Boolean(editor.processedDataUrl && editor.sourceMeta)}
                onSaveCurrentJob={() => void handleSaveRecentJob()}
                onLoadJob={(job) => void handleLoadRecentJob(job)}
                onDeleteJob={(id) => void handleDeleteRecentJob(id)}
              />
            </div>
          </section>

          {/* CENTRE PANEL: Live Print Preview */}
          <section
            aria-label={t.workspace.centerTitle}
            className={`${
              mobileStep === 3 ? 'flex' : 'hidden'
            } lg:flex min-h-[430px] h-[calc(100dvh-225px)] lg:h-[740px] min-w-0 flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs`}
          >
            <A4Preview
              layout={effectiveLayout}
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
              layout={effectiveLayout}
              oppositeOrientationCapacity={oppositeOrientationCapacity}
              unit={preferences.unit}
              isOfficialMode={mode === 'official'}
              simpleMode={simpleMode}
            />

            {/* Primary Action Buttons */}
            <div className="space-y-2 border-t border-[#E2E8F0] dark:border-slate-800 pt-3">
              <button
                type="button"
                disabled={!hasAnySheetPhoto || !effectiveLayout.valid || exporter.isExporting}
                onClick={() => {
                  if (primaryProcessedUrl) {
                    void exporter.downloadSheetPdf({
                      layout: effectiveLayout,
                      settings,
                      processedDataUrl: primaryProcessedUrl,
                      imageDataByKey: exportImageMap,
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
                disabled={!hasAnySheetPhoto || !effectiveLayout.valid || exporter.isExporting}
                onClick={() => {
                  if (primaryProcessedUrl) {
                    void exporter.shareSheetPdf({
                      layout: effectiveLayout,
                      settings,
                      processedDataUrl: primaryProcessedUrl,
                      imageDataByKey: exportImageMap,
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
                  disabled={!hasAnySheetPhoto || !effectiveLayout.valid}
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
                disabled={!hasAnySheetPhoto || !effectiveLayout.valid || exporter.isExporting}
                onClick={() => {
                  if (primaryProcessedUrl) {
                    void exporter.downloadSheetPdf({
                      layout: effectiveLayout,
                      settings,
                      processedDataUrl: primaryProcessedUrl,
                      imageDataByKey: exportImageMap,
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
                disabled={!hasAnySheetPhoto || !effectiveLayout.valid || exporter.isExporting}
                onClick={() => {
                  if (primaryProcessedUrl) {
                    void exporter.shareSheetPdf({
                      layout: effectiveLayout,
                      settings,
                      processedDataUrl: primaryProcessedUrl,
                      imageDataByKey: exportImageMap,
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
                disabled={!hasAnySheetPhoto || !effectiveLayout.valid}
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

      {/* Floating Export / Action Toast */}
      {activeToast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed right-4 bottom-20 z-40 flex max-w-xs items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white/95 dark:bg-slate-900/95 px-3 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-300 shadow-lg backdrop-blur-xs lg:bottom-5"
        >
          <span className="min-w-0 flex-1">{activeToast}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => {
              setToastMsg(null);
              exporter.clearExportMessages();
            }}
            className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Native <dialog> Modals */}
      <ExportDialog
        dialogRef={exportDialogRef}
        layout={effectiveLayout}
        settings={settings}
        hasPhoto={hasAnySheetPhoto}
        croppedPixels={editor.croppedPixelsSize}
        isExporting={exporter.isExporting}
        exportStatus={exporter.exportStatus}
        exportError={exporter.exportError}
        onDownloadPdf={() => {
          if (primaryProcessedUrl) {
            void exporter.downloadSheetPdf({
              layout: effectiveLayout,
              settings,
              processedDataUrl: primaryProcessedUrl,
              imageDataByKey: exportImageMap,
              paperId: settings.paperId,
            });
          }
        }}
        onSharePdf={() => {
          if (primaryProcessedUrl) {
            void exporter.shareSheetPdf({
              layout: effectiveLayout,
              settings,
              processedDataUrl: primaryProcessedUrl,
              imageDataByKey: exportImageMap,
              paperId: settings.paperId,
            });
          }
        }}
        onDownloadSheetImage={(format, jpegQuality) => {
          if (primaryProcessedUrl) {
            void exporter.downloadSheetImages({
              layout: effectiveLayout,
              settings,
              processedDataUrl: primaryProcessedUrl,
              imageDataByKey: exportImageMap,
              format,
              jpegQuality,
            });
          }
        }}
        onShareSheetImage={(format, jpegQuality) => {
          if (primaryProcessedUrl) {
            void exporter.shareSheetImage({
              layout: effectiveLayout,
              settings,
              processedDataUrl: primaryProcessedUrl,
              imageDataByKey: exportImageMap,
              format,
              jpegQuality,
            });
          }
        }}
        onDownloadSinglePhoto={(format, nativeResolution) => {
          if (primaryProcessedUrl) {
            void exporter.downloadSinglePhoto({
              processedDataUrl: primaryProcessedUrl,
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
        layout={effectiveLayout}
        hasPhoto={hasAnySheetPhoto}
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
          if (primaryProcessedUrl) {
            void exporter.downloadSheetPdf({
              layout: effectiveLayout,
              settings,
              processedDataUrl: primaryProcessedUrl,
              imageDataByKey: exportImageMap,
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
          void exporter.downloadCalibrationPdf(
            effectiveLayout.paperWidthMm,
            effectiveLayout.paperHeightMm
          )
        }
      />

      {/* Dedicated Print-Only View */}
      <PrintOnlyView
        layout={effectiveLayout}
        settings={settings}
        imageDataByKey={imageMap}
        calibration={preferences.calibration}
      />
    </>
  );
};

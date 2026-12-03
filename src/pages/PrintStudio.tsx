import React, { useMemo, useRef, useState } from 'react';
import Cropper from 'react-easy-crop';
import {
  Copy,
  Crop,
  FileImage,
  FileText,
  Lock,
  Plus,
  Printer,
  RotateCw,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { ALL_PRINT_PRESETS, getPresetById } from '../data/photoPresets';
import { createMarginsFromPreset, getPaperById } from '../data/paperPresets';
import { buildSheetPdfDocument } from '../services/pdfGenerator';
import { exportSheetImages, triggerBlobDownload } from '../services/imageExporter';
import type {
  CropTransformState,
  LayoutEngineResult,
  PixelRect,
  PlacedPhotoSlot,
  PrintSheetSettings,
  StudioBatchCustomer,
  UserPreferences,
} from '../types';
import { validateAndDecodeImageFile } from '../utils/fileValidator';
import {
  DEFAULT_ADJUSTMENTS,
  DEFAULT_BACKGROUND_SETTINGS,
  renderCroppedPhotoCanvas,
} from '../utils/imageProcessor';
import { DEFAULT_STUDIO_FRAME } from '../utils/studioFrameGeometry';
import { detectSlotOverlaps, packMixedStudioJobs } from '../utils/mixedPacking';
import { A4Preview } from '../components/A4Preview';
import { PrintOnlyView } from '../components/PrintOnlyView';

interface PrintStudioProps {
  preferences: UserPreferences;
}

export const PrintStudio: React.FC<PrintStudioProps> = ({ preferences }) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cropDialogRef = useRef<HTMLDialogElement | null>(null);
  const [customers, setCustomers] = useState<StudioBatchCustomer[]>([]);
  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(null);
  const [editingTransform, setEditingTransform] = useState<CropTransformState>({
    crop: { x: 0, y: 0 },
    zoom: 1,
    rotation90: 0,
    fineRotation: 0,
    croppedAreaPixels: null,
  });
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [manualOverrides, setManualOverrides] = useState<
    Record<string, { xMm: number; yMm: number; locked: boolean }>
  >({});
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [allowRotatePack, setAllowRotatePack] = useState(true);
  const [activePage, setActivePage] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const [sheetSettings, setSheetSettings] = useState<PrintSheetSettings>({
    paperId: preferences.defaultPaperId,
    customPaperWidthMm: 210,
    customPaperHeightMm: 297,
    orientation: preferences.defaultOrientation,
    dpi: preferences.defaultDpi,
    margins: createMarginsFromPreset('standard'),
    gaps: { x: 3, y: 3, linked: true },
    alignment: 'top-left',
    manualRows: null,
    manualCols: null,
    allowRotatedPacking: true,
    quantityMode: 'custom',
    requestedCopies: 1,
    fillFinalPage: false,
    skipFirstSlots: 0,
    borderStyle: 'grey',
    borderColor: '#94A3B8',
    borderThicknessMm: 0.2,
    cuttingLines: 'dashed',
    cornerCropMarks: true,
    showGridGuides: true,
    showRulers: true,
    studioFrame: DEFAULT_STUDIO_FRAME,
  });

  const paper = getPaperById(sheetSettings.paperId);
  const paperW =
    sheetSettings.orientation === 'landscape' ? paper.heightMm : paper.widthMm;
  const paperH =
    sheetSettings.orientation === 'landscape' ? paper.widthMm : paper.heightMm;

  const packed = useMemo(() => {
    const anyCaption = customers.some((c) => c.showCaption);
    const res = packMixedStudioJobs({
      items: customers.map((c) => ({
        customerId: c.id,
        widthMm: c.widthMm,
        heightMm: c.heightMm,
        copies: c.copies,
        caption: c.showCaption
          ? [c.name, c.dateLabel, c.referenceLabel].filter(Boolean).join(' · ')
          : undefined,
        allowRotate: allowRotatePack,
      })),
      paperWidthMm: paperW,
      paperHeightMm: paperH,
      margins: sheetSettings.margins,
      gapXMm: sheetSettings.gaps.x,
      gapYMm: sheetSettings.gaps.y,
      captionHeightMm: anyCaption ? 3.5 : 0,
    });

    const slotsWithOverrides: PlacedPhotoSlot[] = res.slots.map((s) => {
      const ov = manualOverrides[s.id];
      return ov ? { ...s, xMm: ov.xMm, yMm: ov.yMm, locked: ov.locked } : s;
    });

    return {
      ...res,
      slots: slotsWithOverrides,
    };
  }, [customers, paperW, paperH, sheetSettings.margins, sheetSettings.gaps, allowRotatePack, manualOverrides]);

  const overlappingIds = useMemo(
    () => detectSlotOverlaps(packed.slots),
    [packed.slots]
  );

  const layoutResult: LayoutEngineResult = {
    valid: packed.valid,
    error: packed.error,
    paperWidthMm: paperW,
    paperHeightMm: paperH,
    usableWidthMm: Math.max(0, paperW - sheetSettings.margins.left - sheetSettings.margins.right),
    usableHeightMm: Math.max(0, paperH - sheetSettings.margins.top - sheetSettings.margins.bottom),
    photoWidthMm: customers[0]?.widthMm ?? 35,
    photoHeightMm: customers[0]?.heightMm ?? 45,
    maxCols: 1,
    maxRows: 1,
    cols: 1,
    rows: 1,
    capacityPerPage: packed.slots.filter((s) => s.pageIndex === 0).length,
    rotatedCapacityPerPage: 0,
    gridWidthMm: 0,
    gridHeightMm: 0,
    startXMm: sheetSettings.margins.left,
    startYMm: sheetSettings.margins.top,
    totalCopies: packed.slots.length,
    pagesRequired: packed.pagesRequired,
    unusedAreaPct: packed.unusedAreaPct,
    slots: packed.slots,
    warnings:
      overlappingIds.size > 0
        ? ['Overlap detected between manually repositioned slots (highlighted in red).']
        : [],
  };

  const imageMap = useMemo(() => {
    const map: Record<string, string | null> = {};
    for (const c of customers) {
      map[c.id] = c.processedDataUrl;
    }
    return map;
  }, [customers]);

  const addCustomerPhoto = async (file: File) => {
    setErrorMsg(null);
    const decoded = await validateAndDecodeImageFile(file);
    if (!decoded.ok) {
      setErrorMsg(decoded.error);
      return;
    }

    const preset = getPresetById('studio-mm-35x45');
    // Auto center-crop to 35:45 aspect ratio
    const targetRatio = preset.widthMm / preset.heightMm;
    const srcRatio = decoded.meta.naturalWidth / decoded.meta.naturalHeight;
    let cw = decoded.meta.naturalWidth;
    let ch = decoded.meta.naturalHeight;
    let cx = 0;
    let cy = 0;
    if (srcRatio > targetRatio) {
      cw = Math.round(ch * targetRatio);
      cx = Math.round((decoded.meta.naturalWidth - cw) / 2);
    } else {
      ch = Math.round(cw / targetRatio);
      cy = Math.round((decoded.meta.naturalHeight - ch) / 2);
    }

    const transform = {
      crop: { x: 0, y: 0 },
      zoom: 1,
      rotation90: 0 as const,
      fineRotation: 0,
      croppedAreaPixels: { x: cx, y: cy, width: cw, height: ch },
    };

    const rendered = await renderCroppedPhotoCanvas({
      imageUrl: decoded.meta.objectUrl,
      transform,
      adjustments: DEFAULT_ADJUSTMENTS,
      background: DEFAULT_BACKGROUND_SETTINGS,
      allowEdits: false,
    });

    const item: StudioBatchCustomer = {
      id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: file.name.replace(/\.[^.]+$/, '').slice(0, 18),
      dateLabel: new Date().toISOString().slice(0, 10),
      referenceLabel: '',
      showCaption: false,
      sourceMeta: decoded.meta,
      transform,
      adjustments: DEFAULT_ADJUSTMENTS,
      background: DEFAULT_BACKGROUND_SETTINGS,
      processedDataUrl: rendered.canvas.toDataURL('image/png'),
      croppedWidthPx: rendered.croppedWidthPx,
      croppedHeightPx: rendered.croppedHeightPx,
      presetId: preset.id,
      widthMm: preset.widthMm,
      heightMm: preset.heightMm,
      copies: 6,
      locked: false,
    };

    setCustomers((prev) => [...prev, item]);
    setStatusMsg(`Added ${item.name} (${item.widthMm} × ${item.heightMm} mm × ${item.copies}).`);
  };

  const recropCustomerForSize = async (
    customer: StudioBatchCustomer,
    nextWidthMm: number,
    nextHeightMm: number,
    nextPresetId: string
  ) => {
    const targetRatio = nextWidthMm / nextHeightMm;
    const srcRatio = customer.sourceMeta.naturalWidth / customer.sourceMeta.naturalHeight;
    let cw = customer.sourceMeta.naturalWidth;
    let ch = customer.sourceMeta.naturalHeight;
    let cx = 0;
    let cy = 0;
    if (srcRatio > targetRatio) {
      cw = Math.round(ch * targetRatio);
      cx = Math.round((customer.sourceMeta.naturalWidth - cw) / 2);
    } else {
      ch = Math.round(cw / targetRatio);
      cy = Math.round((customer.sourceMeta.naturalHeight - ch) / 2);
    }

    const nextTransform = {
      ...customer.transform,
      croppedAreaPixels: { x: cx, y: cy, width: cw, height: ch },
    };
    const rendered = await renderCroppedPhotoCanvas({
      imageUrl: customer.sourceMeta.objectUrl,
      transform: nextTransform,
      adjustments: customer.adjustments,
      background: customer.background,
      allowEdits: false,
    });

    setCustomers((prev) =>
      prev.map((c) =>
        c.id === customer.id
          ? {
              ...c,
              presetId: nextPresetId,
              widthMm: nextWidthMm,
              heightMm: nextHeightMm,
              transform: nextTransform,
              processedDataUrl: rendered.canvas.toDataURL('image/png'),
              croppedWidthPx: rendered.croppedWidthPx,
              croppedHeightPx: rendered.croppedHeightPx,
            }
          : c
      )
    );
  };

  const clearAllCustomers = () => {
    customers.forEach((c) => URL.revokeObjectURL(c.sourceMeta.objectUrl));
    setCustomers([]);
    setManualOverrides({});
    setSelectedSlotId(null);
    setStatusMsg('Cleared all customer photos from session memory.');
  };

  const selectedSlot = packed.slots.find((s) => s.id === selectedSlotId) ?? null;

  const exportBatchPdf = async () => {
    if (!packed.valid || packed.slots.length === 0) return;
    setIsBusy(true);
    setErrorMsg(null);
    try {
      const pdf = await buildSheetPdfDocument({
        paperWidthMm: paperW,
        paperHeightMm: paperH,
        pagesRequired: packed.pagesRequired,
        slots: packed.slots,
        imageDataByKey: Object.fromEntries(
          customers.map((c) => [c.id, c.processedDataUrl ?? ''])
        ),
        borderStyle: sheetSettings.borderStyle,
        borderColor: sheetSettings.borderColor,
        borderThicknessMm: sheetSettings.borderThicknessMm,
        cuttingLines: sheetSettings.cuttingLines,
        cornerCropMarks: sheetSettings.cornerCropMarks,
        studioFrame: sheetSettings.studioFrame,
      });
      pdf.save(`passport-studio-batch-${packed.slots.length}photos.pdf`);
      setStatusMsg(`Exported batch PDF (${packed.pagesRequired} page(s), ${packed.slots.length} photos).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'PDF export failed.');
    } finally {
      setIsBusy(false);
    }
  };

  const exportBatchPng = async () => {
    if (!packed.valid || packed.slots.length === 0) return;
    setIsBusy(true);
    setErrorMsg(null);
    try {
      const res = await exportSheetImages({
        paperWidthMm: paperW,
        paperHeightMm: paperH,
        dpi: sheetSettings.dpi,
        pagesRequired: packed.pagesRequired,
        slots: packed.slots,
        imageDataByKey: Object.fromEntries(
          customers.map((c) => [c.id, c.processedDataUrl ?? ''])
        ),
        borderStyle: sheetSettings.borderStyle,
        borderColor: sheetSettings.borderColor,
        borderThicknessMm: sheetSettings.borderThicknessMm,
        cuttingLines: sheetSettings.cuttingLines,
        cornerCropMarks: sheetSettings.cornerCropMarks,
        studioFrame: sheetSettings.studioFrame,
        format: 'png',
      });
      triggerBlobDownload(res.blob, res.filename);
      setStatusMsg(`Exported ${res.filename}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Image export failed.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <>
      <div className="no-print grid grid-cols-1 gap-4 lg:grid-cols-[370px_minmax(0,1fr)]">
        {/* Left Batch Controls */}
        <section className="space-y-4 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-base font-bold text-[#0F172A] dark:text-slate-100">
                Print Studio (Mixed Batch)
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Pack multiple customer photos & mixed sizes on one sheet.
              </p>
            </div>
            {customers.length > 0 && (
              <button
                type="button"
                onClick={clearAllCustomers}
                className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-[#DC2626] hover:bg-red-100"
              >
                Clear All Customers
              </button>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/bmp,image/heic,image/heif,.heic,.heif"
            className="sr-only"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              files.forEach((f) => void addCustomerPhoto(f));
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#2563EB]/50 bg-blue-50/50 dark:bg-blue-950/20 px-4 py-3 text-xs font-semibold text-[#2563EB] hover:bg-blue-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Customer Photo(s) to Batch
          </button>

          {/* Quick 2-Person Split Sheet Presets */}
          <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 space-y-1.5 text-xs">
            <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              Quick Split Sheet (Person A + Person B)
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={async () => {
                  if (customers.length < 2) {
                    setErrorMsg('Upload at least 2 customer photos to apply a 2-person split sheet.');
                    return;
                  }
                  setErrorMsg(null);
                  setSheetSettings((p) => ({
                    ...p,
                    paperId: '4r',
                    orientation: 'landscape',
                    margins: createMarginsFromPreset('compact'),
                    gaps: { x: 2, y: 2, linked: true },
                  }));
                  const targetPreset = getPresetById('studio-mm-35x45');
                  await Promise.all([
                    recropCustomerForSize(customers[0], 35, 45, targetPreset.id),
                    recropCustomerForSize(customers[1], 35, 45, targetPreset.id),
                  ]);
                  setCustomers((prev) =>
                    prev.map((c, idx) => (idx < 2 ? { ...c, copies: 4 } : { ...c, copies: 0 }))
                  );
                  setManualOverrides({});
                  setStatusMsg('Applied 4R Split Sheet: 4 of Person A + 4 of Person B (35 × 45 mm).');
                }}
                className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-[11px] font-semibold hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                4R Split (4 + 4)
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (customers.length < 2) {
                    setErrorMsg('Upload at least 2 customer photos to apply a 2-person split sheet.');
                    return;
                  }
                  setErrorMsg(null);
                  setSheetSettings((p) => ({
                    ...p,
                    paperId: 'a4',
                    orientation: 'portrait',
                    margins: createMarginsFromPreset('standard'),
                    gaps: { x: 2, y: 2, linked: true },
                  }));
                  const targetPreset = getPresetById('studio-mm-35x45');
                  await Promise.all([
                    recropCustomerForSize(customers[0], 35, 45, targetPreset.id),
                    recropCustomerForSize(customers[1], 35, 45, targetPreset.id),
                  ]);
                  setCustomers((prev) =>
                    prev.map((c, idx) => (idx < 2 ? { ...c, copies: 15 } : { ...c, copies: 0 }))
                  );
                  setManualOverrides({});
                  setStatusMsg('Applied A4 Split Sheet: 15 of Person A + 15 of Person B (35 × 45 mm).');
                }}
                className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-[11px] font-semibold hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                A4 Split (15 + 15)
              </button>
            </div>
          </div>

          {/* Sheet packing options */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label htmlFor="studio-paper" className="block text-[10px] text-slate-500">
                Paper Size
              </label>
              <select
                id="studio-paper"
                value={sheetSettings.paperId}
                onChange={(e) =>
                  setSheetSettings((p) => ({ ...p, paperId: e.target.value }))
                }
                className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs"
              >
                <option value="a4">A4 (210 × 297 mm)</option>
                <option value="a3">A3 (297 × 420 mm)</option>
                <option value="4r">4R (4 × 6 in)</option>
                <option value="5r">5R (5 × 7 in)</option>
                <option value="letter">US Letter</option>
              </select>
            </div>
            <div>
              <label htmlFor="studio-orient" className="block text-[10px] text-slate-500">
                Orientation
              </label>
              <select
                id="studio-orient"
                value={sheetSettings.orientation}
                onChange={(e) =>
                  setSheetSettings((p) => ({
                    ...p,
                    orientation: e.target.value as 'portrait' | 'landscape',
                  }))
                }
                className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs"
              >
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 text-[11px]">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={allowRotatePack}
                onChange={(e) => setAllowRotatePack(e.target.checked)}
                className="rounded accent-[#2563EB]"
              />
              Allow 90° rotation in packing
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={snapToGrid}
                onChange={(e) => setSnapToGrid(e.target.checked)}
                className="rounded accent-[#2563EB]"
              />
              Snap nudges to 1 mm grid
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={sheetSettings.studioFrame.enabled}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  setSheetSettings((p) => ({
                    ...p,
                    studioFrame: {
                      ...p.studioFrame,
                      enabled,
                      outerCutBorder: enabled ? 'dotted' : 'none',
                    },
                  }));
                }}
                className="rounded accent-[#2563EB]"
              />
              Studio Photo Frame &amp; Cut Border
            </label>
          </div>

          {/* Customer Queue */}
          <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
            {customers.length === 0 ? (
              <p className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-3 text-xs text-slate-500">
                No customer photos in session yet. Add one or more photos above to build a mixed print sheet.
              </p>
            ) : (
              customers.map((c) => (
                <div
                  key={c.id}
                  className="space-y-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 p-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    {c.processedDataUrl && (
                      <img
                        src={c.processedDataUrl}
                        alt={c.name}
                        className="h-12 w-10 rounded border object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <input
                        type="text"
                        aria-label="Customer name"
                        value={c.name}
                        onChange={(e) =>
                          setCustomers((prev) =>
                            prev.map((x) =>
                              x.id === c.id ? { ...x, name: e.target.value } : x
                            )
                          )
                        }
                        className="w-full rounded border border-[#E2E8F0] dark:border-slate-700 bg-transparent px-1.5 py-0.5 text-xs font-semibold"
                      />
                      <p className="mt-0.5 text-[10px] text-slate-500">
                        {c.widthMm} × {c.heightMm} mm · {c.copies} copies
                      </p>
                    </div>
                    <button
                      type="button"
                      title="Edit customer crop"
                      aria-label={`Crop photo for ${c.name}`}
                      onClick={() => {
                        setEditingCustomerId(c.id);
                        setEditingTransform(c.transform);
                        cropDialogRef.current?.showModal();
                      }}
                      className="rounded p-1 text-[#2563EB] hover:bg-blue-50 dark:hover:bg-blue-950/40"
                    >
                      <Crop className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      title="Duplicate customer"
                      onClick={() =>
                        setCustomers((prev) => [
                          ...prev,
                          { ...c, id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 5)}` },
                        ])
                      }
                      className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      title="Remove customer"
                      onClick={() =>
                        setCustomers((prev) => prev.filter((x) => x.id !== c.id))
                      }
                      className="rounded p-1 text-[#DC2626] hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="grid grid-cols-[1fr_68px] gap-1.5">
                    <select
                      aria-label={`Size preset for ${c.name}`}
                      value={c.presetId}
                      onChange={(e) => {
                        const p = getPresetById(e.target.value);
                        void recropCustomerForSize(c, p.widthMm, p.heightMm, p.id);
                      }}
                      className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-1 text-[11px]"
                    >
                      {ALL_PRINT_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      aria-label={`Copies for ${c.name}`}
                      min={0}
                      max={200}
                      value={c.copies}
                      onChange={(e) =>
                        setCustomers((prev) =>
                          prev.map((x) =>
                            x.id === c.id
                              ? { ...x, copies: Math.max(0, Number(e.target.value) || 0) }
                              : x
                          )
                        )
                      }
                      className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-1 text-xs"
                    />
                  </div>

                  <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={c.showCaption}
                      onChange={(e) =>
                        setCustomers((prev) =>
                          prev.map((x) =>
                            x.id === c.id ? { ...x, showCaption: e.target.checked } : x
                          )
                        )
                      }
                      className="rounded accent-[#2563EB]"
                    />
                    Print non-official caption below photo ({c.dateLabel})
                  </label>
                </div>
              ))
            )}
          </div>

          {/* Slot Position Inspector */}
          {packed.slots.length > 0 && (
            <div className="space-y-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 text-xs">
              <div className="flex items-center justify-between">
                <label htmlFor="slot-picker" className="font-semibold">
                  Fine-Tune Slot Position (mm)
                </label>
                {Object.keys(manualOverrides).length > 0 && (
                  <button
                    type="button"
                    onClick={() => setManualOverrides({})}
                    className="text-[11px] font-medium text-[#2563EB] hover:underline"
                  >
                    Re-pack Auto
                  </button>
                )}
              </div>
              <select
                id="slot-picker"
                value={selectedSlot?.id ?? ''}
                onChange={(e) => setSelectedSlotId(e.target.value || null)}
                className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
              >
                <option value="">Select a placed photo slot…</option>
                {packed.slots.map((s, idx) => (
                  <option key={s.id} value={s.id}>
                    #{idx + 1} (Page {s.pageIndex + 1}) — {s.widthMm}×{s.heightMm} mm @ ({s.xMm.toFixed(1)}, {s.yMm.toFixed(1)})
                  </option>
                ))}
              </select>

              {selectedSlot && (
                <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                  <div>
                    <label htmlFor="slot-x" className="block text-[10px] text-slate-500">
                      X (mm)
                    </label>
                    <input
                      id="slot-x"
                      type="number"
                      step={snapToGrid ? 1 : 0.5}
                      disabled={selectedSlot.locked}
                      value={selectedSlot.xMm}
                      onChange={(e) => {
                        const val = Number(e.target.value) || 0;
                        const snapped = snapToGrid ? Math.round(val) : val;
                        setManualOverrides((prev) => ({
                          ...prev,
                          [selectedSlot.id]: {
                            xMm: snapped,
                            yMm: selectedSlot.yMm,
                            locked: Boolean(selectedSlot.locked),
                          },
                        }));
                      }}
                      className="w-full rounded border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-1 text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="slot-y" className="block text-[10px] text-slate-500">
                      Y (mm)
                    </label>
                    <input
                      id="slot-y"
                      type="number"
                      step={snapToGrid ? 1 : 0.5}
                      disabled={selectedSlot.locked}
                      value={selectedSlot.yMm}
                      onChange={(e) => {
                        const val = Number(e.target.value) || 0;
                        const snapped = snapToGrid ? Math.round(val) : val;
                        setManualOverrides((prev) => ({
                          ...prev,
                          [selectedSlot.id]: {
                            xMm: selectedSlot.xMm,
                            yMm: snapped,
                            locked: Boolean(selectedSlot.locked),
                          },
                        }));
                      }}
                      className="w-full rounded border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-1 text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    aria-label={selectedSlot.locked ? 'Unlock slot' : 'Lock slot'}
                    onClick={() =>
                      setManualOverrides((prev) => ({
                        ...prev,
                        [selectedSlot.id]: {
                          xMm: selectedSlot.xMm,
                          yMm: selectedSlot.yMm,
                          locked: !selectedSlot.locked,
                        },
                      }))
                    }
                    className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 p-1.5"
                  >
                    {selectedSlot.locked ? (
                      <Lock className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                    ) : (
                      <Unlock className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Export Buttons */}
          <div className="space-y-2 border-t border-[#E2E8F0] dark:border-slate-800 pt-3">
            <button
              type="button"
              disabled={isBusy || !packed.valid || packed.slots.length === 0 || overlappingIds.size > 0}
              onClick={() => void exportBatchPdf()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              Export Batch PDF
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isBusy || !packed.valid || packed.slots.length === 0}
                onClick={() => void exportBatchPng()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 px-3 py-2 text-xs font-semibold disabled:opacity-50"
              >
                <FileImage className="h-3.5 w-3.5" aria-hidden="true" />
                Export PNG/ZIP
              </button>
              <button
                type="button"
                disabled={!packed.valid || packed.slots.length === 0}
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F172A] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                Print Batch
              </button>
            </div>
            {statusMsg && (
              <p className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-medium text-[#16A34A]">
                {statusMsg}
              </p>
            )}
            {errorMsg && (
              <p role="alert" className="rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] font-medium text-[#DC2626]">
                {errorMsg}
              </p>
            )}
          </div>
        </section>

        {/* Right Preview */}
        <section className="min-h-[420px] h-[60dvh] lg:h-[740px] min-w-0 overflow-hidden rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
          <A4Preview
            layout={layoutResult}
            settings={sheetSettings}
            activePage={Math.min(activePage, Math.max(0, packed.pagesRequired - 1))}
            onPageChange={setActivePage}
            imageDataByKey={imageMap}
            emptySlotsNote="Add customer photos on the left to pack multiple sizes and quantities on one sheet."
            photosPerPageLabel="photos on page 1"
            overlappingSlotIds={overlappingIds}
            selectedSlotId={selectedSlotId}
            onSelectSlot={setSelectedSlotId}
            onSlotMoveMm={(slotId, nextX, nextY) => {
              const xMm = snapToGrid ? Math.round(nextX) : Number(nextX.toFixed(1));
              const yMm = snapToGrid ? Math.round(nextY) : Number(nextY.toFixed(1));
              setManualOverrides((prev) => ({
                ...prev,
                [slotId]: {
                  xMm,
                  yMm,
                  locked: Boolean(prev[slotId]?.locked),
                },
              }));
            }}
          />
        </section>
      </div>

      {/* Per-Customer Crop Editor Dialog */}
      <dialog
        ref={cropDialogRef}
        aria-labelledby="customer-crop-title"
        className="m-auto w-full max-w-md rounded-2xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 p-0 text-[#0F172A] dark:text-slate-100 shadow-xl backdrop:bg-slate-900/60"
      >
        {(() => {
          const targetCustomer = customers.find((x) => x.id === editingCustomerId) ?? null;
          if (!targetCustomer) return null;
          return (
            <>
              <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-slate-800 px-4 py-3">
                <h1 id="customer-crop-title" className="text-sm font-bold">
                  Crop &amp; Rotate: {targetCustomer.name}
                </h1>
                <button
                  type="button"
                  onClick={() => cropDialogRef.current?.close()}
                  aria-label="Close crop dialog"
                  className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="space-y-3 p-4 text-xs">
                <div className="relative h-64 w-full overflow-hidden rounded-xl bg-slate-900">
                  <Cropper
                    image={targetCustomer.sourceMeta.objectUrl}
                    crop={editingTransform.crop}
                    zoom={editingTransform.zoom}
                    rotation={editingTransform.rotation90 + editingTransform.fineRotation}
                    aspect={targetCustomer.widthMm / targetCustomer.heightMm}
                    minZoom={0.5}
                    maxZoom={4}
                    onCropChange={(crop) =>
                      setEditingTransform((p) => ({ ...p, crop }))
                    }
                    onZoomChange={(zoom) =>
                      setEditingTransform((p) => ({ ...p, zoom }))
                    }
                    onCropComplete={(_a, croppedAreaPixels: PixelRect) =>
                      setEditingTransform((p) => ({ ...p, croppedAreaPixels }))
                    }
                  />
                </div>
                <div className="flex items-center gap-3">
                  <label htmlFor="cust-crop-zoom" className="font-medium">
                    Zoom ({editingTransform.zoom.toFixed(2)}×)
                  </label>
                  <input
                    id="cust-crop-zoom"
                    type="range"
                    min={0.5}
                    max={4}
                    step={0.05}
                    value={editingTransform.zoom}
                    onChange={(e) =>
                      setEditingTransform((p) => ({
                        ...p,
                        zoom: Number(e.target.value),
                      }))
                    }
                    className="flex-1 accent-[#2563EB]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setEditingTransform((p) => ({
                        ...p,
                        rotation90: (((p.rotation90 + 90) % 360) as 0 | 90 | 180 | 270),
                      }))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] dark:border-slate-700 px-2.5 py-1 font-medium"
                  >
                    <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                    90°
                  </button>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => cropDialogRef.current?.close()}
                    className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 px-3 py-1.5 font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const rendered = await renderCroppedPhotoCanvas({
                        imageUrl: targetCustomer.sourceMeta.objectUrl,
                        transform: editingTransform,
                        adjustments: targetCustomer.adjustments,
                        background: targetCustomer.background,
                        allowEdits: false,
                      });
                      const dataUrl = rendered.canvas.toDataURL('image/png');
                      setCustomers((prev) =>
                        prev.map((x) =>
                          x.id === targetCustomer.id
                            ? {
                                ...x,
                                transform: editingTransform,
                                processedDataUrl: dataUrl,
                                croppedWidthPx: rendered.croppedWidthPx,
                                croppedHeightPx: rendered.croppedHeightPx,
                              }
                            : x
                        )
                      );
                      cropDialogRef.current?.close();
                    }}
                    className="rounded-lg bg-[#2563EB] px-4 py-1.5 font-semibold text-white hover:bg-blue-700"
                  >
                    Apply Crop
                  </button>
                </div>
              </div>
            </>
          );
        })()}
      </dialog>

      <PrintOnlyView
        layout={layoutResult}
        settings={sheetSettings}
        imageDataByKey={imageMap}
        calibration={preferences.calibration}
      />
    </>
  );
};

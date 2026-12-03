import React, { useRef, useState } from 'react';
import Cropper from 'react-easy-crop';
import {
  Eye,
  Maximize2,
  Redo2,
  RotateCcw,
  RotateCw,
  ScanFace,
  ScanLine,
  Sliders,
  Sparkles,
  Undo2,
  Wand2,
} from 'lucide-react';
import type {
  BackgroundSettings,
  CropTransformState,
  DetectedFaceInfo,
  FaceGuideState,
  ImageAdjustments,
  NameDateStripSettings,
  PhotoPreset,
  PixelRect,
  QualityCheckItem,
  QualityCheckStatus,
  SourceImageMeta,
  WorkspaceMode,
} from '../types';
import { DEFAULT_ADJUSTMENTS } from '../utils/imageProcessor';
import { computeAutoLightingFromImageUrl } from '../utils/imageEffects';
import { PhotoUploader } from './PhotoUploader';
import { FaceGuidesControls, FaceGuidesOverlay } from './FaceGuides';
import { BackgroundEditor } from './BackgroundEditor';
import { QualityChecker } from './QualityChecker';
import { DeskewDialog } from './DeskewDialog';

interface PhotoEditorProps {
  sourceMeta: SourceImageMeta | null;
  uploadError: string | null;
  isDecoding: boolean;
  onFileSelected: (file: File) => Promise<boolean>;
  onClearSession: () => void;
  preset: PhotoPreset;
  targetWidthMm: number;
  targetHeightMm: number;
  mode: WorkspaceMode;
  allowEdits: boolean;
  transform: CropTransformState;
  setTransform: React.Dispatch<React.SetStateAction<CropTransformState>>;
  adjustments: ImageAdjustments;
  setAdjustments: React.Dispatch<React.SetStateAction<ImageAdjustments>>;
  background: BackgroundSettings;
  setBackground: React.Dispatch<React.SetStateAction<BackgroundSettings>>;
  nameDateStrip: NameDateStripSettings;
  setNameDateStrip: React.Dispatch<React.SetStateAction<NameDateStripSettings>>;
  faceGuides: FaceGuideState;
  setFaceGuides: React.Dispatch<React.SetStateAction<FaceGuideState>>;
  processedDataUrl: string | null;
  faceInfo: DetectedFaceInfo | null;
  qualityChecks: QualityCheckItem[];
  showBeforeAfter: boolean;
  setShowBeforeAfter: (v: boolean) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
  onAutoAlign: () => boolean;
  onCommitSnapshot: () => void;
  manualMaskCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  onMaskUpdated: () => void;
  simpleMode?: boolean;
  labels: {
    uploadTitle: string;
    uploadHint: string;
    browseFile: string;
    pasteHint: string;
    useCamera: string;
    replacePhoto: string;
    deletePhoto: string;
    clearSession: string;
    officialModeNotice: string;
    studioModeWarning: string;
    fit: string;
    reset: string;
    undo: string;
    redo: string;
    beforeAfter: string;
    autoAlign: string;
    qualityChecks: string;
    qualityLabels: Record<QualityCheckStatus, string>;
  };
}

export const PhotoEditor: React.FC<PhotoEditorProps> = ({
  sourceMeta,
  uploadError,
  isDecoding,
  onFileSelected,
  onClearSession,
  preset,
  targetWidthMm,
  targetHeightMm,
  mode,
  allowEdits,
  transform,
  setTransform,
  adjustments,
  setAdjustments,
  background,
  setBackground,
  nameDateStrip,
  setNameDateStrip,
  faceGuides,
  setFaceGuides,
  processedDataUrl,
  faceInfo,
  qualityChecks,
  showBeforeAfter,
  setShowBeforeAfter,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onReset,
  onAutoAlign,
  onCommitSnapshot,
  manualMaskCanvasRef,
  onMaskUpdated,
  simpleMode = false,
  labels,
}) => {
  const [activeTab, setActiveTab] = useState<'crop' | 'adjust' | 'background' | 'checks'>('crop');
  const [alignNotice, setAlignNotice] = useState<string | null>(null);
  const deskewDialogRef = useRef<HTMLDialogElement | null>(null);

  const aspect =
    targetWidthMm > 0 && targetHeightMm > 0 ? targetWidthMm / targetHeightMm : 35 / 45;

  const rotate90 = (delta: 90 | -90) => {
    setTransform((prev) => {
      const nextRot = (((prev.rotation90 + delta) % 360) + 360) % 360 as 0 | 90 | 180 | 270;
      return { ...prev, rotation90: nextRot };
    });
    setTimeout(onCommitSnapshot, 0);
  };

  const applyAutoLighting = () => {
    if (!sourceMeta || !allowEdits) return;
    void computeAutoLightingFromImageUrl(sourceMeta.objectUrl).then((recommended) => {
      setAdjustments(recommended);
      setAlignNotice('Applied 1-tap Auto Studio Lighting (exposure & warm tint balanced).');
      setTimeout(onCommitSnapshot, 0);
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <PhotoUploader
        sourceMeta={sourceMeta}
        uploadError={uploadError}
        isDecoding={isDecoding}
        onFileSelected={onFileSelected}
        onClearSession={onClearSession}
        labels={labels}
      />

      {/* Mode Banner */}
      {mode === 'official' ? (
        <div className="rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/70 dark:bg-blue-950/30 px-3 py-2 text-[11px] text-slate-700 dark:text-slate-200">
          <strong className="font-semibold text-[#2563EB] dark:text-blue-400">Official Document Mode:</strong>{' '}
          {labels.officialModeNotice}
        </div>
      ) : (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-2 text-[11px] text-amber-900 dark:text-amber-200">
          {labels.studioModeWarning}
        </div>
      )}

      {/* Cropper Stage */}
      {sourceMeta && (
        <>
          <div className="relative h-64 w-full overflow-hidden rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-slate-900">
            {showBeforeAfter && processedDataUrl ? (
              <div className="grid h-full w-full grid-cols-2 gap-0.5 bg-slate-700">
                <div className="relative flex items-center justify-center bg-slate-900 p-2">
                  <img
                    src={sourceMeta.objectUrl}
                    alt="Original uncropped"
                    className="max-h-full max-w-full object-contain"
                  />
                  <span className="absolute bottom-1.5 left-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    Original
                  </span>
                </div>
                <div className="relative flex items-center justify-center bg-slate-900 p-2">
                  <img
                    src={processedDataUrl}
                    alt="Processed cropped output"
                    className="max-h-full max-w-full object-contain"
                  />
                  <span className="absolute bottom-1.5 right-1.5 rounded bg-[#2563EB]/90 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    Edited
                  </span>
                </div>
              </div>
            ) : (
              <>
                <Cropper
                  image={sourceMeta.objectUrl}
                  crop={transform.crop}
                  zoom={transform.zoom}
                  rotation={transform.rotation90 + transform.fineRotation}
                  aspect={aspect}
                  minZoom={0.5}
                  maxZoom={4}
                  restrictPosition={false}
                  onCropChange={(crop) => setTransform((p) => ({ ...p, crop }))}
                  onZoomChange={(zoom) => setTransform((p) => ({ ...p, zoom }))}
                  onCropComplete={(_area, croppedPixels: PixelRect) => {
                    setTransform((p) => ({ ...p, croppedAreaPixels: croppedPixels }));
                  }}
                />
                <FaceGuidesOverlay guides={faceGuides} />
              </>
            )}
          </div>

          {/* Quick Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                aria-label={labels.undo}
                className="inline-flex min-h-[32px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40"
              >
                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                aria-label={labels.redo}
                className="inline-flex min-h-[32px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40"
              >
                <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => rotate90(-90)}
                aria-label="Rotate 90 degrees left"
                className="inline-flex min-h-[32px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => rotate90(90)}
                aria-label="Rotate 90 degrees right"
                className="inline-flex min-h-[32px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  const ok = onAutoAlign();
                  setAlignNotice(
                    ok
                      ? 'Framed using local face landmark estimate (check eye/crown guides).'
                      : faceInfo?.error ??
                          'Local face detector unavailable in this browser. Adjust zoom and position manually.'
                  );
                }}
                className="inline-flex min-h-[32px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50"
              >
                <ScanFace className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" aria-hidden="true" />
                {labels.autoAlign}
              </button>
              <button
                type="button"
                onClick={() => deskewDialogRef.current?.showModal()}
                className="inline-flex min-h-[32px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50"
              >
                <ScanLine className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" aria-hidden="true" />
                Deskew
              </button>
              {allowEdits && (
                <button
                  type="button"
                  onClick={applyAutoLighting}
                  className="inline-flex min-h-[32px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50"
                >
                  <Wand2 className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" aria-hidden="true" />
                  Auto Light
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowBeforeAfter(!showBeforeAfter)}
                aria-pressed={showBeforeAfter}
                className={`inline-flex min-h-[32px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-medium ${
                  showBeforeAfter
                    ? 'border-[#2563EB] bg-blue-50 text-[#2563EB] dark:bg-blue-950/40'
                    : 'border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {labels.beforeAfter}
              </button>
              <button
                type="button"
                onClick={() =>
                  setTransform((p) => ({ ...p, crop: { x: 0, y: 0 }, zoom: 1 }))
                }
                aria-label={labels.fit}
                className="inline-flex min-h-[32px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <Maximize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {labels.fit}
              </button>
              <button
                type="button"
                onClick={onReset}
                className="inline-flex min-h-[32px] shrink-0 items-center whitespace-nowrap rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                {labels.reset}
              </button>
            </div>
          </div>

          {alignNotice && (
            <p className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 text-[11px] text-slate-700 dark:text-slate-300">
              {alignNotice}
            </p>
          )}

          {/* Editor Sub-tabs */}
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1" role="tablist" aria-label="Editor tools">
            {(
              [
                ['crop', 'Crop', Sliders],
                ['adjust', 'Colors', Sparkles],
                ['background', 'Backdrop', Sparkles],
                ['checks', `Checks`, Eye],
              ] as const
            ).map(([id, text]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activeTab === id}
                onClick={() => setActiveTab(id)}
                className={`min-w-0 truncate whitespace-nowrap rounded-lg px-1.5 py-2 text-[11px] font-semibold transition-colors ${
                  activeTab === id
                    ? 'bg-white dark:bg-slate-900 text-[#2563EB] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {text}
              </button>
            ))}
          </div>

          {activeTab === 'crop' && (
            <div className="space-y-2.5">
              {/* Accessible numerical & touch-button alternatives to dragging */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 p-2.5">
                <div>
                  <label htmlFor="crop-zoom" className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Zoom ({transform.zoom.toFixed(2)}×)
                  </label>
                  <div className="mt-1 flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Zoom out photo"
                      onClick={() =>
                        setTransform((p) => ({
                          ...p,
                          zoom: Math.max(0.5, Number((p.zoom - 0.1).toFixed(2))),
                        }))
                      }
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                    >
                      −
                    </button>
                    <input
                      id="crop-zoom"
                      type="range"
                      min={0.5}
                      max={4}
                      step={0.02}
                      value={transform.zoom}
                      onChange={(e) =>
                        setTransform((p) => ({ ...p, zoom: Number(e.target.value) }))
                      }
                      className="min-w-0 flex-1 accent-[#2563EB]"
                    />
                    <button
                      type="button"
                      aria-label="Zoom in photo"
                      onClick={() =>
                        setTransform((p) => ({
                          ...p,
                          zoom: Math.min(4, Number((p.zoom + 0.1).toFixed(2))),
                        }))
                      }
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
                {!simpleMode && (
                  <>
                    <div>
                      <label htmlFor="crop-fine-rot" className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                        Fine Rotation ({transform.fineRotation.toFixed(1)}°)
                      </label>
                      <input
                        id="crop-fine-rot"
                        type="range"
                        min={-45}
                        max={45}
                        step={0.5}
                        value={transform.fineRotation}
                        onChange={(e) =>
                          setTransform((p) => ({
                            ...p,
                            fineRotation: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#2563EB]"
                      />
                    </div>
                    <div>
                      <label htmlFor="crop-offset-x" className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                        Horizontal Offset (px)
                      </label>
                      <input
                        id="crop-offset-x"
                        type="number"
                        step={2}
                        value={Math.round(transform.crop.x)}
                        onChange={(e) =>
                          setTransform((p) => ({
                            ...p,
                            crop: { ...p.crop, x: Number(e.target.value) || 0 },
                          }))
                        }
                        className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="crop-offset-y" className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                        Vertical Offset (px)
                      </label>
                      <input
                        id="crop-offset-y"
                        type="number"
                        step={2}
                        value={Math.round(transform.crop.y)}
                        onChange={(e) =>
                          setTransform((p) => ({
                            ...p,
                            crop: { ...p.crop, y: Number(e.target.value) || 0 },
                          }))
                        }
                        className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                      />
                    </div>
                  </>
                )}
              </div>

              <p className="hidden lg:block text-[10px] text-slate-500 dark:text-slate-400">
                Shortcuts: Arrow keys nudge framing · Ctrl/Cmd+Z undo · Ctrl/Cmd+P print
              </p>

              <FaceGuidesControls
                guides={faceGuides}
                headGeometry={preset.headGeometry}
                onChange={setFaceGuides}
              />
            </div>
          )}

          {activeTab === 'adjust' && (
            <div className="space-y-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 p-3">
              {!allowEdits ? (
                <p className="text-xs text-amber-800 dark:text-amber-300">
                  Color, exposure, and sharpening adjustments are locked in <strong>Official Document Mode</strong> to preserve real appearance. Switch to General Studio Mode if you need studio corrections.
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                      Studio Colour & Exposure
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={applyAutoLighting}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-[#2563EB] hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300"
                      >
                        <Wand2 className="h-3 w-3" aria-hidden="true" />
                        Auto Lighting
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdjustments(DEFAULT_ADJUSTMENTS)}
                        className="text-[11px] font-medium text-[#2563EB] hover:underline"
                      >
                        Reset
                      </button>
                    </div>
                  </div>
                  {(
                    [
                      ['brightness', 'Brightness', -50, 50],
                      ['contrast', 'Contrast', -50, 50],
                      ['exposure', 'Exposure', -50, 50],
                      ['saturation', 'Saturation', -100, 50],
                      ['temperature', 'Temperature', -50, 50],
                      ['sharpness', 'Sharpness', 0, 100],
                    ] as const
                  ).map(([key, label, min, max]) => (
                    <div key={key} className="grid grid-cols-[96px_1fr_36px] items-center gap-2">
                      <label htmlFor={`adj-${key}`} className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                        {label}
                      </label>
                      <input
                        id={`adj-${key}`}
                        type="range"
                        min={min}
                        max={max}
                        value={adjustments[key]}
                        onChange={(e) =>
                          setAdjustments((p) => ({ ...p, [key]: Number(e.target.value) }))
                        }
                        className="min-w-0 w-full accent-[#2563EB]"
                      />
                      <span className="text-right font-mono text-[11px] text-slate-500">
                        {adjustments[key]}
                      </span>
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1">
                    <label className="flex items-center gap-2 text-xs font-medium text-[#0F172A] dark:text-slate-100">
                      <input
                        type="checkbox"
                        checked={adjustments.whitenPaper}
                        onChange={(e) =>
                          setAdjustments((p) => ({ ...p, whitenPaper: e.target.checked }))
                        }
                        className="h-4 w-4 rounded accent-[#2563EB]"
                      />
                      Whiten Paper / Fix Warm Tint
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium text-[#0F172A] dark:text-slate-100">
                      <input
                        type="checkbox"
                        checked={adjustments.grayscale}
                        onChange={(e) =>
                          setAdjustments((p) => ({ ...p, grayscale: e.target.checked }))
                        }
                        className="h-4 w-4 rounded accent-[#2563EB]"
                      />
                      Grayscale / Black &amp; White
                    </label>
                  </div>

                  {/* Name & Date of Photo (DOP) Strip for Exams */}
                  <div className="mt-2 space-y-2 border-t border-[#E2E8F0] dark:border-slate-700 pt-2.5">
                    <label className="flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                      <input
                        type="checkbox"
                        checked={nameDateStrip.enabled}
                        onChange={(e) =>
                          setNameDateStrip((p) => ({ ...p, enabled: e.target.checked }))
                        }
                        className="h-4 w-4 rounded accent-[#2563EB]"
                      />
                      Add Name &amp; Date of Photo (DOP) Strip
                    </label>
                    {nameDateStrip.enabled && (
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label htmlFor="dop-name" className="block text-[10px] text-slate-500">
                            Full Name
                          </label>
                          <input
                            id="dop-name"
                            type="text"
                            maxLength={40}
                            placeholder="e.g. RAHUL SHARMA"
                            value={nameDateStrip.fullName}
                            onChange={(e) =>
                              setNameDateStrip((p) => ({ ...p, fullName: e.target.value }))
                            }
                            className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                          />
                        </div>
                        <div>
                          <label htmlFor="dop-date" className="block text-[10px] text-slate-500">
                            Date (DOP)
                          </label>
                          <input
                            id="dop-date"
                            type="text"
                            maxLength={24}
                            placeholder="DD-MM-YYYY"
                            value={nameDateStrip.dateText}
                            onChange={(e) =>
                              setNameDateStrip((p) => ({ ...p, dateText: e.target.value }))
                            }
                            className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'background' && (
            <BackgroundEditor
              background={background}
              disabled={!allowEdits}
              processedDataUrl={processedDataUrl}
              manualMaskCanvasRef={manualMaskCanvasRef}
              onChange={setBackground}
              onMaskUpdated={onMaskUpdated}
            />
          )}

          {activeTab === 'checks' && (
            <QualityChecker
              checks={qualityChecks}
              labels={labels.qualityLabels}
              title={labels.qualityChecks}
            />
          )}
        </>
      )}

      <DeskewDialog
        dialogRef={deskewDialogRef}
        imageUrl={sourceMeta?.objectUrl ?? null}
        onApplyDeskewedFile={async (file) => {
          await onFileSelected(file);
        }}
      />
    </div>
  );
};

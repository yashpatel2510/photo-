import React, { useEffect, useState } from 'react';
import Cropper from 'react-easy-crop';
import { Download, PenTool, Share2, UserCheck } from 'lucide-react';
import { DIGITAL_ONLY_PRESETS } from '../data/photoPresets';
import { shareFileOrDownloadFallback, triggerBlobDownload } from '../services/imageExporter';
import type { CropTransformState, PhotoPreset, PixelRect, SourceImageMeta } from '../types';
import { compressCanvasToJpegTarget } from '../utils/imageCompression';
import { cleanSignatureImageData } from '../utils/imageEffects';
import {
  DEFAULT_ADJUSTMENTS,
  DEFAULT_BACKGROUND_SETTINGS,
  renderCroppedPhotoCanvas,
} from '../utils/imageProcessor';
import { formatBytes, validateAndDecodeImageFile } from '../utils/fileValidator';
import { injectDpiMetadataBlob } from '../utils/dpiMetadata';

const TARGET_KB_PRESETS = [10, 20, 30, 50, 100, 200, 500, 1024] as const;

const SIGNATURE_PRESETS = [
  { id: 'sig-140x60', name: 'Exam Portal Standard (140 × 60 px, 10–20 KB)', w: 140, h: 60, maxKb: 20 },
  { id: 'sig-280x120', name: 'High-Res Signature (280 × 120 px, 20–50 KB)', w: 280, h: 120, maxKb: 50 },
  { id: 'sig-300x100', name: 'Bank / PAN Card Wide (300 × 100 px)', w: 300, h: 100, maxKb: 50 },
  { id: 'sig-custom', name: 'Custom Signature Pixels', w: 240, h: 90, maxKb: 30 },
] as const;

export const DigitalResizer: React.FC = () => {
  const [resizerMode, setResizerMode] = useState<'photo' | 'signature'>('photo');
  const [selectedPreset, setSelectedPreset] = useState<PhotoPreset>(DIGITAL_ONLY_PRESETS[0]);
  const [sigPresetId, setSigPresetId] = useState<string>('sig-140x60');
  const [cleanSignature, setCleanSignature] = useState(true);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [cleanupStrength, setCleanupStrength] = useState(65);

  const [targetWidthPx, setTargetWidthPx] = useState(630);
  const [targetHeightPx, setTargetHeightPx] = useState(810);
  const [maxKb, setMaxKb] = useState<number | ''>(100);
  const [minKb, setMinKb] = useState<number | ''>('');
  const [outputFormat, setOutputFormat] = useState<'jpeg' | 'png'>('jpeg');

  const [sourceMeta, setSourceMeta] = useState<SourceImageMeta | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [transform, setTransform] = useState<CropTransformState>({
    crop: { x: 0, y: 0 },
    zoom: 1,
    rotation90: 0,
    fineRotation: 0,
    croppedAreaPixels: null,
  });

  const [resultInfo, setResultInfo] = useState<{
    blob: Blob;
    previewUrl: string;
    message: string;
    targetMet: boolean;
  } | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    return () => {
      if (sourceMeta?.objectUrl) URL.revokeObjectURL(sourceMeta.objectUrl);
      if (resultInfo?.previewUrl) URL.revokeObjectURL(resultInfo.previewUrl);
    };
  }, [sourceMeta, resultInfo]);

  const handlePresetChange = (id: string) => {
    const found = DIGITAL_ONLY_PRESETS.find((p) => p.id === id) ?? DIGITAL_ONLY_PRESETS[0];
    setSelectedPreset(found);
    if (found.digitalRequirement) {
      setTargetWidthPx(found.digitalRequirement.widthPx);
      setTargetHeightPx(found.digitalRequirement.heightPx);
    }
  };

  const handleUpload = async (file: File) => {
    setErrorMsg(null);
    const res = await validateAndDecodeImageFile(file);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    if (sourceMeta?.objectUrl) URL.revokeObjectURL(sourceMeta.objectUrl);
    setSourceMeta(res.meta);
    setTransform({
      crop: { x: 0, y: 0 },
      zoom: 1,
      rotation90: 0,
      fineRotation: 0,
      croppedAreaPixels: null,
    });
  };

  const switchMode = (next: 'photo' | 'signature') => {
    setResizerMode(next);
    setResultInfo(null);
    if (next === 'signature') {
      const sp = SIGNATURE_PRESETS.find((x) => x.id === sigPresetId) ?? SIGNATURE_PRESETS[0];
      setTargetWidthPx(sp.w);
      setTargetHeightPx(sp.h);
      setMaxKb(sp.maxKb);
      setMinKb('');
      setOutputFormat('jpeg');
    } else {
      const dp = selectedPreset.digitalRequirement;
      if (dp) {
        setTargetWidthPx(dp.widthPx);
        setTargetHeightPx(dp.heightPx);
      }
      setMaxKb(100);
    }
  };

  const generateDigitalFile = async () => {
    if (!sourceMeta) return;
    if (targetWidthPx < 30 || targetHeightPx < 20 || targetWidthPx > 6000 || targetHeightPx > 6000) {
      setErrorMsg('Pixel dimensions must be between 30×20 and 6000×6000 px.');
      return;
    }

    setIsGenerating(true);
    setErrorMsg(null);
    setShareNote(null);
    try {
      const rendered = await renderCroppedPhotoCanvas({
        imageUrl: sourceMeta.objectUrl,
        transform,
        adjustments: DEFAULT_ADJUSTMENTS,
        background: DEFAULT_BACKGROUND_SETTINGS,
        targetWidthPx,
        targetHeightPx,
        allowEdits: false,
      });

      if (resizerMode === 'signature' && cleanSignature) {
        const ctx = rendered.canvas.getContext('2d');
        if (ctx) {
          const imgData = ctx.getImageData(0, 0, rendered.canvas.width, rendered.canvas.height);
          cleanSignatureImageData(imgData, cleanupStrength);
          ctx.putImageData(imgData, 0, 0);
        }
      }

      let finalBlob: Blob;
      let message: string;
      let targetMet = true;

      if (outputFormat === 'jpeg') {
        const res = await compressCanvasToJpegTarget({
          canvas: rendered.canvas,
          dpi: 300,
          minBytes: typeof minKb === 'number' && minKb > 0 ? minKb * 1024 : 0,
          maxBytes: typeof maxKb === 'number' && maxKb > 0 ? maxKb * 1024 : Infinity,
        });
        finalBlob = res.blob;
        message = res.message;
        targetMet = res.targetMet;
      } else {
        const raw = await new Promise<Blob | null>((resolve) =>
          rendered.canvas.toBlob(resolve, 'image/png')
        );
        if (!raw) throw new Error('PNG encoding failed.');
        finalBlob = await injectDpiMetadataBlob(raw, 'png', 300);
        message = `Lossless PNG generated (${formatBytes(finalBlob.size)}). KB limits apply only to JPEG compression.`;
      }

      if (resultInfo?.previewUrl) URL.revokeObjectURL(resultInfo.previewUrl);
      const previewUrl = URL.createObjectURL(finalBlob);
      setResultInfo({ blob: finalBlob, previewUrl, message, targetMet });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Digital export failed.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-[#0F172A] dark:text-slate-100">
              Digital Photo &amp; Signature Resizer
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Resize digital photos or clean photographed paper signatures to exact pixel &amp; KB limits.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs">
            <button
              type="button"
              onClick={() => switchMode('photo')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold ${
                resizerMode === 'photo'
                  ? 'bg-white dark:bg-slate-900 text-[#2563EB] shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Photo Resizer
            </button>
            <button
              type="button"
              onClick={() => switchMode('signature')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold ${
                resizerMode === 'signature'
                  ? 'bg-white dark:bg-slate-900 text-[#2563EB] shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
              Signature Scanner
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Left: Preset & Crop */}
          <div className="space-y-3">
            {resizerMode === 'photo' ? (
              <div>
                <label htmlFor="dig-preset" className="block text-xs font-semibold">
                  Digital Portal Preset
                </label>
                <select
                  id="dig-preset"
                  value={selectedPreset.id}
                  onChange={(e) => handlePresetChange(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs font-medium"
                >
                  {DIGITAL_ONLY_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                {selectedPreset.digitalRequirement && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    {selectedPreset.digitalRequirement.notes}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <div>
                  <label htmlFor="sig-preset" className="block text-xs font-semibold">
                    Signature Dimension Preset
                  </label>
                  <select
                    id="sig-preset"
                    value={sigPresetId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setSigPresetId(id);
                      const sp = SIGNATURE_PRESETS.find((x) => x.id === id);
                      if (sp) {
                        setTargetWidthPx(sp.w);
                        setTargetHeightPx(sp.h);
                        setMaxKb(sp.maxKb);
                      }
                    }}
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs font-medium"
                  >
                    {SIGNATURE_PRESETS.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-2.5 space-y-1.5">
                  <label className="flex items-center gap-2 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={cleanSignature}
                      onChange={(e) => setCleanSignature(e.target.checked)}
                      className="h-4 w-4 rounded accent-[#2563EB]"
                    />
                    Whiten Paper &amp; Boost Pen Ink
                  </label>
                  {cleanSignature && (
                    <div>
                      <label htmlFor="sig-strength" className="block text-[11px] text-slate-600 dark:text-slate-300">
                        Paper Cleanup Strength ({cleanupStrength}%)
                      </label>
                      <input
                        id="sig-strength"
                        type="range"
                        min={15}
                        max={95}
                        value={cleanupStrength}
                        onChange={(e) => setCleanupStrength(Number(e.target.value))}
                        className="w-full accent-[#2563EB]"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="dig-w" className="block text-[11px] font-medium">
                  Required Width (px)
                </label>
                <input
                  id="dig-w"
                  type="number"
                  min={20}
                  max={6000}
                  value={targetWidthPx}
                  onChange={(e) => setTargetWidthPx(Number(e.target.value) || 600)}
                  className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label htmlFor="dig-h" className="block text-[11px] font-medium">
                  Required Height (px)
                </label>
                <input
                  id="dig-h"
                  type="number"
                  min={20}
                  max={6000}
                  value={targetHeightPx}
                  onChange={(e) => setTargetHeightPx(Number(e.target.value) || 600)}
                  className="mt-0.5 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <div>
              <label htmlFor="dig-upload" className="block text-xs font-semibold">
                Upload Photograph
              </label>
              <input
                id="dig-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/bmp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUpload(f);
                }}
                className="mt-1 block w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-[#2563EB] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
              />
            </div>

            {sourceMeta && (
              <div className="relative h-64 w-full overflow-hidden rounded-xl bg-slate-900">
                <Cropper
                  image={sourceMeta.objectUrl}
                  crop={transform.crop}
                  zoom={transform.zoom}
                  aspect={targetWidthPx / targetHeightPx}
                  onCropChange={(crop) => setTransform((p) => ({ ...p, crop }))}
                  onZoomChange={(zoom) => setTransform((p) => ({ ...p, zoom }))}
                  onCropComplete={(_a, croppedAreaPixels: PixelRect) =>
                    setTransform((p) => ({ ...p, croppedAreaPixels }))
                  }
                />
              </div>
            )}
          </div>

          {/* Right: KB Compression & Output */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="dig-fmt" className="block text-xs font-semibold">
                  Format
                </label>
                <select
                  id="dig-fmt"
                  value={outputFormat}
                  onChange={(e) => setOutputFormat(e.target.value as 'jpeg' | 'png')}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs"
                >
                  <option value="jpeg">JPEG (Supports KB target)</option>
                  <option value="png">PNG (Lossless)</option>
                </select>
              </div>
              <div>
                <label htmlFor="dig-max-kb" className="block text-xs font-semibold">
                  Max File Size (KB)
                </label>
                <input
                  id="dig-max-kb"
                  type="number"
                  min={5}
                  max={10240}
                  disabled={outputFormat !== 'jpeg'}
                  placeholder="Optional"
                  value={maxKb}
                  onChange={(e) =>
                    setMaxKb(e.target.value ? Number(e.target.value) : '')
                  }
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Quick Max Size Presets:
              </span>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {TARGET_KB_PRESETS.map((kb) => (
                  <button
                    key={kb}
                    type="button"
                    disabled={outputFormat !== 'jpeg'}
                    onClick={() => setMaxKb(kb)}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-medium ${
                      maxKb === kb
                        ? 'border-[#2563EB] bg-blue-50 text-[#2563EB] dark:bg-blue-950/40'
                        : 'border-[#E2E8F0] dark:border-slate-700'
                    }`}
                  >
                    {kb === 1024 ? '1 MB' : `${kb} KB`}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setMaxKb('');
                    setMinKb('');
                  }}
                  className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 px-2 py-1 text-[11px]"
                >
                  No limit
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="dig-min-kb" className="block text-[11px] font-medium">
                Optional Minimum Size (KB)
              </label>
              <input
                id="dig-min-kb"
                type="number"
                min={0}
                max={5000}
                disabled={outputFormat !== 'jpeg'}
                placeholder="e.g. 20"
                value={minKb}
                onChange={(e) =>
                  setMinKb(e.target.value ? Number(e.target.value) : '')
                }
                className="mt-0.5 w-32 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
              />
            </div>

            <button
              type="button"
              disabled={!sourceMeta || isGenerating}
              onClick={() => void generateDigitalFile()}
              className="w-full rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {isGenerating
                ? 'Compressing…'
                : `Generate ${targetWidthPx} × ${targetHeightPx} px File`}
            </button>

            {errorMsg && (
              <p role="alert" className="rounded-lg bg-red-50 p-2.5 text-xs text-[#DC2626]">
                {errorMsg}
              </p>
            )}

            {resultInfo && (
              <div className="space-y-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-3.5 text-xs">
                <div className="flex items-center gap-3">
                  <img
                    src={resultInfo.previewUrl}
                    alt="Resized digital preview"
                    className="h-20 w-auto rounded border bg-white object-contain"
                  />
                  <div className="space-y-1">
                    <p className="font-bold">
                      {targetWidthPx} × {targetHeightPx} px · {formatBytes(resultInfo.blob.size)}
                    </p>
                    <p
                      className={
                        resultInfo.targetMet
                          ? 'text-[#16A34A] font-medium'
                          : 'text-amber-700 dark:text-amber-300 font-medium'
                      }
                    >
                      {resultInfo.message}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() =>
                      triggerBlobDownload(
                        resultInfo.blob,
                        `${resizerMode === 'signature' ? 'signature' : 'passport-digital'}-${targetWidthPx}x${targetHeightPx}.${outputFormat === 'jpeg' ? 'jpg' : 'png'}`
                      )
                    }
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0F172A] px-3 py-2 text-xs font-semibold text-white"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download ({outputFormat === 'jpeg' ? 'JPG' : 'PNG'})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const filename = `${resizerMode === 'signature' ? 'signature' : 'passport-digital'}-${targetWidthPx}x${targetHeightPx}.${outputFormat === 'jpeg' ? 'jpg' : 'png'}`;
                      void shareFileOrDownloadFallback({
                        blob: resultInfo.blob,
                        filename,
                        title: `Digital ${resizerMode === 'signature' ? 'Signature' : 'Photo'} (${targetWidthPx}×${targetHeightPx} px)`,
                      }).then((outcome) => {
                        if (outcome === 'shared') {
                          setShareNote(`Shared ${filename}.`);
                        } else if (outcome === 'cancelled') {
                          setShareNote('Share cancelled.');
                        } else {
                          setShareNote(`Browser share unavailable — downloaded ${filename}.`);
                        }
                      });
                    }}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50"
                  >
                    <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Share File
                  </button>
                </div>
                {shareNote && (
                  <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                    {shareNote}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

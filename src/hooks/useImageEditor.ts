import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  BackgroundSettings,
  CropTransformState,
  DetectedFaceInfo,
  FaceGuideState,
  ImageAdjustments,
  NameDateStripSettings,
  PhotoPreset,
  QualityCheckItem,
  SourceImageMeta,
  WorkspaceMode,
} from '../types';
import {
  DEFAULT_ADJUSTMENTS,
  DEFAULT_BACKGROUND_SETTINGS,
  DEFAULT_NAME_DATE_STRIP,
  loadImageElement,
  renderCroppedPhotoCanvas,
} from '../utils/imageProcessor';
import { validateAndDecodeImageFile } from '../utils/fileValidator';
import { detectFaceLocally } from '../services/faceDetection';
import { evaluatePhotoQuality } from '../services/qualityChecker';

interface EditorSnapshot {
  transform: CropTransformState;
  adjustments: ImageAdjustments;
  background: BackgroundSettings;
}

const DEFAULT_TRANSFORM: CropTransformState = {
  crop: { x: 0, y: 0 },
  zoom: 1,
  rotation90: 0,
  fineRotation: 0,
  croppedAreaPixels: null,
};

export function useImageEditor(params: {
  preset: PhotoPreset;
  targetWidthMm: number;
  targetHeightMm: number;
  outputDpi: number;
  mode: WorkspaceMode;
}) {
  const { preset, targetWidthMm, targetHeightMm, outputDpi, mode } = params;

  const [sourceMeta, setSourceMeta] = useState<SourceImageMeta | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDecoding, setIsDecoding] = useState(false);

  const [transform, setTransform] = useState<CropTransformState>(DEFAULT_TRANSFORM);
  const [adjustments, setAdjustments] = useState<ImageAdjustments>(DEFAULT_ADJUSTMENTS);
  const [background, setBackground] = useState<BackgroundSettings>(DEFAULT_BACKGROUND_SETTINGS);
  const [nameDateStrip, setNameDateStrip] = useState<NameDateStripSettings>(() => ({
    ...DEFAULT_NAME_DATE_STRIP,
    dateText: new Date().toLocaleDateString('en-GB').replace(/\//g, '-'),
  }));
  const [faceGuides, setFaceGuides] = useState<FaceGuideState>({
    visible: true,
    crownRatio: preset.headGeometry.defaultCrownRatio,
    eyeRatio: preset.headGeometry.defaultEyeRatio,
    chinRatio: preset.headGeometry.defaultChinRatio,
    centerOffsetPct: 0,
  });

  const [history, setHistory] = useState<EditorSnapshot[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  const [processedDataUrl, setProcessedDataUrl] = useState<string | null>(null);
  const [croppedPixelsSize, setCroppedPixelsSize] = useState<{ w: number; h: number }>({
    w: 0,
    h: 0,
  });
  const [faceInfo, setFaceInfo] = useState<DetectedFaceInfo | null>(null);
  const [qualityChecks, setQualityChecks] = useState<QualityCheckItem[]>([]);
  const [showBeforeAfter, setShowBeforeAfter] = useState(false);

  const manualMaskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [maskRevision, setMaskRevision] = useState(0);
  const [syncedPresetId, setSyncedPresetId] = useState(preset.id);

  // Sync default face guide ratios when preset changes
  if (syncedPresetId !== preset.id) {
    setSyncedPresetId(preset.id);
    setFaceGuides((prev) => ({
      ...prev,
      crownRatio: preset.headGeometry.defaultCrownRatio,
      eyeRatio: preset.headGeometry.defaultEyeRatio,
      chinRatio: preset.headGeometry.defaultChinRatio,
    }));
  }

  // Enforce Official Mode restrictions automatically
  const allowEdits = mode === 'studio' && !preset.editingRestrictions.requireUneditedOriginal;

  const pushSnapshot = useCallback(
    (next: EditorSnapshot) => {
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        const updated = [...sliced, next].slice(-25);
        setHistoryIndex(updated.length - 1);
        return updated;
      });
    },
    [historyIndex]
  );

  const revokeCurrentSource = useCallback((meta: SourceImageMeta | null) => {
    if (meta?.objectUrl) {
      URL.revokeObjectURL(meta.objectUrl);
    }
  }, []);

  const handleFileUpload = useCallback(
    async (file: File) => {
      setIsDecoding(true);
      setUploadError(null);

      const res = await validateAndDecodeImageFile(file);
      if (!res.ok) {
        setUploadError(res.error);
        setIsDecoding(false);
        return false;
      }

      setSourceMeta((prev) => {
        revokeCurrentSource(prev);
        return res.meta;
      });

      setTransform(DEFAULT_TRANSFORM);
      setAdjustments(DEFAULT_ADJUSTMENTS);
      setBackground(DEFAULT_BACKGROUND_SETTINGS);
      manualMaskCanvasRef.current = null;
      setMaskRevision((r) => r + 1);

      const initialSnap: EditorSnapshot = {
        transform: DEFAULT_TRANSFORM,
        adjustments: DEFAULT_ADJUSTMENTS,
        background: DEFAULT_BACKGROUND_SETTINGS,
      };
      setHistory([initialSnap]);
      setHistoryIndex(0);

      // Run optional local face detection on source image
      try {
        const img = await loadImageElement(res.meta.objectUrl);
        const detected = await detectFaceLocally(img);
        setFaceInfo(detected);
      } catch {
        setFaceInfo({
          available: false,
          provider: 'unavailable',
          faceCount: 0,
        });
      }

      setIsDecoding(false);
      return true;
    },
    [revokeCurrentSource]
  );

  const clearSession = useCallback(() => {
    setSourceMeta((prev) => {
      revokeCurrentSource(prev);
      return null;
    });
    setProcessedDataUrl(null);
    setCroppedPixelsSize({ w: 0, h: 0 });
    setFaceInfo(null);
    setQualityChecks([]);
    setUploadError(null);
    setTransform(DEFAULT_TRANSFORM);
    setAdjustments(DEFAULT_ADJUSTMENTS);
    setBackground(DEFAULT_BACKGROUND_SETTINGS);
    manualMaskCanvasRef.current = null;
    setHistory([]);
    setHistoryIndex(-1);
  }, [revokeCurrentSource]);

  // Clean up object URL on unmount
  useEffect(() => {
    return () => {
      if (sourceMeta?.objectUrl) {
        URL.revokeObjectURL(sourceMeta.objectUrl);
      }
    };
  }, [sourceMeta]);

  const undo = useCallback(() => {
    if (historyIndex <= 0) return;
    const prevSnap = history[historyIndex - 1];
    setTransform(prevSnap.transform);
    setAdjustments(prevSnap.adjustments);
    setBackground(prevSnap.background);
    setHistoryIndex((i) => i - 1);
  }, [history, historyIndex]);

  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) return;
    const nextSnap = history[historyIndex + 1];
    setTransform(nextSnap.transform);
    setAdjustments(nextSnap.adjustments);
    setBackground(nextSnap.background);
    setHistoryIndex((i) => i + 1);
  }, [history, historyIndex]);

  const resetEdits = useCallback(() => {
    setTransform(DEFAULT_TRANSFORM);
    setAdjustments(DEFAULT_ADJUSTMENTS);
    setBackground(DEFAULT_BACKGROUND_SETTINGS);
    manualMaskCanvasRef.current = null;
    setMaskRevision((r) => r + 1);
    pushSnapshot({
      transform: DEFAULT_TRANSFORM,
      adjustments: DEFAULT_ADJUSTMENTS,
      background: DEFAULT_BACKGROUND_SETTINGS,
    });
  }, [pushSnapshot]);

  // Re-render single reusable processed asset + run advisory quality checks whenever crop or edits change
  useEffect(() => {
    if (!sourceMeta) return;
    let cancelled = false;

    const timer = setTimeout(async () => {
      try {
        const result = await renderCroppedPhotoCanvas({
          imageUrl: sourceMeta.objectUrl,
          transform,
          adjustments,
          background,
          nameDateStrip,
          manualMaskCanvas: manualMaskCanvasRef.current,
          allowEdits,
        });
        if (cancelled) return;

        // Always encode intermediate cropped asset as lossless PNG so zero detail is lost before PDF/print/export
        const dataUrl = result.canvas.toDataURL('image/png');

        setProcessedDataUrl(dataUrl);
        setCroppedPixelsSize({
          w: result.croppedWidthPx,
          h: result.croppedHeightPx,
        });

        const editsApplied =
          adjustments.brightness !== 0 ||
          adjustments.contrast !== 0 ||
          adjustments.exposure !== 0 ||
          adjustments.saturation !== 0 ||
          adjustments.temperature !== 0 ||
          adjustments.sharpness !== 0 ||
          adjustments.grayscale ||
          adjustments.whitenPaper ||
          nameDateStrip.enabled ||
          background.mode !== 'original';

        const checks = evaluatePhotoQuality({
          sourceMeta,
          croppedCanvas: result.canvas,
          croppedWidthPx: result.croppedWidthPx,
          croppedHeightPx: result.croppedHeightPx,
          preset,
          targetWidthMm,
          targetHeightMm,
          outputDpi,
          mode,
          editsApplied,
          faceInfo,
        });

        if (!cancelled) {
          setQualityChecks(checks);
        }
      } catch {
        // Ignore transient render failure during rapid scrubbing
      }
    }, 80);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    sourceMeta,
    transform,
    adjustments,
    background,
    allowEdits,
    preset,
    targetWidthMm,
    targetHeightMm,
    outputDpi,
    mode,
    faceInfo,
    maskRevision,
    nameDateStrip,
  ]);

  const autoAlignWithFace = useCallback(() => {
    if (!faceInfo || !faceInfo.available || !faceInfo.boundingBox || !sourceMeta) {
      return false;
    }
    const tilt = faceInfo.tiltDegrees ?? 0;
    const clampedTilt = Math.max(-25, Math.min(25, -tilt));
    const nextTransform: CropTransformState = {
      ...transform,
      fineRotation: Number(clampedTilt.toFixed(1)),
      zoom: Math.max(1, Math.min(2.4, Number((sourceMeta.naturalHeight / (faceInfo.boundingBox.height * 1.55)).toFixed(2)))),
    };
    setTransform(nextTransform);
    pushSnapshot({ transform: nextTransform, adjustments, background });
    return true;
  }, [faceInfo, sourceMeta, transform, adjustments, background, pushSnapshot]);

  return {
    sourceMeta,
    uploadError,
    isDecoding,
    handleFileUpload,
    clearSession,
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
    croppedPixelsSize,
    faceInfo,
    qualityChecks,
    allowEdits,
    showBeforeAfter,
    setShowBeforeAfter,
    undo,
    redo,
    canUndo: historyIndex > 0,
    canRedo: historyIndex < history.length - 1,
    pushSnapshot,
    resetEdits,
    autoAlignWithFace,
    manualMaskCanvasRef,
    bumpMaskRevision: () => setMaskRevision((r) => r + 1),
  };
}

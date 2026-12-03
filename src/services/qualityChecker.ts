import type {
  DetectedFaceInfo,
  PhotoPreset,
  QualityCheckItem,
  SourceImageMeta,
  WorkspaceMode,
} from '../types';
import { calculateEffectiveSourceDpi } from '../utils/dpiCalculator';
import { formatBytes } from '../utils/fileValidator';

export interface QualityEvaluationInput {
  sourceMeta: SourceImageMeta;
  croppedCanvas: HTMLCanvasElement;
  croppedWidthPx: number;
  croppedHeightPx: number;
  preset: PhotoPreset;
  targetWidthMm: number;
  targetHeightMm: number;
  outputDpi: number;
  mode: WorkspaceMode;
  editsApplied: boolean;
  faceInfo: DetectedFaceInfo | null;
}

/**
 * Measures blur (Laplacian variance), exposure, shadow asymmetry, and border background uniformity.
 */
export function analyzeCanvasMetrics(canvas: HTMLCanvasElement): {
  blurScore: number;
  meanLuma: number;
  clippedHighlightsPct: number;
  crushedShadowsPct: number;
  leftRightShadowDiff: number;
  borderBgLuma: number;
  borderStdDev: number;
} {
  const sampleW = 160;
  const sampleH = Math.max(80, Math.round((canvas.height / canvas.width) * sampleW));
  const c = document.createElement('canvas');
  c.width = sampleW;
  c.height = sampleH;
  const ctx = c.getContext('2d');
  if (!ctx) {
    return {
      blurScore: 100,
      meanLuma: 140,
      clippedHighlightsPct: 0,
      crushedShadowsPct: 0,
      leftRightShadowDiff: 0,
      borderBgLuma: 230,
      borderStdDev: 10,
    };
  }

  ctx.drawImage(canvas, 0, 0, sampleW, sampleH);
  const { data } = ctx.getImageData(0, 0, sampleW, sampleH);

  const luma = new Float32Array(sampleW * sampleH);
  let sumLuma = 0;
  let clipped = 0;
  let crushed = 0;
  let leftSum = 0;
  let rightSum = 0;
  let leftCount = 0;
  let rightCount = 0;

  const borderValues: number[] = [];

  for (let y = 0; y < sampleH; y++) {
    for (let x = 0; x < sampleW; x++) {
      const idx = y * sampleW + x;
      const p = idx * 4;
      const yVal = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
      luma[idx] = yVal;
      sumLuma += yVal;
      if (yVal >= 252) clipped++;
      if (yVal <= 10) crushed++;

      // Face zone roughly middle 40% vertically
      if (y > sampleH * 0.2 && y < sampleH * 0.65) {
        if (x < sampleW * 0.45 && x > sampleW * 0.18) {
          leftSum += yVal;
          leftCount++;
        } else if (x > sampleW * 0.55 && x < sampleW * 0.82) {
          rightSum += yVal;
          rightCount++;
        }
      }

      // Top & side upper perimeter background check
      if (y < sampleH * 0.1 || (y < sampleH * 0.45 && (x < sampleW * 0.1 || x > sampleW * 0.9))) {
        borderValues.push(yVal);
      }
    }
  }

  // Laplacian variance for focus/sharpness
  let lapSum = 0;
  let lapSqSum = 0;
  let lapCount = 0;
  for (let y = 1; y < sampleH - 1; y++) {
    for (let x = 1; x < sampleW - 1; x++) {
      const idx = y * sampleW + x;
      const lap =
        luma[idx - 1] +
        luma[idx + 1] +
        luma[idx - sampleW] +
        luma[idx + sampleW] -
        4 * luma[idx];
      lapSum += lap;
      lapSqSum += lap * lap;
      lapCount++;
    }
  }
  const lapMean = lapCount > 0 ? lapSum / lapCount : 0;
  const blurScore = lapCount > 0 ? lapSqSum / lapCount - lapMean * lapMean : 100;

  const totalPixels = sampleW * sampleH;
  const borderMean =
    borderValues.length > 0
      ? borderValues.reduce((a, b) => a + b, 0) / borderValues.length
      : 200;
  const borderVar =
    borderValues.length > 0
      ? borderValues.reduce((a, v) => a + (v - borderMean) ** 2, 0) / borderValues.length
      : 0;

  return {
    blurScore,
    meanLuma: sumLuma / totalPixels,
    clippedHighlightsPct: (clipped / totalPixels) * 100,
    crushedShadowsPct: (crushed / totalPixels) * 100,
    leftRightShadowDiff: Math.abs(
      (leftCount > 0 ? leftSum / leftCount : 0) -
        (rightCount > 0 ? rightSum / rightCount : 0)
    ),
    borderBgLuma: borderMean,
    borderStdDev: Math.sqrt(borderVar),
  };
}

/**
 * Produces advisory quality checks using strictly the four specified statuses:
 * Passed measurable check, Warning, Failed measurable check, Requires manual review.
 * Never fabricates a compliance percentage or official approval.
 */
export function evaluatePhotoQuality(input: QualityEvaluationInput): QualityCheckItem[] {
  const {
    sourceMeta,
    croppedCanvas,
    croppedWidthPx,
    croppedHeightPx,
    preset,
    targetWidthMm,
    targetHeightMm,
    outputDpi,
    mode,
    editsApplied,
    faceInfo,
  } = input;

  const items: QualityCheckItem[] = [];

  // 1. Dimensions & Aspect Ratio
  const targetRatio = targetWidthMm / targetHeightMm;
  const cropRatio = croppedWidthPx / croppedHeightPx;
  const ratioDiff = Math.abs(targetRatio - cropRatio);

  items.push({
    id: 'dimensions-aspect',
    title: 'Dimensions & aspect ratio',
    status: ratioDiff <= 0.03 ? 'passed' : 'failed',
    detail: `Target ${targetWidthMm} × ${targetHeightMm} mm (crop ${croppedWidthPx} × ${croppedHeightPx} px).`,
    actionHint:
      ratioDiff > 0.03
        ? 'Lock crop aspect ratio to match the selected template dimensions.'
        : undefined,
  });

  // 2. Effective Source DPI & Pixelation Check
  const { effectiveDpi } = calculateEffectiveSourceDpi(
    croppedWidthPx,
    croppedHeightPx,
    targetWidthMm,
    targetHeightMm
  );

  if (effectiveDpi < 150) {
    items.push({
      id: 'effective-dpi',
      title: 'Effective source DPI & pixelation',
      status: 'failed',
      detail: `Effective source DPI is ${effectiveDpi} DPI (below 150 DPI minimum; output set to ${outputDpi} DPI). Upsampling will not recover lost detail.`,
      actionHint: 'Upload a higher-resolution photo or zoom out slightly.',
    });
  } else if (effectiveDpi < outputDpi) {
    items.push({
      id: 'effective-dpi',
      title: 'Effective source DPI & pixelation',
      status: 'warning',
      detail: `Effective source DPI is ${effectiveDpi} DPI, below selected ${outputDpi} DPI output.`,
      actionHint: 'Use a higher-resolution original photo for sharpest print detail.',
    });
  } else {
    items.push({
      id: 'effective-dpi',
      title: 'Effective source DPI & pixelation',
      status: 'passed',
      detail: `Effective source resolution is ${effectiveDpi} DPI (meets ${outputDpi} DPI output).`,
    });
  }

  // 3. Face Detection / Position & Tilt
  if (faceInfo && faceInfo.available) {
    if (faceInfo.faceCount === 0) {
      items.push({
        id: 'face-presence',
        title: 'Face presence & count',
        status: 'failed',
        detail: 'No face detected inside the cropped frame.',
        actionHint: 'Center one person clearly inside the frame or check lighting.',
      });
    } else if (faceInfo.faceCount > 1) {
      items.push({
        id: 'face-presence',
        title: 'Face presence & count',
        status: 'failed',
        detail: `${faceInfo.faceCount} faces detected. Passport/ID photos must contain only one person.`,
        actionHint: 'Crop tightly to a single subject or retake against a plain background.',
      });
    } else {
      items.push({
        id: 'face-presence',
        title: 'Face presence & count',
        status: 'passed',
        detail: 'Single face detected (advisory landmark estimate, not certified biometrics).',
      });

      if (faceInfo.tiltDegrees !== undefined && Math.abs(faceInfo.tiltDegrees) > 5) {
        items.push({
          id: 'head-tilt',
          title: 'Estimated head tilt',
          status: 'warning',
          detail: `Estimated eye-line tilt is ${faceInfo.tiltDegrees}°.`,
          actionHint: 'Use Fine Rotation to level both eyes horizontally.',
        });
      }
    }
  } else {
    items.push({
      id: 'face-presence',
      title: 'Face presence, cropped head & alignment',
      status: 'manual-review',
      detail:
        'Automatic face landmark detection is unavailable in this browser. Align crown, eyes, and chin manually using the framing guides.',
    });
  }

  // 4. Canvas Signal Analysis: Blur, Exposure, Shadows, Background
  const metrics = analyzeCanvasMetrics(croppedCanvas);

  items.push({
    id: 'blur-sharpness',
    title: 'Sharpness & motion blur',
    status: metrics.blurScore < 28 ? 'warning' : 'passed',
    detail:
      metrics.blurScore < 28
        ? 'Image edge contrast appears soft; verify photo is in sharp focus before printing.'
        : 'Edge contrast falls within normal sharp-focus range.',
    actionHint:
      metrics.blurScore < 28 ? 'Retake with steady camera focus if subject looks blurry.' : undefined,
  });

  if (metrics.meanLuma < 65 || metrics.meanLuma > 225 || metrics.clippedHighlightsPct > 28) {
    items.push({
      id: 'exposure',
      title: 'Exposure & brightness balance',
      status: 'warning',
      detail:
        metrics.meanLuma < 65
          ? 'Photo appears underexposed/dark.'
          : 'Photo appears overexposed with bright clipped highlights.',
      actionHint:
        mode === 'official'
          ? 'Retake in even, diffused daylight rather than applying heavy edits.'
          : 'Adjust Exposure/Brightness slightly or retake in balanced lighting.',
    });
  } else {
    items.push({
      id: 'exposure',
      title: 'Exposure & brightness balance',
      status: 'passed',
      detail: 'Overall luminance and highlight levels look balanced.',
    });
  }

  items.push({
    id: 'shadows',
    title: 'Facial / side shadow balance',
    status: metrics.leftRightShadowDiff > 26 ? 'warning' : 'passed',
    detail:
      metrics.leftRightShadowDiff > 26
        ? 'Noticeable brightness difference between left and right sides of the frame.'
        : 'Left/right illumination appears reasonably even.',
    actionHint:
      metrics.leftRightShadowDiff > 26
        ? 'Check for harsh side shadows across face or background.'
        : undefined,
  });

  items.push({
    id: 'background',
    title: 'Background brightness & uniformity',
    status:
      metrics.borderBgLuma < 170 || metrics.borderStdDev > 42
        ? 'warning'
        : 'passed',
    detail:
      metrics.borderBgLuma < 170 || metrics.borderStdDev > 42
        ? 'Outer border background appears dark or uneven.'
        : 'Outer border background appears light and fairly uniform.',
    actionHint:
      metrics.borderBgLuma < 170 || metrics.borderStdDev > 42
        ? 'Official IDs generally require a plain light/white/off-white background without patterns or shadows.'
        : undefined,
  });

  // 5. Editing Restrictions in Official Mode
  if (mode === 'official' && editsApplied) {
    items.push({
      id: 'official-edits',
      title: 'Authority editing restrictions',
      status: 'failed',
      detail: 'Color or background edits were enabled while targeting an official preset.',
      actionHint: 'Reset edits to original photo to comply with official unedited submission rules.',
    });
  } else if (preset.category === 'official-reference') {
    items.push({
      id: 'official-edits',
      title: 'Authority editing & photographer rules',
      status: 'manual-review',
      detail: `${preset.editingRestrictions.notes} ${preset.photographerRules}`,
    });
  }

  // 6. Format & File Size
  items.push({
    id: 'format-size',
    title: 'Source format & file size',
    status: 'passed',
    detail: `${sourceMeta.mimeType} · ${formatBytes(sourceMeta.fileSizeBytes)} · ${sourceMeta.naturalWidth} × ${sourceMeta.naturalHeight} px.`,
  });

  // 7. Mandatory Manual Review Items (never auto-certified!)
  items.push({
    id: 'manual-biometrics',
    title: 'Expression, eye visibility, glasses/glare & exceptions',
    status: 'manual-review',
    detail:
      'Manually verify neutral expression, both eyes open/visible, no glare on glasses (remove glasses where prohibited), and age/infant or religious/medical headwear exceptions.',
  });

  return items;
}

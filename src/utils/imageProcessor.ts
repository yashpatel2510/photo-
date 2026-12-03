import type {
  BackgroundSettings,
  CropTransformState,
  ImageAdjustments,
  NameDateStripSettings,
  PixelRect,
} from '../types';
import { applyBackgroundMatteToImageData } from '../services/backgroundRemoval';
import {
  applyPaperWhitenToImageData,
  drawNameDateStripOnCanvas,
} from './imageEffects';

export const DEFAULT_ADJUSTMENTS: ImageAdjustments = {
  brightness: 0,
  contrast: 0,
  exposure: 0,
  saturation: 0,
  temperature: 0,
  sharpness: 0,
  grayscale: false,
  whitenPaper: false,
};

export const DEFAULT_NAME_DATE_STRIP: NameDateStripSettings = {
  enabled: false,
  fullName: '',
  dateText: '',
  stripHeightPct: 15,
  uppercase: true,
};

export const DEFAULT_BACKGROUND_SETTINGS: BackgroundSettings = {
  mode: 'original',
  colorHex: '#FFFFFF',
  featherPx: 2,
  tolerance: 34,
};

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image for processing.'));
    img.src = src;
  });
}

function getRotatedBoundingBox(width: number, height: number, rotationDeg: number) {
  const rad = (rotationDeg * Math.PI) / 180;
  return {
    width: Math.abs(Math.cos(rad) * width) + Math.abs(Math.sin(rad) * height),
    height: Math.abs(Math.sin(rad) * width) + Math.abs(Math.cos(rad) * height),
  };
}

/**
 * Applies brightness, contrast, exposure, saturation, temperature, grayscale and sharpness convolution.
 */
export function applyAdjustmentsToImageData(
  imageData: ImageData,
  adj: ImageAdjustments
): ImageData {
  const { data, width, height } = imageData;
  const hasTone =
    adj.brightness !== 0 ||
    adj.contrast !== 0 ||
    adj.exposure !== 0 ||
    adj.saturation !== 0 ||
    adj.temperature !== 0 ||
    adj.grayscale;

  if (hasTone) {
    const brightOffset = (adj.brightness / 50) * 45;
    const expFactor = Math.pow(2, adj.exposure / 50);
    const contrastFactor = Math.pow((adj.contrast + 100) / 100, 2);
    const satFactor = 1 + adj.saturation / 100;
    const tempShift = (adj.temperature / 50) * 28;

    for (let i = 0; i < data.length; i += 4) {
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      // Exposure + brightness
      r = r * expFactor + brightOffset;
      g = g * expFactor + brightOffset;
      b = b * expFactor + brightOffset;

      // Temperature (warm/cool)
      r += tempShift;
      b -= tempShift;

      // Contrast around midpoint 128
      r = (r - 128) * contrastFactor + 128;
      g = (g - 128) * contrastFactor + 128;
      b = (b - 128) * contrastFactor + 128;

      // Saturation / Grayscale
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      if (adj.grayscale) {
        r = luma;
        g = luma;
        b = luma;
      } else if (adj.saturation !== 0) {
        r = luma + (r - luma) * satFactor;
        g = luma + (g - luma) * satFactor;
        b = luma + (b - luma) * satFactor;
      }

      data[i] = Math.max(0, Math.min(255, Math.round(r)));
      data[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
      data[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
    }
  }

  // Unsharp-mask style 3x3 sharpening kernel
  if (adj.sharpness > 0) {
    const amount = (adj.sharpness / 100) * 0.85;
    const src = new Uint8ClampedArray(data);
    const stride = width * 4;

    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * stride + x * 4;
        for (let c = 0; c < 3; c++) {
          const center = src[idx + c];
          const neighbors =
            src[idx - 4 + c] +
            src[idx + 4 + c] +
            src[idx - stride + c] +
            src[idx + stride + c];
          const sharpened = center + amount * (4 * center - neighbors);
          data[idx + c] = Math.max(0, Math.min(255, Math.round(sharpened)));
        }
      }
    }
  }

  return imageData;
}

/**
 * Renders the single reusable cropped + rotated + adjusted asset from the untouched source image.
 */
export async function renderCroppedPhotoCanvas(params: {
  imageUrl: string;
  transform: CropTransformState;
  adjustments: ImageAdjustments;
  background: BackgroundSettings;
  nameDateStrip?: NameDateStripSettings;
  manualMaskCanvas?: HTMLCanvasElement | null;
  targetWidthPx?: number;
  targetHeightPx?: number;
  allowEdits: boolean;
}): Promise<{
  canvas: HTMLCanvasElement;
  croppedWidthPx: number;
  croppedHeightPx: number;
}> {
  const {
    imageUrl,
    transform,
    adjustments,
    background,
    nameDateStrip,
    manualMaskCanvas,
    targetWidthPx,
    targetHeightPx,
    allowEdits,
  } = params;

  const img = await loadImageElement(imageUrl);
  const totalRotation = transform.rotation90 + transform.fineRotation;
  const rad = (totalRotation * Math.PI) / 180;
  const bBox = getRotatedBoundingBox(img.naturalWidth, img.naturalHeight, totalRotation);

  // Step 1: draw full rotated source into intermediate canvas
  const rotCanvas = document.createElement('canvas');
  rotCanvas.width = Math.max(1, Math.round(bBox.width));
  rotCanvas.height = Math.max(1, Math.round(bBox.height));
  const rotCtx = rotCanvas.getContext('2d');
  if (!rotCtx) throw new Error('2D context unavailable.');

  rotCtx.translate(rotCanvas.width / 2, rotCanvas.height / 2);
  rotCtx.rotate(rad);
  rotCtx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

  // Step 2: determine crop rectangle in rotated space
  const cropRect: PixelRect = transform.croppedAreaPixels ?? {
    x: 0,
    y: 0,
    width: rotCanvas.width,
    height: rotCanvas.height,
  };

  const srcW = Math.max(1, Math.round(cropRect.width));
  const srcH = Math.max(1, Math.round(cropRect.height));

  const outW = targetWidthPx ? Math.max(1, Math.round(targetWidthPx)) : srcW;
  const outH = targetHeightPx ? Math.max(1, Math.round(targetHeightPx)) : srcH;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) throw new Error('2D context unavailable.');

  if (background.mode === 'solid' && allowEdits) {
    outCtx.fillStyle = background.colorHex;
    outCtx.fillRect(0, 0, outW, outH);
  } else if (background.mode === 'original' || !allowEdits) {
    outCtx.fillStyle = '#FFFFFF';
    outCtx.fillRect(0, 0, outW, outH);
  }

  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';

  const tempCrop = document.createElement('canvas');
  tempCrop.width = outW;
  tempCrop.height = outH;
  const tempCtx = tempCrop.getContext('2d')!;
  tempCtx.imageSmoothingEnabled = true;
  tempCtx.imageSmoothingQuality = 'high';

  // Clamp source rect safely within rotCanvas bounds so zoom < 1 never triggers out-of-bounds drawImage errors
  const sx0 = Math.max(0, cropRect.x);
  const sy0 = Math.max(0, cropRect.y);
  const sx1 = Math.min(rotCanvas.width, cropRect.x + cropRect.width);
  const sy1 = Math.min(rotCanvas.height, cropRect.y + cropRect.height);
  const sw = sx1 - sx0;
  const sh = sy1 - sy0;

  if (sw > 0 && sh > 0 && cropRect.width > 0 && cropRect.height > 0) {
    const dx = ((sx0 - cropRect.x) / cropRect.width) * outW;
    const dy = ((sy0 - cropRect.y) / cropRect.height) * outH;
    const dw = (sw / cropRect.width) * outW;
    const dh = (sh / cropRect.height) * outH;
    tempCtx.drawImage(rotCanvas, sx0, sy0, sw, sh, dx, dy, dw, dh);
  }

  // Apply permitted adjustments and local background matte ONLY when allowed
  if (allowEdits) {
    const imgData = tempCtx.getImageData(0, 0, outW, outH);
    if (adjustments.whitenPaper) {
      applyPaperWhitenToImageData(imgData);
    }
    applyAdjustmentsToImageData(imgData, adjustments);

    if (background.mode !== 'original') {
      applyBackgroundMatteToImageData(imgData, {
        tolerance: background.tolerance,
        featherPx: background.featherPx,
        seedPoint: background.seedPoint,
        manualMaskCanvas,
      });
    }

    tempCtx.putImageData(imgData, 0, 0);
  }

  outCtx.drawImage(tempCrop, 0, 0);

  if (allowEdits && nameDateStrip?.enabled) {
    drawNameDateStripOnCanvas(outCanvas, nameDateStrip);
  }

  return {
    canvas: outCanvas,
    croppedWidthPx: srcW,
    croppedHeightPx: srcH,
  };
}

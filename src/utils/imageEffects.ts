import type { ImageAdjustments, NameDateStripSettings } from '../types';

/**
 * Estimates bright background highlight from outer perimeter pixels and neutralizes
 * warm indoor lighting casts while gently lifting off-white paper toward pure white.
 */
export function applyPaperWhitenToImageData(imageData: ImageData): ImageData {
  const { width, height, data } = imageData;
  const rSamples: number[] = [];
  const gSamples: number[] = [];
  const bSamples: number[] = [];

  // Sample outer top & upper side strips (background / border zone)
  const stepX = Math.max(1, Math.floor(width / 40));
  const stepY = Math.max(1, Math.floor(height / 40));

  for (let y = 0; y < Math.floor(height * 0.45); y += stepY) {
    for (let x = 0; x < width; x += stepX) {
      if (y < height * 0.12 || x < width * 0.12 || x > width * 0.88) {
        const p = (y * width + x) * 4;
        const luma = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
        if (luma > 120) {
          rSamples.push(data[p]);
          gSamples.push(data[p + 1]);
          bSamples.push(data[p + 2]);
        }
      }
    }
  }

  if (rSamples.length < 6) {
    return imageData;
  }

  rSamples.sort((a, b) => a - b);
  gSamples.sort((a, b) => a - b);
  bSamples.sort((a, b) => a - b);

  const qIdx = Math.floor(rSamples.length * 0.88);
  const refR = Math.max(140, rSamples[qIdx]);
  const refG = Math.max(140, gSamples[qIdx]);
  const refB = Math.max(140, bSamples[qIdx]);

  // Target clean neutral bright white point (252) while clamping maximum channel boost to 1.45x
  const gainR = Math.min(1.45, 252 / refR);
  const gainG = Math.min(1.45, 252 / refG);
  const gainB = Math.min(1.45, 252 / refB);

  for (let i = 0; i < data.length; i += 4) {
    data[i] = Math.min(255, Math.round(data[i] * gainR));
    data[i + 1] = Math.min(255, Math.round(data[i + 1] * gainG));
    data[i + 2] = Math.min(255, Math.round(data[i + 2] * gainB));
  }

  return imageData;
}

/**
 * Cleans a photographed handwritten signature: lifts paper background to pure #FFFFFF
 * while preserving and deepening dark blue/black pen strokes.
 */
export function cleanSignatureImageData(
  imageData: ImageData,
  strength = 65
): ImageData {
  const { data } = imageData;
  const hist = new Int32Array(256);

  for (let i = 0; i < data.length; i += 4) {
    const luma = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    hist[Math.max(0, Math.min(255, luma))]++;
  }

  // Estimate dominant paper luminance (mode of upper half of histogram)
  let paperLuma = 200;
  let maxCount = -1;
  for (let v = 130; v <= 255; v++) {
    if (hist[v] > maxCount) {
      maxCount = hist[v];
      paperLuma = v;
    }
  }

  // White cutoff moves closer to ink as strength increases (0..100)
  const whiteThreshold = Math.max(
    90,
    paperLuma - Math.round((strength / 100) * 58)
  );
  const inkBoost = 1 + (strength / 100) * 0.65;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;

    if (luma >= whiteThreshold) {
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
    } else {
      // Darken pen strokes proportionally while preserving blue/black ink hue
      const norm = luma / whiteThreshold;
      const factor = Math.pow(norm, inkBoost) / Math.max(0.01, norm);
      data[i] = Math.max(0, Math.min(255, Math.round(r * factor * 0.85)));
      data[i + 1] = Math.max(0, Math.min(255, Math.round(g * factor * 0.85)));
      data[i + 2] = Math.max(0, Math.min(255, Math.round(b * factor * 0.92)));
    }
  }

  return imageData;
}

/**
 * Draws an Indian-exam style crisp white Name + Date of Photo (DOP) strip
 * across the bottom inside a cropped passport photo canvas.
 */
export function drawNameDateStripOnCanvas(
  canvas: HTMLCanvasElement,
  strip: NameDateStripSettings
): void {
  if (!strip.enabled) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const rawName = strip.fullName.trim();
  const displayName = strip.uppercase ? rawName.toUpperCase() : rawName;
  const dateLine = strip.dateText.trim();
  if (!displayName && !dateLine) return;

  const pct = Math.max(10, Math.min(22, strip.stripHeightPct)) / 100;
  const barH = Math.max(20, Math.round(canvas.height * pct));
  const barY = canvas.height - barH;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, barY, canvas.width, barH);

  // Subtle crisp top hairline separating photo from white name slate
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(0, barY, canvas.width, Math.max(1, Math.round(canvas.height * 0.003)));

  ctx.fillStyle = '#0F172A';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const maxTextW = canvas.width * 0.92;
  const hasTwoLines = Boolean(displayName && dateLine);

  if (hasTwoLines) {
    const fontSize = Math.max(10, Math.round(barH * 0.36));
    ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
    ctx.fillText(displayName, canvas.width / 2, barY + barH * 0.32, maxTextW);

    const subSize = Math.max(9, Math.round(barH * 0.31));
    ctx.font = `600 ${subSize}px Inter, system-ui, sans-serif`;
    ctx.fillText(dateLine, canvas.width / 2, barY + barH * 0.72, maxTextW);
  } else {
    const line = displayName || dateLine;
    const fontSize = Math.max(11, Math.round(barH * 0.48));
    ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
    ctx.fillText(line, canvas.width / 2, barY + barH * 0.52, maxTextW);
  }
}

/**
 * Analyzes sampled image pixels and recommends studio passport lighting adjustments
 * (gentle exposure lift, warm indoor cast neutralization, and clean paper balance).
 */
export function computeAutoLightingFromImageData(
  imageData: ImageData
): ImageAdjustments {
  const { data } = imageData;
  if (data.length < 4) {
    return {
      brightness: 6,
      contrast: 8,
      exposure: 8,
      saturation: 2,
      temperature: -6,
      sharpness: 18,
      grayscale: false,
      whitenPaper: true,
    };
  }

  let totalR = 0;
  let totalG = 0;
  let totalB = 0;
  let totalLuma = 0;
  let minLuma = 255;
  let maxLuma = 0;
  let count = 0;

  for (let i = 0; i < data.length; i += 16) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    totalR += r;
    totalG += g;
    totalB += b;
    totalLuma += luma;
    if (luma < minLuma) minLuma = luma;
    if (luma > maxLuma) maxLuma = luma;
    count++;
  }

  if (count === 0) {
    return {
      brightness: 6,
      contrast: 8,
      exposure: 6,
      saturation: 0,
      temperature: -4,
      sharpness: 18,
      grayscale: false,
      whitenPaper: true,
    };
  }

  const meanLuma = totalLuma / count;
  const meanR = totalR / count;
  const meanB = totalB / count;
  const spread = maxLuma - minLuma;

  const targetLuma = 152;
  const lumaDeficit = targetLuma - meanLuma;
  const exposure = Math.max(-15, Math.min(24, Math.round(lumaDeficit * 0.25)));
  const brightness = Math.max(-12, Math.min(18, Math.round(lumaDeficit * 0.14)));
  const contrast = spread < 150 ? Math.min(16, Math.round((155 - spread) * 0.12)) : 6;
  const warmBias = meanR - meanB;
  const temperature = warmBias > 8 ? Math.max(-22, Math.round(-(warmBias - 6) * 0.35)) : 0;

  return {
    brightness,
    contrast,
    exposure,
    saturation: 3,
    temperature,
    sharpness: 20,
    grayscale: false,
    whitenPaper: true,
  };
}

export function computeAutoLightingFromImageUrl(
  imageUrl: string
): Promise<ImageAdjustments> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const size = 96;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(computeAutoLightingFromImageData(new ImageData(1, 1)));
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const imgData = ctx.getImageData(0, 0, size, size);
        resolve(computeAutoLightingFromImageData(imgData));
      } catch {
        resolve({
          brightness: 6,
          contrast: 8,
          exposure: 8,
          saturation: 2,
          temperature: -6,
          sharpness: 18,
          grayscale: false,
          whitenPaper: true,
        });
      }
    };
    img.onerror = () =>
      resolve({
        brightness: 6,
        contrast: 8,
        exposure: 8,
        saturation: 2,
        temperature: -6,
        sharpness: 18,
        grayscale: false,
        whitenPaper: true,
      });
    img.src = imageUrl;
  });
}

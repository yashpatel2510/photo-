export const STUDIO_BACKGROUND_PALETTE = [
  { name: 'Pure White', hex: '#FFFFFF' },
  { name: 'Off-White', hex: '#FAFAFA' },
  { name: 'Light Grey', hex: '#E5E7EB' },
  { name: 'Studio Grey', hex: '#BFC5CC' },
  { name: 'Light Blue', hex: '#87CEEB' },
  { name: 'Studio Blue', hex: '#0066CC' },
  { name: 'Studio Red', hex: '#D62828' },
] as const;

/**
 * Local border-flood matte segmentation + manual brush mask override.
 * Samples border perimeter background colors and removes connected background pixels
 * starting from top/left/right edges, applying optional edge feathering.
 * Manual erase/restore mask canvas takes precedence wherever painted (red channel = erase, green channel = restore).
 */
export function applyBackgroundMatteToImageData(
  imageData: ImageData,
  options: {
    tolerance: number;
    featherPx: number;
    seedPoint?: { xNorm: number; yNorm: number } | null;
    manualMaskCanvas?: HTMLCanvasElement | null;
  }
): void {
  const { width, height, data } = imageData;
  const total = width * height;
  const visited = new Uint8Array(total);
  const bgMask = new Uint8Array(total); // 1 = background, 0 = foreground

  let refR = 0;
  let refG = 0;
  let refB = 0;

  if (options.seedPoint) {
    const sx = Math.max(0, Math.min(width - 1, Math.round(options.seedPoint.xNorm * width)));
    const sy = Math.max(0, Math.min(height - 1, Math.round(options.seedPoint.yNorm * height)));
    const p = (sy * width + sx) * 4;
    refR = data[p];
    refG = data[p + 1];
    refB = data[p + 2];
  } else {
    // Sample average edge color from top-left, top-center, top-right
    const sampleIndices = [
      0,
      Math.floor(width / 2),
      width - 1,
      Math.floor(height * 0.25) * width,
      Math.floor(height * 0.25) * width + (width - 1),
    ];

    for (const idx of sampleIndices) {
      const p = idx * 4;
      refR += data[p];
      refG += data[p + 1];
      refB += data[p + 2];
    }
    refR /= sampleIndices.length;
    refG /= sampleIndices.length;
    refB /= sampleIndices.length;
  }

  const tolSq = options.tolerance * options.tolerance * 3;
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const enqueue = (x: number, y: number) => {
    const idx = y * width + x;
    if (visited[idx]) return;
    visited[idx] = 1;
    const p = idx * 4;
    const dr = data[p] - refR;
    const dg = data[p + 1] - refG;
    const db = data[p + 2] - refB;
    if (dr * dr + dg * dg + db * db <= tolSq) {
      bgMask[idx] = 1;
      queue[tail++] = idx;
    }
  };

  // Seed flood-fill from top, left, and right edges (plus optional eyedropper point)
  if (options.seedPoint) {
    const sx = Math.max(0, Math.min(width - 1, Math.round(options.seedPoint.xNorm * width)));
    const sy = Math.max(0, Math.min(height - 1, Math.round(options.seedPoint.yNorm * height)));
    enqueue(sx, sy);
  }
  for (let x = 0; x < width; x++) enqueue(x, 0);
  for (let y = 0; y < Math.floor(height * 0.85); y++) {
    enqueue(0, y);
    enqueue(width - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;

    if (x > 0) enqueue(x - 1, y);
    if (x < width - 1) enqueue(x + 1, y);
    if (y > 0) enqueue(x, y - 1);
    if (y < height - 1) enqueue(x, y + 1);
  }

  // Apply manual brush overrides if present
  // Manual mask convention: R > 180 => force erase (background=1), G > 180 => force restore (background=0)
  if (options.manualMaskCanvas) {
    const mCanvas = document.createElement('canvas');
    mCanvas.width = width;
    mCanvas.height = height;
    const mCtx = mCanvas.getContext('2d');
    if (mCtx) {
      mCtx.drawImage(options.manualMaskCanvas, 0, 0, width, height);
      const mData = mCtx.getImageData(0, 0, width, height).data;
      for (let i = 0; i < total; i++) {
        const p = i * 4;
        if (mData[p + 3] > 20) {
          if (mData[p] > mData[p + 1]) {
            bgMask[i] = 1;
          } else if (mData[p + 1] > mData[p]) {
            bgMask[i] = 0;
          }
        }
      }
    }
  }

  // Compute soft alpha with simple box feathering along mask edges
  const radius = Math.max(0, Math.min(8, Math.round(options.featherPx)));
  if (radius === 0) {
    for (let i = 0; i < total; i++) {
      if (bgMask[i] === 1) {
        data[i * 4 + 3] = 0;
      }
    }
    return;
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (bgMask[idx] === 0) continue;

      let fgCount = 0;
      let samples = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          samples++;
          if (bgMask[ny * width + nx] === 0) fgCount++;
        }
      }

      const alphaFactor = samples > 0 ? fgCount / samples : 0;
      data[idx * 4 + 3] = Math.round(data[idx * 4 + 3] * alphaFactor);
    }
  }
}

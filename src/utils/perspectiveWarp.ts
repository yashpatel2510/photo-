export interface Point2D {
  x: number; // normalized 0..1 of image width
  y: number; // normalized 0..1 of image height
}

export type QuadCorners = [Point2D, Point2D, Point2D, Point2D]; // TL, TR, BR, BL

/**
 * Solves an 8x8 linear system (Gaussian elimination with partial pivoting)
 * to compute a 3x3 projective homography mapping (u,v) in unit square -> (x,y) in source pixels.
 */
function solveHomography(
  srcPts: Array<{ x: number; y: number }>,
  dstPts: Array<{ x: number; y: number }>
): number[] {
  const a: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i++) {
    const sx = srcPts[i].x;
    const sy = srcPts[i].y;
    const dx = dstPts[i].x;
    const dy = dstPts[i].y;

    a.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy]);
    b.push(dx);
    a.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy]);
    b.push(dy);
  }

  const n = 8;
  for (let col = 0; col < n; col++) {
    let maxRow = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(a[row][col]) > Math.abs(a[maxRow][col])) {
        maxRow = row;
      }
    }
    [a[col], a[maxRow]] = [a[maxRow], a[col]];
    [b[col], b[maxRow]] = [b[maxRow], b[col]];

    const pivot = a[col][col];
    if (Math.abs(pivot) < 1e-10) {
      throw new Error('Selected corners are collinear and cannot form a perspective rectangle.');
    }

    for (let j = col; j < n; j++) a[col][j] /= pivot;
    b[col] /= pivot;

    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = a[row][col];
      for (let j = col; j < n; j++) a[row][j] -= factor * a[col][j];
      b[row] -= factor * b[col];
    }
  }

  return [...b, 1];
}

/**
 * Warps a 4-corner quadrilateral inside sourceCanvas into a straightened rectangular canvas.
 * Preserves aspect ratio estimated from the quadrilateral edge lengths.
 */
export function warpPerspectiveCanvas(
  sourceCanvas: HTMLCanvasElement,
  cornersNorm: QuadCorners,
  maxOutputSide = 3200
): HTMLCanvasElement {
  const sw = sourceCanvas.width;
  const sh = sourceCanvas.height;

  const tl = { x: cornersNorm[0].x * sw, y: cornersNorm[0].y * sh };
  const tr = { x: cornersNorm[1].x * sw, y: cornersNorm[1].y * sh };
  const br = { x: cornersNorm[2].x * sw, y: cornersNorm[2].y * sh };
  const bl = { x: cornersNorm[3].x * sw, y: cornersNorm[3].y * sh };

  const topW = Math.hypot(tr.x - tl.x, tr.y - tl.y);
  const botW = Math.hypot(br.x - bl.x, br.y - bl.y);
  const leftH = Math.hypot(bl.x - tl.x, bl.y - tl.y);
  const rightH = Math.hypot(br.x - tr.x, br.y - tr.y);

  let outW = Math.max(20, Math.round((topW + botW) / 2));
  let outH = Math.max(20, Math.round((leftH + rightH) / 2));

  const scale = Math.min(1, maxOutputSide / Math.max(outW, outH));
  outW = Math.max(20, Math.round(outW * scale));
  outH = Math.max(20, Math.round(outH * scale));

  // Map output rectangle corners -> source quadrilateral corners (inverse mapping)
  const h = solveHomography(
    [
      { x: 0, y: 0 },
      { x: outW - 1, y: 0 },
      { x: outW - 1, y: outH - 1 },
      { x: 0, y: outH - 1 },
    ],
    [tl, tr, br, bl]
  );

  const srcCtx = sourceCanvas.getContext('2d');
  if (!srcCtx) throw new Error('Source 2D context unavailable.');
  const srcData = srcCtx.getImageData(0, 0, sw, sh).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) throw new Error('Output 2D context unavailable.');

  const outImg = outCtx.createImageData(outW, outH);
  const dst = outImg.data;

  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const denom = h[6] * x + h[7] * y + h[8];
      const sx = (h[0] * x + h[1] * y + h[2]) / denom;
      const sy = (h[3] * x + h[4] * y + h[5]) / denom;

      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const x1 = Math.min(sw - 1, Math.max(0, x0 + 1));
      const y1 = Math.min(sh - 1, Math.max(0, y0 + 1));
      const cx0 = Math.min(sw - 1, Math.max(0, x0));
      const cy0 = Math.min(sh - 1, Math.max(0, y0));

      const fx = Math.max(0, Math.min(1, sx - x0));
      const fy = Math.max(0, Math.min(1, sy - y0));

      const i00 = (cy0 * sw + cx0) * 4;
      const i10 = (cy0 * sw + x1) * 4;
      const i01 = (y1 * sw + cx0) * 4;
      const i11 = (y1 * sw + x1) * 4;

      const dIdx = (y * outW + x) * 4;
      for (let c = 0; c < 4; c++) {
        const top = srcData[i00 + c] * (1 - fx) + srcData[i10 + c] * fx;
        const bot = srcData[i01 + c] * (1 - fx) + srcData[i11 + c] * fx;
        dst[dIdx + c] = Math.round(top * (1 - fy) + bot * fy);
      }
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

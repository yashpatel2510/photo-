import { injectDpiMetadataBlob } from './dpiMetadata';

export interface CompressionTargetResult {
  blob: Blob;
  sizeBytes: number;
  qualityUsed: number;
  targetMet: boolean;
  message: string;
}

export const MIN_ACCEPTABLE_JPEG_QUALITY = 0.2;
export const MAX_JPEG_QUALITY = 0.98;

/**
 * Iterative binary-search JPEG compression with explicit quality bounds.
 * Never alters pixel dimensions without user permission.
 */
export async function compressCanvasToJpegTarget(params: {
  canvas: HTMLCanvasElement;
  dpi?: number;
  minBytes?: number;
  maxBytes?: number;
}): Promise<CompressionTargetResult> {
  const { canvas, dpi = 300, minBytes = 0, maxBytes = Infinity } = params;

  const encode = async (q: number): Promise<Blob> => {
    const raw = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', q)
    );
    if (!raw) throw new Error('JPEG encoding failed.');
    return injectDpiMetadataBlob(raw, 'jpeg', dpi);
  };

  // Start at default high quality (0.95)
  const highBlob = await encode(0.95);
  if (highBlob.size <= maxBytes && highBlob.size >= minBytes) {
    return {
      blob: highBlob,
      sizeBytes: highBlob.size,
      qualityUsed: 0.95,
      targetMet: true,
      message: `Target satisfied at 95% JPEG quality (${(highBlob.size / 1024).toFixed(1)} KB).`,
    };
  }

  // If image is already smaller than minBytes even at max quality
  if (highBlob.size < minBytes) {
    const maxBlob = await encode(MAX_JPEG_QUALITY);
    if (maxBlob.size >= minBytes && maxBlob.size <= maxBytes) {
      return {
        blob: maxBlob,
        sizeBytes: maxBlob.size,
        qualityUsed: MAX_JPEG_QUALITY,
        targetMet: true,
        message: `Target satisfied at 98% JPEG quality (${(maxBlob.size / 1024).toFixed(1)} KB).`,
      };
    }
    return {
      blob: maxBlob,
      sizeBytes: maxBlob.size,
      qualityUsed: MAX_JPEG_QUALITY,
      targetMet: false,
      message: `Even at maximum JPEG quality (98%), file size (${(maxBlob.size / 1024).toFixed(1)} KB) is below requested minimum (${(minBytes / 1024).toFixed(1)} KB) at ${canvas.width}×${canvas.height} px.`,
    };
  }

  // Need to reduce size below maxBytes: binary search quality in [MIN_ACCEPTABLE_JPEG_QUALITY, 0.95]
  let low = MIN_ACCEPTABLE_JPEG_QUALITY;
  let high = 0.95;
  let bestBlob: Blob | null = null;
  let bestQuality = low;

  for (let iter = 0; iter < 8; iter++) {
    const mid = Number(((low + high) / 2).toFixed(3));
    const candidate = await encode(mid);

    if (candidate.size <= maxBytes) {
      bestBlob = candidate;
      bestQuality = mid;
      low = mid;
    } else {
      high = mid;
    }
  }

  if (bestBlob && bestBlob.size >= minBytes && bestBlob.size <= maxBytes) {
    return {
      blob: bestBlob,
      sizeBytes: bestBlob.size,
      qualityUsed: bestQuality,
      targetMet: true,
      message: `Compressed to ${(bestBlob.size / 1024).toFixed(1)} KB at ${Math.round(bestQuality * 100)}% JPEG quality without changing pixel dimensions.`,
    };
  }

  const minQualBlob = await encode(MIN_ACCEPTABLE_JPEG_QUALITY);
  const chosen = bestBlob ?? minQualBlob;
  const chosenQ = bestBlob ? bestQuality : MIN_ACCEPTABLE_JPEG_QUALITY;

  return {
    blob: chosen,
    sizeBytes: chosen.size,
    qualityUsed: chosenQ,
    targetMet: chosen.size <= maxBytes && chosen.size >= minBytes,
    message:
      chosen.size > maxBytes
        ? `Target (${(maxBytes / 1024).toFixed(1)} KB) could not be reached above minimum acceptable quality (20%). Smallest acceptable file is ${(chosen.size / 1024).toFixed(1)} KB at ${canvas.width}×${canvas.height} px.`
        : `File size (${(chosen.size / 1024).toFixed(1)} KB) could not satisfy both min and max bounds simultaneously at ${canvas.width}×${canvas.height} px.`,
  };
}

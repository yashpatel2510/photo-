import type { SourceImageMeta } from '../types';

export const DEFAULT_MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB
export const MAX_DECODED_IMAGE_SIDE = 16000;
export const MAX_DECODED_IMAGE_PIXELS = 110_000_000;

export type DetectedImageFormat = 'jpeg' | 'png' | 'webp' | 'bmp' | 'heic' | 'unknown';

export interface FileValidationResult {
  valid: boolean;
  format: DetectedImageFormat;
  error?: string;
}

/**
 * Inspects file header magic bytes to validate actual image content rather than trusting filename extension alone.
 */
export function detectImageFormatFromBytes(bytes: Uint8Array): DetectedImageFormat {
  if (bytes.length < 12) return 'unknown';

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'png';
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'webp';
  }

  // BMP: 42 4D ("BM")
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return 'bmp';
  }

  // HEIC / HEIF: ISO BMFF "ftyp" at offset 4 with brand heic/heix/hevc/mif1/msf1
  if (
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1'].includes(brand)) {
      return 'heic';
    }
  }

  return 'unknown';
}

/**
 * Reads JPEG EXIF Orientation tag (1..8). Returns 1 if absent or non-JPEG.
 */
export function parseExifOrientation(bytes: Uint8Array): number {
  if (bytes.length < 12 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return 1;
  }

  let offset = 2;
  while (offset + 4 < bytes.length) {
    if (bytes[offset] !== 0xff) break;
    const marker = bytes[offset + 1];
    offset += 2;

    if (marker === 0xda || marker === 0xd9) break; // SOS or EOI
    if (offset + 2 > bytes.length) break;

    const segmentLen = (bytes[offset] << 8) | bytes[offset + 1];
    if (segmentLen < 2 || offset + segmentLen > bytes.length) break;

    // APP1 = 0xE1
    if (marker === 0xe1 && segmentLen >= 14) {
      const isExif =
        bytes[offset + 2] === 0x45 &&
        bytes[offset + 3] === 0x78 &&
        bytes[offset + 4] === 0x69 &&
        bytes[offset + 5] === 0x66 &&
        bytes[offset + 6] === 0x00 &&
        bytes[offset + 7] === 0x00;

      if (isExif) {
        const tiffStart = offset + 8;
        if (tiffStart + 8 > bytes.length) return 1;
        const littleEndian =
          bytes[tiffStart] === 0x49 && bytes[tiffStart + 1] === 0x49;
        const bigEndian =
          bytes[tiffStart] === 0x4d && bytes[tiffStart + 1] === 0x4d;
        if (!littleEndian && !bigEndian) return 1;

        const readU16 = (pos: number) =>
          littleEndian
            ? bytes[pos] | (bytes[pos + 1] << 8)
            : (bytes[pos] << 8) | bytes[pos + 1];
        const readU32 = (pos: number) =>
          littleEndian
            ? (bytes[pos] |
                (bytes[pos + 1] << 8) |
                (bytes[pos + 2] << 16) |
                (bytes[pos + 3] << 24)) >>>
              0
            : ((bytes[pos] << 24) |
                (bytes[pos + 1] << 16) |
                (bytes[pos + 2] << 8) |
                bytes[pos + 3]) >>>
              0;

        const ifd0Offset = readU32(tiffStart + 4);
        const ifdStart = tiffStart + ifd0Offset;
        if (ifdStart + 2 > bytes.length) return 1;

        const entryCount = readU16(ifdStart);
        for (let i = 0; i < entryCount; i++) {
          const entryPos = ifdStart + 2 + i * 12;
          if (entryPos + 12 > bytes.length) break;
          const tag = readU16(entryPos);
          if (tag === 0x0112) {
            const orientation = readU16(entryPos + 8);
            return orientation >= 1 && orientation <= 8 ? orientation : 1;
          }
        }
      }
    }

    offset += segmentLen;
  }

  return 1;
}

export async function validateAndDecodeImageFile(
  file: File,
  maxBytes = DEFAULT_MAX_FILE_BYTES
): Promise<{
  ok: true;
  meta: SourceImageMeta;
  normalizedUrl: string;
} | {
  ok: false;
  error: string;
}> {
  if (!file) {
    return { ok: false, error: 'No image file was provided.' };
  }

  if (file.size === 0) {
    return { ok: false, error: 'The selected file is empty (0 bytes).' };
  }

  if (file.size > maxBytes) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    const limitMb = Math.round(maxBytes / (1024 * 1024));
    return {
      ok: false,
      error: `File size (${mb} MB) exceeds the ${limitMb} MB upload limit.`,
    };
  }

  const headerSlice = await file.slice(0, 65536).arrayBuffer();
  const headerBytes = new Uint8Array(headerSlice);
  const detected = detectImageFormatFromBytes(headerBytes);

  if (detected === 'unknown') {
    return {
      ok: false,
      error:
        'Unsupported or malformed image file. Please upload a valid JPG, PNG, WebP, or BMP photograph.',
    };
  }

  const exifOrientation = detected === 'jpeg' ? parseExifOrientation(headerBytes) : 1;

  // Decode using createImageBitmap with EXIF orientation normalized exactly once!
  // Browser handles orientation automatically when imageOrientation: 'from-image' is used.
  let bitmap: ImageBitmap | null = null;
  try {
    if (typeof createImageBitmap === 'function') {
      bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    }
  } catch {
    bitmap = null;
  }

  if (bitmap) {
    const w = bitmap.width;
    const h = bitmap.height;

    if (w <= 0 || h <= 0) {
      bitmap.close();
      return { ok: false, error: 'Decoded image has invalid zero dimensions.' };
    }

    if (w > MAX_DECODED_IMAGE_SIDE || h > MAX_DECODED_IMAGE_SIDE || w * h > MAX_DECODED_IMAGE_PIXELS) {
      bitmap.close();
      return {
        ok: false,
        error: `Image dimensions (${w} × ${h} px) exceed safe browser decoding limits.`,
      };
    }

    // If original orientation is already standard (1) and format is browser-native,
    // keep untouched original bytes directly without any re-encoding!
    if (exifOrientation === 1 && detected !== 'heic') {
      bitmap.close();
      const objectUrl = URL.createObjectURL(file);
      const meta: SourceImageMeta = {
        id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        fileName: file.name,
        mimeType: file.type || `image/${detected}`,
        fileSizeBytes: file.size,
        naturalWidth: w,
        naturalHeight: h,
        exifOrientation,
        objectUrl,
      };
      return { ok: true, meta, normalizedUrl: objectUrl };
    }

    // Re-bake normalized orientation once into a lossless PNG session buffer
    // so downstream <img>, React Easy Crop, and canvas rendering never double-apply EXIF rotation or lose detail!
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return { ok: false, error: 'Browser canvas context unavailable.' };
    }
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();

    const normalizedBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png')
    );
    if (!normalizedBlob) {
      return { ok: false, error: 'Failed to prepare normalized image buffer.' };
    }

    const objectUrl = URL.createObjectURL(normalizedBlob);
    const meta: SourceImageMeta = {
      id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      fileName: file.name,
      mimeType: file.type || `image/${detected}`,
      fileSizeBytes: file.size,
      naturalWidth: w,
      naturalHeight: h,
      exifOrientation,
      objectUrl,
    };
    return { ok: true, meta, normalizedUrl: objectUrl };
  }

  // Fallback decode via HTMLImageElement (for browsers lacking createImageBitmap options or HEIC in Safari)
  const rawUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = rawUrl;
    });

    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (w <= 0 || h <= 0) {
      URL.revokeObjectURL(rawUrl);
      return { ok: false, error: 'Decoded image has invalid dimensions.' };
    }
    if (w > MAX_DECODED_IMAGE_SIDE || h > MAX_DECODED_IMAGE_SIDE || w * h > MAX_DECODED_IMAGE_PIXELS) {
      URL.revokeObjectURL(rawUrl);
      return {
        ok: false,
        error: `Image dimensions (${w} × ${h} px) exceed safe browser limits.`,
      };
    }

    const meta: SourceImageMeta = {
      id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      fileName: file.name,
      mimeType: file.type || `image/${detected}`,
      fileSizeBytes: file.size,
      naturalWidth: w,
      naturalHeight: h,
      exifOrientation,
      objectUrl: rawUrl,
    };
    return { ok: true, meta, normalizedUrl: rawUrl };
  } catch {
    URL.revokeObjectURL(rawUrl);
    if (detected === 'heic') {
      try {
        const heicModule = await import('heic2any');
        const convert = heicModule.default;
        const converted = await convert({
          blob: file,
          toType: 'image/png',
        });
        const outBlob = Array.isArray(converted) ? converted[0] : converted;
        const heicUrl = URL.createObjectURL(outBlob);
        const heicImg = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Decoded HEIC failed to load'));
          el.src = heicUrl;
        });
        const w = heicImg.naturalWidth;
        const h = heicImg.naturalHeight;
        if (w <= 0 || h <= 0) {
          URL.revokeObjectURL(heicUrl);
          return { ok: false, error: 'Decoded HEIC image has invalid dimensions.' };
        }
        if (w > MAX_DECODED_IMAGE_SIDE || h > MAX_DECODED_IMAGE_SIDE || w * h > MAX_DECODED_IMAGE_PIXELS) {
          URL.revokeObjectURL(heicUrl);
          return {
            ok: false,
            error: `Image dimensions (${w} × ${h} px) exceed safe browser limits.`,
          };
        }
        const meta: SourceImageMeta = {
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          fileName: file.name,
          mimeType: file.type || 'image/heic',
          fileSizeBytes: file.size,
          naturalWidth: w,
          naturalHeight: h,
          exifOrientation: 1,
          objectUrl: heicUrl,
        };
        return { ok: true, meta, normalizedUrl: heicUrl };
      } catch {
        return {
          ok: false,
          error:
            'HEIC/HEIF local decoding failed for this file. Please convert to JPG or PNG on your device and re-upload.',
        };
      }
    }
    return {
      ok: false,
      error: 'Unable to decode this image file. It may be corrupted or use an unsupported codec.',
    };
  }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function sanitizeFilename(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 96);
}

/**
 * Inserts verified physical-resolution DPI metadata into JPEG (JFIF APP0)
 * and PNG (pHYs chunk) binary blobs so exported sheets carry exact print DPI.
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function writeU32BE(buf: Uint8Array, offset: number, val: number): void {
  buf[offset] = (val >>> 24) & 0xff;
  buf[offset + 1] = (val >>> 16) & 0xff;
  buf[offset + 2] = (val >>> 8) & 0xff;
  buf[offset + 3] = val & 0xff;
}

function readU32BE(buf: Uint8Array, offset: number): number {
  return (
    ((buf[offset] << 24) |
      (buf[offset + 1] << 16) |
      (buf[offset + 2] << 8) |
      buf[offset + 3]) >>>
    0
  );
}

/**
 * Patches or inserts a JFIF APP0 segment with units=1 (DPI) and Xdensity=Ydensity=dpi.
 */
export function setJpegDpiBytes(bytes: Uint8Array, dpi: number): Uint8Array {
  const clampedDpi = Math.max(1, Math.min(65535, Math.round(dpi)));
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return bytes;
  }

  // Check if APP0 JFIF already exists right after SOI (FF D8)
  if (
    bytes.length >= 20 &&
    bytes[2] === 0xff &&
    bytes[3] === 0xe0 &&
    bytes[6] === 0x4a && // 'J'
    bytes[7] === 0x46 && // 'F'
    bytes[8] === 0x49 && // 'I'
    bytes[9] === 0x46 && // 'F'
    bytes[10] === 0x00
  ) {
    const out = new Uint8Array(bytes);
    out[13] = 1; // units: dots per inch
    out[14] = (clampedDpi >> 8) & 0xff;
    out[15] = clampedDpi & 0xff;
    out[16] = (clampedDpi >> 8) & 0xff;
    out[17] = clampedDpi & 0xff;
    return out;
  }

  // Insert fresh 18-byte JFIF APP0 segment right after SOI
  const app0 = new Uint8Array([
    0xff, 0xe0, // APP0
    0x00, 0x10, // length = 16
    0x4a, 0x46, 0x49, 0x46, 0x00, // "JFIF\0"
    0x01, 0x01, // version 1.1
    0x01, // units = DPI
    (clampedDpi >> 8) & 0xff, clampedDpi & 0xff,
    (clampedDpi >> 8) & 0xff, clampedDpi & 0xff,
    0x00, 0x00, // no thumbnail
  ]);

  const out = new Uint8Array(bytes.length + app0.length);
  out.set(bytes.subarray(0, 2), 0);
  out.set(app0, 2);
  out.set(bytes.subarray(2), 2 + app0.length);
  return out;
}

/**
 * Inserts or replaces a PNG pHYs chunk with pixels-per-metre matching exact DPI.
 */
export function setPngDpiBytes(bytes: Uint8Array, dpi: number): Uint8Array {
  const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 33 || !PNG_SIG.every((b, idx) => bytes[idx] === b)) {
    return bytes;
  }

  const ppm = Math.round(dpi / 0.0254);

  // Build 21-byte pHYs chunk (4 len + 4 type + 9 data + 4 crc)
  const physChunk = new Uint8Array(21);
  writeU32BE(physChunk, 0, 9);
  physChunk[4] = 0x70; // p
  physChunk[5] = 0x48; // H
  physChunk[6] = 0x59; // Y
  physChunk[7] = 0x73; // s
  writeU32BE(physChunk, 8, ppm);
  writeU32BE(physChunk, 12, ppm);
  physChunk[16] = 1; // unit = metre
  const crc = crc32(physChunk.subarray(4, 17));
  writeU32BE(physChunk, 17, crc);

  // Walk existing chunks: strip any existing pHYs and insert right after IHDR
  const chunks: Uint8Array[] = [bytes.subarray(0, 8)];
  let offset = 8;
  let inserted = false;

  while (offset + 12 <= bytes.length) {
    const length = readU32BE(bytes, offset);
    const totalChunkLen = 12 + length;
    if (offset + totalChunkLen > bytes.length) break;

    const type = String.fromCharCode(
      bytes[offset + 4],
      bytes[offset + 5],
      bytes[offset + 6],
      bytes[offset + 7]
    );

    if (type !== 'pHYs') {
      chunks.push(bytes.subarray(offset, offset + totalChunkLen));
      if (type === 'IHDR' && !inserted) {
        chunks.push(physChunk);
        inserted = true;
      }
    }

    offset += totalChunkLen;
    if (type === 'IEND') break;
  }

  const totalSize = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(totalSize);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

export async function injectDpiMetadataBlob(
  blob: Blob,
  format: 'jpeg' | 'png',
  dpi: number
): Promise<Blob> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const patched =
    format === 'jpeg' ? setJpegDpiBytes(bytes, dpi) : setPngDpiBytes(bytes, dpi);
  const cleanBytes = new Uint8Array(patched);
  return new Blob([cleanBytes.buffer], {
    type: format === 'jpeg' ? 'image/jpeg' : 'image/png',
  });
}

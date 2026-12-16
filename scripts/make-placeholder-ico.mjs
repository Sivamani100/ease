// Generates a valid multi-size placeholder ICO (EASE tile + block "E") with zero deps.
// Phase 12 replaces these with the scripted brand pipeline output.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function rgbaTile(size, bg, glyph) {
  // Bottom-up BMP rows: BGRA pixels.
  const px = Buffer.alloc(size * size * 4);
  const e = glyphRects(size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const on = e.some(([x0, y0, w, h]) => x >= x0 && x < x0 + w && y >= y0 && y < y0 + h);
      const c = on ? glyph : bg;
      px[i] = c & 0xff;         // B
      px[i + 1] = (c >> 8) & 0xff; // G
      px[i + 2] = (c >> 16) & 0xff; // R
      px[i + 3] = 0xff;         // A
    }
  }
  return px;
}

function glyphRects(size) {
  // Block-letter E occupying the central band; rows sized relative to icon.
  const s = size;
  const left = Math.round(s * 0.30);
  const right = Math.round(s * 0.72);
  const width = right - left;
  const stem = Math.max(1, Math.round(width * 0.28));
  const bar = Math.max(1, Math.round(width * 0.26));
  const top = Math.round(s * 0.26);
  const mid = Math.round(s * 0.5 - bar / 2);
  const bot = Math.round(s * 0.74 - bar);
  return [
    [left, top, width, bar],
    [left, top, stem, bot + bar - top],
    [left, mid, Math.round(width * 0.8), bar],
    [left, bot, width, bar]
  ];
}

function bmpFor(size) {
  const px = rgbaTile(size, 0x0b0d10, 0x6c8cff);
  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0);
  header.writeInt32LE(size, 4);
  header.writeInt32LE(size * 2, 8);   // double-height AND mask
  header.writeUInt16LE(1, 12);
  header.writeUInt16LE(32, 14);
  const maskRowBytes = Math.ceil(size / 8 / 4) * 4;
  const mask = Buffer.alloc(maskRowBytes * size);
  const dib = Buffer.concat([header, px, mask]);
  return dib;
}

function buildIco(sizes) {
  const images = sizes.map(bmpFor);
  const count = images.length;
  const headerBytes = 6 + count * 16;
  const dir = Buffer.alloc(6);
  dir.writeUInt16LE(0, 0);
  dir.writeUInt16LE(1, 2);
  dir.writeUInt16LE(count, 4);
  let offset = headerBytes;
  const entries = [];
  for (let i = 0; i < count; i++) {
    const size = sizes[i];
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0);
    e.writeUInt8(size >= 256 ? 0 : size, 1);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(images[i].length, 8);
    e.writeUInt32LE(offset, 12);
    entries.push(e);
    offset += images[i].length;
  }
  return Buffer.concat([dir, ...entries, ...images]);
}

const targets = [
  'vscode/resources/win32/code.ico',
  'vscode/resources/win32/inno/code.ico'
];
for (const rel of targets) {
  const p = resolve(root, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, buildIco([16, 24, 32, 48, 64, 128, 256]));
  console.log(`placeholder ico -> ${rel}`);
}

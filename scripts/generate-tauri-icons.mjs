/**
 * Generate Tauri app icons from the project logo.
 * Usage: node scripts/generate-tauri-icons.mjs
 */
import sharp from 'sharp';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const SRC = join(ROOT, 'public', 'logo.png');
const DST = join(ROOT, 'src-tauri', 'icons');

mkdirSync(DST, { recursive: true });

async function resizePNG(size, filename) {
  await sharp(SRC)
    .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(join(DST, filename));
  console.log(`  ✓ ${filename} (${size}x${size})`);
}

/**
 * Generate a .ico file containing multiple PNG sizes.
 * ICO format: header (6 bytes) + directory entries (16 bytes each) + PNG data
 */
function generateICO(pngBuffers, sizes, outPath) {
  const numImages = pngBuffers.length;
  const headerSize = 6;
  const dirEntrySize = 16;
  const dirSize = dirEntrySize * numImages;
  let dataOffset = headerSize + dirSize;

  // ICO Header
  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0);       // Reserved
  header.writeUInt16LE(1, 2);       // Type: 1 = ICO
  header.writeUInt16LE(numImages, 4); // Number of images

  // Directory entries
  const dirEntries = Buffer.alloc(dirSize);
  const pngDataArray = [];

  for (let i = 0; i < numImages; i++) {
    const size = sizes[i] >= 256 ? 0 : sizes[i]; // 0 means 256+ in ICO spec
    const buf = pngBuffers[i];
    const entryOffset = i * dirEntrySize;

    dirEntries.writeUInt8(size, entryOffset);          // Width
    dirEntries.writeUInt8(size, entryOffset + 1);      // Height
    dirEntries.writeUInt8(0, entryOffset + 2);         // Color palette
    dirEntries.writeUInt8(0, entryOffset + 3);         // Reserved
    dirEntries.writeUInt16LE(1, entryOffset + 4);      // Color planes
    dirEntries.writeUInt16LE(32, entryOffset + 6);     // Bits per pixel
    dirEntries.writeUInt32LE(buf.length, entryOffset + 8);  // Image size
    dirEntries.writeUInt32LE(dataOffset, entryOffset + 12); // Data offset

    dataOffset += buf.length;
    pngDataArray.push(buf);
  }

  writeFileSync(outPath, Buffer.concat([header, dirEntries, ...pngDataArray]));
  console.log(`  ✓ icon.ico (${sizes.join(', ')}px)`);
}

/**
 * Generate a minimal .icns file (macOS icon).
 * ICNS format: magic (4 bytes) + file size (4 bytes) + icon entries
 */
function generateICNS(png256Buffer, outPath) {
  // Use a minimal ICNS with ic07 (256x256 PNG) type
  const type = Buffer.from('ic07', 'ascii');
  const size = Buffer.alloc(4);
  size.writeUInt32BE(png256Buffer.length + 8, 0);

  const magic = Buffer.from('icns', 'ascii');
  const fileSize = Buffer.alloc(4);
  fileSize.writeUInt32BE(png256Buffer.length + 8 + 8, 0);

  writeFileSync(outPath, Buffer.concat([magic, fileSize, type, size, png256Buffer]));
  console.log(`  ✓ icon.icns (256x256)`);
}

async function main() {
  console.log('Generating Tauri icons from', SRC);

  // Generate PNG sizes
  const png32 = await sharp(SRC).resize(32, 32).png().toBuffer();
  writeFileSync(join(DST, '32x32.png'), png32);
  console.log('  ✓ 32x32.png');

  const png128 = await sharp(SRC).resize(128, 128).png().toBuffer();
  writeFileSync(join(DST, '128x128.png'), png128);
  console.log('  ✓ 128x128.png');

  const png256 = await sharp(SRC).resize(256, 256).png().toBuffer();
  writeFileSync(join(DST, '128x128@2x.png'), png256);
  console.log('  ✓ 128x128@2x.png (256x256)');

  const png48 = await sharp(SRC).resize(48, 48).png().toBuffer();
  const png64 = await sharp(SRC).resize(64, 64).png().toBuffer();

  // Generate ICO with multiple sizes for Windows
  generateICO(
    [png16, png32, png48, png64, png128, png256].filter(Boolean),
    [16, 32, 48, 64, 128, 256],
    join(DST, 'icon.ico')
  );

  // Generate ICNS for macOS
  generateICNS(png256, join(DST, 'icon.icns'));

  console.log('\nDone! Icons saved to', DST);
}

// Pre-generate 16px
const png16 = await sharp(SRC).resize(16, 16).png().toBuffer();

main().catch(console.error);
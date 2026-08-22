'use strict';
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');

app.disableHardwareAcceleration();

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 512,
    height: 512,
    show: false,
    frame: false,
    webPreferences: {
      sandbox: false,
    },
  });

  const svgPath = path.join(__dirname, '../assets/icon.svg');
  const svgContent = fs.readFileSync(svgPath, 'utf8');
  const encodedSvg = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgContent);

  const html = `
    <!DOCTYPE html>
    <html>
      <body style="margin:0;padding:0;background:transparent;overflow:hidden;">
        <img id="icon" src="${encodedSvg}" style="width:512px;height:512px;display:block;" />
      </body>
    </html>
  `;

  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  await new Promise(r => setTimeout(r, 600));

  const assetsDir = path.join(__dirname, '../assets');
  if (!fs.existsSync(assetsDir)) fs.mkdirSync(assetsDir, { recursive: true });

  const nativeImg512 = await win.capturePage();
  const png512 = nativeImg512.toPNG();
  fs.writeFileSync(path.join(assetsDir, 'icon.png'), png512);
  console.log('✓ Generated assets/icon.png');

  // Multi-resolution ICO
  const sizes = [256, 128, 64, 48, 32, 16];
  const images = [];

  for (const size of sizes) {
    const resized = nativeImg512.resize({ width: size, height: size, quality: 'best' });
    images.push({ size, buffer: resized.toPNG() });
  }

  const numImages = images.length;
  const headerSize = 6;
  const dirEntrySize = 16;
  let offset = headerSize + numImages * dirEntrySize;

  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(numImages, 4);

  const dirEntries = [];
  const imageBuffers = [];

  for (const img of images) {
    const entry = Buffer.alloc(dirEntrySize);
    const w = img.size >= 256 ? 0 : img.size;
    const h = img.size >= 256 ? 0 : img.size;

    entry.writeUInt8(w, 0);
    entry.writeUInt8(h, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(img.buffer.length, 8);
    entry.writeUInt32LE(offset, 12);

    dirEntries.push(entry);
    imageBuffers.push(img.buffer);
    offset += img.buffer.length;
  }

  const icoBuffer = Buffer.concat([header, ...dirEntries, ...imageBuffers]);
  fs.writeFileSync(path.join(assetsDir, 'icon.ico'), icoBuffer);
  console.log('✓ Generated assets/icon.ico');

  win.destroy();
  setTimeout(() => process.exit(0), 100);
});

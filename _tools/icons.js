// Builds the icon set from the "ob" logo (_tools/logo/b-512.png, rendered from _tools/logo/b.html):
// favicon.ico (16/32/48), favicon-32/48, apple-touch-icon (180), icon-192/512, and manifest.webmanifest.
'use strict';
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const ROOT = path.join(__dirname, '..');
const src = path.join(__dirname, 'logo', 'b-512.png');
(async () => {
  const sizes = { 'favicon-48.png': 48, 'favicon-32.png': 32, 'apple-touch-icon.png': 180, 'icon-192.png': 192, 'icon-512.png': 512 };
  for (const [f, n] of Object.entries(sizes)) await sharp(src).resize(n, n).png({ compressionLevel: 9 }).toFile(path.join(ROOT, f));
  const ns = [16, 32, 48];
  const imgs = await Promise.all(ns.map((n) => sharp(src).resize(n, n).png().toBuffer()));
  const head = Buffer.alloc(6); head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(imgs.length, 4);
  let offset = 6 + 16 * imgs.length; const dir = [];
  imgs.forEach((b, i) => { const e = Buffer.alloc(16);
    e.writeUInt8(ns[i], 0); e.writeUInt8(ns[i], 1); e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6);
    e.writeUInt32LE(b.length, 8); e.writeUInt32LE(offset, 12); offset += b.length; dir.push(e); });
  fs.writeFileSync(path.join(ROOT, 'favicon.ico'), Buffer.concat([head, ...dir, ...imgs]));
  fs.writeFileSync(path.join(ROOT, 'manifest.webmanifest'), JSON.stringify({
    name: 'Ori Burstein', short_name: 'Ori Burstein', start_url: '/', display: 'standalone',
    background_color: '#121212', theme_color: '#121212', lang: 'en',
    icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }],
  }, null, 2) + '\n');
  console.log('icons, favicon.ico and manifest written');
})();

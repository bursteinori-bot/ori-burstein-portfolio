// Turns a Blender frame sequence (transparent PNGs) into the WebP frames the site plays.
// Desktop: every frame at 720 px. Phone: every second frame at 420 px.
// Usage: node _tools/frames.js <render_dir with f_0001.png…> <name>   → 3d/<name>/d/NN.webp and 3d/<name>/m/NN.webp
'use strict';
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const [src, name, dSize = '720', dQ = '70', dStep = '1'] = process.argv.slice(2);  // optional: desktop size, WebP quality, keep every Nth frame
if (!src || !name) { console.error('usage: node _tools/frames.js <render_dir> <name>'); process.exit(1); }
const files = fs.readdirSync(src).filter((f) => /^f_\d+\.png$/.test(f)).sort().filter((_, i) => i % +dStep === 0);
const outD = path.join(__dirname, '..', '3d', name, 'd'), outM = path.join(__dirname, '..', '3d', name, 'm');
fs.mkdirSync(outD, { recursive: true }); fs.mkdirSync(outM, { recursive: true });
(async () => {
  let bytesD = 0, bytesM = 0, m = 0;
  for (let i = 0; i < files.length; i++) {
    const inp = path.join(src, files[i]);
    const d = path.join(outD, String(i).padStart(2, '0') + '.webp');
    await sharp(inp).resize(+dSize).webp({ quality: +dQ, alphaQuality: 80, effort: 6 }).toFile(d);
    bytesD += fs.statSync(d).size;
    if (+dStep > 1 || i % 2 === 0) {
      const p = path.join(outM, String(m++).padStart(2, '0') + '.webp');
      await sharp(inp).resize(420).webp({ quality: Math.min(66, +dQ), alphaQuality: 75, effort: 6 }).toFile(p);
      bytesM += fs.statSync(p).size;
    }
  }
  fs.writeFileSync(path.join(__dirname, '..', '3d', name, 'frames.json'), JSON.stringify({ d: files.length, m }));
  console.log(`${name}: ${files.length} desktop frames ${(bytesD / 1024).toFixed(0)}KB, ${m} phone frames ${(bytesM / 1024).toFixed(0)}KB`);
})();

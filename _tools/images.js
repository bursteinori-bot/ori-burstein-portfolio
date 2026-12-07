// Makes modern image formats for the storyboard photos: AVIF and WebP at two widths, next to each JPEG.
// Run once after adding or changing a photo: node _tools/images.js
'use strict';
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const dir = path.join(__dirname, '..', 'stories', 'stoptolook');
const widths = [700, 1400];

(async () => {
  for (const f of fs.readdirSync(dir).filter((n) => /^shot\d+\.jpg$/.test(n))) {
    const base = f.replace(/\.jpg$/, '');
    for (const w of widths) {
      const img = sharp(path.join(dir, f)).resize({ width: w, withoutEnlargement: true });
      await img.clone().avif({ quality: 52, effort: 6 }).toFile(path.join(dir, `${base}-${w}.avif`));
      await img.clone().webp({ quality: 74 }).toFile(path.join(dir, `${base}-${w}.webp`));
    }
    console.log('wrote', base, widths.map((w) => w + 'w').join(' '));
  }
})();

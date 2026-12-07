// Merges translator JSON files (one per story) into _tools/stories-en.js, checking each one lines up 1:1 with the Hebrew.
// Usage: node _tools/merge-translations.js <folder with <id>.json files>
'use strict';
const fs = require('fs');
const path = require('path');
const HE = require('./stories.js');
const dir = process.argv[2];
const out = {};
for (const d of HE) {
  const f = path.join(dir, d.id + '.json');
  if (!fs.existsSync(f)) { console.log('no translation yet:', d.id); continue; }
  const t = JSON.parse(fs.readFileSync(f, 'utf8'));
  const heLen = (d.body || []).length, enLen = (t.body || []).length;
  if (heLen !== enLen) throw new Error(`${d.id}: body ${enLen} lines vs ${heLen} in Hebrew`);
  (d.body || []).forEach((p, i) => { const m = p[0]; if ('#~§'.includes(m) && t.body[i][0] !== m) throw new Error(`${d.id} line ${i}: marker ${m} lost`); });
  if (d.shots && (!t.shots || t.shots.length !== d.shots.length)) throw new Error(`${d.id}: shots mismatch`);
  const { translator_notes, id, ...keep } = t;
  out[d.id] = keep;
  console.log('ok', d.id, enLen, 'lines');
}
fs.writeFileSync(path.join(__dirname, 'stories-en.js'), '// English translations of the stories (literary). Edit here, then: node _tools/build.js\nmodule.exports = ' + JSON.stringify(out, null, 2) + ';\n');

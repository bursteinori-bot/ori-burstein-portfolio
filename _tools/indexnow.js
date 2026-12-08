// Tells IndexNow search engines (Bing, Yandex, Seznam, Naver…) that the site's pages changed.
// Run after a push has deployed: node _tools/indexnow.js
'use strict';
const fs = require('fs');
const path = require('path');
const KEY = 'b0a2ae148f6bba3a57fd8388c38bbe15';
const sitemap = fs.readFileSync(path.join(__dirname, '..', 'sitemap.xml'), 'utf8');
const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
fetch('https://api.indexnow.org/indexnow', {
  method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: 'oriburstein.com', key: KEY, keyLocation: 'https://oriburstein.com/' + KEY + '.txt', urlList }),
}).then((r) => console.log('IndexNow:', r.status, r.statusText, '·', urlList.length, 'URLs'));

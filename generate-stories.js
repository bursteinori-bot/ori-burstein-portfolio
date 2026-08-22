#!/usr/bin/env node
// Generates static, crawlable stories/<id>.html pages from the DATA array
// embedded in index.html. Each page is a full clone of index.html (so the
// SPA boots and opens the story normally for JS users) with story-specific
// <head> meta/OG/JSON-LD and a <noscript> readable fallback injected.
// Re-run this after editing DATA in index.html.
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const indexPath = path.join(ROOT, 'index.html');
const src = fs.readFileSync(indexPath, 'utf8');

const startMarker = 'const S1 = [';
const endMarker = "\nconst ALL_CLIPS";
const startIdx = src.indexOf(startMarker);
const endIdx = src.indexOf(endMarker, startIdx);
if (startIdx === -1 || endIdx === -1) throw new Error('DATA block markers not found in index.html');
const dataBlock = src.slice(startIdx, endIdx);
const DATA = new Function(dataBlock + '\nreturn DATA;')();

const HEB_MONTHS = {
  'ינואר': '01', 'פברואר': '02', 'מרץ': '03', 'אפריל': '04', 'מאי': '05', 'יוני': '06',
  'יולי': '07', 'אוגוסט': '08', 'ספטמבר': '09', 'אוקטובר': '10', 'נובמבר': '11', 'דצמבר': '12',
};
function toIsoDate(hebDate) {
  if (!hebDate) return null;
  const m = hebDate.trim().match(/^(\S+)\s+(\d{4})$/);
  if (!m) return null;
  const mon = HEB_MONTHS[m[1]];
  if (!mon) return null;
  return m[2] + '-' + mon + '-01';
}

function escHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function renderBody(body) {
  if (!body || !body.length) return '';
  return body.map((line) => {
    if (line.startsWith('#')) return '<h3>' + escHtml(line.slice(1).trim()) + '</h3>';
    if (line.startsWith('~')) return '<p class="sig">' + escHtml(line.slice(1).trim()) + '</p>';
    return '<p>' + escHtml(line) + '</p>';
  }).join('\n      ');
}

const SITE = 'https://oriburstein.com';

function buildNoscript(d) {
  const iso = toIsoDate(d.date);
  const bodyHtml = d.partial
    ? '<p>' + escHtml(d.teaser) + '</p><p>(הסיפור המלא זמין באתר האינטראקטיבי.)</p>'
    : renderBody(d.body);
  return [
    '<noscript>',
    '<div style="max-width:640px;margin:40px auto;padding:0 20px;font-family:Georgia,serif;line-height:1.8;color:#241D12;background:#FAF3D2">',
    '<p><a href="/">מושב אחד</a> · <a href="/">כל הכתבים</a></p>',
    '<h1>' + escHtml(d.title) + '</h1>',
    '<p style="color:#666;font-size:14px">' + escHtml(d.cat) + ' · ' + escHtml(d.genre || '') + (d.date ? ' · ' + escHtml(d.date) : '') + (iso ? ' <time datetime="' + iso + '"></time>' : '') + '</p>',
    '<p><em>' + escHtml(d.teaser) + '</em></p>',
    bodyHtml,
    '<p><a href="/">חזרה לדף הבית</a></p>',
    '</div>',
    '</noscript>',
  ].join('\n');
}

function buildJsonLd(d) {
  const iso = toIsoDate(d.date);
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: d.title,
    description: d.teaser,
    inLanguage: 'he',
    url: SITE + '/stories/' + d.id + '.html',
    author: { '@type': 'Person', name: 'אורי בורשטיין', url: SITE },
    publisher: { '@type': 'Person', name: 'אורי בורשטיין' },
  };
  if (iso) ld.datePublished = iso;
  return '<script type="application/ld+json">\n' + JSON.stringify(ld, null, 2) + '\n</script>';
}

function replaceOrWarn(html, re, replacement, label) {
  if (!re.test(html)) {
    console.warn('  [warn] pattern not found for ' + label);
    return html;
  }
  return html.replace(re, replacement);
}

let sitemapEntries = [];

for (const d of DATA) {
  const url = SITE + '/stories/' + d.id + '.html';
  const title = d.title + ' — מושב אחד';
  const desc = d.teaser;
  let html = src;

  html = replaceOrWarn(html, /<title>[^<]*<\/title>/, '<title>' + escHtml(title) + '</title>', 'title');
  html = replaceOrWarn(html, /<meta name="description" content="[^"]*">/, '<meta name="description" content="' + escHtml(desc) + '">', 'meta description');
  html = replaceOrWarn(html, /<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="' + url + '">', 'canonical');
  html = replaceOrWarn(html, /<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + escHtml(title) + '">', 'og:title');
  html = replaceOrWarn(html, /<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + escHtml(desc) + '">', 'og:description');
  html = replaceOrWarn(html, /<meta property="og:url" content="[^"]*">/, '<meta property="og:url" content="' + url + '">', 'og:url');
  html = replaceOrWarn(html, /<meta property="og:type" content="[^"]*">/, '<meta property="og:type" content="article">', 'og:type');
  html = replaceOrWarn(html, /<meta name="twitter:title" content="[^"]*">/, '<meta name="twitter:title" content="' + escHtml(title) + '">', 'twitter:title');
  html = replaceOrWarn(html, /<meta name="twitter:description" content="[^"]*">/, '<meta name="twitter:description" content="' + escHtml(desc) + '">', 'twitter:description');

  // Base tag so every relative asset path (hero.css, support.js, videos-hero/…)
  // still resolves from site root even though this file lives in /stories/.
  html = replaceOrWarn(html, /<head>/, '<head>\n<base href="/">', 'head open (base tag)');

  // Extra per-story JSON-LD, right before </head>.
  html = replaceOrWarn(html, /<\/head>/, buildJsonLd(d) + '\n</head>', 'head close (json-ld)');

  // Readable no-JS fallback, right after <body>.
  html = replaceOrWarn(html, /<body>/, '<body>\n' + buildNoscript(d), 'body open (noscript)');

  const outPath = path.join(ROOT, 'stories', d.id + '.html');
  fs.writeFileSync(outPath, html, 'utf8');
  console.log('wrote', path.relative(ROOT, outPath));

  sitemapEntries.push({ loc: url, lastmod: toIsoDate(d.date) });
}

// ── sitemap.xml ──
const sitemapPath = path.join(ROOT, 'sitemap.xml');
let sitemap = fs.readFileSync(sitemapPath, 'utf8');
const urlsetClose = '</urlset>';
if (!sitemap.includes(urlsetClose)) throw new Error('sitemap.xml missing </urlset>');
const existingLocs = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]));
let added = 0;
let newEntries = '';
for (const e of sitemapEntries) {
  if (existingLocs.has(e.loc)) continue;
  newEntries += '  <url>\n    <loc>' + e.loc + '</loc>\n' +
    (e.lastmod ? '    <lastmod>' + e.lastmod + '</lastmod>\n' : '') +
    '  </url>\n';
  added++;
}
if (added) {
  sitemap = sitemap.replace(urlsetClose, newEntries + urlsetClose);
  fs.writeFileSync(sitemapPath, sitemap, 'utf8');
  console.log('sitemap.xml: added', added, 'new url(s)');
} else {
  console.log('sitemap.xml: all story urls already present');
}

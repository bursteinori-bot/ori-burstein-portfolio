// Story reading pages ("the form tells the story"): stories/<id>.html, built by _tools/build.js.
// Each story's typography follows its structure: two voices, letters, two parts, a shot list.
'use strict';
const fs = require('fs');
const path = require('path');
const brush = require('./brush.js');
const { a11yGroup, siteNav, UI_CSS, subscribeForm } = require('./ui.js');
const FX = fs.readFileSync(path.join(__dirname, 'fx.js'), 'utf8');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function mark(seed, cls, id) {
  const br = brush(seed);
  return `<svg class="${cls}" viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true"><mask id="${id}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="340" height="100"><path class="draw" pathLength="1" d="${br.center}"/></mask><path class="ink" mask="url(#${id})" d="${br.d}"/></svg>`;
}
const ARROW_IN = '<svg class="arr in" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.2 12.1c5-.2 10-.1 15 0M13.6 6.3c2 1.9 3.9 3.8 5.7 5.8-1.9 2-3.8 3.9-5.8 5.8"/></svg>';
const ARROW = '<svg class="arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 18.2 18 5.8M8.6 5.6c3.2.3 6.3.2 9.5.1.2 3.1.1 6.3-.1 9.4"/></svg>';

const CSS = `
:root{--paper:#121212;--ink:#F2EDE1;--muted:#9A9488;--red:#E2472C;--rule:rgba(242,237,225,.14);
  --L:min(8.4vw,14vh);--M:clamp(1.125rem,1rem + .38vw,1.3125rem);--S:.9375rem;--pad:clamp(16px,3.6vw,64px);--ease:cubic-bezier(.2,.8,.2,1);--spring:linear(0,.009,.035 2.1%,.141 4.4%,.281 6.7%,.723 12.9%,.938 16.7%,1.017 19.4%,1.077 22.4%,1.121 26%,1.149 30.3%,1.159 34.6%,1.154 38%,1.129 42.4%,1.051 52.5%,1.017 58.2%,.991 65.6%,.977 74.4%,.975 79.8%,.98 87.5%,1)}
*{box-sizing:border-box;margin:0;padding:0}
html{background:var(--paper);color-scheme:dark;-webkit-text-size-adjust:100%}
body{font-family:'IBM Plex Sans','IBM Plex Sans Hebrew',system-ui,sans-serif;color:var(--ink);font-size:var(--S);line-height:1.5;
  min-height:100svh;display:flex;flex-direction:column;padding:calc(var(--pad)*.7) var(--pad);max-width:1680px;margin:0 auto;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}
::selection{background:var(--red);color:var(--ink)}
canvas.ink-bg{position:fixed;inset:0;width:100vw;height:100lvh;z-index:0;pointer-events:none;opacity:0;transition:opacity 1.8s}
.has-ink canvas.ink-bg{opacity:.55}
body>header,body>main,body>footer{position:relative;z-index:1}
.skip{position:fixed;inset-inline-start:12px;top:-80px;z-index:20;background:var(--ink);color:var(--paper);padding:10px 16px;font-weight:700}
.skip:focus{top:12px}
.top{display:flex;justify-content:space-between;align-items:baseline;gap:16px;font-weight:500;view-transition-name:top}
/* the header follows the reader: it hides while you read down and comes back when you scroll up */
.top{position:sticky;top:0;z-index:6;padding-block:18px;margin-block:-18px;transition:transform .4s var(--ease),background-color .3s,box-shadow .3s}
.top.stuck{background-color:rgba(18,18,18,.86);box-shadow:0 0 0 100vmax rgba(18,18,18,.86),0 1px 0 100vmax var(--rule);clip-path:inset(0 -100vmax -1px);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
.top.away{transform:translateY(-110%)}
@media (prefers-reduced-motion:reduce){.top{transition:none}}
html.hc .top.stuck{background-color:#121212;box-shadow:0 0 0 100vmax #121212,0 1px 0 100vmax var(--ink)}
.top .back{display:inline-flex;gap:8px;align-items:center}
.top .back .arr{width:16px;height:16px;transform:scaleX(-1) rotate(-45deg)}
.top a:hover{color:var(--red-text)}
a:focus-visible,button:focus-visible{outline:2px solid var(--ink);outline-offset:4px}
.arr path{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.ink{fill:var(--red)}
.draw{fill:none;stroke:#fff;stroke-width:46;stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:0}
/* reading progress: a marker line across the top that grows as you read */
.progress{position:fixed;top:0;inset-inline:0;height:7px;z-index:7;pointer-events:none;transform-origin:right center;transform:scaleX(0)}
.progress svg{width:100%;height:100%;display:block;overflow:visible}
@supports (animation-timeline:scroll()){.progress{animation:grow linear both;animation-timeline:scroll(root)}}
@keyframes grow{to{transform:scaleX(1)}}
.head{margin-top:clamp(48px,11vh,130px)}
h1{font-size:var(--L);font-weight:700;line-height:1.02;letter-spacing:0;position:relative;width:fit-content;max-width:100%;text-wrap:balance;}
h1 .ul{position:absolute;inset-inline-start:-2%;width:104%;bottom:-.1em;height:.16em;overflow:visible;transform:scaleX(-1)}
.meta{color:var(--muted);margin-top:clamp(16px,2.4vh,26px);display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center}
.meta .sep{opacity:.5;margin:0 .4em}
.note{color:var(--muted);margin-top:8px}
.tools{display:flex;gap:6px;align-items:center;margin-inline-start:auto}
.tools button{font:inherit;color:var(--muted);background:none;border:1px solid var(--rule);min-width:44px;height:44px;padding:0 10px;cursor:pointer;border-radius:2px}
.tools button:hover{color:var(--ink);border-color:var(--ink)}
.text{font-size:var(--M);line-height:1.9;margin-top:clamp(40px,7vh,80px);text-wrap:pretty;hanging-punctuation:first last}
.text p{margin-bottom:1.15em}
.text h2{font-size:var(--S);font-weight:700;color:var(--red-text);margin:2.4em 0 1em}
.sig{color:var(--muted)}
.end{margin-top:clamp(56px,10vh,120px);border-top:1px solid var(--ink)}
.end .glabel{color:var(--muted);padding:10px 0 4px}
.next{display:grid;grid-template-columns:1fr 24px;align-items:center;gap:16px;padding:18px 0;border-bottom:1px solid var(--rule)}
.next .t{font-size:var(--M);font-weight:500;position:relative;justify-self:start}
.next .d{grid-column:1;color:var(--muted)}
.next .arr{grid-column:2;grid-row:1 / 3;width:22px;height:22px;transform:scaleX(-1)}
.next .ul{position:absolute;inset-inline-start:-3%;width:106%;bottom:-.3em;height:.34em;overflow:visible;transform:scaleX(-1)}
.next .ul .draw{stroke-dashoffset:1;transition:stroke-dashoffset .45s var(--ease)}
.next:hover .ul .draw,.next:focus-visible .ul .draw{stroke-dashoffset:0}
.next:hover .arr{color:var(--red-text)}
.next .arr{transition:transform .45s var(--spring),color .2s}
@media (hover:hover){.next:hover .arr{transform:scaleX(-1) translateX(5px)}[dir=ltr] .next:hover .arr{transform:translateX(5px)}}
.bio{max-width:34em;margin:clamp(48px,8vh,88px) 0 0;padding-top:18px;border-top:1px solid var(--rule);color:var(--muted);line-height:1.6}
.bio .who{color:var(--ink);font-weight:500;border-bottom:1px solid var(--red)}
.bio .who:hover{color:var(--red-text)}
.bio .acts{display:flex;flex-wrap:wrap;gap:4px 28px;margin-top:14px}
.share{font:inherit;font-size:var(--S);color:var(--ink);background:none;border:0;border-bottom:1px solid var(--red);padding:6px 0;min-height:44px;cursor:pointer;transition:color .2s}
.share:hover{color:var(--red-text)}
.share:focus-visible{outline:2px solid var(--ink);outline-offset:4px}
.share.done{color:var(--red-text)}
footer{display:flex;justify-content:space-between;gap:16px;color:var(--muted);padding-top:40px;margin-top:auto}
.motion{font:inherit;color:inherit;background:none;border:0;border-bottom:1px solid var(--rule);cursor:pointer}
@media (max-width:900px){h1{font-size:13vw}.head{margin-top:9vh}}
@keyframes fade{from{opacity:0;transform:translateY(12px)}}
@keyframes draw{from{stroke-dashoffset:1}}
@media (prefers-reduced-motion:no-preference){
  .head{animation:fade .8s var(--ease) both}
  h1 .ul .draw{animation:draw .7s cubic-bezier(.55,.1,.35,1) .5s both}
  .text{animation:fade .8s var(--ease) .25s both}
  @view-transition{navigation:auto}
}
html.still *{animation:none!important;transition:none!important}
@media (prefers-contrast:more){:root{--muted:#CFC9BC}canvas.ink-bg{display:none}}
@media print{canvas,.progress,.tools,.skip,.motion,.end{display:none!important}html,body{background:#fff;color:#000}.text{font-size:12pt}}`;

// ── B: the form tells the story ──
const CSS_SHAPES = `
main{width:100%;max-width:1180px;margin-inline:auto}
.text{max-width:none}
/* two voices: him at the start edge, her offset toward the end edge, they meet at the end */
.voices p{max-width:30em;position:relative}
.voices .her{margin-inline-start:auto}
.voices .who{position:absolute;top:.15em;font-size:var(--S);color:var(--red-text);font-weight:500;white-space:nowrap}
.voices .him .who{inset-inline-start:calc(-1 * clamp(48px,6vw,90px))}
.voices .her .who{inset-inline-end:calc(-1 * clamp(48px,6vw,90px))}
.voices .both{margin-inline:auto;max-width:34em;text-align:center}
.voices .meet{display:block;width:min(420px,70%);height:22px;margin:2.6em auto 2em;overflow:visible}
@media (max-width:900px){.voices p{max-width:none}.voices .her{margin-inline-start:12%}.voices .who{position:static;display:block;margin-bottom:.2em}.voices .both{text-align:start}}
/* letters: three documents */
.letters{display:grid;gap:clamp(40px,7vh,88px)}
.letter{position:relative;max-width:36em;padding:clamp(22px,3vw,40px) 0;border-top:1px solid var(--ink)}
.letter:nth-child(2){margin-inline-start:clamp(0px,8vw,140px)}
.letter:nth-child(3){margin-inline-start:clamp(0px,16vw,280px)}
.letter .date{font-size:var(--S);color:var(--muted)}
.letter .subj{font-weight:700;margin:.4em 0 1.1em}
.letter .to{color:var(--muted);margin-bottom:.1em}
.letter .to+p:not(.to){margin-top:1.1em}
.letter .sigs{margin-top:1.2em;text-align:end;color:var(--muted)}
.stamp{position:absolute;inset-inline-end:0;top:-18px;transform:rotate(-8deg);border:2px solid var(--red);color:var(--red-text);font-size:var(--S);font-weight:700;padding:2px 10px;border-radius:3px;opacity:1;filter:url(#rough)}
.letter:nth-child(2) .stamp{transform:rotate(5deg)}
/* two parts: second voice shifts across the page */
.parts .part{max-width:32em}
.parts .part+.part{margin-inline-start:auto;margin-top:2em}
.parts .num{display:block;font-size:var(--L);font-weight:700;line-height:1;color:var(--red-text);opacity:.9;margin-bottom:.15em}
.parts h2{margin-top:0}
@media (max-width:900px){.letter:nth-child(n){margin-inline-start:0}.parts .part+.part{margin-inline-start:0}}
/* storyboard: a shot list */
.lead{max-width:34em}
.credit{color:var(--muted);font-size:var(--S);margin-top:.6em}
.shots{display:grid;gap:clamp(56px,10vh,120px);margin-top:clamp(40px,7vh,80px)}
.shot{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:clamp(20px,3.4vw,56px);align-items:center}
.shot:nth-child(even) figure{order:2}
.shot figure{position:relative}
.shot img{display:block;width:100%;height:auto;aspect-ratio:3 / 2;object-fit:cover;background:#1b1a18}
.shot figure::after{content:'';position:absolute;inset:0;box-shadow:inset 0 0 0 1px rgba(242,237,225,.12);pointer-events:none}
.shot .num{display:block;font-size:var(--L);font-weight:700;line-height:.9;color:var(--red-text)}
.shot .angle{display:block;font-size:var(--S);color:var(--muted);letter-spacing:.12em;text-transform:uppercase;margin:.9em 0 .3em}
.shot h2{font-size:calc(var(--M) * 1.15);color:var(--ink);margin:0 0 .5em}
.shot p{margin:0}
@media (max-width:900px){.shot{grid-template-columns:1fr}.shot:nth-child(even) figure{order:0}}
/* each story moves the way it is built */
html.reveal .voices .him.rv{transform:translateX(32px)}
html.reveal .voices .her.rv{transform:translateX(-32px)}
html.reveal .voices .rv.in{transform:none}
html.reveal .meet.rv{opacity:1;transform:none;clip-path:inset(0 0 0 100%);transition:clip-path 1.2s cubic-bezier(.7,0,.2,1)}
html.reveal .meet.rv.in{clip-path:inset(0)}
html.reveal .letter.rv{transform:translateY(36px) rotate(-1.4deg);transform-origin:right top}
html.reveal .letter.rv.in{transform:none}
html.reveal .letter.rv .stamp{opacity:0;transform:scale(1.9) rotate(-24deg);transition:transform .55s var(--spring) .55s,opacity .15s linear .55s}
html.reveal .letter.rv.in .stamp{opacity:1;transform:rotate(-8deg)}
html.reveal .letter.rv.in:nth-child(2) .stamp{transform:rotate(5deg)}
html.reveal .shot.rv{opacity:1;transform:none}
html.reveal .shot.rv figure{clip-path:inset(0 0 0 100%);transition:clip-path 1.25s cubic-bezier(.7,0,.2,1)}
html.reveal .shot.rv.in figure{clip-path:inset(0)}
html.reveal .shot.rv>div{opacity:0;transform:translateY(16px);transition:opacity .8s var(--ease) .35s,transform .9s var(--ease) .35s}
html.reveal .shot.rv.in>div{opacity:1;transform:none}`;

// A short note about the writer under every story: who wrote it, and a link to the About page.
const EMAIL = 'bursteinori@gmail.com';
function bio(he, d, url) {
  const share = he
    ? `<button class="share" type="button" data-share="${url}" data-title="${esc(d.title)} - אורי בורשטיין" data-done="הקישור הועתק" data-story="${d.id}">שיתוף הסיפור</button>`
    : `<button class="share" type="button" data-share="${url}" data-title="${esc(d.title)} - Ori Burstein" data-done="Link copied" data-story="${d.id}">Share this story</button>`;
  const write = he
    ? `<a class="share" href="mailto:${EMAIL}?subject=${encodeURIComponent('על "' + d.title + '"')}">כתבו לי מה חשבתם</a>`
    : `<a class="share" href="mailto:${EMAIL}?subject=${encodeURIComponent('About "' + d.title + '"')}">Tell me what you thought</a>`;
  return he
    ? `<aside class="bio" aria-label="על הכותב"><p><a class="who" href="/he/about.html">אורי בורשטיין</a> כותב סיפורים קצרים ותסריטים, ולומד תסריטאות בבית הספר לקולנוע ולטלוויזיה סם שפיגל. ביום הוא בונה מערכות שרצות לבד.</p><div class="acts">${write}${share}</div><span class="vh" role="status"></span></aside>`
    : `<aside class="bio" aria-label="About the writer"><p><a class="who" href="/about.html">Ori Burstein</a> writes short stories and screenplays and studies screenwriting at the Sam Spiegel Film &amp; Television School. By day he builds systems that run on their own.</p><div class="acts">${write}${share}</div><span class="vh" role="status"></span></aside>`;
}
const T = {
  he: { scene: 'סצנה', all: 'כל הסיפורים', next: 'הסיפור הבא', cont: 'המשך קריאה', skip: 'דילוג לטקסט', size: 'גודל טקסט', smaller: 'הקטנת טקסט', bigger: 'הגדלת טקסט', A: 'א',
    name: 'אורי בורשטיין', who: ['הוא', 'היא'], stamps: ['נתקבל', 'נתקבל · דחוף', 'טופל'], parts: ['א׳', 'ב׳'], shot: 'שוט', other: 'English', otherLang: 'en', locale: 'he_IL' },
  en: { scene: 'Scene', all: 'All stories', next: 'Next story', cont: 'Keep reading', skip: 'Skip to text', size: 'Text size', smaller: 'Smaller text', bigger: 'Larger text', A: 'A',
    name: 'Ori Burstein', who: ['him', 'her'], stamps: ['RECEIVED', 'RECEIVED · URGENT', 'DEALT WITH'], parts: ['I', 'II'], shot: 'Shot', other: 'עברית', otherLang: 'he', locale: 'en_US' },
};

function head(d, seed, t) {
  const meta = [d.cat, d.genre, d.date, d.read].filter(Boolean).map(esc).join('<span class="sep" aria-hidden="true">·</span>');
  const no = String((d.no || 0)).padStart(2, '0');
  const slug = d.scene ? `<p class="slug"><span class="no" aria-hidden="true">${t.scene} ${no}</span><span>${esc(d.scene)}</span></p>` : '';
  return `<section class="head">${slug}<h1 style="view-transition-name:s-${d.id}">${esc(d.title)}${mark(seed, 'ul', 'tu')}</h1>
  <div class="meta"><span>${meta}</span><span class="tools" role="group" aria-label="${t.size}"><button type="button" data-size="-1">${t.A}−<span class="vh"> ${t.smaller}</span></button><button type="button" data-size="1">${t.A}+<span class="vh"> ${t.bigger}</span></button></span></div>
  ${d.note ? `<p class="note">${esc(d.note)}</p>` : ''}</section>`;
}
function plain(body) {
  return body.map((p) => p.startsWith('#') ? `<h2>${esc(p.slice(1))}</h2>`
    : p.startsWith('~') ? `<p class="sig">${esc(p.slice(1))}</p>`
    : p.startsWith('§') ? `<h2>${esc(p.slice(1))}</h2>` : `<p class="rv">${esc(p)}</p>`).join('\n');
}
function shaped(d, t) {
  if (d.id === 'hashmaim') {
    const out = [];
    d.body.forEach((p, i) => {
      if (i === 10) out.push(`<svg class="meet rv" viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true"><path class="ink" d="${brush(41).d}"/></svg>`);
      if (i < 10) out.push(`<p class="rv ${i % 2 ? 'her' : 'him'}"><span class="who" aria-hidden="true">${t.who[i % 2]}</span>${esc(p)}</p>`);
      else out.push(`<p class="rv both">${esc(p)}</p>`);
    });
    return `<div class="voices">${out.join('\n')}</div>`;
  }
  if (d.id === 'hitkatvut') {
    const letters = []; let cur = null;
    d.body.forEach((p) => { if (p.startsWith('§')) { cur = { head: p.slice(1), lines: [], sig: [] }; letters.push(cur); } else if (p.startsWith('~')) cur.sig.push(p.slice(1)); else cur.lines.push(p); });
    return `<div class="letters">${letters.map((l, i) => {
      const [date, subj] = l.head.split('|').map((s) => s.trim());
      const to = l.lines.length > 2 && l.lines[0].length < 22 ? l.lines.splice(0, 2) : [];
      return `<article class="letter rv"><span class="stamp" aria-hidden="true">${t.stamps[i] || t.stamps[0]}</span><p class="date">${esc(date)}</p><p class="subj">${esc(subj || '')}</p>` +
        to.map((x) => `<p class="to">${esc(x)}</p>`).join('') + l.lines.map((x) => `<p>${esc(x)}</p>`).join('') +
        `<div class="sigs">${l.sig.map((x) => `<p>${esc(x)}</p>`).join('')}</div></article>`;
    }).join('\n')}</div>`;
  }
  if (d.id === 'olamot') {
    const parts = []; let cur = null;
    d.body.forEach((p) => { if (p.startsWith('#')) { cur = { h: p.slice(1), ps: [] }; parts.push(cur); } else cur.ps.push(p); });
    return `<div class="parts">${parts.map((pt, i) => `<section class="part rv"><span class="num" aria-hidden="true">${t.parts[i]}</span><h2>${esc(pt.h)}</h2>${pt.ps.map((p) => `<p>${esc(p)}</p>`).join('')}</section>`).join('')}</div>`;
  }
  if (d.shots) {
    const src = (i, w, ext) => `/stories/${d.id}/shot${i + 1}-${w}.${ext}`;
    return `<p class="lead">${esc(d.teaser)}</p>${d.credit ? `<p class="credit">${esc(d.credit)}</p>` : ''}<div class="shots">${d.shots.map((sh, i) => `<section class="shot rv"><figure><picture><source type="image/avif" srcset="${src(i, 700, 'avif')} 700w, ${src(i, 1400, 'avif')} 1400w" sizes="(max-width: 900px) 100vw, 58vw"><source type="image/webp" srcset="${src(i, 700, 'webp')} 700w, ${src(i, 1400, 'webp')} 1400w" sizes="(max-width: 900px) 100vw, 58vw"><img src="/stories/${d.id}/shot${i + 1}.jpg" width="1400" height="933" alt="${t.shot} ${i + 1}, ${esc(sh.title)}: ${esc(sh.text)}" ${i ? 'loading="lazy" ' : 'fetchpriority="high" '}decoding="async"></picture></figure><div><span class="num" aria-hidden="true">${i + 1}</span><span class="angle" lang="en" dir="ltr">${esc(sh.angle)}</span><h2>${esc(sh.title)}</h2><p>${esc(sh.text)}</p></div></section>`).join('\n')}</div>`;
  }
  return plain(d.body || []);
}

// lang: 'he' (stories/<id>.html) or 'en' (en/stories/<id>.html). alt: the same story's page in the other language, if any.
function storyPage(d, i, all, { SITE, OG_IMAGE, ICONS, FONTS, lang = 'he', alt = null }) {
  const t = T[lang], he = lang === 'he';
  d.no = i + 1;
  const next = all[(i + 1) % all.length];
  const base = he ? '/stories/' : '/en/stories/';
  const url = `${SITE}${base}${d.id}.html`;
  const image = `${SITE}/stories/og/${d.id}${he ? '' : '-en'}.png`;
  const ld = { '@context': 'https://schema.org', '@type': d.shots ? 'CreativeWork' : 'ShortStory', name: d.title, headline: d.title, description: d.teaser, inLanguage: lang, url,
    author: { '@type': 'Person', '@id': SITE + '/#ori', name: 'Ori Burstein', alternateName: 'אורי בורשטיין', url: SITE + '/' } };
  if (d.iso) ld.datePublished = d.iso;
  if (!he) ld.translationOfWork = { '@id': `${SITE}/stories/${d.id}.html` };
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Ori Burstein', item: SITE + '/' },
    { '@type': 'ListItem', position: 2, name: he ? 'סיפורים קצרים' : 'Short stories', item: SITE + base },
    { '@type': 'ListItem', position: 3, name: d.title, item: url }] };
  const heUrl = `${SITE}/stories/${d.id}.html`, enUrl = `${SITE}/en/stories/${d.id}.html`;
  const alternates = alt ? `<link rel="alternate" hreflang="he" href="${heUrl}"><link rel="alternate" hreflang="en" href="${enUrl}"><link rel="alternate" hreflang="x-default" href="${heUrl}">` : '';
  const langLink = alt ? `<a class="lang" href="${he ? '/en/stories/' : '/stories/'}${d.id}.html" lang="${t.otherLang}" hreflang="${t.otherLang}">${t.other}</a>` : '';
  return `<!DOCTYPE html>
<html lang="${lang}" dir="${he ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(d.title)} - ${t.name}</title>
<meta name="description" content="${esc(d.teaser)}">
<link rel="canonical" href="${url}">
${alternates}
<meta name="theme-color" content="#121212"><meta name="color-scheme" content="dark"><meta name="author" content="Ori Burstein">
<meta property="og:site_name" content="Ori Burstein"><meta property="og:type" content="article"><meta property="og:locale" content="${t.locale}">
<meta property="og:title" content="${esc(d.title)} - ${t.name}"><meta property="og:description" content="${esc(d.teaser)} ${he ? 'סיפור קצר מאת אורי בורשטיין, תסריטאי וסטודנט לתסריטאות בסם שפיגל.' : 'A short story by Ori Burstein, translated from the Hebrew.'}">
<meta property="og:url" content="${url}"><meta property="og:image" content="${image}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(d.title)} - ${t.name}"><meta name="twitter:image" content="${image}"><meta name="twitter:card" content="summary_large_image">
${ICONS}
${he ? '<link rel="alternate" type="application/rss+xml" title="סיפורים קצרים - אורי בורשטיין" href="/stories/feed.xml">' : '<link rel="alternate" type="application/rss+xml" title="Short stories - Ori Burstein" href="/en/stories/feed.xml">'}
${FONTS}
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<script type="application/ld+json">${JSON.stringify(crumbs)}</script>
<style>${CSS}${UI_CSS}${CSS_SHAPES}${LTR_CSS}</style></head><body data-story="${d.id}" data-lang="${lang}">
<a class="skip" href="#text">${t.skip}</a>
<canvas class="ink-bg" aria-hidden="true"></canvas>
<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><filter id="rough"><feTurbulence type="fractalNoise" baseFrequency="0.035 0.5" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.5"/></filter></svg>
<div class="progress" aria-hidden="true"><svg viewBox="0 0 300 60" preserveAspectRatio="none"><path class="ink" d="${brush(13).d}"/></svg></div>
<header class="top"><a href="/">${t.name}</a>${langLink}<a class="back" href="${base}">${t.all} ${ARROW}</a></header>
<main>
${head(d, 7 + i, t)}
<article class="text" id="text">
${shaped(d, t)}
</article>
${bio(he, d, url)}
${subscribeForm(lang)}
<nav class="end" aria-label="${t.cont}"><div class="glabel">${t.next}</div>
<a class="next" href="${next.id}.html"><span class="t" style="view-transition-name:s-${next.id}">${esc(next.title)}${mark(59 + i, 'ul', 'nu')}</span><span class="d">${esc([next.genre, next.read].filter(Boolean).join(' · '))}</span>${ARROW_IN}</a></nav>
</main>
<footer>${siteNav(lang, he ? 'stories' : 'en-stories')}${a11yGroup(lang)}<span>© ${new Date().getFullYear()}</span></footer>
<script>${FX}</script>
<script data-goatcounter="https://oriburstein.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>
</body></html>`;
}

// Left-to-right overrides for the English pages (the shapes were drawn for Hebrew first).
const LTR_CSS = `
.top .lang{color:var(--muted);border-bottom:1px solid var(--rule)}.top .lang:hover{color:var(--ink)}
[dir=ltr] h1 .ul,[dir=ltr] .next .ul{transform:none}
[dir=ltr] .progress{transform-origin:left center}
[dir=ltr] .top .back .arr{transform:rotate(-90deg)}
[dir=ltr] .next .arr{transform:none}
[dir=ltr] html.reveal .voices .him.rv,html[dir=ltr].reveal .voices .him.rv{transform:translateX(-32px)}
html[dir=ltr].reveal .voices .her.rv{transform:translateX(32px)}
html[dir=ltr].reveal .voices .rv.in{transform:none}
html[dir=ltr].reveal .meet.rv,html[dir=ltr].reveal .shot.rv figure{clip-path:inset(0 100% 0 0)}
html[dir=ltr].reveal .meet.rv.in,html[dir=ltr].reveal .shot.rv.in figure{clip-path:inset(0)}
html[dir=ltr].reveal .letter.rv{transform-origin:left top}
html[dir=ltr].reveal .letter.rv.in{transform:none}`;

module.exports = { storyPage };

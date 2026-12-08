// Shared bits of markup and CSS for every page: the display-options group and the reveal-on-scroll styles.
'use strict';

// Display options (WCAG 2.2.2 pause, 1.4.4 resize text, contrast). fx.js wires them up and remembers them.
function a11yGroup(lang) {
  const he = lang === 'he';
  const t = he
    ? { group: 'אפשרויות תצוגה', motion: 'תנועה', on: 'פועלת', off: 'כבויה', contrast: 'ניגודיות', cOn: 'גבוהה', cOff: 'רגילה', smaller: 'הקטנת טקסט', bigger: 'הגדלת טקסט', a11y: 'הצהרת נגישות' }
    : { group: 'Display options', motion: 'Motion', on: 'on', off: 'off', contrast: 'Contrast', cOn: 'high', cOff: 'normal', smaller: 'Smaller text', bigger: 'Larger text', a11y: 'Accessibility' };
  return `<div class="a11y" role="group" aria-label="${t.group}">` +
    `<button class="motion" type="button" aria-pressed="true" data-on="${t.on}" data-off="${t.off}">${t.motion}: <span class="state">${t.on}</span></button>` +
    `<button class="contrast" type="button" aria-pressed="false" data-on="${t.cOn}" data-off="${t.cOff}">${t.contrast}: <span class="state">${t.cOff}</span></button>` +
    `<span class="size"><button type="button" data-size="-1">${he ? 'א−' : 'A−'}<span class="vh"> ${t.smaller}</span></button><button type="button" data-size="1">${he ? 'א+' : 'A+'}<span class="vh"> ${t.bigger}</span></button></span>` +
    `<a href="/accessibility.html"${he ? '' : ' lang="he" hreflang="he"'}>${he ? t.a11y : 'נגישות · Accessibility'}</a></div>`;
}

// Site navigation in every footer: the internal links search engines use to understand (and show) the site's main pages.
function siteNav(lang, current) {
  const he = lang === 'he';
  const items = [
    ['/', he ? 'ראשי' : 'Home', 'home', ''],
    ['/stories/', 'סיפורים קצרים', 'stories', 'he'],
    ['/en/stories/', 'Stories in English', 'en-stories', 'en'],
    [he ? '/he/work.html' : '/work.html', he ? 'עבודות' : 'Work', 'work', ''],
    [he ? '/he/about.html' : '/about.html', he ? 'אודות' : 'About', 'about', ''],
  ];
  return `<nav class="sitenav" aria-label="${he ? 'ניווט באתר' : 'Site'}">` + items.map(([href, label, key, l]) =>
    `<a href="${href}"${l && l !== lang ? ` lang="${l}" hreflang="${l}"` : ''}${key === current ? ' aria-current="page"' : ''}>${label}</a>`).join('') + `</nav>`;
}

const UI_CSS = `
.sitenav{display:flex;flex-wrap:wrap;gap:6px 18px}
.sitenav a{border-bottom:1px solid var(--rule);padding:6px 0}
.sitenav a:hover{color:var(--ink)}
.sitenav a[aria-current]{color:var(--ink);border-color:var(--red)}
.sitenav a:focus-visible{outline:2px solid var(--ink);outline-offset:4px}
:root{--red-text:#F05F42}
.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
html{font-size:calc(100% * var(--scale,1))}
footer{flex-wrap:wrap;row-gap:14px}
.a11y{display:flex;flex-wrap:wrap;align-items:center;gap:6px 18px}
.a11y button{font:inherit;color:inherit;background:none;border:0;border-bottom:1px solid var(--rule);cursor:pointer;padding:6px 0;min-height:44px}
.a11y .size{display:inline-flex;gap:4px}
.a11y .size button{min-width:44px;border:1px solid var(--rule);border-radius:2px;padding:0 8px}
.a11y button:hover,.a11y a:hover{color:var(--ink)}
.a11y a{border-bottom:1px solid var(--rule);padding:6px 0}
.a11y button:focus-visible,.a11y a:focus-visible{outline:2px solid var(--ink);outline-offset:4px}
::selection{background:#9E2F1B;color:#F2EDE1}
/* finish: no sideways drift on phones, a dark scrollbar, no grey tap flash, smooth in-page jumps, balanced headings, no orphans */
html{overflow-x:clip;scrollbar-color:#3B3833 #121212;-webkit-tap-highlight-color:transparent}
@media (prefers-reduced-motion:no-preference){html{scroll-behavior:smooth}}
/* iPhone notch and home bar: keep text clear of them in landscape (viewport-fit=cover) */
@supports (padding:max(0px)){body{padding-left:max(var(--pad),env(safe-area-inset-left));padding-right:max(var(--pad),env(safe-area-inset-right));padding-bottom:max(calc(var(--pad) * .7),env(safe-area-inset-bottom))}}
h1,h2,h3,.lbl{text-wrap:balance}
p,li,.desc,.teaser,.status{text-wrap:pretty}
@media (hover:none){.row,.next{transition:background-color .15s}.row:active,.next:active{background-color:rgba(242,237,225,.05)}}
html.hc{--muted:#CFC9BC;--rule:rgba(242,237,225,.5)}
html.hc canvas.ink-bg,html.hc .lens{display:none!important}
html.hc a:not(.row):not(.next):not(.skip){text-decoration:underline;text-underline-offset:.2em}
/* reveal on scroll: only hidden once fx.js has said it will reveal them */
html.reveal .rv{opacity:0;transform:translateY(18px);transition:opacity .9s var(--ease),transform 1s var(--ease)}
html.reveal .rv.in{opacity:1;transform:none}
/* ── cinema layer ── */
/* shutter: the page blinks shut and open between pages (named titles still morph) */
@media (prefers-reduced-motion:no-preference){
  ::view-transition-old(root){animation:shut-out .3s cubic-bezier(.7,0,.3,1) both}
  ::view-transition-new(root){animation:shut-in .45s cubic-bezier(.2,.8,.2,1) .1s both}
}
@keyframes shut-out{to{clip-path:inset(50% 0 50% 0)}}
@keyframes shut-in{from{clip-path:inset(50% 0 50% 0)}}
/* scene heading (story pages) */
.slug{display:flex;gap:14px;align-items:baseline;flex-wrap:wrap;color:var(--muted);font-weight:500;margin-bottom:clamp(14px,2.4vh,24px)}
.slug .no{color:var(--red-text);font-variant-numeric:tabular-nums;letter-spacing:.06em}`;

module.exports = { a11yGroup, siteNav, UI_CSS };

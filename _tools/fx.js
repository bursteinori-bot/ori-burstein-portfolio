/* Page effects, inlined into every page by _tools/build.js.
   - "ink in water": a slow WebGL field behind the text (decorative, paused when hidden / motion off)
   - liquid-glass lens that follows the pointer and refracts the type (home only, data-lens)
   - phone: the row crossing the middle of the screen gets its hand-drawn underline
   - motion switch (WCAG 2.2.2) remembered per visitor; reduced-motion respected
   Everything here is an enhancement: with JS off the page is complete and static. */
(function () {
  'use strict';
  var doc = document.documentElement;
  var body = document.body;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  var stored = null;
  try { stored = localStorage.getItem('motion'); } catch (e) {}
  var motion = stored ? stored === 'on' : !reduce.matches;
  if (/[?&]still\b/.test(location.search)) { stored = 'off'; motion = false; } // for screenshots
  var listeners = [];
  function setMotion(on, save) {
    motion = on;
    doc.classList.toggle('still', !on);
    if (save) { try { localStorage.setItem('motion', on ? 'on' : 'off'); } catch (e) {} }
    var b = document.querySelector('.motion');
    if (b) { b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.querySelector('.state').textContent = on ? (b.dataset.on || 'on') : (b.dataset.off || 'off'); }
    listeners.forEach(function (fn) { fn(on); });
  }
  var btn = document.querySelector('.motion');
  if (btn) btn.addEventListener('click', function () { setMotion(!motion, true); });
  if (!stored && reduce.addEventListener) reduce.addEventListener('change', function (e) { setMotion(!e.matches, false); });
  setMotion(motion, false);

  /* ── contrast and text size, remembered ── */
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  var hc = load('contrast') === 'high';
  var cBtn = document.querySelector('.contrast');
  function setContrast(on) {
    hc = on; doc.classList.toggle('hc', on);
    if (cBtn) { cBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); cBtn.querySelector('.state').textContent = on ? cBtn.dataset.on : cBtn.dataset.off; }
  }
  if (cBtn) cBtn.addEventListener('click', function () { setContrast(!hc); save('contrast', hc ? 'high' : 'normal'); });
  setContrast(hc);
  var scale = parseFloat(load('textScale')) || 1;
  function setScale(v) { scale = Math.min(1.6, Math.max(0.85, Math.round(v * 100) / 100)); doc.style.setProperty('--scale', scale); }
  setScale(scale);
  document.querySelectorAll('[data-size]').forEach(function (b) {
    b.addEventListener('click', function () { setScale(scale + 0.1 * b.dataset.size); save('textScale', scale); });
  });

  /* ── reveal on scroll (story pages): only when motion is on ── */
  var rv = document.querySelectorAll('.rv');
  if (rv.length && 'IntersectionObserver' in window) {
    var showAll = function () { rv.forEach(function (el) { el.classList.add('in'); }); };
    if (motion) {
      // what is already on the first screen fades in by itself at once (no wait for the observer), so the text paints right away
      var vh = innerHeight * 0.92;
      rv.forEach(function (el) { if (el.getBoundingClientRect().top < vh) el.classList.add('in', 'in0'); });
      doc.classList.add('reveal');
      var ro = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); } });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
      rv.forEach(function (el) { if (!el.classList.contains('in')) ro.observe(el); });
    } else showAll();
    listeners.push(function (on) { if (!on) showAll(); });
  }

  /* ── ink in water ── */
  var canvas = document.querySelector('canvas.ink-bg');
  var gl = canvas && (canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false, powerPreference: 'low-power' }));
  var mouse = [0.62, 0.55], mouseT = [0.62, 0.55];
  if (gl) {
    var vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
    var fs = [
      'precision mediump float;uniform vec2 r;uniform float t;uniform vec2 m;',
      'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
      'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}',
      'float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}',
      'void main(){vec2 uv=gl_FragCoord.xy/r.y;float s=t*.022;',
      'vec2 d=uv-m*vec2(r.x/r.y,1.);float pull=exp(-dot(d,d)*7.)*.55;',
      'vec2 q=vec2(fbm(uv*1.3+s),fbm(uv*1.3-s+5.2));',
      'vec2 w=vec2(fbm(uv*1.3+2.2*q+vec2(1.7,9.2)+.13*s+pull),fbm(uv*1.3+2.2*q+vec2(8.3,2.8)-.11*s-pull));',
      'float f=fbm(uv*1.15+2.6*w);',
      'vec3 c=vec3(.071);',
      'c=mix(c,vec3(.135,.125,.115),smoothstep(.42,.98,f)*.85);',
      'c=mix(c,vec3(.886,.278,.173),smoothstep(.62,.95,f*length(w))*.085);',
      'c+=(h(gl_FragCoord.xy+fract(t*.37))-.5)*.022;',
      'gl_FragColor=vec4(c,1.);}'
    ].join('\n');
    function sh(type, src) { var o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; }
    var pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { gl = null; }
  }
  if (gl) {
    gl.useProgram(pr);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var uR = gl.getUniformLocation(pr, 'r'), uT = gl.getUniformLocation(pr, 't'), uM = gl.getUniformLocation(pr, 'm');
    var scale = 0.5, t0 = performance.now() - 40000 * Math.random(), last = 0, raf = 0, tFrozen = 18;
    function size() {
      var w = Math.ceil(innerWidth * scale), hgt = Math.ceil(innerHeight * scale);
      if (canvas.width !== w || canvas.height !== hgt) { canvas.width = w; canvas.height = hgt; gl.viewport(0, 0, w, hgt); }
      gl.uniform2f(uR, w, hgt);
    }
    function draw(t) {
      mouse[0] += (mouseT[0] - mouse[0]) * 0.04; mouse[1] += (mouseT[1] - mouse[1]) * 0.04;
      gl.uniform1f(uT, t); gl.uniform2f(uM, mouse[0], mouse[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function frame(now) {
      raf = 0;
      if (!motion || document.hidden) return;
      raf = requestAnimationFrame(frame);
      if (now - last < 33) return; // ~30fps is plenty for ink
      last = now; draw((now - t0) / 1000);
    }
    function start() { size(); if (motion && !raf) raf = requestAnimationFrame(frame); if (!motion) draw(tFrozen); }
    addEventListener('resize', function () { size(); if (!motion) draw(tFrozen); });
    document.addEventListener('visibilitychange', start);
    listeners.push(start);
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); doc.classList.remove('has-ink'); });
    canvas.addEventListener('webglcontextrestored', function () { location.reload(); });
    start();
    doc.classList.add('has-ink');
  }

  /* ── pointer ── */
  var px = innerWidth * 0.6, py = innerHeight * 0.45, seen = false;
  addEventListener('pointermove', function (e) {
    px = e.clientX; py = e.clientY; seen = true;
    mouseT[0] = e.clientX / innerWidth; mouseT[1] = 1 - e.clientY / innerHeight;
    doc.style.setProperty('--px', e.clientX + 'px'); doc.style.setProperty('--py', e.clientY + 'px');
  }, { passive: true });

  /* ── liquid-glass lens (home) ── */
  var lens = document.querySelector('.lens');
  if (lens && !fine.matches) { lens.remove(); lens = null; } // touch screens: no lens (cost, and no refraction on iOS)
  if (lens) {
    var S = 240, map = document.createElement('canvas'); map.width = map.height = S;
    var c2 = map.getContext('2d'), img = c2.createImageData(S, S);
    for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) {
      var nx = (x - S / 2) / (S / 2), ny = (y - S / 2) / (S / 2), rr = Math.sqrt(nx * nx + ny * ny), i = (y * S + x) * 4;
      // convex lens: pull samples toward the centre, strongest near the rim (squircle-ish falloff)
      var k = rr < 1 ? Math.pow(rr, 2.6) * (1 - Math.pow(rr, 14)) : 0;
      img.data[i] = 128 + nx * k * 127; img.data[i + 1] = 128 + ny * k * 127; img.data[i + 2] = 128; img.data[i + 3] = 255;
    }
    c2.putImageData(img, 0, 0);
    var fe = document.getElementById('lens-map');
    function fit() { var W = lens.offsetWidth; if (fe) { fe.setAttribute('width', W); fe.setAttribute('height', W); } }
    if (fe) { fe.setAttribute('href', map.toDataURL()); fit(); addEventListener('resize', fit); }
    if (/[?&]bg=ink\b/.test(location.search)) { lens.remove(); lens = null; }
    // Chromium is the only engine that refracts with an SVG backdrop filter; others get frosted glass.
  }
  if (lens) {
    if (window.chrome && CSS.supports('backdrop-filter', 'url(#a)')) doc.classList.add('refract');
    var lx = px, ly = py, home = document.querySelector('.scripts .clip'), hover = 1, hoverT = 1, born = performance.now();
    document.querySelectorAll('a, button').forEach(function (a) {
      a.addEventListener('pointerenter', function () { hoverT = 0.62; });
      a.addEventListener('pointerleave', function () { hoverT = 1; });
    });
    document.addEventListener('pointerleave', function () { seen = false; });
    function rest() { var b = home.getBoundingClientRect(); return [b.left + b.width * 0.52, b.top + b.height * 0.46]; }
    function tick(now) {
      requestAnimationFrame(tick);
      var target;
      if (fine.matches && seen) target = [px, py];
      else {
        var b = rest(), tt = (now - born) / 1000;
        target = motion ? [b[0] + Math.sin(tt * 0.35) * b[0] * 0.28, b[1] + Math.sin(tt * 0.5 + 1) * 18] : b;
      }
      var ease = motion ? 0.12 : 1;
      lx += (target[0] - lx) * ease; ly += (target[1] - ly) * ease; hover += (hoverT - hover) * (motion ? 0.15 : 1);
      lens.style.transform = 'translate3d(' + lx.toFixed(1) + 'px,' + ly.toFixed(1) + 'px,0) translate(-50%,-50%) scale(' + hover.toFixed(3) + ')';
    }
    requestAnimationFrame(tick);
    setTimeout(function () { lens.classList.add('on'); }, motion ? 2300 : 0);
  }

  /* ── phone: the row in the middle of the screen is "active" ── */
  if (!fine.matches && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { e.target.classList.toggle('active', e.isIntersecting); });
    }, { rootMargin: '-46% 0px -46% 0px' });
    document.querySelectorAll('.row').forEach(function (r) { io.observe(r); });
  }

  /* ── home entrance (decided by the head script before first paint) ── */
  var skipIntro = null;
  (function () {
    var isType = doc.classList.contains('intro-type');
    if (!isType) return;
    try { sessionStorage.setItem('introSeen', '1'); } catch (e) {}
    var timers = [], done = false;
    function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
    function caret() { var c = document.createElement('span'); c.className = 'caret'; c.setAttribute('aria-hidden', 'true'); return c; }
    var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    if (isType) {
      var letters = Array.prototype.slice.call(document.querySelectorAll('.hero h1 .t'));
      var c = caret(), t = 380;
      letters[0].parentNode.insertBefore(c, letters[0]);
      letters.forEach(function (el, i) {
        t += el.classList.contains('sp') ? 170 : 55 + rnd() * 75;
        if (i === 7) t += 260; // a breath before "scripts."
        later(function () { el.classList.add('on'); el.parentNode.insertBefore(c, el.nextSibling); }, t);
      });
      later(function () { c.classList.add('blink'); }, t + 120);
      later(function () { c.classList.add('gone'); }, t + 3300);
      skipIntro = function () {
        if (done) return; done = true; timers.forEach(clearTimeout);
        letters.forEach(function (el) { el.classList.add('on'); }); c.remove();
      };
    }
    ['keydown', 'pointerdown', 'wheel', 'touchstart'].forEach(function (ev) { addEventListener(ev, function () { if (skipIntro) skipIntro(); }, { once: true, passive: true }); });
    listeners.push(function (on) { if (!on && skipIntro) skipIntro(); });
  })();

  /* ── 3D object (rendered in Blender as frames): turns with the pointer on desktop, with scroll on phones ── */
  (function () {
    var box = document.querySelector('.obj3d');
    if (!box) return;
    var q = location.search.match(/[?&]obj=([a-z]+)/), name = q ? q[1] : box.dataset.name;
    if (!name || name === 'none') { box.remove(); return; }
    var cv = box.querySelector('canvas'), ctx = cv.getContext('2d'), frames = [], N = 0, pos = 0, off = 0, offT = 0, raf = 0, visible = true;
    var small = !fine.matches || innerWidth < 900;
    function size() { var r = box.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); draw(); }
    function draw() {
      if (!N) return;
      var i = ((Math.floor(pos + off) % N) + N) % N, im = frames[i];
      if (!im || !im.complete) { for (var k = 1; k < N && (!im || !im.complete); k++) im = frames[(i - k + N) % N]; }
      if (im && im.complete) { ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(im, 0, 0, cv.width, cv.height); }
    }
    function tick() {
      raf = 0;
      if (!motion || document.hidden || !visible) return;
      raf = requestAnimationFrame(tick);
      pos += 0.12;                                       // slow turn on its own
      if (small) offT = scrollY / 7; else offT = (px / innerWidth - 0.5) * N * 0.9;
      off += (offT - off) * 0.08;
      draw();
    }
    function start() { if (motion && !raf && N) raf = requestAnimationFrame(tick); else draw(); }
    function load() {
      fetch('/3d/' + name + '/frames.json').then(function (r) { return r.json(); }).then(function (meta) {
        N = small ? meta.m : meta.d;
        var dir = '/3d/' + name + (small ? '/m/' : '/d/');
        for (var i = 0; i < N; i++) { var im = new Image(); im.decoding = 'async'; im.src = dir + (i < 10 ? '0' : '') + i + '.webp'; frames.push(im); }
        frames[0].onload = function () { size(); box.classList.add('ready'); start(); };
      }).catch(function () { box.remove(); });
    }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; start(); }).observe(box);
    addEventListener('resize', size);
    document.addEventListener('visibilitychange', start);
    listeners.push(start);
    if (navigator.connection && navigator.connection.saveData) { box.remove(); return; }  // data saver: skip the frames
    var go = function () { if (window.requestIdleCallback) requestIdleCallback(load, { timeout: 1500 }); else setTimeout(load, 300); };
    if (document.readyState === 'complete') go(); else addEventListener('load', go);
  })();

  /* ── link clicks → GoatCounter events (which links people actually use) ── */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || !window.goatcounter || !window.goatcounter.count) return;
    var href = a.getAttribute('href') || '', label = (a.querySelector('.lbl') || a).textContent.trim().slice(0, 60);
    var kind = /^mailto:/.test(href) ? 'mail' : /^https?:/.test(href) && a.host !== location.host ? 'out' : '';
    if (kind) window.goatcounter.count({ path: kind + ':' + (kind === 'mail' ? 'email' : a.host), title: label, event: true });
  });

  /* ── copy the email address (desktops without a mail app get nothing from mailto) ── */
  document.querySelectorAll('button[data-copy]').forEach(function (b) {
    var cl = b.querySelector('.cl'), label = cl.textContent, status = b.parentNode.querySelector('[role=status]'), timer;
    b.addEventListener('click', function () {
      var text = b.getAttribute('data-copy'), done = function () {
        cl.textContent = b.getAttribute('data-done'); b.classList.add('done');
        if (status) status.textContent = b.getAttribute('data-done') + ': ' + text;
        clearTimeout(timer);
        timer = setTimeout(function () { cl.textContent = label; b.classList.remove('done'); if (status) status.textContent = ''; }, 2200);
        if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: 'copy:email', title: 'Copy email', event: true });
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
      function fallback() {
        var t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(t); t.select();
        try { document.execCommand('copy'); done(); } catch (e) {}
        t.remove();
      }
    });
  });

  /* ── share a story: the phone's share sheet, or copy the link on desktop ── */
  document.querySelectorAll('button[data-share]').forEach(function (b) {
    var label = b.textContent, status = b.parentNode.querySelector('[role=status]'), timer;
    b.addEventListener('click', function () {
      var url = b.getAttribute('data-share'), title = b.getAttribute('data-title');
      var count = function (how) { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: 'share:' + b.getAttribute('data-story') + ':' + how, title: title, event: true }); };
      var copied = function () {
        b.textContent = b.getAttribute('data-done'); b.classList.add('done'); if (status) status.textContent = b.getAttribute('data-done');
        clearTimeout(timer); timer = setTimeout(function () { b.textContent = label; b.classList.remove('done'); if (status) status.textContent = ''; }, 2400);
        count('copy');
      };
      if (navigator.share && matchMedia('(hover:none)').matches) { navigator.share({ title: title, url: url }).then(function () { count('sheet'); }, function () {}); return; }
      var fallback = function () {
        var t = document.createElement('textarea'); t.value = url; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(t); t.select();
        try { document.execCommand('copy'); copied(); } catch (e) {}
        t.remove();
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(copied, fallback); else fallback();
    });
  });

  /* ── remember which stories were read to the end, and mark them in the story lists ── */
  try {
    var story = document.body.getAttribute('data-story'), lang = document.body.getAttribute('data-lang') || 'he';
    var endEl = document.querySelector('.bio');
    if (story && endEl && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        if (es.some(function (e) { return e.isIntersecting; })) { localStorage.setItem('read:' + lang + ':' + story, '1'); io.disconnect(); }
      });
      io.observe(endEl);
    }
    var listLang = location.pathname.indexOf('/en/') === 0 ? 'en' : 'he';
    document.querySelectorAll('a.row[data-story]').forEach(function (a) {
      if (!localStorage.getItem('read:' + listLang + ':' + a.getAttribute('data-story'))) return;
      var d = a.querySelector('.desc'); if (!d) return;
      var m = document.createElement('span'); m.className = 'readmark'; m.textContent = listLang === 'en' ? 'Read' : 'נקרא';
      d.appendChild(m);
    });
  } catch (e) {}

  /* ── story header: hide while reading down, show again on the way up ── */
  (function () {
    var top = document.querySelector('body[data-story] .top');
    if (!top) return;
    var last = scrollY, ticking = false;
    var update = function () {
      ticking = false;
      var y = scrollY, dy = y - last;
      top.classList.toggle('stuck', y > 60);
      if (y < 120 || dy < -6) top.classList.remove('away');
      else if (dy > 6 && !top.contains(document.activeElement)) top.classList.add('away');
      if (Math.abs(dy) > 6) last = y;
    };
    addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    top.addEventListener('focusin', function () { top.classList.remove('away'); });
    update();
  })();

  /* ── switching a story between Hebrew and English keeps your place in the text ── */
  try {
    var sid = document.body.getAttribute('data-story'), txt = document.getElementById('text');
    if (sid && txt) {
      document.querySelectorAll('.top a[hreflang]').forEach(function (a) {
        a.addEventListener('click', function () {
          var r = (scrollY + innerHeight * 0.3 - txt.offsetTop) / txt.offsetHeight;
          if (r > 0.02 && r < 1) sessionStorage.setItem('pos:' + sid, r.toFixed(4));
        });
      });
      var saved = parseFloat(sessionStorage.getItem('pos:' + sid));
      if (saved) {
        sessionStorage.removeItem('pos:' + sid);
        var jump = function () { scrollTo({ top: Math.max(0, txt.offsetTop + saved * txt.offsetHeight - innerHeight * 0.3), behavior: 'instant' }); };
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(jump); else jump();
      }
    }
  } catch (e) {}

  /* ── "new stories by email": submit to Buttondown in place, show the confirm-your-inbox note ── */
  document.querySelectorAll('form[data-subscribe]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      if (!window.fetch || !window.FormData) return;  // no JS help: the form opens Buttondown in a new tab
      e.preventDefault();
      var btn = form.querySelector('button'), note = form.querySelector('.sub-note');
      btn.disabled = true;
      fetch(form.action, { method: 'POST', body: new FormData(form), mode: 'no-cors' }).then(function () {
        form.classList.add('done'); note.textContent = form.getAttribute('data-ok');
        if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: 'subscribe:' + location.pathname, title: 'Subscribe', event: true });
      }, function () { btn.disabled = false; note.textContent = form.getAttribute('data-err'); });
    });
  });

  /* ── for whoever opens the console ── */
  try {
    console.log('%cI write scripts.%c\nYou are looking at the kind that run on their own.\nSay hi → bursteinori@gmail.com',
      'font:700 28px "IBM Plex Sans",sans-serif;color:#F2EDE1;background:#121212;padding:8px 14px', 'font:500 13px "IBM Plex Sans",sans-serif;color:#E2472C');
  } catch (e) {}
})();

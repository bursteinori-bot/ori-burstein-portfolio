// Hand-drawn marker strokes, generated at build time (no runtime cost).
// A wobbly centre line with simulated hand pressure goes through perfect-freehand
// (MIT, github.com/steveruizok/perfect-freehand), which returns the outline of a
// real pen stroke: it swells where the hand presses and tapers where it lifts.
// brush(seed) → { d: filled outline in a 300×60 box, center: the line the reveal mask draws along }
'use strict';
const { getStroke } = require('perfect-freehand');

function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
const f = (n) => n.toFixed(1);

// smooth closed path through the outline points (quadratic midpoints), as in the perfect-freehand README
function svgPath(pts) {
  if (!pts.length) return '';
  const d = pts.reduce((acc, [x0, y0], i, arr) => {
    const [x1, y1] = arr[(i + 1) % arr.length];
    acc.push(f(x0), f(y0), f((x0 + x1) / 2), f((y0 + y1) / 2));
    return acc;
  }, ['M', ...pts[0].map(f), 'Q']);
  return d.join(' ') + ' Z';
}

function brush(seed, W = 300) {
  const rnd = rng(seed);
  const N = 42, ph = rnd() * 3, tilt = (rnd() - 0.5) * 8, press = 0.55 + rnd() * 0.25;
  const line = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const x = 8 + t * (W - 16);
    const y = 30 + Math.sin(t * Math.PI * 1.2 + ph) * 3.4 + tilt * (t - 0.5) + (rnd() - 0.5) * 1.1;
    // pressure: quick attack, a heavy middle, and a lift at the end
    const p = Math.min(1, press + 0.35 * Math.sin(Math.PI * Math.min(1, t * 1.08)) + (rnd() - 0.5) * 0.12);
    line.push([x, y, p]);
  }
  const outline = getStroke(line, {
    size: 21, thinning: 0.55, smoothing: 0.6, streamline: 0.35, simulatePressure: false,
    start: { taper: 26, cap: true }, end: { taper: 52, cap: true },
  });
  const center = 'M' + line.filter((_, i) => i % 3 === 0 || i === N).map(([x, y]) => f(x) + ' ' + f(y)).join('L');
  return { d: svgPath(outline), center };
}

module.exports = brush;

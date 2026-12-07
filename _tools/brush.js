// Filled, variable-width marker stroke (left->right) in a Wx60 box. Exported for build.
function brush(seed, W = 300, N = 36) {
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const pts = [], ph = rnd() * 3, tilt = (rnd() - .5) * 8;
  for (let i = 0; i <= N; i++) {
    const t = i / N, x = 6 + t * (W - 12);
    const y = 30 + Math.sin(t * Math.PI * 1.2 + ph) * 3.5 + tilt * (t - .5) + (rnd() - .5) * 1.4;
    let w = 15 + 7 * Math.sin(Math.PI * Math.min(1, t * 1.1)) + (rnd() - .5) * 3;
    if (t < .05) w *= .5 + t * 10; if (t > .92) w *= Math.max(.3, 1 - (t - .92) * 8);
    pts.push([x, y, w]);
  }
  const f = n => n.toFixed(1);
  const top = pts.map(([x, y, w]) => [x, y - w / 2]), bot = pts.map(([x, y, w]) => [x, y + w / 2]).reverse();
  const d = 'M' + [...top, ...bot].map(p => f(p[0]) + ' ' + f(p[1])).join('L') + 'Z';
  const center = 'M' + pts.filter((_, i) => i % 3 === 0 || i === N).map(([x, y]) => f(x) + ' ' + f(y)).join('L');
  return { d, center };
}
module.exports = brush;

// I mattoncini del disegno: poche forme SVG semplici, le stesse che l'app dell'orologio sa leggere.
export const f = (n) => Math.round(n * 10) / 10;
export const lerp = (a, b, t) => a + (b - a) * t;

export function smooth(points) {
  const n = points.length;
  let d = `M${f(points[0][0])} ${f(points[0][1])}`;
  for (let i = 0; i < n; i++) {
    const [a, b, c, e] = [points[(i + n - 1) % n], points[i], points[(i + 1) % n], points[(i + 2) % n]];
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return d + 'Z';
}

export const circle = (x, y, r, fill, extra = '') => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}" ${extra}/>`;
export const ellipse = (x, y, rx, ry, fill, extra = '') => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}" ${extra}/>`;
export const line = (d, stroke, w, extra = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${f(w)}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
export const shape = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
export const at = (x, y, inner, rot = 0, s = 1) => `<g transform="translate(${f(x)} ${f(y)})${rot ? ` rotate(${f(rot)})` : ''}${s !== 1 ? ` scale(${Math.round(s * 1000) / 1000})` : ''}">${inner}</g>`;

/** Foglia che parte da 0,0 e sale; rot in gradi. */
export function leaf(rot, len, wid, c, vein = true, x = 0, y = 0) {
  return at(x, y, shape(`M0 0C${f(-wid)} ${f(-len * .3)} ${f(-wid * .8)} ${f(-len * .8)} 0 ${f(-len)}C${f(wid * .8)} ${f(-len * .8)} ${f(wid)} ${f(-len * .3)} 0 0Z`, c.leaf)
    + (vein ? line(`M0 0L0 ${f(-len * .72)}`, c.leafDark, 1.8) : ''), rot);
}
export const petals = (n, len, wid, fill, y = 0, turn = 0) => Array.from({ length: n }, (_, i) =>
  at(0, y, ellipse(0, -len * .62, wid, len * .5, fill), turn + (360 / n) * i)).join('');
export const star = (x, y, r, fill) => {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * .48 : r;
    d += `${i ? 'L' : 'M'}${f(x + Math.cos(a) * q)} ${f(y + Math.sin(a) * q)}`;
  }
  return `<path d="${d}Z" fill="${fill}" stroke="${fill}" stroke-width="${f(r * .3)}" stroke-linejoin="round"/>`;
};
export const heart = (x, y, r, fill) => at(x, y, shape(`M0 ${f(r)}C${f(-r * 1.7)} ${f(-r * .1)} ${f(-r * .8)} ${f(-r * 1.25)} 0 ${f(-r * .4)}C${f(r * .8)} ${f(-r * 1.25)} ${f(r * 1.7)} ${f(-r * .1)} 0 ${f(r)}Z`, fill));


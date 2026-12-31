// Illustrierte Szenen und Weltkarte als eigene SVG-Kompositionen.
import { WORLDS } from '../../data/worlds.js';
import { Rng, hash } from '../core/util.js';
import { mix } from './art-towers.js';
import { bossSvg } from './art-enemies.js';

const P = (d, f, x = '') => `<path d="${d}" fill="${f}" ${x}/>`;
const f1 = (v) => v.toFixed(1);
// Silhouetten je Weltmotiv, Ursprung am Boden, Höhe etwa 1
const SIL = {
  wald: (c, r) => P('M-4 0 L-3 -40 C-34 -38 -36 -64 -20 -72 C-22 -96 20 -98 20 -74 C38 -64 32 -38 3 -40 L5 0Z', c) + (r > .6 ? P('M-3 -30 L-22 -46 L-20 -49 L0 -36Z', c) : ''),
  glut: (c, r) => P(`M-14 0 V${-50 - r * 40} L-6 ${-58 - r * 40} L2 ${-48 - r * 40} L12 ${-62 - r * 40} V0Z M-20 0 H20 V-8 H-20Z`, c),
  frost: (c) => P('M-26 0 L-14 -28 H-22 L-10 -56 H-17 L0 -92 L17 -56 H10 L22 -28 H14 L26 0Z', c),
  blitz: (c, r) => P(`M-24 0 L-16 -44 L-8 -40 L${-4 + r * 8} -104 L8 -52 L15 -58 L26 0Z`, c),
  wind: (c) => P('M-3 0 C2 -30 6 -46 2 -66 C-14 -60 -26 -52 -32 -42 C-32 -62 -18 -72 0 -70 C-8 -84 -20 -86 -30 -82 C-20 -96 0 -92 4 -76 C14 -92 30 -88 36 -78 C24 -80 14 -76 8 -70 C24 -70 34 -58 34 -44 C26 -56 14 -62 7 -64 C11 -44 8 -28 5 0Z', c),
  kristall: (c) => P('M-24 0 L-32 -40 L-22 -52 L-12 -6 L-10 -74 L2 -98 L14 -74 L12 -6 L24 -46 L33 -34 L26 0Z', c),
  wasser: (c, r) => (r > .5 ? P('M-20 0 V-54 H-24 V-62 C-14 -84 14 -84 24 -62 V-54 H20 V0 H10 V-44 C10 -56 -10 -56 -10 -44 V0Z', c) : P('M-3 0 C-4 -30 -24 -34 -22 -62 C-14 -54 -10 -48 -5 -44 C-8 -66 -2 -80 4 -90 C6 -72 4 -60 4 -46 C12 -52 18 -58 22 -70 C26 -44 6 -34 5 0Z', c)),
  schatten: (c) => P('M-4 0 L-3 -36 L-26 -56 L-28 -78 L-20 -60 L-4 -48 L-6 -84 L-14 -100 L0 -88 L4 -60 L18 -72 L22 -94 L27 -72 L6 -42 L7 0Z', c),
  vulkan: (c, r) => P(`M-26 0 V-${50 + r * 20 | 0} H-20 V-${58 + r * 20 | 0} H-12 V-${50 + r * 20 | 0} H-4 V-${58 + r * 20 | 0} H4 V-${50 + r * 20 | 0} H12 V-${58 + r * 20 | 0} H20 V-${50 + r * 20 | 0} H26 V0Z`, c),
  leere: (c, r) => `<g transform="translate(0 ${-30 - r * 60})">${P('M0 -34 L18 -6 L6 26 L-14 8Z', c)}</g>`,
};
function ridge(r, y, amp, W, H) { let d = `M0 ${H} L0 ${f1(y)}`; const n = 9; for (let i = 0; i < n; i++) { const x0 = (i * W) / n, x1 = ((i + 1) * W) / n, y1 = y + r.range(-amp, amp); d += ` C${f1(x0 + W / n * .5)} ${f1(y - amp * .3)} ${f1(x1 - W / n * .5)} ${f1(y1)} ${f1(x1)} ${f1(y1)}`; } return d + ` L${W} ${H}Z`; }

/** @param {number} w Welt  @param {{boss?:boolean,shard?:boolean,end?:boolean,seed?:number}} o */
export function sceneSvg(w, o = {}) {
  const W = WORLDS[w - 1], p = W.pal, r = new Rng(hash('szene', w, o.seed || 0)), bw = 400, bh = 240, a = p.accent, night = o.end ? mix(p.sky, a, .22) : p.sky;
  let s = `<rect width="${bw}" height="${bh}" fill="url(#s)"/>`;
  for (let i = 0; i < 46; i++) s += `<circle cx="${f1(r.range(0, bw))}" cy="${f1(r.range(0, 130))}" r="${f1(r.range(.3, 1.2))}" fill="#fff" opacity="${f1(r.range(.2, .9))}"/>`;
  const mx = r.range(250, 330), my = r.range(44, 66); s += `<circle cx="${f1(mx)}" cy="${f1(my)}" r="60" fill="url(#g)"/><circle cx="${f1(mx)}" cy="${f1(my)}" r="19" fill="${mix(a, '#ffffff', .62)}"/><circle cx="${f1(mx - 7)}" cy="${f1(my - 5)}" r="17" fill="${mix(p.sky, a, .3)}" opacity=".5"/>`;
  if (W.motif === 'blitz') s += `<path d="M92 0 L76 44 L90 42 L70 92 L84 88 L66 132" fill="none" stroke="#fff" stroke-width="2.4"/><path d="M92 0 L76 44 L90 42 L70 92 L84 88 L66 132" fill="none" stroke="${a}" stroke-width="7" opacity=".3"/>`;
  if (W.motif === 'vulkan' || W.motif === 'glut') s += P('M70 170 L128 78 L146 78 L206 170Z', mix(p.ground2, p.sky, .3)) + P('M128 78 L133 118 L126 150 L140 150 L143 116 L146 78Z', a, 'opacity=".85"') + `<circle cx="137" cy="70" r="36" fill="url(#g)"/>`;
  for (let l = 0; l < 3; l++) {
    const y = 138 + l * 28, c = mix(mix(p.ground2, a, .16), '#05060a', .18 + l * .3), n = [9, 7, 5][l], sc = [.42, .68, 1.05][l];
    let row = ''; for (let i = 0; i < n; i++) { const x = (i + r.range(.15, .85)) * bw / n; if (o.boss && l === 2 && Math.abs(x - 200) < 70) continue; row += `<g transform="translate(${f1(x)} ${f1(y + 8)}) scale(${f1(sc * r.range(.8, 1.25))})">${SIL[W.motif](c, r.next())}</g>`; }
    s += row + P(ridge(r, y, 5 + l * 3, bw, bh), c);
    if (l === 1) s += `<rect y="${y - 6}" width="${bw}" height="44" fill="url(#f)"/>`;
    if (l === 1 && o.boss) s += `<image href="data:image/svg+xml,${encodeURIComponent(bossSvg(w))}" x="130" y="${o.end ? 86 : 62}" width="140" height="150" opacity="${o.end ? .5 : 1}"/>`;
  }
  if (o.shard) s += `<g transform="translate(200 ${o.end ? 66 : 150})"><circle r="52" fill="url(#g)"/>${P('M0 -30 L12 -8 L6 22 L-7 16 L-12 -10Z', '#dffaff', `stroke="${a}" stroke-width="1.4"`)}${P('M0 -30 L12 -8 L6 22Z', a, 'opacity=".6"')}</g>`;
  for (let i = 0; i < 16; i++) s += `<circle cx="${f1(r.range(0, bw))}" cy="${f1(r.range(110, 230))}" r="${f1(r.range(.6, 1.9))}" fill="${a}" opacity="${f1(r.range(.3, .9))}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${bw} ${bh}" width="800" height="480" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(night, '#000000', .3)}"/><stop offset=".6" stop-color="${mix(night, a, .3)}"/><stop offset="1" stop-color="${mix(night, a, .5)}"/></linearGradient><radialGradient id="g"><stop offset="0" stop-color="${a}" stop-opacity=".75"/><stop offset="1" stop-color="${a}" stop-opacity="0"/></radialGradient><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}" stop-opacity="0"/><stop offset=".5" stop-color="${a}" stop-opacity=".16"/><stop offset="1" stop-color="${a}" stop-opacity="0"/></linearGradient></defs>${s}</svg>`;
}

/** Positionen der Welten in Prozent, hochkant und quer. */
export const MAP_POS = {
  tall: [[24, 92], [66, 86], [80, 74], [38, 71], [17, 59], [52, 54], [82, 45], [50, 34], [20, 24], [60, 10]],
  wide: [[9.5, 76], [21, 50], [31, 22], [40, 58], [50, 84], [58, 40], [68, 14], [75, 62], [87, 80], [91, 34]],
};
export function worldMapSvg(tall) {
  const [W, H] = tall ? [600, 1000] : [1200, 640], pos = MAP_POS[tall ? 'tall' : 'wide'].map(([x, y]) => [x * W / 100, y * H / 100]), r = new Rng(77); let s = `<rect width="${W}" height="${H}" fill="#0b1019"/>`;
  for (let i = 0; i < 90; i++) { const x = r.range(0, W), y = r.range(0, H), l = r.range(14, 50); s += `<path d="M${f1(x)} ${f1(y)} q${f1(l / 4)} -5 ${f1(l / 2)} 0 t${f1(l / 2)} 0" fill="none" stroke="#25344a" stroke-width="1.4" opacity=".7"/>`; }
  pos.forEach(([x, y], i) => { // Landmassen
    const p = WORLDS[i].pal; for (const [k, c, o] of [[1.3, mix(p.accent, '#0b1019', .82), 1], [1.12, p.edge, 1], [1, p.ground2, 1]]) { let d = ''; const q = new Rng(300 + i); for (let a = 0; a < 14; a++) { const R = (tall ? 68 : 80) * k * (1 + q.range(-.2, .2)), t = a * Math.PI / 7; d += `${a ? 'L' : 'M'}${f1(x + Math.cos(t) * R * 1.12)} ${f1(y + Math.sin(t) * R * .86)}`; } s += P(d + 'Z', c, `opacity="${o}" stroke="${c}" stroke-width="10" stroke-linejoin="round"`); }
    const q = new Rng(500 + i), rows = []; for (let k = 0; k < 9; k++) { const a = q.range(0, 6.28), R = q.range(.62, .95) * (tall ? 66 : 78); rows.push([y + Math.sin(a) * R * .8, x + Math.cos(a) * R * 1.1]); } rows.sort((a, b) => a[0] - b[0]); for (const [yy, xx] of rows) s += `<g transform="translate(${f1(xx)} ${f1(yy)}) scale(.3)">${SIL[WORLDS[i].motif](mix(p.deco2, '#0b1019', .25), q.next())}</g>`;
  });
  let d = `M${f1(pos[0][0])} ${f1(pos[0][1])}`; for (let i = 1; i < 10; i++) { const [a, b] = pos[i - 1], [x, y] = pos[i]; d += ` Q${f1((a + x) / 2 + (y - b) * .22)} ${f1((b + y) / 2 - (x - a) * .22)} ${f1(x)} ${f1(y)}`; }
  s += `<path d="${d}" fill="none" stroke="#000" stroke-width="9" opacity=".4"/><path d="${d}" fill="none" stroke="#e3b95c" stroke-width="3.4" stroke-dasharray="3 12" stroke-linecap="round"/>`;
  const [cx, cy] = tall ? [90, 90] : [W * .33, H - 62]; s += `<g transform="translate(${cx} ${cy})" stroke="#e3b95c" fill="none" opacity=".75"><circle r="34"/><circle r="27" stroke-width=".6"/>${P('M0 -40 L6 0 L0 40 L-6 0Z', '#e3b95c33')}${P('M-40 0 L0 -6 L40 0 L0 6Z', '#e3b95c33')}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * 1.6}" height="${H * 1.6}">${s}</svg>`;
}

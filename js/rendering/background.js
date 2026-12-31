// Landschaft: wird je Karte einmal vorgezeichnet. Jede Welt hat eigene Farben, Wege und Requisiten.
import { Rng, hash } from '../core/util.js';
import { TILE } from '../pathfinding/grid.js';
import { WORLDS } from '../../data/worlds.js';
import { mix } from './art-towers.js';

const T = Math.PI * 2;
const tri = (g, p, f) => { g.fillStyle = f; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
const disc = (g, x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, T); g.fill(); };
const shadow = (g, r = 0.34, y = 0.3) => { g.fillStyle = 'rgba(0,0,0,.36)'; g.beginPath(); g.ellipse(0.04, y, r, r * 0.34, 0, 0, T); g.fill(); };
// Requisiten in Feldeinheiten, Ursprung in der Feldmitte
const D = {
  tree(g, p, r) { shadow(g); g.fillStyle = '#2c1f14'; g.fillRect(-0.06, -0.05, 0.12, 0.36); for (const [x, y, s] of [[-.17, -.1, .22], [.17, -.12, .22], [0, -.32, .27], [0, -.08, .24]]) { disc(g, x, y, s, p.deco); disc(g, x - s * .25, y - s * .3, s * .62, p.deco2); } if (r.chance(.3)) disc(g, .1, -.2, .035, p.accent); },
  pine(g, p, r, snow) { shadow(g, .28); for (let i = 0; i < 3; i++) { const y = .22 - i * .24, w = .36 - i * .08; tri(g, [[-w, y], [0, y - .42], [w, y]], i % 2 ? p.deco : mix(p.deco, '#000000', .25)); if (snow) tri(g, [[-w * .5, y - .2], [0, y - .42], [w * .5, y - .2], [w * .1, y - .14], [-w * .15, y - .22]], p.deco2); } },
  dead(g, p) { shadow(g, .22); g.strokeStyle = '#17130f'; g.lineCap = 'round'; const l = (w, ...a) => { g.lineWidth = w; g.beginPath(); a.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }; l(.1, [0, .3], [.02, -.05], [-.04, -.4]); l(.055, [.01, -.05], [.24, -.28], [.22, -.44]); l(.05, [0, .05], [-.24, -.12], [-.32, -.32]); l(.035, [-.02, -.2], [.1, -.38]); },
  rock(g, p, r, glowing) { shadow(g, .36); tri(g, [[-.36, .26], [-.3, -.06], [-.08, -.28], [.2, -.2], [.36, .06], [.32, .28]], mix(p.deco, '#808890', .22)); tri(g, [[-.3, -.06], [-.08, -.28], [.02, -.02], [-.16, .1]], mix(p.deco, '#c0c8d0', .36)); tri(g, [[.02, -.02], [.2, -.2], [.36, .06], [.12, .16]], mix(p.deco, '#000000', .25)); if (glowing) { g.strokeStyle = p.deco2; g.lineWidth = .035; g.beginPath(); g.moveTo(-.2, .2); g.lineTo(-.06, .04); g.lineTo(.08, .12); g.lineTo(.2, -.04); g.stroke(); } },
  column(g, p, r) { shadow(g, .3); const h = r.range(.3, .62); g.fillStyle = '#4b3f3a'; g.fillRect(-.24, .16, .48, .14); g.fillStyle = '#6d5b52'; g.fillRect(-.17, .18 - h, .34, h); g.fillStyle = '#0003'; g.fillRect(.02, .18 - h, .15, h); for (let i = 0; i < 3; i++) { g.fillStyle = '#0002'; g.fillRect(-.13 + i * .1, .18 - h, .025, h); } tri(g, [[-.2, .18 - h], [-.12, .08 - h], [.02, .14 - h], [.12, .04 - h], [.2, .18 - h]], '#85716a'); },
  crystal(g, p, r) { shadow(g, .32); for (const [x, h, w, a] of [[-.2, .38, .09, -.3], [.2, .42, .09, .32], [.02, .68, .13, 0]]) { g.save(); g.translate(x, .24); g.rotate(a); tri(g, [[-w, 0], [-w, -h * .7], [0, -h], [w, -h * .7], [w, 0]], p.deco2); tri(g, [[0, 0], [0, -h], [w, -h * .7], [w, 0]], mix(p.deco2, '#000000', .35)); tri(g, [[-w, -h * .7], [0, -h], [-w * .3, -h * .5]], '#ffffffaa'); g.restore(); } },
  coral(g, p) { shadow(g, .28); g.strokeStyle = p.deco2; g.lineCap = 'round'; for (const [w, pts] of [[.11, [[0, .28], [0, -.1], [-.04, -.36]]], [.08, [[0, .08], [-.2, -.08], [-.24, -.28]]], [.08, [[0, 0], [.2, -.14], [.2, -.36]]], [.05, [[-.2, -.08], [-.34, -.14]]]]) { g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); } disc(g, .2, -.38, .05, '#fff8'); disc(g, -.24, -.3, .05, '#fff8'); },
  pool(g, p) { g.fillStyle = '#0006'; g.beginPath(); g.ellipse(0, .04, .44, .34, 0, 0, T); g.fill(); g.fillStyle = p.deco2; g.beginPath(); g.ellipse(0, .05, .38, .28, 0, 0, T); g.fill(); g.fillStyle = '#ffffff44'; g.beginPath(); g.ellipse(-.1, -.02, .16, .08, -.3, 0, T); g.fill(); },
  palm(g, p) { shadow(g, .26); g.strokeStyle = '#8a7048'; g.lineWidth = .08; g.lineCap = 'round'; g.beginPath(); g.moveTo(-.04, .3); g.quadraticCurveTo(.1, 0, .02, -.26); g.stroke(); g.strokeStyle = p.deco2; g.lineWidth = .075; for (const [x, y] of [[-.38, -.2], [-.28, -.48], [.06, -.6], [.36, -.42], [.42, -.14]]) { g.beginPath(); g.moveTo(.02, -.28); g.quadraticCurveTo(x * .5, y - .12, x, y); g.stroke(); } },
  shard(g, p, r) { g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(0, .3, .26, .08, 0, 0, T); g.fill(); g.save(); g.rotate(r.range(-.3, .3)); tri(g, [[0, -.46], [.2, -.1], [.06, .2], [-.18, -.02]], p.deco); tri(g, [[0, -.46], [.2, -.1], [.02, -.06]], p.accent); g.restore(); disc(g, r.range(-.35, .35), r.range(-.3, .2), .025, '#fff'); },
};
const PROPS = { wald: ['tree', 'tree', 'rock'], glut: ['column', 'rock*', 'column'], frost: ['pine*', 'pine*', 'crystal'], blitz: ['rock', 'crystal', 'dead'], wind: ['palm', 'rock', 'palm'], kristall: ['crystal', 'crystal', 'rock'], wasser: ['coral', 'column', 'coral'], schatten: ['dead', 'dead', 'pool'], vulkan: ['rock*', 'pool', 'rock*'], leere: ['shard', 'shard', 'crystal'] };
const FLECKS = { wald: '#4f8a45', glut: '#c4582a', frost: '#dff3ff', blitz: '#8a7fc0', wind: '#77c7a4', kristall: '#c39bff', wasser: '#58c7c4', schatten: '#6f7f6a', vulkan: '#ff6a2a', leere: '#c9b4ff' };

export function drawBackground(sim, px) {
  const m = sim.map, w = WORLDS[sim.cfg.world - 1], q0 = w.pal, p = { ...q0, ground: mix(q0.ground, q0.accent, .09), ground2: mix(q0.ground2, q0.accent, .13), path: mix(q0.path, '#fff2dc', .14) }, c = document.createElement('canvas'); c.width = m.w * px; c.height = m.h * px;
  const g = c.getContext('2d'), r = new Rng(hash(sim.cfg.seed, 'deko')); g.scale(px, px);
  g.fillStyle = p.ground; g.fillRect(0, 0, m.w, m.h);
  for (let i = 0; i < m.w * m.h * 0.7; i++) { const x = r.range(0, m.w), y = r.range(0, m.h), s = r.range(.4, 1.8); g.globalAlpha = .13; disc(g, x, y, s, r.chance(.5) ? p.ground2 : mix(p.ground, '#000000', .35)); }
  g.globalAlpha = 1;
  for (let i = 0; i < m.w * m.h * 2.2; i++) { g.globalAlpha = r.range(.08, .4); g.fillStyle = r.chance(.22) ? FLECKS[w.motif] : p.ground2; const x = r.range(0, m.w), y = r.range(0, m.h); if (w.motif === 'wald' || w.motif === 'wind') g.fillRect(x, y, .025, .09); else g.fillRect(x, y, r.range(.03, .08), .035); }
  g.globalAlpha = 1;
  if (m.type === 'path') {
    const stroke = (wd, col, dash) => { g.strokeStyle = col; g.lineWidth = wd; g.lineJoin = 'round'; g.lineCap = 'round'; g.setLineDash(dash || []); for (const q of m.paths) { g.beginPath(); q.forEach((k, i) => { const x = k % m.w + .5, y = ((k / m.w) | 0) + .5; if (!i) { const n = q[1], dx = n % m.w - k % m.w, dy = ((n / m.w) | 0) - ((k / m.w) | 0); g.moveTo(x - dx, y - dy); } g.lineTo(x, y); }); g.stroke(); } g.setLineDash([]); };
    stroke(1.06, 'rgba(0,0,0,.35)'); stroke(.96, p.edge); stroke(.8, p.path); stroke(.5, mix(p.path, '#ffffff', .07));
    const cells = [...new Set(m.paths.flat())];
    for (const k of cells) for (let i = 0; i < 7; i++) { const x = k % m.w + r.range(.14, .86), y = ((k / m.w) | 0) + r.range(.14, .86); g.fillStyle = r.chance(.5) ? mix(p.path, '#000000', .28) : mix(p.path, '#ffffff', .16); g.globalAlpha = .6; g.beginPath(); g.ellipse(x, y, r.range(.03, .09), r.range(.02, .055), r.range(0, 3), 0, T); g.fill(); }
    g.globalAlpha = 1;
  }
  // Bauflächen: dezente Steinplatten, bei begrenzten Bauplätzen deutlich
  for (let i = 0; i < m.cells.length; i++) if (m.cells[i] === TILE.FREE) {
    const x = i % m.w, y = (i / m.w) | 0, pad = m.pads?.includes(i); if (m.pads && !pad) continue;
    g.fillStyle = pad ? mix(p.ground2, '#ffffff', .2) : '#ffffff'; g.globalAlpha = pad ? .85 : (x + y) % 2 ? .02 : .05; g.beginPath(); g.roundRect(x + .06, y + .06, .88, .88, .14); g.fill();
    if (pad) { g.globalAlpha = 1; g.strokeStyle = p.accent + 'aa'; g.lineWidth = .04; g.stroke(); }
  }
  g.globalAlpha = 1;
  const props = PROPS[w.motif];
  for (let i = 0; i < m.cells.length; i++) if (m.cells[i] === TILE.BLOCK) { const n = r.pick(props), s = r.range(.95, 1.2); g.save(); g.translate(i % m.w + .5 + r.range(-.05, .05), ((i / m.w) | 0) + .52); g.scale(r.chance(.5) ? -s : s, s); D[n.replace('*', '')](g, p, r, n.endsWith('*')); g.restore(); }
  for (const s of m.spawns) { // Portal am Eingang
    const x = s % m.w + .5, y = ((s / m.w) | 0) + .5, q = g.createRadialGradient(x, y, .05, x, y, .75); q.addColorStop(0, '#000'); q.addColorStop(.5, mix(p.accent, '#000000', .55)); q.addColorStop(1, p.accent + '00'); g.fillStyle = q; g.beginPath(); g.arc(x, y, .75, 0, T); g.fill(); g.strokeStyle = p.accent; g.lineWidth = .05; g.beginPath(); g.arc(x, y, .4, 0, T); g.stroke();
  }
  { const x = m.goal % m.w + .5, y = ((m.goal / m.w) | 0) + .5, q = g.createRadialGradient(x, y, .1, x, y, 1.5); q.addColorStop(0, '#a7f0ff88'); q.addColorStop(1, '#a7f0ff00'); g.fillStyle = q; g.fillRect(x - 1.5, y - 1.5, 3, 3); }
  g.strokeStyle = '#000a'; g.lineWidth = .12; g.strokeRect(0, 0, m.w, m.h);
  return c;
}

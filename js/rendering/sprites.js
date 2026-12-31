// Rastert SVG-Grafiken einmalig in Canvas-Zwischenspeicher.
import { towerSvg } from './art-towers.js';
import { enemySvg, crystalSvg } from './art-enemies.js';

const cache = new Map(); let scale = 1.5;
export const svgUrl = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
export function setSpriteScale(s) { if (s !== scale) { scale = s; cache.clear(); } }
function load(key, svg, w, h) {
  const rec = { c: null, w, h }; cache.set(key, rec);
  const img = new Image(); rec.p = new Promise((res) => {
    img.onload = () => { const c = document.createElement('canvas'); c.width = Math.round(w * scale); c.height = Math.round(h * scale); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); rec.c = c; res(c); };
    img.onerror = () => res(null);
  });
  img.src = svgUrl(svg); return rec;
}
export const towerSprite = (type, lv, spec = null) => { const k = `t${type}${lv}${spec || ''}`; return (cache.get(k) || load(k, towerSvg(type, lv, spec), 100, 142)).c; };
const FOE_SIZE = { boss: [160, 172], schatten: [160, 172], mini: [132, 132], mid: [132, 132] };
export const enemySprite = (kind, w) => { const k = `e${kind}${w}`; return (cache.get(k) || load(k, enemySvg(kind, w), ...(FOE_SIZE[kind] || [108, 108]))).c; };
export const crystalSprite = (hp) => { const q = Math.ceil(Math.max(0, hp) * 4) / 4; return (cache.get('c' + q) || load('c' + q, crystalSvg(q), 100, 130)).c; };
export function preload(list) { return Promise.all(list.map(([k, a, b]) => { if (k === 't') towerSprite(a, b); else if (k === 'e') enemySprite(a, b); else crystalSprite(1); return cache.get(k === 'c' ? 'c1' : k + a + b)?.p; })); }

// Weiche Leuchtpunkte, je Farbe einmal erzeugt
const glows = new Map();
export function glow(color) {
  let c = glows.get(color); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#ffffffb0'); r.addColorStop(0.16, color + 'c0'); r.addColorStop(0.5, color + '48'); r.addColorStop(1, color + '00'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); glows.set(color, c); return c;
}

// Darstellung der Partie auf Canvas 2D. Liest den Simulationszustand, verändert ihn aber nie.
import { TOWERS } from '../../data/towers.js';
import { ENEMIES, TRAITS } from '../../data/enemies.js';
import { WORLDS } from '../../data/worlds.js';
import { clamp, short } from '../core/util.js';
import { towerSprite, enemySprite, crystalSprite, glow, setSpriteScale } from './sprites.js';
import { drawBackground } from './background.js';

const TAU = Math.PI * 2;
export const EL_COLOR = { fire: '#ff8a3d', ice: '#8fe0ff', lightning: '#c9a2ff', nature: '#8be36b', wind: '#93f5dc', power: '#ff6b7a', tempo: '#ffd24a', crit: '#ff7bd3', range: '#6fa8ff' };
const STATUS = { freeze: ['✱', '#bdf0ff'], stun: ['ϟ', '#ffe66b'], root: ['❖', '#9be36b'], burn: ['▲', '#ff8a3d'], poison: ['●', '#7dde5a'], cut: ['╱', '#ffb3b3'], slow: ['▼', '#8fc7ff'], vuln: ['◎', '#ff8fd8'], shield: ['⬡', '#8fd8ff'] };
const QUAL = { niedrig: { dpr: 1, parts: 90, px: 36, spr: 1 }, mittel: { dpr: 1.5, parts: 260, px: 48, spr: 1.4 }, hoch: { dpr: 2, parts: 650, px: 64, spr: 2 } };

export class Renderer {
  constructor(canvas, settings) { this.c = canvas; this.g = canvas.getContext('2d', { alpha: false }); this.settings = settings; this.cam = { x: 0, y: 0, z: 40 }; this.fx = []; this.pool = []; this.shake = 0; this.time = 0; this.auto = 'hoch'; this.slowFrames = 0; this.view = {}; this.insets = { top: 0, bottom: 0, left: 0, right: 0 }; this.applyQuality(); }
  get motion() { const m = this.settings.motion; return m === 'reduziert' ? false : m === 'voll' ? true : !(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches); }
  applyQuality() { this.q = QUAL[this.settings.quality === 'auto' ? this.auto : this.settings.quality] || QUAL.mittel; setSpriteScale(this.q.spr); this.bg = null; }
  setSim(sim) { this.sim = sim; this.bg = null; this.fx.length = 0; this.view = {}; this.resize(); this.fit(); }
  resize() { const r = this.c.getBoundingClientRect(), d = Math.min(globalThis.devicePixelRatio || 1, this.q.dpr); this.w = r.width || 1; this.h = r.height || 1; this.d = d; const W = Math.round(this.w * d), H = Math.round(this.h * d); if (this.c.width !== W || this.c.height !== H) { this.c.width = W; this.c.height = H; } if (this.sim) this.clampCam(); }

  /* ---------- Kamera ---------- */
  minZoom() { const m = this.sim.map, i = this.insets; return Math.max(6, Math.min((this.w - i.left - i.right) / (m.w + .4), (this.h - i.top - i.bottom) / (m.h + .4))); }
  fit() { const m = this.sim.map, z = this.minZoom(); this.cam.z = Math.max(z, Math.min(z * 1.0001, 90)); this.cam.x = m.w / 2; this.cam.y = m.h / 2; if (z < 20) { this.cam.z = 26; const s = m.spawns[0]; this.cam.x = s % m.w; this.cam.y = (s / m.w) | 0; } this.clampCam(); }
  clampCam() { const m = this.sim.map, c = this.cam, i = this.insets; c.z = clamp(c.z, this.minZoom() * .9, 130); const vw = (this.w - i.left - i.right) / c.z / 2, vh = (this.h - i.top - i.bottom) / c.z / 2; const f = (v, half, n) => (half * 2 >= n ? n / 2 : clamp(v, half - .6, n - half + .6)); c.x = f(c.x, vw, m.w); c.y = f(c.y, vh, m.h); }
  center() { const i = this.insets; return [(this.w + i.left - i.right) / 2, (this.h + i.top - i.bottom) / 2]; }
  toScreen(x, y) { const [cx, cy] = this.center(); return [(x - this.cam.x) * this.cam.z + cx, (y - this.cam.y) * this.cam.z + cy]; }
  toWorld(sx, sy) { const [cx, cy] = this.center(); return [(sx - cx) / this.cam.z + this.cam.x, (sy - cy) / this.cam.z + this.cam.y]; }
  cellAt(sx, sy) { const [x, y] = this.toWorld(sx, sy), a = Math.floor(x), b = Math.floor(y); return this.sim.grid.inside(a, b) ? this.sim.grid.idx(a, b) : -1; }
  pan(dx, dy) { this.cam.x -= dx / this.cam.z; this.cam.y -= dy / this.cam.z; this.clampCam(); }
  zoomAt(f, sx, sy) { const [a, b] = this.toWorld(sx, sy); this.cam.z *= f; this.clampCam(); const [c, d] = this.toWorld(sx, sy); this.cam.x += a - c; this.cam.y += b - d; this.clampCam(); }

  /* ---------- Effekte ---------- */
  add(o) { const max = this.motion ? this.q.parts : Math.min(70, this.q.parts); if (this.fx.length >= max) { if (!o.keep) return; this.pool.push(this.fx.shift()); } const p = this.pool.pop() || {}; for (const k in p) delete p[k]; Object.assign(p, o); p.life = p.max = o.life; this.fx.push(p); }
  burst(x, y, el, n, sp = 2, o = {}) { if (!this.motion) n = Math.ceil(n * .25); if (this.q.parts < 100) n = Math.ceil(n * .4); const c = EL_COLOR[el] || '#fff'; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (.3 + Math.random()); this.add({ k: el === 'nature' ? 'leaf' : el === 'ice' ? 'shard' : 'glow', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (el === 'fire' ? .7 : 0), s: .1 + Math.random() * .16, c, life: .25 + Math.random() * .4, a: Math.random() * 6, gr: el === 'fire' ? -1.4 : el === 'nature' ? 1.4 : 0, ...o }); } }
  events(list) {
    for (const e of list) switch (e.t) {
      case 'shot': this.recoil ||= new Map(); this.recoil.set(e.id, .16); break;
      case 'bolt': this.add({ k: 'bolt', x: e.x, y: e.y, tx: e.tx, ty: e.ty, thin: e.thin, c: EL_COLOR.lightning, life: .16, keep: 1, seed: Math.random() * 99 }); this.burst(e.tx, e.ty, 'lightning', e.thin ? 2 : 4, 2.4); break;
      case 'beam': this.add({ k: 'beam', x: e.x, y: e.y, tx: e.tx, ty: e.ty, c: EL_COLOR[e.el], life: .2 }); break;
      case 'slash': this.add({ k: 'slash', x: e.x, y: e.y, tx: e.tx, ty: e.ty, c: EL_COLOR.wind, life: .24 }); break;
      case 'blast': this.add({ k: 'ring', x: e.x, y: e.y, r: e.r, c: EL_COLOR[e.el] || '#fff', life: e.big ? .4 : .26, fill: 1 }); if (e.big) this.burst(e.x, e.y, e.el, 12, 3); break;
      case 'nova': this.add({ k: 'ring', x: e.x, y: e.y, r: e.r, c: EL_COLOR[e.el], life: .6, fill: 1, keep: 1 }); this.burst(e.x, e.y, e.el, 18, e.r * 2.2); break;
      case 'dmg': if (!e.crit && Math.random() < .6) this.burst(e.x, e.y, e.el, 1, 1.8, { s: .09 }); if (this.settings.numbers && (e.crit || (this.q.parts > 200 && this.cam.z > 34))) this.add({ k: 'text', x: e.x + (Math.random() - .5) * .3, y: e.y - .45, vy: -1, text: short(e.v) + (e.crit ? '!' : ''), c: e.crit ? '#ffd95e' : '#fff', s: e.crit ? .36 : .22, life: e.crit ? .75 : .45 }); if (e.crit) this.burst(e.x, e.y, e.el, 3, 3.2, { s: .1 }); break;
      case 'death': this.burst(e.x, e.y, e.el in EL_COLOR ? e.el : 'power', 6, 2.6); if (e.gold) this.add({ k: 'text', x: e.x, y: e.y - .2, vy: -.7, text: '+' + e.gold, c: '#ffcf5a', s: .24, life: .8 }); break;
      case 'bossdeath': for (const el of ['fire', 'ice', 'lightning', 'nature']) this.burst(e.x, e.y, el, 16, 4.5); this.add({ k: 'ring', x: e.x, y: e.y, r: 4, c: '#fff', life: .9, fill: 1, keep: 1 }); this.shake = .5; break;
      case 'bossability': this.add({ k: 'ring', x: e.x, y: e.y, r: 2.4, c: '#ff5d6c', life: .5, keep: 1 }); break;
      case 'heal': this.add({ k: 'ring', x: e.x, y: e.y, r: e.r, c: '#8dffb0', life: .5 }); break;
      case 'knock': this.burst(e.x, e.y, 'wind', 5, 2); break;
      case 'crystal': this.add({ k: 'ring', x: e.x, y: e.y, r: 1.4, c: '#ff5d6c', life: .5, fill: 1, keep: 1 }); this.shake = Math.max(this.shake, .3); break;
      case 'build': this.add({ k: 'ring', x: e.x, y: e.y, r: 1, c: EL_COLOR[e.type], life: .4, keep: 1 }); this.burst(e.x, e.y + .2, e.type, 12, 2); break;
      case 'level': this.add({ k: 'ring', x: e.x, y: e.y, r: e.evo ? 2.2 : 1, c: '#ffd86b', life: e.evo ? .9 : .45, keep: 1, fill: e.evo }); this.burst(e.x, e.y, e.type, e.evo ? 40 : 10, e.evo ? 4 : 2); break;
      case 'upgrade': this.burst(e.x, e.y, e.type, 7, 1.6); break;
      case 'sell': this.add({ k: 'text', x: e.x, y: e.y, vy: -.8, text: '+' + e.gold, c: '#ffcf5a', s: .34, life: 1, keep: 1 }); break;
    }
  }

  /* ---------- Zeichnen ---------- */
  frame(alpha, dt) {
    if (!this.sim) return; const g = this.g, s = this.sim.s, z = this.cam.z, m = this.sim.map; this.time += dt; this.watch(dt);
    if (!this.bg) this.bg = drawBackground(this.sim, m.w * m.h > 900 ? Math.min(this.q.px, 48) : this.q.px);
    const sh = this.shake > 0 && this.motion ? this.shake : 0; this.shake = Math.max(0, this.shake - dt);
    const [ox, oy] = this.toScreen(0, 0), jx = sh ? (Math.random() - .5) * sh * 14 : 0, jy = sh ? (Math.random() - .5) * sh * 14 : 0;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = WORLDS[this.sim.cfg.world - 1].pal.sky; g.fillRect(0, 0, this.c.width, this.c.height);
    const k = z * this.d; g.setTransform(k, 0, 0, k, (ox + jx) * this.d, (oy + jy) * this.d); this.k = k;
    const [vx0, vy0] = this.toWorld(0, 0), [vx1, vy1] = this.toWorld(this.w, this.h); this.vis = (x, y, r = 1) => x > vx0 - r && x < vx1 + r && y > vy0 - r && y < vy1 + r * 1.6;
    { const bp = this.bg.width / m.w, x0 = clamp(vx0, 0, m.w), y0 = clamp(vy0, 0, m.h), x1 = clamp(vx1, 0, m.w), y1 = clamp(vy1, 0, m.h); if (x1 > x0 && y1 > y0) g.drawImage(this.bg, x0 * bp, y0 * bp, (x1 - x0) * bp, (y1 - y0) * bp, x0, y0, x1 - x0, y1 - y0); }
    if (this.settings.grid || this.view.placing) this.gridLines(g, vx0, vy0, vx1, vy1);
    this.zones(g); this.preview(g);
    const list = [];
    for (const t of s.towers) if (this.vis(t.x, t.y, 1.5)) list.push([t.y + .3, 0, t]);
    for (const e of s.enemies) if (!e.dead) { const x = e.px + (e.x - e.px) * alpha, y = e.py + (e.y - e.py) * alpha; if (this.vis(x, y, 1.5)) list.push([y, 1, e, x, y]); }
    const gx = m.goal % m.w + .5, gy = ((m.goal / m.w) | 0) + .5; list.push([gy, 2]);
    list.sort((a, b) => a[0] - b[0]);
    for (const o of list) if (o[1] === 0) this.tower(g, o[2]); else if (o[1] === 1) this.enemy(g, o[2], o[3], o[4]); else this.crystal(g, gx, gy, s);
    for (const o of list) if (o[1] === 1) this.bars(g, o[2], o[3], o[4]);
    this.projectiles(g, s, alpha); this.effects(g, dt); this.weather(g, vx0, vy0, vx1, vy1);
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  watch(dt) { // Automatik: anhaltend langsame Bilder senken die Qualität
    if (this.settings.quality !== 'auto' || dt > .3) return; this.slowFrames = dt > 1 / 32 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - .5);
    if (this.slowFrames > 90) { this.slowFrames = 0; const n = { hoch: 'mittel', mittel: 'niedrig' }[this.auto]; if (n) { this.auto = n; this.applyQuality(); this.resize(); } }
  }
  gridLines(g, x0, y0, x1, y1) { const m = this.sim.map; g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 1 / this.k; g.beginPath(); for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(m.w, x1); x++) { g.moveTo(x, Math.max(0, y0)); g.lineTo(x, Math.min(m.h, y1)); } for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(m.h, y1); y++) { g.moveTo(Math.max(0, x0), y); g.lineTo(Math.min(m.w, x1), y); } g.stroke(); }
  sprite(g, img, x, y, w, h) { if (img) g.drawImage(img, x, y, w, h); }
  light(g, x, y, r, c, a = 1) { g.globalAlpha = a; g.globalCompositeOperation = 'lighter'; g.drawImage(glow(c), x - r, y - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }

  tower(g, t) {
    const img = towerSprite(t.type, t.lv), W = 1.2, H = W * 1.42, c = EL_COLOR[t.type], tm = this.time + t.id; let dy = 0, sc = 1;
    if (this.recoil?.has(t.id)) { const r = this.recoil.get(t.id) - 1 / 60; if (r <= 0) this.recoil.delete(t.id); else { this.recoil.set(t.id, r); sc = 1 + r * .35; dy = r * .15; } }
    if (this.view.selected === t.id) { g.strokeStyle = '#fff'; g.lineWidth = .045; g.setLineDash([.16, .1]); g.lineDashOffset = -this.time * .5; g.beginPath(); g.ellipse(t.x, t.y + .22, .58, .26, 0, 0, TAU); g.stroke(); g.setLineDash([]); }
    this.sprite(g, img, t.x - W * sc / 2, t.y + .4 - H * sc + dy, W * sc, H * sc);
    const top = t.y - .64; // lebendige Magie über dem Turm
    if (this.q.parts > 100) {
      this.light(g, t.x, top + .1, (.3 + t.lv * .02) * (1 + .12 * Math.sin(tm * 3)), c, .3 + t.lv * .02);
      if (this.motion && t.type === 'fire' && Math.random() < .05 + t.lv * .006) this.add({ k: 'glow', x: t.x + (Math.random() - .5) * .3, y: top, vx: 0, vy: -.7, s: .07, c, life: .6, gr: -.5 });
      if (t.type === 'lightning' && Math.random() < .015) this.add({ k: 'bolt', x: t.x - .2, y: top + .2, tx: t.x + .25, ty: top - .05, thin: 1, c, life: .1, seed: Math.random() * 99 });
      if (this.motion && t.type === 'nature' && Math.random() < .008) this.add({ k: 'leaf', x: t.x, y: top, vx: .3, vy: .2, s: .08, c, life: 1.4, gr: .3, a: 0 });
    }
    if (t.pa > 0) { g.strokeStyle = c; g.globalAlpha = .6; g.lineWidth = .05; g.beginPath(); g.ellipse(t.x, t.y + .2, .6 + .06 * Math.sin(tm * 8), .3, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    if (t.fz > 0) { g.fillStyle = 'rgba(160,225,255,.55)'; g.beginPath(); g.roundRect(t.x - .48, t.y - .85, .96, 1.25, .16); g.fill(); }
    if (t.dz > 0) { g.fillStyle = 'rgba(90,80,75,.5)'; g.beginPath(); g.ellipse(t.x, t.y - .3, .6, .4, 0, 0, TAU); g.fill(); }
    if (this.settings.colorblind || this.cam.z > 62) { g.font = 'bold .24px system-ui'; g.textAlign = 'center'; g.lineWidth = .06; g.strokeStyle = '#000'; const s = (this.settings.colorblind ? TOWERS[t.type].symbol + ' ' : '') + t.lv; g.strokeText(s, t.x, t.y + .5); g.fillStyle = '#fff'; g.fillText(s, t.x, t.y + .5); }
  }
  enemy(g, e, x, y) {
    const a = ENEMIES[e.kind], img = enemySprite(e.kind, e.w), still = !!e.cc, bob = still ? 0 : Math.abs(Math.sin(this.time * (4 + e.spd * 3) + e.id)) * .07, W = a.boss ? 2 : a.size * 1.45 * (e.small ? .75 : 1), H = a.boss ? W * 172 / 160 : W;
    const flip = Math.abs(e.x - e.px) > .002 ? (e.x < e.px) : e.flip; if (flip !== undefined && !still) this.flips ||= new WeakMap(), this.flips.set(e, flip); const f = this.flips?.get(e);
    if (e.van > 0) g.globalAlpha = .35;
    if (e.pl > 0) this.light(g, x, y, 1.1, '#9fb0c8', .5);
    if (f) { g.save(); g.translate(x, 0); g.scale(-1, 1); this.sprite(g, img, -W / 2, y + .34 - H - bob, W, H); g.restore(); } else this.sprite(g, img, x - W / 2, y + .34 - H - bob, W, H);
    g.globalAlpha = 1;
    if (e.cc?.k === 'freeze') { g.fillStyle = 'rgba(150,225,255,.5)'; g.strokeStyle = '#e8fbff'; g.lineWidth = .03; g.beginPath(); g.moveTo(x - W * .4, y + .3); g.lineTo(x - W * .46, y - H * .5); g.lineTo(x, y - H * .85); g.lineTo(x + W * .46, y - H * .5); g.lineTo(x + W * .4, y + .3); g.closePath(); g.fill(); g.stroke(); }
    else if (e.cc?.k === 'root') { g.strokeStyle = '#6f9c3d'; g.lineWidth = .07; g.lineCap = 'round'; g.beginPath(); for (const d of [-.3, 0, .3]) { g.moveTo(x + d * W, y + .34); g.quadraticCurveTo(x + d * W * 1.6, y, x + d * W * .4, y - .16); } g.stroke(); }
    else if (e.cc) for (let i = 0; i < 3; i++) { const q = this.time * 5 + i * 2.1; g.fillStyle = '#ffe66b'; g.beginPath(); g.arc(x + Math.cos(q) * .26, y - H * .75 + Math.sin(q) * .08, .045, 0, TAU); g.fill(); }
    if (this.q.parts > 100 && this.motion) { if (e.dot.some((d) => d.k === 'burn') && Math.random() < .2) this.add({ k: 'glow', x: x + (Math.random() - .5) * W * .5, y: y - W * .3, vx: 0, vy: -1, s: .1, c: EL_COLOR.fire, life: .4 }); if (e.dot.some((d) => d.k === 'poison') && Math.random() < .07) this.add({ k: 'glow', x: x + (Math.random() - .5) * W * .5, y: y - W * .3, vx: 0, vy: -.5, s: .07, c: EL_COLOR.nature, life: .7 }); }
  }
  bars(g, e, x, y) {
    const a = ENEMIES[e.kind], w = a.boss ? 1.5 : .72 * (e.small ? .7 : 1), h = a.boss ? .13 : .085, H = a.boss ? 2.1 : a.size * 1.4, X = x - w / 2, Y = y + .3 - H; const f = clamp(e.hp / e.max, 0, 1);
    g.fillStyle = '#000b'; g.fillRect(X - .03, Y - .03, w + .06, h + .06); g.fillStyle = this.settings.colorblind ? '#ffd24a' : f > .5 ? '#69d95f' : f > .25 ? '#ffc23d' : '#ff5148'; g.fillRect(X, Y, w * f, h);
    if (e.armor > 0) { g.fillStyle = '#c4cedd'; g.fillRect(X, Y + h - .025, w * f, .025); }
    if (e.sh > 0 && e.shMax > 0) { g.fillStyle = '#6fd0ff'; g.fillRect(X, Y - .075, w * clamp(e.sh / e.shMax, 0, 1), .05); }
    if (this.cam.z < 24 && !a.boss) return;
    const ic = []; if (e.sh > 0) ic.push('shield'); if (e.cc) ic.push(e.cc.k); for (const d of e.dot) if (STATUS[d.k]) ic.push(d.k); for (const k in e.sl) { ic.push('slow'); break; } for (const k in e.vu) { ic.push('vuln'); break; }
    g.font = `bold ${a.boss ? .27 : .2}px system-ui`; g.textAlign = 'center'; g.lineWidth = .05; g.strokeStyle = '#000'; const st = a.boss ? .3 : .21; let cx = x - (ic.length - 1) * st / 2;
    for (const k of ic) { const [s, c] = STATUS[k]; g.strokeText(s, cx, Y - .11); g.fillStyle = c; g.fillText(s, cx, Y - .11); cx += st; }
    if (this.cam.z > 40 && e.tr.length) { const s = e.tr.map((t) => TRAITS[t].symbol).join(''); g.font = 'bold .16px system-ui'; g.textAlign = 'left'; g.strokeText(s, X + w + .05, Y + h); g.fillStyle = '#fff'; g.fillText(s, X + w + .05, Y + h); }
    if (e.van > 0) { g.font = 'bold .2px system-ui'; g.textAlign = 'center'; g.fillStyle = '#c9b4ff'; g.fillText('nicht anvisierbar', x, Y - .36); }
  }
  crystal(g, x, y, s) { const f = s.hp / s.maxHp, img = crystalSprite(f), b = this.motion ? Math.sin(this.time * 1.6) * .05 : 0; this.light(g, x, y - .4, 1.5 + b * 3, '#7fdcff', .28 + f * .25); this.sprite(g, img, x - .75, y + .42 - 1.95 + b, 1.5, 1.95); if (s.shield > 0) { g.strokeStyle = '#8fe0ff'; g.globalAlpha = .55; g.lineWidth = .05; g.beginPath(); g.arc(x, y - .45, 1 + b, 0, TAU); g.stroke(); g.fillStyle = '#8fe0ff18'; g.fill(); g.globalAlpha = 1; } }
  zones(g) {
    for (const z of this.sim.s.zones) {
      if (!this.vis(z.x, z.y, z.r + 1)) continue; const c = EL_COLOR[z.el], f = clamp(z.t / .5, 0, 1); g.globalAlpha = .5 * f;
      if (z.k === 'whirl') { g.strokeStyle = c; for (let i = 0; i < 4; i++) { const r = z.r * (1 - i * .2); g.lineWidth = .07; g.beginPath(); g.ellipse(z.x + Math.sin(this.time * 5 + i) * .08, z.y - i * .28, r, r * .42, 0, this.time * 9 + i, this.time * 9 + i + 4.6); g.stroke(); } }
      else if (z.k === 'ground') { const q = g.createRadialGradient(z.x, z.y, 0, z.x, z.y, z.r); q.addColorStop(0, '#ffd77a'); q.addColorStop(.4, '#ff6a24'); q.addColorStop(1, '#ff3a0000'); g.fillStyle = q; g.beginPath(); g.ellipse(z.x, z.y + .1, z.r, z.r * .8, 0, 0, TAU); g.fill(); if (this.motion && Math.random() < .08) this.add({ k: 'glow', x: z.x + (Math.random() - .5) * z.r, y: z.y, vx: 0, vy: -.8, s: .08, c: EL_COLOR.fire, life: .5 }); }
      else { g.fillStyle = '#244a1c'; g.beginPath(); g.ellipse(z.x, z.y + .08, z.r, z.r * .8, 0, 0, TAU); g.fill(); g.globalAlpha = f; g.fillStyle = c; const n = Math.round(9 + z.r * 7); for (let i = 0; i < n; i++) { const a = i * 2.4, r = z.r * .92 * Math.sqrt((i + .5) / n), x = z.x + Math.cos(a) * r, y = z.y + .1 + Math.sin(a) * r * .8; g.beginPath(); g.moveTo(x - .05, y); g.lineTo(x + .02, y - .24); g.lineTo(x + .06, y); g.fill(); } }
      g.globalAlpha = 1;
    }
  }
  rangeRing(g, x, y, r, c) { g.fillStyle = c + '20'; g.strokeStyle = c + 'd0'; g.lineWidth = .045; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.stroke(); }
  preview(g) {
    const v = this.view, sim = this.sim, m = sim.map; const showRoute = v.route || sim.s.phase === 'break';
    if (showRoute && (v.routes || m.type === 'free' || v.route)) {
      g.lineWidth = .09; g.setLineDash([.28, .24]); g.lineDashOffset = this.motion ? -this.time * 1.4 : 0; g.lineCap = 'round'; g.lineJoin = 'round';
      const key = sim.grid.version; if (this.rk !== key) { this.rk = key; this.rc = sim.routes(); }
      for (const r of v.routes || this.rc) { if (!r) continue; g.strokeStyle = v.routes ? '#ffe08a' : '#ffffff70'; g.beginPath(); r.forEach((c, i) => { const x = c % m.w + .5, y = ((c / m.w) | 0) + .5; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); }
      g.setLineDash([]);
    }
    if (v.placing) { g.fillStyle = '#ffffff10'; for (let i = 0; i < m.cells.length; i++) if (sim.grid.buildable(i)) { const x = i % m.w, y = (i / m.w) | 0; if (this.vis(x, y)) g.fillRect(x + .05, y + .05, .9, .9); } }
    if (v.selected) { const t = sim.towerById(v.selected), rt = t && sim.rt.get(t.id); if (rt) { this.rangeRing(g, t.x, t.y, rt.range, EL_COLOR[t.type]); if (rt.support) for (const o of sim.s.towers) if (!TOWERS[o.type].support && Math.hypot(o.x - t.x, o.y - t.y) <= rt.radius) { g.strokeStyle = EL_COLOR[t.type]; g.globalAlpha = .5; g.lineWidth = .04; g.beginPath(); g.moveTo(t.x, t.y); g.lineTo(o.x, o.y); g.stroke(); g.globalAlpha = 1; } } }
    if (v.cell >= 0 && !v.ghost) { const x = v.cell % m.w, y = (v.cell / m.w) | 0; g.strokeStyle = '#ffe08a'; g.lineWidth = .06; g.strokeRect(x + .05, y + .05, .9, .9); }
    if (v.ghost) { const { type, cell, ok, range } = v.ghost, x = cell % m.w + .5, y = ((cell / m.w) | 0) + .5, c = ok ? EL_COLOR[type] : '#ff4d4d'; this.rangeRing(g, x, y, range, c); g.fillStyle = (ok ? '#7dff8a' : '#ff4d4d') + '55'; g.fillRect(x - .5, y - .5, 1, 1); g.globalAlpha = ok ? .85 : .45; this.sprite(g, towerSprite(type, 1), x - .6, y + .4 - 1.7, 1.2, 1.7); g.globalAlpha = 1; if (!ok) { g.strokeStyle = '#ff4d4d'; g.lineWidth = .09; g.beginPath(); g.moveTo(x - .3, y - .3); g.lineTo(x + .3, y + .3); g.moveTo(x + .3, y - .3); g.lineTo(x - .3, y + .3); g.stroke(); } }
  }
  projectiles(g, s, alpha) {
    for (const p of s.projectiles) {
      if (p.w > 0 || !this.vis(p.x, p.y)) continue; const c = EL_COLOR[p.el], x = p.x + Math.cos(p.a) * p.sp * alpha / 30, y = p.y + Math.sin(p.a) * p.sp * alpha / 30;
      if (p.el === 'fire') { this.light(g, x, y, .34, '#ff7a2a'); this.light(g, x, y, .17, '#ffe08a'); if (this.q.parts > 100 && Math.random() < .5) this.add({ k: 'glow', x, y, vx: 0, vy: -.2, s: .13, c, life: .22 }); continue; }
      g.save(); g.translate(x, y); g.rotate(p.a);
      if (p.el === 'ice') { g.fillStyle = '#e8fbff'; g.beginPath(); g.moveTo(.24, 0); g.lineTo(-.08, .09); g.lineTo(-.2, 0); g.lineTo(-.08, -.09); g.fill(); g.strokeStyle = c; g.lineWidth = .03; g.stroke(); }
      else if (p.el === 'nature') { g.fillStyle = '#d9c38a'; g.beginPath(); g.moveTo(.24, 0); g.lineTo(-.16, .06); g.lineTo(-.16, -.06); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(-.18, 0, .1, .05, .5, 0, TAU); g.fill(); }
      else { g.strokeStyle = '#eafff9'; g.lineWidth = .05; g.lineCap = 'round'; g.beginPath(); g.arc(-.12, 0, .2, -1, 1); g.stroke(); g.strokeStyle = c; g.beginPath(); g.arc(-.24, 0, .17, -.9, .9); g.stroke(); }
      g.restore();
    }
  }
  zig(g, p, amp) { const n = 6; g.beginPath(); g.moveTo(p.x, p.y); const dx = p.tx - p.x, dy = p.ty - p.y, L = Math.hypot(dx, dy) || 1; for (let i = 1; i < n; i++) { const o = Math.sin(p.seed * 7 + i * 5.3) * amp; g.lineTo(p.x + dx * i / n - dy / L * o, p.y + dy * i / n + dx / L * o); } g.lineTo(p.tx, p.ty); g.stroke(); }
  effects(g, dt) {
    const fx = this.fx; let j = 0;
    for (const p of fx) {
      p.life -= dt; if (p.life <= 0) { if (this.pool.length < 300) this.pool.push(p); continue; } fx[j++] = p; const a = p.life / p.max;
      if (p.vx !== undefined || p.vy !== undefined) { p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt; if (p.gr) p.vy += p.gr * dt; if (p.vx) { p.vx *= .95; } }
      if (!this.vis(p.x, p.y, 4)) continue;
      switch (p.k) {
        case 'glow': this.light(g, p.x, p.y, p.s * (1 + a), p.c, a * .6); break;
        case 'shard': case 'leaf': g.globalAlpha = a; g.fillStyle = p.c; g.save(); g.translate(p.x, p.y); g.rotate(p.a + p.life * 5); if (p.k === 'leaf') { g.beginPath(); g.ellipse(0, 0, p.s * .7, p.s * .32, 0, 0, TAU); g.fill(); } else { g.beginPath(); g.moveTo(p.s * .8, 0); g.lineTo(0, p.s * .3); g.lineTo(-p.s * .5, 0); g.lineTo(0, -p.s * .3); g.fill(); } g.restore(); g.globalAlpha = 1; break;
        case 'ring': { const r = p.r * (1 - a * a * .75); g.globalAlpha = a; g.strokeStyle = p.c; g.lineWidth = .05 + a * .07; g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.stroke(); if (p.fill) { g.globalAlpha = a * .22; g.fillStyle = p.c; g.fill(); } g.globalAlpha = 1; break; }
        case 'bolt': g.globalAlpha = a; g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round'; g.strokeStyle = p.c; g.lineWidth = p.thin ? .09 : .17; this.zig(g, p, p.thin ? .13 : .22); g.strokeStyle = '#fff'; g.lineWidth = p.thin ? .03 : .06; this.zig(g, p, p.thin ? .13 : .22); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; break;
        case 'beam': g.globalAlpha = a; g.strokeStyle = p.c; g.lineWidth = .06; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.tx, p.ty); g.stroke(); g.globalAlpha = 1; break;
        case 'slash': { const f = 1 - a; g.globalAlpha = a; g.strokeStyle = p.c; g.lineWidth = .12 * a; const mx = (p.x + p.tx) / 2 - (p.ty - p.y) * .12, my = (p.y + p.ty) / 2 + (p.tx - p.x) * .12; g.beginPath(); g.moveTo(p.x + (p.tx - p.x) * f * .5, p.y + (p.ty - p.y) * f * .5); g.quadraticCurveTo(mx, my, p.tx, p.ty); g.stroke(); g.globalAlpha = 1; break; }
        case 'text': g.globalAlpha = Math.min(1, a * 2); g.font = `800 ${p.s}px system-ui`; g.textAlign = 'center'; g.lineWidth = p.s * .22; g.strokeStyle = '#000c'; g.lineJoin = 'round'; g.strokeText(p.text, p.x, p.y); g.fillStyle = p.c; g.fillText(p.text, p.x, p.y); g.globalAlpha = 1; break;
      }
    }
    fx.length = j;
  }
  weather(g, x0, y0, x1, y1) {
    const w = this.sim.s.weather; if (!w || w === 'klar') return; const W = x1 - x0, H = y1 - y0, t = this.motion ? this.time : 0, n = Math.round((this.q.parts > 200 ? 90 : 35)), r = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return v - Math.floor(v); };
    if (w === 'nebel') { g.fillStyle = 'rgba(190,200,210,.17)'; g.fillRect(x0, y0, W, H); for (let i = 0; i < 6; i++) { const x = x0 + ((r(i, 1) * W * 1.6 + t * .3) % (W * 1.4)) - W * .2, y = y0 + r(i, 2) * H; this.light(g, x, y, W * .3, '#8895a5', .1); } return; }
    if (w === 'hitze') { g.fillStyle = 'rgba(255,120,30,.09)'; g.fillRect(x0, y0, W, H); return; }
    if (w === 'polarlicht') { for (let i = 0; i < 3; i++) { const q = g.createLinearGradient(0, y0, 0, y0 + H * .6); q.addColorStop(0, ['#4dffb8', '#7f8cff', '#ff7bd8'][i] + '30'); q.addColorStop(1, '#00000000'); g.fillStyle = q; g.beginPath(); g.moveTo(x0, y0); for (let k = 0; k <= 12; k++) g.lineTo(x0 + W * k / 12, y0 + H * (.25 + i * .1 + .08 * Math.sin(k + t * .6 + i * 2))); g.lineTo(x1, y0); g.fill(); } return; }
    g.lineCap = 'round'; const c = { regen: '#9cc8ff', schnee: '#fff', sturm: '#d5fff4', bluete: '#ffc0e4' }[w]; g.strokeStyle = g.fillStyle = c; g.globalAlpha = .5; g.lineWidth = .025;
    for (let i = 0; i < n; i++) { const sp = w === 'regen' ? 9 : w === 'sturm' ? 7 : 1, x = x0 + ((r(i, 1) * W + (w === 'sturm' ? t * sp : Math.sin(t + i) * .3) + W * 9) % W), y = y0 + ((r(i, 2) * H + (w === 'sturm' ? 0 : t * sp)) % H); g.beginPath(); if (w === 'regen') { g.moveTo(x, y); g.lineTo(x - .08, y + .42); g.stroke(); } else if (w === 'sturm') { g.moveTo(x, y); g.lineTo(x + .9, y); g.stroke(); } else { g.arc(x, y, .05, 0, TAU); g.fill(); } }
    g.globalAlpha = 1;
  }
}

// Darstellung der Partie auf Canvas 2D. Liest den Simulationszustand, verändert ihn aber nie.
import { TOWERS } from '../../data/towers.js';
import { SPECS } from '../../data/support.js';
import { ENEMIES, TRAITS } from '../../data/enemies.js';
import { WORLDS } from '../../data/worlds.js';
import { clamp, short } from '../core/util.js';
import { towerSprite, enemySprite, crystalSprite, glow, setSpriteScale } from './sprites.js';
import { HAZARDS, BOSS_ABILITIES } from '../../data/bosses.js';
import { drawBackground } from './background.js';

const TAU = Math.PI * 2, dec = (v) => (Math.round(v * 100) / 100).toLocaleString('de-DE');
export const EL_COLOR = { fire: '#ff8a3d', ice: '#8fe0ff', lightning: '#c9a2ff', earth: '#e0a354', support: '#f2cf74', kraft: SPECS.kraft.color, tempo: SPECS.tempo.color, krit: SPECS.krit.color, reichweite: SPECS.reichweite.color };
/** Farbe eines Turms; beim Supportturm nach Schwerpunkt oder Spezialisierung. */
const shownSpec = (t) => (t.type === 'support' ? (t.lv >= 3 ? t.spec : t.lv === 2 ? t.focus : null) : null);
const colorOf = (t) => EL_COLOR[shownSpec(t) || t.type];
const STATUS = { freeze: ['✱', '#bdf0ff'], stun: ['ϟ', '#ffe66b'], root: ['❖', '#e0a354'], burn: ['▲', '#ff8a3d'], cut: ['╱', '#ffb3b3'], slow: ['▼', '#8fc7ff'], vuln: ['◎', '#ff8fd8'], shield: ['⬡', '#8fd8ff'], plate: ['▣', '#d5dce8'], guard: ['⛨', '#ffe08a'], haste: ['»', '#a9f0df'] };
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
  /** Gesamtkarte zeigen; erneuter Aufruf kehrt zur vorherigen Ansicht zurück. */
  overview() { const c = this.cam, m = this.sim.map, z = this.minZoom(); if (this.back && Math.abs(c.z - z) < z * .02) { Object.assign(c, this.back); this.back = null; } else { this.back = { ...c }; c.z = z; c.x = m.w / 2; c.y = m.h / 2; } this.clampCam(); }
  clampCam() { const m = this.sim.map, c = this.cam, i = this.insets; c.z = clamp(c.z, this.minZoom() * .9, 130); const vw = (this.w - i.left - i.right) / c.z / 2, vh = (this.h - i.top - i.bottom) / c.z / 2; const f = (v, half, n) => (half * 2 >= n ? n / 2 : clamp(v, half - .6, n - half + .6)); c.x = f(c.x, vw, m.w); c.y = f(c.y, vh, m.h); }
  center() { const i = this.insets; return [(this.w + i.left - i.right) / 2, (this.h + i.top - i.bottom) / 2]; }
  toScreen(x, y) { const [cx, cy] = this.center(); return [(x - this.cam.x) * this.cam.z + cx, (y - this.cam.y) * this.cam.z + cy]; }
  toWorld(sx, sy) { const [cx, cy] = this.center(); return [(sx - cx) / this.cam.z + this.cam.x, (sy - cy) / this.cam.z + this.cam.y]; }
  cellAt(sx, sy) { const [x, y] = this.toWorld(sx, sy), a = Math.floor(x), b = Math.floor(y); return this.sim.grid.inside(a, b) ? this.sim.grid.idx(a, b) : -1; }
  pan(dx, dy) { this.cam.x -= dx / this.cam.z; this.cam.y -= dy / this.cam.z; this.clampCam(); }
  zoomAt(f, sx, sy) { const [a, b] = this.toWorld(sx, sy); this.cam.z *= f; this.clampCam(); const [c, d] = this.toWorld(sx, sy); this.cam.x += a - c; this.cam.y += b - d; this.clampCam(); }

  /* ---------- Effekte ---------- */
  add(o) { const max = this.motion ? this.q.parts : Math.min(70, this.q.parts); if (this.fx.length >= max) { if (!o.keep) return; this.pool.push(this.fx.shift()); } const p = this.pool.pop() || {}; for (const k in p) delete p[k]; Object.assign(p, o); p.life = p.max = o.life; this.fx.push(p); }
  burst(x, y, el, n, sp = 2, o = {}) { if (!this.motion) n = Math.ceil(n * .25); if (this.q.parts < 100) n = Math.ceil(n * .4); const c = EL_COLOR[el] || '#fff'; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (.3 + Math.random()); this.add({ k: el === 'earth' ? 'stone' : el === 'ice' ? 'shard' : 'glow', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (el === 'fire' ? .7 : 0), s: .1 + Math.random() * .16, c, life: .25 + Math.random() * .4, a: Math.random() * 6, gr: el === 'fire' ? -1.4 : el === 'earth' ? 3 : 0, ...o }); } }
  events(list) {
    for (const e of list) switch (e.t) {
      case 'shot': this.recoil ||= new Map(); this.recoil.set(e.id, .16); break;
      case 'bolt': this.add({ k: 'bolt', x: e.x, y: e.y, tx: e.tx, ty: e.ty, thin: e.thin, c: EL_COLOR.lightning, life: .16, keep: 1, seed: Math.random() * 99 }); this.burst(e.tx, e.ty, 'lightning', e.thin ? 2 : 4, 2.4); break;
      case 'beam': this.add({ k: 'beam', x: e.x, y: e.y, tx: e.tx, ty: e.ty, c: EL_COLOR[e.el], life: .2 }); break;
      case 'blast': this.add({ k: 'ring', x: e.x, y: e.y, r: e.r, c: EL_COLOR[e.el] || '#fff', life: e.big ? .4 : .26, fill: 1 }); if (e.big) this.burst(e.x, e.y, e.el, 12, 3); break;
      case 'nova': this.add({ k: 'ring', x: e.x, y: e.y, r: e.r, c: EL_COLOR[e.el], life: .6, fill: 1, keep: 1 }); this.burst(e.x, e.y, e.el, 18, e.r * 2.2); break;
      case 'dmg': if (!e.crit && Math.random() < .6) this.burst(e.x, e.y, e.el, 1, 1.8, { s: .09 }); if (this.settings.numbers && (e.crit || (this.q.parts > 200 && this.cam.z > 34))) this.add({ k: 'text', x: e.x + (Math.random() - .5) * .3, y: e.y - .45, vy: -1, text: short(e.v) + (e.crit ? '!' : ''), c: e.crit ? '#ffd95e' : '#fff', s: e.crit ? .36 : .22, life: e.crit ? .75 : .45 }); if (e.crit) this.burst(e.x, e.y, e.el, 3, 3.2, { s: .1 }); break;
      case 'death': this.burst(e.x, e.y, e.el in EL_COLOR ? e.el : 'support', 6, 2.6); if (e.gold) this.add({ k: 'text', x: e.x, y: e.y - .2, vy: -.7, text: '+' + e.gold, c: '#ffcf5a', s: .24, life: .8 }); break;
      case 'bossdeath': for (const el of ['fire', 'ice', 'lightning', 'earth']) this.burst(e.x, e.y, el, 16, 4.5); this.add({ k: 'ring', x: e.x, y: e.y, r: 4, c: '#fff', life: .9, fill: 1, keep: 1 }); this.shake = .5; break;
      case 'bosswarn': this.add({ k: 'text', x: e.x, y: e.y - 1.5, vy: -.25, text: '⚠ ' + BOSS_ABILITIES[e.a].name, c: '#ffd27a', s: .34, life: 1.6, keep: 1 }); break;
      case 'phase': this.add({ k: 'ring', x: e.x, y: e.y, r: 3.2, c: '#ffcf6b', life: .9, fill: 1, keep: 1 }); this.add({ k: 'text', x: e.x, y: e.y - 1.9, vy: -.3, text: `Phase ${e.n}`, c: '#fff2c9', s: .46, life: 1.8, keep: 1 }); this.burst(e.x, e.y, 'support', 26, 4); this.shake = Math.max(this.shake, .35); break;
      case 'shift': this.add({ k: 'ring', x: e.x, y: e.y, r: 1.6, c: EL_COLOR[e.el], life: .7, fill: 1, keep: 1 }); this.burst(e.x, e.y, e.el, 14, 2.6); break;
      case 'fade': this.burst(e.x, e.y, 'support', 8, 1.4); break;
      case 'bossability': this.add({ k: 'ring', x: e.x, y: e.y, r: 2.4, c: '#ff5d6c', life: .5, keep: 1 }); break;
      case 'pulse': { const c = EL_COLOR[e.spec]; for (let i = 0; i < (e.spec === 'reichweite' ? 3 : 1); i++) this.add({ k: 'ring', x: e.x, y: e.y, r: e.r * (1 - i * .28), c, life: .7 - i * .12, fill: !i, keep: 1 }); this.burst(e.x, e.y - .4, e.spec, 10, e.r * 1.6); break; }
      case 'heal': this.add({ k: 'ring', x: e.x, y: e.y, r: e.r, c: '#8dffb0', life: .5 }); break;
      case 'knock': this.burst(e.x, e.y, 'earth', 5, 2); break;
      case 'crystal': this.add({ k: 'ring', x: e.x, y: e.y, r: 1.4, c: '#ff5d6c', life: .5, fill: 1, keep: 1 }); this.shake = Math.max(this.shake, .3); break;
      case 'build': this.add({ k: 'ring', x: e.x, y: e.y, r: 1, c: EL_COLOR[e.type], life: .4, keep: 1 }); this.burst(e.x, e.y + .2, e.type, 12, 2); break;
      case 'level': this.add({ k: 'ring', x: e.x, y: e.y, r: e.evo ? 2.2 : 1, c: '#ffd86b', life: e.evo ? .9 : .45, keep: 1, fill: e.evo }); this.burst(e.x, e.y, e.spec || e.type, e.evo ? 40 : 10, e.evo ? 4 : 2); break;
      case 'upgrade': this.burst(e.x, e.y, e.spec || e.type, 7, 1.6); break;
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
    this.mist(g, vx0, vy0, vx1, vy1); this.zones(g); this.hazards(g); this.preview(g);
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
    const img = towerSprite(t.type, t.lv, shownSpec(t)), W = 1.2, H = W * 1.42, c = colorOf(t), tm = this.time + t.id; let dy = 0, sc = 1;
    if (this.recoil?.has(t.id)) { const r = this.recoil.get(t.id) - 1 / 60; if (r <= 0) this.recoil.delete(t.id); else { this.recoil.set(t.id, r); sc = 1 + r * .35; dy = r * .15; } }
    if (this.view.selected === t.id) { g.strokeStyle = '#fff'; g.lineWidth = .045; g.setLineDash([.16, .1]); g.lineDashOffset = -this.time * .5; g.beginPath(); g.ellipse(t.x, t.y + .22, .58, .26, 0, 0, TAU); g.stroke(); g.setLineDash([]); }
    this.sprite(g, img, t.x - W * sc / 2, t.y + .4 - H * sc + dy, W * sc, H * sc);
    const top = t.y - .64; // lebendige Magie über dem Turm
    if (this.q.parts > 100) {
      this.light(g, t.x, top + .1, (.3 + t.lv * .02) * (1 + .12 * Math.sin(tm * 3)), c, .3 + t.lv * .02);
      if (this.motion && t.type === 'fire' && Math.random() < .05 + t.lv * .006) this.add({ k: 'glow', x: t.x + (Math.random() - .5) * .3, y: top, vx: 0, vy: -.7, s: .07, c, life: .6, gr: -.5 });
      if (t.type === 'lightning' && Math.random() < .015) this.add({ k: 'bolt', x: t.x - .2, y: top + .2, tx: t.x + .25, ty: top - .05, thin: 1, c, life: .1, seed: Math.random() * 99 });
      if (this.motion && t.type === 'earth' && Math.random() < .01) this.add({ k: 'stone', x: t.x + (Math.random() - .5) * .5, y: top + .3, vx: 0, vy: -.5, s: .06, c, life: 1.1, gr: .8, a: 0 });
    }
    if (t.type === 'support') this.supportFx(g, t, c, top);
    if (t.pa > 0) { g.strokeStyle = c; g.globalAlpha = .6; g.lineWidth = .05; g.beginPath(); g.ellipse(t.x, t.y + .2, .6 + .06 * Math.sin(tm * 8), .3, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    if (t.hs < 1 || t.hd < 1) { g.font = 'bold .26px system-ui'; g.textAlign = 'center'; g.lineWidth = .06; g.strokeStyle = '#000'; const q = t.hd < 1 ? '⚔↓' : '⏷'; g.strokeText(q, t.x + .4, t.y - .6); g.fillStyle = '#ffb08a'; g.fillText(q, t.x + .4, t.y - .6); }
    if (this.settings.colorblind || this.cam.z > 62) { g.font = 'bold .24px system-ui'; g.textAlign = 'center'; g.lineWidth = .06; g.strokeStyle = '#000'; const s = (this.settings.colorblind ? (SPECS[shownSpec(t)]?.symbol || TOWERS[t.type].symbol) + '\ufe0e ' : '') + t.lv; g.strokeText(s, t.x, t.y + .5); g.fillStyle = '#fff'; g.fillText(s, t.x, t.y + .5); }
  }
  /** Eigene Bewegung je Spezialisierung, mit der Stufe stärker. Ohne Partikel, daher auch auf Smartphones günstig. */
  supportFx(g, t, c, top) {
    const sp = shownSpec(t), tm = this.motion ? this.time + t.id * .37 : 0, y = top + .12, f = .35 + t.lv * .035; g.strokeStyle = c; g.lineCap = 'round';
    if (sp === 'tempo') { const q = (tm * 2.2) % 1; g.globalAlpha = (1 - q) * f; g.lineWidth = .05; g.beginPath(); g.arc(t.x, y, .2 + q * .34, 0, TAU); g.stroke(); }
    else if (sp === 'krit') { g.globalAlpha = f; g.lineWidth = .035; const r = .44 + Math.sin(tm * 2) * .03; for (let i = 0; i < 4; i++) { const a = tm * .8 + i * Math.PI / 2; g.beginPath(); g.arc(t.x, y, r, a, a + .7); g.stroke(); } }
    else if (sp === 'reichweite') for (let i = 0; i < (t.lv >= 10 ? 3 : 2); i++) { const q = (tm * .45 + i / 3) % 1; g.globalAlpha = (1 - q) * f; g.lineWidth = .03; g.beginPath(); g.ellipse(t.x, t.y + .18, .3 + q * .5, (.3 + q * .5) * .5, 0, 0, TAU); g.stroke(); }
    else if (sp === 'kraft') { this.light(g, t.x, y, .3 + .06 * Math.sin(tm * 2.4) + t.lv * .012, SPECS.kraft.glow, f * .7); if (this.motion && this.q.parts > 100 && Math.random() < .012 + t.lv * .003) this.add({ k: 'glow', x: t.x + (Math.random() - .5) * .4, y: t.y - .1, vx: 0, vy: -.6, s: .07, c, life: .7 }); }
    else for (let i = 0; i < 4; i++) { const a = tm * 1.1 + i * Math.PI / 2; g.globalAlpha = .9; g.fillStyle = [EL_COLOR.kraft, EL_COLOR.tempo, EL_COLOR.krit, EL_COLOR.reichweite][i]; g.beginPath(); g.arc(t.x + Math.cos(a) * .36, y + Math.sin(a) * .13, .038, 0, TAU); g.fill(); }
    if (t.ba > 0) { g.globalAlpha = .5; g.strokeStyle = '#fff'; g.lineWidth = .03; g.beginPath(); g.ellipse(t.x, t.y + .22, .55, .25, 0, 0, TAU); g.stroke(); }
    g.globalAlpha = 1;
  }
  enemy(g, e, x, y) {
    const a = ENEMIES[e.kind], img = enemySprite(e.kind, e.w), still = !!e.cc, bob = still ? 0 : Math.abs(Math.sin(this.time * (4 + e.spd * 3) + e.id)) * .07, big = e.kind === 'boss' || e.kind === 'schatten', W = e.kind === 'boss' ? 2 : e.kind === 'schatten' ? 1.35 : a.size * 1.45 * (e.small ? .75 : 1) * (e.elite ? 1.2 : 1), H = big ? W * 172 / 160 : W;
    if (e.elite) this.laurel(g, x, y + .3, W); if (e.id === this.view.foe) { g.strokeStyle = '#ffe08a'; g.lineWidth = .05; g.setLineDash([.14, .1]); g.lineDashOffset = -this.time * .6; g.beginPath(); g.ellipse(x, y + .3, W * .5, W * .22, 0, 0, TAU); g.stroke(); g.setLineDash([]); }
    if (e.cast) this.telegraph(g, e, x, y); if (e.kind === 'schatten') g.globalAlpha = .6;
    const flip = Math.abs(e.x - e.px) > .002 ? (e.x < e.px) : e.flip; if (flip !== undefined && !still) this.flips ||= new WeakMap(), this.flips.set(e, flip); const f = this.flips?.get(e);
    if (e.van > 0) g.globalAlpha = .35;
    if (e.pl > 0) this.light(g, x, y, 1.1, '#9fb0c8', .5);
    if (f) { g.save(); g.translate(x, 0); g.scale(-1, 1); this.sprite(g, img, -W / 2, y + .34 - H - bob, W, H); g.restore(); } else this.sprite(g, img, x - W / 2, y + .34 - H - bob, W, H);
    g.globalAlpha = 1;
    if (e.cc?.k === 'freeze') { g.fillStyle = 'rgba(150,225,255,.5)'; g.strokeStyle = '#e8fbff'; g.lineWidth = .03; g.beginPath(); g.moveTo(x - W * .4, y + .3); g.lineTo(x - W * .46, y - H * .5); g.lineTo(x, y - H * .85); g.lineTo(x + W * .46, y - H * .5); g.lineTo(x + W * .4, y + .3); g.closePath(); g.fill(); g.stroke(); }
    else if (e.cc?.k === 'root') { g.strokeStyle = '#b98645'; g.lineWidth = .07; g.lineCap = 'round'; g.beginPath(); for (const d of [-.3, 0, .3]) { g.moveTo(x + d * W, y + .34); g.quadraticCurveTo(x + d * W * 1.6, y, x + d * W * .4, y - .16); } g.stroke(); }
    else if (e.cc) for (let i = 0; i < 3; i++) { const q = this.time * 5 + i * 2.1; g.fillStyle = '#ffe66b'; g.beginPath(); g.arc(x + Math.cos(q) * .26, y - H * .75 + Math.sin(q) * .08, .045, 0, TAU); g.fill(); }
    if (this.q.parts > 100 && this.motion) { if (e.dot.some((d) => d.k === 'burn') && Math.random() < .2) this.add({ k: 'glow', x: x + (Math.random() - .5) * W * .5, y: y - W * .3, vx: 0, vy: -1, s: .1, c: EL_COLOR.fire, life: .4 }); }
  }
  /** Goldener Kranz unter Elitegegnern: Form statt nur Farbe. */
  laurel(g, x, y, W) { g.strokeStyle = '#f0c45c'; g.lineWidth = .045; g.beginPath(); g.ellipse(x, y, W * .46, W * .19, 0, 0, TAU); g.stroke(); g.fillStyle = '#f0c45c'; for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + this.time * .4, X = x + Math.cos(a) * W * .46, Y = y + Math.sin(a) * W * .19; g.beginPath(); g.moveTo(X, Y - .1); g.lineTo(X + .045, Y); g.lineTo(X - .045, Y); g.fill(); } }
  /** Sichtbare Ankündigung einer Bossfähigkeit: sich füllender Ring am Boss und Umriss des Zielgebiets. */
  telegraph(g, e, x, y) {
    const c = e.cast, f = 1 - clamp(c.t / c.d, 0, 1); g.strokeStyle = '#ffcf6b'; g.lineWidth = .08; g.beginPath(); g.arc(x, y - .3, 1.15, -Math.PI / 2, -Math.PI / 2 + TAU * f); g.stroke();
    if (!c.k) return; const H = HAZARDS[c.k]; g.setLineDash([.22, .16]); g.strokeStyle = H.color; g.lineWidth = .07; g.beginPath(); g.arc(c.x, c.y, H.r, 0, TAU); g.stroke(); g.setLineDash([]); g.globalAlpha = .12 + f * .22; g.fillStyle = H.color; g.beginPath(); g.arc(c.x, c.y, H.r * f, 0, TAU); g.fill(); g.globalAlpha = 1;
  }
  /** Zeitlich begrenzte Umgebungseffekte der Bosse mit eigener Musterung je Art. */
  hazards(g) {
    for (const z of this.sim.s.hazards) {
      const H = HAZARDS[z.k]; if (!this.vis(z.x, z.y, z.r + 1)) continue; const f = clamp(Math.min(z.t, z.d - z.t + .3) / .5, 0, 1), tm = this.motion ? this.time : 0; g.globalAlpha = .26 * f; g.fillStyle = H.color; g.beginPath(); g.arc(z.x, z.y, z.r, 0, TAU); g.fill();
      g.globalAlpha = .85 * f; g.strokeStyle = H.color; g.lineWidth = .05; g.beginPath(); g.arc(z.x, z.y, z.r, 0, TAU); g.stroke(); g.lineCap = 'round';
      const n = 9; for (let i = 0; i < n; i++) {
        const a = i * 2.4, d = z.r * .85 * Math.sqrt((i + .5) / n), x = z.x + Math.cos(a) * d, y = z.y + Math.sin(a) * d; g.beginPath(); g.lineWidth = .05;
        if (z.k === 'wurzel') { g.moveTo(x - .2, y + .12); g.quadraticCurveTo(x - .05, y - .25, x + .1, y); g.quadraticCurveTo(x + .16, y + .12, x + .26, y - .06); g.lineWidth = .08; }
        else if (z.k === 'frost') for (let k = 0; k < 3; k++) { const q = k * 1.047; g.moveTo(x - Math.cos(q) * .16, y - Math.sin(q) * .16); g.lineTo(x + Math.cos(q) * .16, y + Math.sin(q) * .16); }
        else if (z.k === 'stoer') { const j = Math.sin(tm * 9 + i) * .08; g.moveTo(x - .18, y - .1); g.lineTo(x + j, y + .04); g.lineTo(x - .02 + j, y - .04); g.lineTo(x + .18, y + .12); }
        else if (z.k === 'wind') { const q = (tm * .8 + i * .3) % 1; g.moveTo(x - .3 + q * .3, y); g.lineTo(x + q * .3, y); }
        else if (z.k === 'wasser') g.arc(x, y + Math.sin(tm * 2 + i) * .05, .15, Math.PI * .1, Math.PI * .9);
        else if (z.k === 'lava') { g.arc(x, y, .06 + .04 * Math.sin(tm * 4 + i), 0, TAU); }
        else if (z.k === 'leere') { g.arc(x, y, .14, tm * 2 + i, tm * 2 + i + 4); }
        else g.ellipse(x, y, .16, .07, i, 0, TAU);
        g.stroke();
      }
      g.globalAlpha = 1;
    }
  }
  /** Ziehender Bodennebel, nur bei voller Bewegung und mittlerer oder hoher Qualität. */
  mist(g, x0, y0, x1, y1) { if (!this.motion || this.q.parts < 200) return; const W = x1 - x0, H = y1 - y0, m = this.sim.map, c = WORLDS[this.sim.cfg.world - 1].pal.accent; for (let i = 0; i < 5; i++) { const x = ((i * 7.3 + this.time * (.12 + i * .02)) % (m.w + 8)) - 4, y = (i * 5.7 + 2) % m.h, r = 3.2 + i % 3; if (x + r < x0 || x - r > x0 + W || y + r < y0 || y - r > y0 + H) continue; this.light(g, x, y, r, c, .05); } }
  bars(g, e, x, y) {
    const a = ENEMIES[e.kind], top = e.kind === 'boss' ? 2.1 : e.kind === 'schatten' ? 1.45 : a.size * 1.45 * (e.elite ? 1.2 : 1), w = e.kind === 'boss' ? 1.5 : a.boss ? 1.15 : .72 * (e.small ? .7 : 1), h = a.boss ? .13 : .085, H = top, X = x - w / 2, Y = y + .3 - H; const f = clamp(e.hp / e.max, 0, 1);
    g.fillStyle = '#000b'; g.fillRect(X - .03, Y - .03, w + .06, h + .06); g.fillStyle = this.settings.colorblind ? '#ffd24a' : f > .5 ? '#69d95f' : f > .25 ? '#ffc23d' : '#ff5148'; g.fillRect(X, Y, w * f, h);
    if (e.armor > 0) { g.fillStyle = '#c4cedd'; g.fillRect(X, Y + h - .025, w * f, .025); }
    if (e.sh > 0 && e.shMax > 0) { g.fillStyle = '#6fd0ff'; g.fillRect(X, Y - .075, w * clamp(e.sh / e.shMax, 0, 1), .05); }
    if (this.cam.z < 24 && !a.boss) return;
    const ic = []; if (e.sh > 0) ic.push('shield'); if (e.pl > 0) ic.push('plate'); if (e.gd < 1) ic.push('guard'); if (e.sp > 0 || e.hs > 0 || e.gu > 0) ic.push('haste'); if (e.cc) ic.push(e.cc.k); for (const d of e.dot) if (STATUS[d.k]) ic.push(d.k); for (const k in e.sl) { ic.push('slow'); break; } for (const k in e.vu) { ic.push('vuln'); break; }
    g.font = `bold ${a.boss ? .27 : .2}px system-ui`; g.textAlign = 'center'; g.lineWidth = .05; g.strokeStyle = '#000'; const st = a.boss ? .3 : .21; let cx = x - (ic.length - 1) * st / 2;
    for (const k of ic) { const [s, c] = STATUS[k]; g.strokeText(s, cx, Y - .11); g.fillStyle = c; g.fillText(s, cx, Y - .11); cx += st; }
    if (this.cam.z > 40 && e.tr.length) { const s = e.tr.map((t) => TRAITS[t].symbol).join(''); g.font = 'bold .16px system-ui'; g.textAlign = 'left'; g.strokeText(s, X + w + .05, Y + h); g.fillStyle = '#fff'; g.fillText(s, X + w + .05, Y + h); }
    if (e.van > 0) { g.font = 'bold .2px system-ui'; g.textAlign = 'center'; g.fillStyle = '#c9b4ff'; g.fillText('nicht anvisierbar', x, Y - .36); }
  }
  crystal(g, x, y, s) { const f = s.hp / s.maxHp, img = crystalSprite(f), b = this.motion ? Math.sin(this.time * 1.6) * .05 : 0; this.light(g, x, y - .4, 1.5 + b * 3, '#7fdcff', .28 + f * .25); this.sprite(g, img, x - .75, y + .42 - 1.95 + b, 1.5, 1.95); if (s.shield > 0) { g.strokeStyle = '#8fe0ff'; g.globalAlpha = .55; g.lineWidth = .05; g.beginPath(); g.arc(x, y - .45, 1 + b, 0, TAU); g.stroke(); g.fillStyle = '#8fe0ff18'; g.fill(); g.globalAlpha = 1; } }
  zones(g) {
    for (const z of this.sim.s.zones) {
      if (!this.vis(z.x, z.y, z.r + 1)) continue; const c = EL_COLOR[z.el], f = clamp(z.t / .5, 0, 1); g.globalAlpha = .5 * f;
      if (z.k === 'after') { g.globalAlpha = 1; continue; }
      if (z.k === 'ground') { const q = g.createRadialGradient(z.x, z.y, 0, z.x, z.y, z.r); q.addColorStop(0, '#ffd77a'); q.addColorStop(.4, '#ff6a24'); q.addColorStop(1, '#ff3a0000'); g.fillStyle = q; g.beginPath(); g.ellipse(z.x, z.y + .1, z.r, z.r * .8, 0, 0, TAU); g.fill(); if (this.motion && Math.random() < .08) this.add({ k: 'glow', x: z.x + (Math.random() - .5) * z.r, y: z.y, vx: 0, vy: -.8, s: .08, c: EL_COLOR.fire, life: .5 }); }
      else { const j = this.motion ? Math.sin(this.time * 34) * .03 : 0; g.fillStyle = '#3a2a18'; g.globalAlpha = .4 * f; g.beginPath(); g.ellipse(z.x, z.y + .05, z.r, z.r * .92, 0, 0, TAU); g.fill(); g.globalAlpha = .9 * f; g.strokeStyle = c; g.lineWidth = .05; g.lineJoin = 'round'; for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + .3; g.beginPath(); g.moveTo(z.x + j, z.y + j); for (let k = 1; k <= 3; k++) { const q = a + (k % 2 ? .16 : -.13), d = z.r * k / 3.1; g.lineTo(z.x + Math.cos(q) * d + j, z.y + Math.sin(q) * d * .92 + j); } g.stroke(); } }
      g.globalAlpha = 1;
    }
  }
  /** Reichweite als durchgezogener, Auraradius als gepunkteter Kreis; `label` steht in gleichbleibender Größe am oberen Rand. */
  rangeRing(g, x, y, r, c, label = '', aura = false, next = 0) {
    g.fillStyle = c + (aura ? '14' : '1c'); g.strokeStyle = c + 'd0'; g.lineWidth = Math.max(.045, 1.6 / this.cam.z); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); if (aura) g.setLineDash([.05, .16]); g.lineCap = 'round'; g.stroke(); g.setLineDash([]);
    if (next > r + .01) { g.globalAlpha = .75; g.setLineDash([.2, .16]); g.lineWidth = Math.max(.03, 1.2 / this.cam.z); g.strokeStyle = '#fff2c9'; g.beginPath(); g.arc(x, y, next, 0, TAU); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    if (label) { const q = 12.5 / this.cam.z, R0 = Math.max(r, next), low = this.toScreen(x, y - R0)[1] < this.insets.top + 22, Y = low ? y + R0 + q * 1.5 : y - R0 - q * .5; g.font = `700 ${q}px system-ui`; g.textAlign = 'center'; const w = g.measureText(label).width + q; g.fillStyle = 'rgba(14,10,20,.86)'; g.beginPath(); g.roundRect(x - w / 2, Y - q * 1.05, w, q * 1.5, q * .4); g.fill(); g.strokeStyle = c; g.lineWidth = q * .08; g.stroke(); g.fillStyle = '#fff6df'; g.fillText(label, x, Y + q * .06); }
  }
  preview(g) {
    const v = this.view, sim = this.sim, m = sim.map; const showRoute = v.route || sim.s.phase === 'break';
    if (showRoute) {
      g.lineWidth = .09; g.setLineDash([.28, .24]); g.lineDashOffset = this.motion ? -this.time * 1.4 : 0; g.lineCap = 'round'; g.lineJoin = 'round';
      const key = sim.grid.version; if (this.rk !== key) { this.rk = key; this.rc = sim.routes(); }
      for (const r of v.routes || this.rc) { if (!r) continue; g.strokeStyle = v.routes ? '#ffe08a' : '#ffffff70'; g.beginPath(); r.forEach((c, i) => { const x = c % m.w + .5, y = ((c / m.w) | 0) + .5; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); }
      g.setLineDash([]);
    }
    if (v.placing) { g.fillStyle = '#ffffff10'; for (let i = 0; i < m.cells.length; i++) if (sim.grid.buildable(i)) { const x = i % m.w, y = (i / m.w) | 0; if (this.vis(x, y)) { const hi = sim.grid.isHigh(i); g.fillStyle = hi ? '#ffd86b40' : '#8dffa018'; g.fillRect(x + .05, y + .05, .9, .9); } } }
    if (sim.s.phase === 'break' && m.spawns.length > 1) this.gates(g, m, sim.wavePlan().gates); else if (m.spawns.length > 1) this.gates(g, m, []);
    if (v.selected) {
      const t = sim.towerById(v.selected), rt = t && sim.rt.get(t.id);
      if (rt) {
        this.rangeRing(g, t.x, t.y, rt.range, colorOf(t), `${rt.support ? 'Aura' : 'Reichweite'} ${dec(rt.range)}${v.next > rt.range + .01 ? ' → ' + dec(v.next) : ''}`, !!rt.support, v.next);
        // Verbindungen: Supportturm → unterstützte Türme, Angriffsturm → Supporttürme, die auf ihn wirken
        const links = rt.support ? rt.targets.map((i) => [sim.towerById(i), colorOf(t)]) : rt.from.map((f) => { const o = sim.towerById(f.id); return [o, o && colorOf(o)]; });
        for (const [o, c] of links) if (o) { g.strokeStyle = c; g.globalAlpha = .65; g.lineWidth = .05; g.beginPath(); g.moveTo(t.x, t.y); g.lineTo(o.x, o.y); g.stroke(); g.globalAlpha = 1; g.lineWidth = .07; g.beginPath(); g.ellipse(o.x, o.y + .2, .56, .3, 0, 0, TAU); g.stroke(); }
      }
    }
    if (v.cell >= 0 && !v.ghost) { const x = v.cell % m.w, y = (v.cell / m.w) | 0; g.strokeStyle = '#ffe08a'; g.lineWidth = .06; g.strokeRect(x + .05, y + .05, .9, .9); }
    if (v.ghost) { const { type, cell, ok, range } = v.ghost, x = cell % m.w + .5, y = ((cell / m.w) | 0) + .5, c = ok ? EL_COLOR[type] : '#ff4d4d'; this.rangeRing(g, x, y, range, c, `${type === 'support' ? 'Aura' : 'Reichweite'} ${dec(range)}${v.ghost.high ? ' ▲ erhöht' : ''}`, type === 'support'); g.fillStyle = (ok ? '#7dff8a' : '#ff4d4d') + '55'; g.fillRect(x - .5, y - .5, 1, 1); g.globalAlpha = ok ? .85 : .45; this.sprite(g, towerSprite(type, 1), x - .6, y + .4 - 1.7, 1.2, 1.7); g.globalAlpha = 1; if (!ok) { g.strokeStyle = '#ff4d4d'; g.lineWidth = .09; g.beginPath(); g.moveTo(x - .3, y - .3); g.lineTo(x + .3, y + .3); g.moveTo(x + .3, y - .3); g.lineTo(x - .3, y + .3); g.stroke(); } }
  }
  /** Beschriftete Eingänge; Angriffspunkte der nächsten Welle pulsieren mit Pfeil. */
  gates(g, m, active) { m.spawns.forEach((c, i) => { const x = c % m.w + .5, y = ((c / m.w) | 0) + .5, on = active.includes(i), q = Math.max(.3, 13 / this.cam.z), b = on && this.motion ? 1 + .12 * Math.sin(this.time * 5) : 1; g.fillStyle = on ? '#b3261e' : '#2a2431'; g.strokeStyle = on ? '#ffd27a' : '#7d7060'; g.lineWidth = q * .14; g.beginPath(); g.arc(x, y, q * .85 * b, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = `800 ${q * 1.1}px system-ui`; g.textAlign = 'center'; g.fillText('ABCDE'[i], x, y + q * .4); }); }
  projectiles(g, s, alpha) {
    for (const p of s.projectiles) {
      if (p.w > 0 || !this.vis(p.x, p.y)) continue; const c = EL_COLOR[p.el], x = p.x + Math.cos(p.a) * p.sp * alpha / 30, y = p.y + Math.sin(p.a) * p.sp * alpha / 30;
      if (p.el === 'fire') { this.light(g, x, y, .34, '#ff7a2a'); this.light(g, x, y, .17, '#ffe08a'); if (this.q.parts > 100 && Math.random() < .5) this.add({ k: 'glow', x, y, vx: 0, vy: -.2, s: .13, c, life: .22 }); continue; }
      g.save(); g.translate(x, y); g.rotate(p.a);
      if (p.el === 'ice') { g.fillStyle = '#e8fbff'; g.beginPath(); g.moveTo(.24, 0); g.lineTo(-.08, .09); g.lineTo(-.2, 0); g.lineTo(-.08, -.09); g.fill(); g.strokeStyle = c; g.lineWidth = .03; g.stroke(); }
      else { g.rotate(this.time * 6 + p.x); g.fillStyle = '#6f655b'; g.beginPath(); for (let i = 0; i < 7; i++) { const a = i * TAU / 7, d = i % 2 ? .2 : .25; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d); } g.closePath(); g.fill(); g.strokeStyle = '#2b231b'; g.lineWidth = .035; g.stroke(); g.fillStyle = '#b5a894'; g.beginPath(); g.moveTo(-.12, -.16); g.lineTo(.06, -.19); g.lineTo(.02, -.02); g.lineTo(-.14, .02); g.fill(); g.strokeStyle = c; g.lineWidth = .04; g.beginPath(); g.moveTo(-.08, .12); g.lineTo(.04, .02); g.lineTo(.16, .08); g.stroke(); }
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
        case 'shard': case 'stone': g.globalAlpha = a; g.fillStyle = p.c; g.save(); g.translate(p.x, p.y); g.rotate(p.a + p.life * 5); if (p.k === 'stone') { g.beginPath(); g.moveTo(-p.s * .5, -p.s * .3); g.lineTo(p.s * .3, -p.s * .5); g.lineTo(p.s * .55, p.s * .2); g.lineTo(-p.s * .2, p.s * .5); g.fill(); } else { g.beginPath(); g.moveTo(p.s * .8, 0); g.lineTo(0, p.s * .3); g.lineTo(-p.s * .5, 0); g.lineTo(0, -p.s * .3); g.fill(); } g.restore(); g.globalAlpha = 1; break;
        case 'ring': { const r = p.r * (1 - a * a * .75); g.globalAlpha = a; g.strokeStyle = p.c; g.lineWidth = .05 + a * .07; g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.stroke(); if (p.fill) { g.globalAlpha = a * .22; g.fillStyle = p.c; g.fill(); } g.globalAlpha = 1; break; }
        case 'bolt': g.globalAlpha = a; g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round'; g.strokeStyle = p.c; g.lineWidth = p.thin ? .09 : .17; this.zig(g, p, p.thin ? .13 : .22); g.strokeStyle = '#fff'; g.lineWidth = p.thin ? .03 : .06; this.zig(g, p, p.thin ? .13 : .22); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; break;
        case 'beam': g.globalAlpha = a; g.strokeStyle = p.c; g.lineWidth = .06; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.tx, p.ty); g.stroke(); g.globalAlpha = 1; break;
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
    g.lineCap = 'round'; const c = { regen: '#9cc8ff', schnee: '#fff', sturm: '#d5fff4', staub: '#e0b878' }[w]; g.strokeStyle = g.fillStyle = c; g.globalAlpha = .5; g.lineWidth = .025;
    for (let i = 0; i < n; i++) { const sp = w === 'regen' ? 9 : w === 'sturm' ? 7 : 1, x = x0 + ((r(i, 1) * W + (w === 'sturm' ? t * sp : Math.sin(t + i) * .3) + W * 9) % W), y = y0 + ((r(i, 2) * H + (w === 'sturm' ? 0 : t * sp)) % H); g.beginPath(); if (w === 'regen') { g.moveTo(x, y); g.lineTo(x - .08, y + .42); g.stroke(); } else if (w === 'sturm') { g.moveTo(x, y); g.lineTo(x + .9, y); g.stroke(); } else { g.arc(x, y, .05, 0, TAU); g.fill(); } }
    g.globalAlpha = 1;
  }
}

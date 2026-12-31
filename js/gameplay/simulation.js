// Spielsimulation ohne DOM. Der gesamte Zustand `s` ist reines JSON und damit speicherbar.
import { BALANCE as B, DIFFICULTIES } from '../../data/balance.js';
import { TOWERS, TOWER_IDS, evolveLevel } from '../../data/towers.js';
import { SUPPORT as S, SPECS } from '../../data/support.js';
import { WEATHER } from '../../data/modes.js';
import { checkObjective } from '../../data/objectives.js';
import { WORLDS } from '../../data/worlds.js';
import { Rng, hash } from '../core/util.js';
import { Grid } from '../pathfinding/grid.js';
import { generateMap } from '../pathfinding/mapgen.js';
import { allTotals } from '../skills/tree.js';
import { ZERO, recomputeStats, levelCost, upgradeCost, switchCost } from '../towers/stats.js';
import { updateTower, updateProjectiles, updateZones } from './combat.js';
import { makeEnemy, updateEnemy, updateHazards } from '../enemies/enemies.js';
import { HAZARDS } from '../../data/bosses.js';
import { WAVES } from '../../data/waves.js';
import { buildWave } from './waves.js';

export const RUN_VERSION = 3; // 3: fünf Turmarten, neue Karten, Bossphasen

export class Simulation {
  /** @param {object} cfg Partiekonfiguration (siehe gameplay/modes.js)  @param {object} skills Freischaltungen des Profils  @param {object|null} saved gespeicherter Zustand */
  constructor(cfg, skills = {}, saved = null) {
    this.cfg = cfg; this.map = generateMap(cfg.map, cfg.seed); this.grid = new Grid(this.map);
    this.events = []; this.rt = new Map(); this.emap = new Map(); this.tmap = new Map(); this.dirty = true; this.waveCache = new Map();
    this.setSkills(skills);
    const L = Math.max(...this.map.spawns.map((x) => this.grid.dist[x]));
    cfg.speed = Math.min(1.9, Math.max(1, L / 55)); // lange Wege: Gegner laufen etwas schneller
    cfg.routeMul = WAVES.routeFactor(Math.min(...this.map.spawns.map((x) => this.grid.dist[x])) / cfg.speed);
    if (saved) this.restore(saved); else this.reset();
  }
  setSkills(skills) {
    const t = allTotals(skills); this.k = {};
    for (const id of [...TOWER_IDS, 'crystal']) this.k[id] = Object.assign(Object.create(ZERO), t[id]);
    this.dirty = true;
  }
  skill(type) { return this.k[type]; }
  get allowed() { return this.cfg.allowed || TOWER_IDS; }
  get R() { return this.cfg.rules || {}; }

  reset() {
    const c = this.k.crystal, hp = Math.round((B.crystal.hp + c.cHp) * (1 + c.cHpPct) * (this.R.crystalMul || 1));
    this.s = {
      v: RUN_VERSION, runId: this.cfg.runId || 'run', tick: 0, time: 0, rng: hash(this.cfg.seed, this.cfg.runId || 0), gold: this.startGold(),
      hp, maxHp: hp, shield: c.cShield, maxShield: c.cShield, spark: 0, firstHit: 0, regen: 0,
      wave: 0, phase: 'break', countdown: this.pauseTime() * 1.5, waveTime: 0, queue: [], weather: 'klar', nextId: 1,
      towers: [], enemies: [], projectiles: [], zones: [], hazards: [], hz: 0, seen: {},
      stats: { kills: 0, bosses: 0, minis: 0, mids: 0, worldBosses: 0, elites: 0, armored: 0, crits: 0, built: {}, towers: 0, upgrades: 0, sold: 0, maxLevel: 0, maxTowers: 0, dmgTaken: 0, bossDamage: 0, waves: 0, goldEarned: 0 },
    };
    this.rng = new Rng(this.s.rng);
  }
  /** Startgold je Level und Schwierigkeit: Grundbetrag, Kartengröße, Zahl der Eingänge und Wege, Levelstärke. */
  startGold() {
    const g = B.gold, m = this.map, lanes = Math.max(m.spawns.length, m.paths?.length || 1);
    const v = g.start + g.perEntrance * (lanes - 1) + Math.min(g.areaCap, m.w * m.h * g.perArea) + g.perLevel * this.cfg.L + (this.cfg.gold || 0);
    return Math.round((v * DIFFICULTIES[this.cfg.difficulty].start) / 5) * 5;
  }
  restore(saved) {
    this.s = JSON.parse(JSON.stringify(saved)); this.rng = new Rng(this.s.rng);
    for (const t of this.s.towers) { this.grid.tower[t.c] = t.id; this.tmap.set(t.id, t); }
    for (const e of this.s.enemies) this.emap.set(e.id, e);
    if (this.grid.type === 'free') this.grid.recompute();
    this.dirty = true; this.refresh();
  }
  /** Momentaufnahme zum Speichern. */
  snapshot() { this.s.rng = this.rng.s; return JSON.parse(JSON.stringify(this.s)); }

  emit(type, d) { if (this.events.length < 600) { d.t = type; this.events.push(d); } }
  drain() { const e = this.events; this.events = []; return e; }

  /* ---------- Hilfen für Kampf und Gegner ---------- */
  near(x, y, r) { const out = [], r2 = r * r; for (const e of this.s.enemies) if (!e.dead && (e.x - x) ** 2 + (e.y - y) ** 2 <= r2) out.push(e); return out; }
  /** Wie `near`, aber höchstens `n` Gegner, die nächsten zuerst. Begrenzt Flächentreffer auf dichten Gruppen. */
  nearest(x, y, r, n) { const l = this.near(x, y, r); return l.length <= n ? l : l.map((e) => [(e.x - x) ** 2 + (e.y - y) ** 2, e]).sort((a, b) => a[0] - b[0] || a[1].id - b[1].id).slice(0, n).map((q) => q[1]); }
  enemy(id) { return this.emap.get(id); }
  towerById(id) { return this.tmap.get(id) || null; }
  frac(v) { const f = Math.floor(v + 1e-9); return f + (this.rng.chance(v - f) ? 1 : 0); }
  cool(base, k, red = 0) { return base * (1 - Math.min(B.caps.abilityCd, red + k.abilityCd)); }
  remaining(e) { return this.grid.dist[e.c] - e.p; }
  zone(z) { if (this.s.zones.length < 140) this.s.zones.push({ id: this.s.nextId++, t0: z.t, ...z }); }
  /** Zeitlich begrenzter Umgebungseffekt eines Bosses. Gleichartige Felder an derselben Stelle werden erneuert statt gestapelt. */
  hazard(k, x, y) {
    const H = HAZARDS[k], l = this.s.hazards, old = l.find((z) => z.k === k && (z.x - x) ** 2 + (z.y - y) ** 2 < 1); this.s.hz = 1;
    if (old) old.t = H.dur; else { if (l.length >= 8) l.shift(); l.push({ k, x, y, r: H.r, t: H.dur, d: H.dur }); }
  }
  addGold(v) { this.s.gold += v; this.s.stats.goldEarned += v; }
  placeEnemy(e) {
    const g = this.grid, w = g.w, n = e.n < 0 ? e.c : e.n, ax = e.c % w, ay = (e.c / w) | 0, bx = n % w, by = (n / w) | 0;
    e.x = ax + (bx - ax) * e.p + 0.5 + e.off; e.y = ay + (by - ay) * e.p + 0.5 + e.off;
  }
  spawn(g, cell) { const e = makeEnemy(this, g, cell); e.n = this.grid.step(cell, e.id); this.placeEnemy(e); e.px = e.x; e.py = e.y; this.s.enemies.push(e); this.emap.set(e.id, e); return e; }
  spawnChild(p, kind, hp, i, o = {}) {
    if (this.s.enemies.length > 220) return;
    const e = makeEnemy(this, { k: kind, w: p.w, hp, speed: (this.cfg.speed || 1) * (this.R.speedMul || 1), gold: kind === 'schatten' ? 0 : 1, tr: [], small: kind !== 'schatten', dmgMul: 0.6, name: kind === 'schatten' ? 'Schattenkopie' : WORLDS[p.w - 1].foes[kind], ...o }, p.c, p.trail.slice());
    e.n = p.n; e.p = Math.max(0, Math.min(0.95, p.p - 0.18 * i)); this.placeEnemy(e); e.px = e.x; e.py = e.y; this.s.enemies.push(e); this.emap.set(e.id, e);
  }

  /* ---------- Ablauf ---------- */
  pauseTime() { return DIFFICULTIES[this.cfg.difficulty].pause * (this.cfg.pauseMul || 1); }
  wavePlan(w = this.s.wave + 1) { if (!this.waveCache.has(w)) { this.waveCache.set(w, buildWave(this.cfg, w)); if (this.waveCache.size > 6) this.waveCache.delete(this.waveCache.keys().next().value); } return this.waveCache.get(w); }
  refresh() { if (this.dirty) { this.dirty = false; recomputeStats(this); } }
  get over() { return this.s.phase === 'won' || this.s.phase === 'lost'; }

  step() {
    const s = this.s, dt = B.tick; if (this.over) return;
    s.tick++; s.time += dt; this.refresh();
    for (const e of s.enemies) { e.px = e.x; e.py = e.y; }
    if (s.phase === 'break') { s.countdown -= dt; if (s.countdown <= 0) this.startWave(); }
    else {
      s.waveTime += dt;
      for (const q of s.queue) { q.at -= dt; if (q.at <= 0 && q.n > 0) { this.spawn(q.g, this.map.spawns[q.g.gate[q.sp % q.g.gate.length] % this.map.spawns.length]); q.sp++; q.n--; q.at += q.g.gap; } }
      if (s.queue.length && s.queue.every((q) => q.n <= 0)) s.queue = [];
    }
    for (const e of s.enemies.slice()) if (!e.dead) updateEnemy(this, e, dt);
    updateHazards(this, dt); this.refresh();
    for (const t of s.towers) updateTower(this, t, dt);
    updateProjectiles(this, dt); updateZones(this, dt); this.regenerate(dt);
    if (s.enemies.some((e) => e.dead)) { for (const e of s.enemies) if (e.dead) this.emap.delete(e.id); s.enemies = s.enemies.filter((e) => !e.dead); }
    if (s.phase === 'wave' && !s.queue.length && !s.enemies.length) this.endWave();
  }

  startWave(early = false) {
    const s = this.s; if (s.phase !== 'break') return 0;
    let bonus = 0; if (early && s.wave > 0) { bonus = Math.floor(s.countdown * B.gold.early); this.addGold(bonus); }
    const plan = this.wavePlan(s.wave + 1); s.wave++; s.phase = 'wave'; s.waveTime = 0; s.countdown = 0; s.firstHit = 0;
    s.shield = Math.max(s.shield, s.maxShield);
    s.queue = plan.groups.map((g, i) => ({ g, n: g.n, at: g.at + 0.4, sp: 0 }));
    if (this.cfg.weather && (s.wave === 1 || s.wave % 3 === 0)) { const l = Object.keys(WEATHER); s.weather = new Rng(hash(this.cfg.seed, 'wetter', s.wave)).pick(l); this.dirty = true; this.emit('weather', { w: s.weather }); }
    this.emit('wave', { n: s.wave, boss: plan.boss, rank: plan.rank, kind: plan.kind });
    return bonus;
  }
  endWave() {
    const s = this.s, c = this.k.crystal; s.stats.waves++;
    const bonus = Math.round((B.gold.waveBase + B.gold.wavePerWave * s.wave) * (this.R.goldMul || 1));
    this.addGold(bonus);
    if (c.cWaveHeal) this.healCrystal(c.cWaveHeal);
    this.emit('waveend', { n: s.wave, gold: bonus });
    if (this.cfg.waves && s.wave >= this.cfg.waves) { s.phase = 'won'; this.emit('won', {}); return; }
    s.phase = 'break'; s.countdown = this.pauseTime();
  }

  /* ---------- Kristall ---------- */
  reachCrystal(e) { e.dead = 1; this.hurtCrystal(e.dmg, e.boss); this.emit('crystal', { x: e.x, y: e.y }); }
  hurtCrystal(v, boss = false) {
    const s = this.s, c = this.k.crystal;
    if (c.cFirstHit && !s.firstHit) { s.firstHit = 1; this.emit('absorb', {}); return 0; }
    if (boss) v *= 1 - Math.min(0.6, c.cBossGuard);
    v *= 1 - Math.min(0.6, c.cAbsorb);
    const a = Math.min(s.shield, v); s.shield -= a; v -= a;
    if (v <= 0) return 0;
    if (s.hp - v <= 0 && c.cLastSpark && !s.spark) { s.spark = 1; v = Math.max(0, s.hp - 1); }
    s.hp = Math.max(0, s.hp - v); s.stats.dmgTaken += v; if (boss) s.stats.bossDamage += v;
    if (s.hp <= 1e-9) { s.hp = 0; s.phase = 'lost'; this.emit('lost', {}); }
    return v;
  }
  healCrystal(v) {
    const s = this.s, c = this.k.crystal, room = s.maxHp - s.hp, h = Math.min(room, v); s.hp += h;
    if (c.cOverheal && v > h) s.shield = Math.min(s.maxShield + 25, s.shield + (v - h));
  }
  regenerate(dt) {
    const s = this.s, c = this.k.crystal; if (!c.cRegen || this.over) return;
    this.healCrystal((c.cRegen / 10) * dt * (c.cOverheal ? 2 : 1) * (s.hp < s.maxHp * 0.4 ? 1 + c.cLowRegen : 1));
  }

  /* ---------- Bauen, Aufwerten, Verkaufen ---------- */
  buildCost(type) { return TOWERS[type].cost; }
  canPlace(type, cell) {
    const s = this.s, g = this.grid;
    if (this.over) return { ok: false, why: 'Die Partie ist beendet' };
    if (!TOWERS[type] || !this.allowed.includes(type)) return { ok: false, why: 'Diese Turmart ist hier nicht erlaubt' };
    if (!g.buildable(cell)) return { ok: false, why: g.tower[cell] ? 'Hier steht bereits ein Turm' : 'Hier kann nicht gebaut werden' };
    if (s.hazards.some((z) => HAZARDS[z.k].noBuild && (z.x - (cell % g.w) - 0.5) ** 2 + (z.y - ((cell / g.w) | 0) - 0.5) ** 2 <= z.r * z.r)) return { ok: false, why: 'Wurzeln versperren dieses Feld für kurze Zeit' };
    if (this.R.maxTowers && s.towers.length >= this.R.maxTowers) return { ok: false, why: `Höchstens ${this.R.maxTowers} Türme erlaubt` };
    if (g.type === 'free') {
      const occ = new Set(); for (const e of s.enemies) if (!e.dead) { occ.add(e.c); if (e.n >= 0 && e.p > 0) occ.add(e.n); }
      if (occ.has(cell)) return { ok: false, why: 'Hier läuft gerade ein Gegner' };
      if (!g.keepsRoute(cell, [...occ])) return { ok: false, why: 'Das würde den letzten Weg zum Kristall versperren' };
    }
    if (s.gold < this.buildCost(type)) return { ok: false, why: `Es fehlen ${Math.ceil(this.buildCost(type) - s.gold)} Gold`, gold: true };
    return { ok: true };
  }
  /** Tatsächliche Reichweite eines gedachten Turms auf einem Feld: Skills, Höhe, Wetter und wirkende Supportauren. */
  previewRange(type, cell) {
    const s = this.s, [x, y] = this.grid.xy(cell), t = { id: -1, type, c: cell, x: x + 0.5, y: y + 0.5, lv: 1, up: { damage: 0, speed: 0, range: 0 }, spec: null, focus: null, pa: 0, ba: 0 };
    s.towers.push(t); recomputeStats(this); const v = this.rt.get(-1).range; s.towers.pop(); recomputeStats(this); return v;
  }
  place(type, cell) {
    const r = this.canPlace(type, cell); if (!r.ok) return r;
    const s = this.s, cost = this.buildCost(type), [x, y] = this.grid.xy(cell); s.gold -= cost;
    const t = { id: s.nextId++, type, c: cell, x: x + 0.5, y: y + 0.5, lv: 1, up: { damage: 0, speed: 0, range: 0 }, inv: cost, prio: 'first', cd: 0.3, n: 0, hits: 0, kills: 0, dmg: 0, an: -Math.PI / 2, ab: {}, ov: 0, rk: 0, kh: 0, ch: 0, fh: 0, oh: 0, hs: 1, hd: 1, tb: 0 };
    // Supportturm: Schwerpunkt, Spezialisierung, Sperre sowie Restzeiten von Impuls (pa, pc) und Grundtakt (ba, bc)
    if (TOWERS[type].support) Object.assign(t, { focus: null, spec: null, locked: false, pa: 0, pc: S.pulse.first, ba: 0, bc: 1 });
    s.towers.push(t); this.tmap.set(t.id, t); this.grid.tower[cell] = t.id; this.reroute();
    const st = s.stats; st.towers++; st.built[type] = (st.built[type] || 0) + 1; st.maxLevel = Math.max(st.maxLevel, 1); st.maxTowers = Math.max(st.maxTowers, s.towers.length);
    this.dirty = true; this.refresh(); this.emit('build', { x: t.x, y: t.y, type });
    return { ok: true, tower: t };
  }
  /** Nach Kartenänderungen: Route neu berechnen; laufende Gegner behalten ihr aktuelles Zielfeld und folgen danach der neuen Route. */
  reroute() {
    if (this.grid.type !== 'free') return; this.grid.recompute();
    for (const e of this.s.enemies) if (e.p <= 0 || e.n < 0) { e.n = this.grid.next[e.c]; }
  }
  discount(t) { const k = this.rt.get(t.id)?.k; return k && !TOWERS[t.type].support ? Math.min(B.tower.maxDiscount, k.auraDiscount) : 0; }
  levelPrice(t) { return t.lv >= B.tower.maxLevel ? null : Math.max(1, Math.round(levelCost(t.type, t.lv) * (1 - this.discount(t)))); }
  upgradePrice(t, stat) { return t.up[stat] >= t.lv ? null : Math.max(1, Math.round(upgradeCost(t.type, t.up[stat]) * (1 - this.discount(t)))); }
  upgradeStats(t) { return TOWERS[t.type].support ? ['damage', 'range'] : ['damage', 'speed', 'range']; }
  pay(t, cost) {
    if (cost == null) return { ok: false, why: 'Bereits auf dem Höchstwert' };
    if (this.over) return { ok: false, why: 'Die Partie ist beendet' };
    if (this.s.gold < cost) return { ok: false, why: `Es fehlen ${Math.ceil(cost - this.s.gold)} Gold`, gold: true };
    this.s.gold -= cost; t.inv += cost; this.s.stats.upgrades++; this.dirty = true; return { ok: true };
  }
  /**
   * Stufenaufstieg. Supporttürme brauchen für Stufe 3 eine Spezialisierung (`opts.spec`) und für Stufe 10 eine
   * ausdrückliche Bestätigung (`opts.confirm`); fehlt sie, nennt das Ergebnis in `need`, was gebraucht wird.
   */
  levelUp(id, opts = {}) {
    this.refresh(); const t = this.towerById(id); if (!t) return { ok: false, why: 'Turm nicht gefunden' };
    const sup = TOWERS[t.type].support, next = t.lv + 1; let spec = t.spec;
    if (sup && next === S.specLevel) { spec = opts.spec; if (!SPECS[spec]) return { ok: false, need: 'spec', why: 'Zuerst eine Spezialisierung wählen' }; }
    if (sup && next === S.lockLevel && !opts.confirm) return { ok: false, need: 'confirm', why: 'Ab Stufe 10 ist die Spezialisierung endgültig' };
    const r = this.pay(t, this.levelPrice(t)); if (!r.ok) return r;
    t.lv = next; this.s.stats.maxLevel = Math.max(this.s.stats.maxLevel, t.lv);
    if (sup) { if (next === S.specLevel) t.spec = spec; if (next === S.lockLevel) { t.locked = true; t.pa = 0; t.pc = S.pulse.first; } }
    this.refresh(); this.emit('level', { x: t.x, y: t.y, type: t.type, spec: t.spec, evo: t.lv === evolveLevel(t.type) }); return r;
  }
  /** Vorläufiger Schwerpunkt auf Stufe 2: kostenlos und beliebig oft änderbar. */
  setFocus(id, spec) {
    const t = this.towerById(id); if (!t || !TOWERS[t.type].support || !SPECS[spec] || this.over) return { ok: false, why: 'Nicht möglich' };
    if (t.lv !== S.focusLevel) return { ok: false, why: 'Der Schwerpunkt wird auf Stufe 2 gewählt' };
    t.focus = spec; this.dirty = true; this.refresh(); this.emit('upgrade', { x: t.x, y: t.y, type: t.type, spec }); return { ok: true };
  }
  switchPrice(t) { return TOWERS[t.type].support && t.lv >= S.specLevel && t.lv < S.lockLevel ? switchCost(t.type, t.lv) : null; }
  /** Kostenpflichtiger Wechsel auf Stufe 3 bis 9. Alle Boni werden aus Stufe und neuer Spezialisierung neu berechnet. */
  switchSpec(id, spec) {
    const t = this.towerById(id); if (!t || !TOWERS[t.type].support || !SPECS[spec]) return { ok: false, why: 'Nicht möglich' };
    if (t.locked || t.lv >= S.lockLevel) return { ok: false, why: 'Ab Stufe 10 ist die Spezialisierung endgültig' };
    if (t.lv < S.specLevel) return { ok: false, why: 'Spezialisierungen gibt es ab Stufe 3' };
    if (t.spec === spec) return { ok: false, why: 'Diese Spezialisierung ist bereits aktiv' };
    const r = this.pay(t, this.switchPrice(t)); if (!r.ok) return r;
    t.spec = spec; this.refresh(); this.emit('upgrade', { x: t.x, y: t.y, type: t.type, spec }); return r;
  }
  upgrade(id, stat) { this.refresh(); const t = this.towerById(id); if (!t || !this.upgradeStats(t).includes(stat)) return { ok: false, why: 'Nicht möglich' }; const r = this.pay(t, this.upgradePrice(t, stat)); if (r.ok) { t.up[stat]++; this.refresh(); this.emit('upgrade', { x: t.x, y: t.y, type: t.type }); } return r; }
  sellValue(t) { return Math.floor(t.inv * B.tower.sellRefund + 1e-9); }
  sell(id) {
    const t = this.towerById(id); if (!t || this.over) return { ok: false, why: 'Nicht möglich' };
    if (this.R.noSell) return { ok: false, why: 'In dieser Prüfung kann nichts verkauft werden' };
    const v = this.sellValue(t), s = this.s; s.gold += v; s.stats.sold++;
    s.towers = s.towers.filter((o) => o !== t); this.tmap.delete(id); this.grid.tower[t.c] = 0; this.reroute(); this.dirty = true; this.refresh();
    this.emit('sell', { x: t.x, y: t.y, gold: v }); return { ok: true, gold: v };
  }
  setPriority(id, p) { const t = this.towerById(id); if (t) t.prio = p; }
  /** Routen aller Eingänge; mit `ghost` als gedachtem Turm. */
  routes(ghost = -1) { if (this.grid.type === 'path') return this.map.paths; const f = ghost >= 0 ? this.grid.flow(ghost) : this.grid; return this.map.spawns.map((x) => this.grid.route(x, f.next)); }
  objectives() { return (this.cfg.tasks || []).map((o) => ({ ...o, done: checkObjective(this.s, o) })); }
}

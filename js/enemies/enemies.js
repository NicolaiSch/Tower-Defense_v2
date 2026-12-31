// Gegner: Erzeugung, Bewegung, Eigenschaften, Bossphasen und Bossfähigkeiten.
import { ENEMIES, ELITE, elementProfile, controlResist } from '../../data/enemies.js';
import { BOSS_ABILITIES, HAZARDS, bossInfo } from '../../data/bosses.js';
import { BALANCE as B } from '../../data/balance.js';
import { ELEMENTS } from '../../data/towers.js';
import { slowFactor, damage } from '../gameplay/combat.js';
import { clamp } from '../core/util.js';

/** Resistenzen (positiv) und Schwächen (negativ) je Element. */
export function elementTable(w, kind, difficulty, tr = [], extra = null) {
  const p = elementProfile(w, kind), out = {};
  if (p.res) out[p.res] = difficulty >= 2 ? B.element.resistHard : B.element.resist;
  if (p.weak) out[p.weak] = -B.element.weak;
  if (extra && tr.includes('resistenz')) out[extra] = (out[extra] || 0) + B.element.traitResist;
  return out;
}
/** Alle Kampfwerte einer Gegnergruppe. Wellenvorschau, Bestiarium und Simulation nutzen dieselbe Rechnung. */
export function foeStats(g, difficulty = 0) {
  const a = ENEMIES[g.k], tr = [...new Set([...(a.traits || []), ...(g.tr || [])])], hp = Math.max(1, Math.round(g.hp)), info = a.boss ? bossInfo(g.k, g.w) : null;
  return {
    tr, hp, sh: tr.includes('schild') ? hp * 0.45 : 0, armor: Math.min(B.caps.armor, (info?.armor ?? a.armor) + (tr.includes('haertung') ? 0.2 : 0)), res: elementTable(g.w, g.k, difficulty, tr, g.res),
    cr: Math.min(0.9, (info ? info.cr : controlResist(g.w, g.k)) + (tr.includes('standhaft') ? 0.35 : 0) + (g.elite ? ELITE.cr : 0)), speed: a.speed * (g.speed || 1) * (tr.includes('hast') ? 1.25 : 1),
  };
}
export function makeEnemy(sim, g, cell, trail = []) {
  const a = ENEMIES[g.k], id = sim.s.nextId++, v = foeStats(g, sim.cfg.difficulty), info = a.boss ? bossInfo(g.k, g.w) : null;
  return {
    id, kind: g.k, w: g.w, name: g.name || null, x: 0, y: 0, px: 0, py: 0, c: cell, n: -1, p: 0, off: ((id * 37) % 9 - 4) * 0.045, trail,
    hp: v.hp, max: v.hp, sh: v.sh, shMax: v.sh, armor: v.armor, res: v.res, cr: v.cr, tr: v.tr, spd: v.speed,
    gold: g.gold, dmg: a.dmg * (g.dmgMul || 1), boss: !!a.boss, elite: g.elite ? 1 : 0, act: info ? [...info.phases[0][1], ...(g.extra || [])] : null, abt: {}, phase: 0, cast: null, gd: 1,
    sl: {}, cc: null, imm: 0, kim: 0, dot: [], vu: {}, ab: {}, vs: null, hr: null, ht: 2, sp: 0, van: 0, pl: 0, hs: 0, gu: 0, small: g.small ? 1 : 0, life: g.life || 0, own: g.own || 0,
  };
}

export function updateEnemy(sim, e, dt) {
  // Statusdauern
  for (const k of ['imm', 'kim', 'sp', 'van', 'pl', 'hs']) if (e[k] > 0) e[k] -= dt;
  if (e.life > 0 && (e.life -= dt) <= 0) { e.dead = 1; e.hp = 0; sim.emit('fade', { x: e.x, y: e.y }); return; }
  if (e.cc && (e.cc.t -= dt) <= 0) e.cc = null;
  if (e.vs && (e.vs.t -= dt) <= 0) e.vs = null;
  if (e.hr && (e.hr.t -= dt) <= 0) e.hr = null;
  for (const k in e.sl) if ((e.sl[k].t -= dt) <= 0) { if (k === 'ice') e.fs = 0; delete e.sl[k]; }
  for (const k in e.vu) if ((e.vu[k].t -= dt) <= 0) delete e.vu[k];
  for (const k in e.ab) if ((e.ab[k].t -= dt) <= 0) delete e.ab[k];
  // Umgebungsfelder und Schutzwirkungen
  let fieldSpeed = 1, guard = 1;
  for (const z of sim.s.hazards) { const H = HAZARDS[z.k]; if ((H.foeSpeed || H.guard) && (z.x - e.x) ** 2 + (z.y - e.y) ** 2 <= z.r * z.r) { if (H.foeSpeed) fieldSpeed = Math.max(fieldSpeed, H.foeSpeed); if (H.guard) guard = Math.min(guard, 1 - H.guard); } }
  if (e.boss) {
    if (e.act.includes('kopien') && sim.s.enemies.some((o) => o.own === e.id && !o.dead)) guard *= 0.6;
    if (e.act.includes('seelenband') && sim.near(e.x, e.y, 3).some((o) => o !== e && !o.boss)) guard *= 0.6;
  }
  e.gd = Math.max(0.35, guard);
  if (e.dot.length) {
    for (const d of e.dot.slice()) { const st = Math.min(dt, d.t); d.t -= dt; damage(sim, e, d.p * d.n * st, d.el, { ti: d.ti, pen: 0.5, quiet: true }); if (e.dead) return; }
    e.dot = e.dot.filter((d) => d.t > 1e-9);
  }
  if (e.tr.includes('regeneration')) heal(e, e.max * 0.015 * dt);
  if (e.tr.includes('heiler') && !e.cc) { e.ht -= dt; if (e.ht <= 0) { e.ht = 4; sim.emit('heal', { x: e.x, y: e.y, r: 2 }); for (const o of sim.near(e.x, e.y, 2)) heal(o, o.max * (o.boss ? 0.015 : 0.08)); } }
  if (e.boss) bossStep(sim, e, dt);
  if (e.cc) return; // eingefroren, betäubt oder festgehalten
  let v = e.spd * slowFactor(e) * fieldSpeed;
  if (e.sp > 0) v *= 2; if (e.hs > 0) v *= 1.35; if (e.gu) v *= e.gu > 0 ? 1.6 : 0.6;
  if (e.tr.includes('raserei') && e.hp < e.max * 0.5) v *= 1.5;
  if (e.act?.includes('zorn')) v *= 1.4;
  advance(sim, e, v * dt);
}
export function heal(e, v) { if (e.hr) v *= 1 - e.hr.p; e.hp = Math.min(e.max, e.hp + v); }

/** Bewegung entlang des Flussfelds; `n` ist das nächste Feld, `p` der Fortschritt dorthin. */
export function advance(sim, e, dist) {
  const g = sim.grid;
  if (e.n < 0 || !g.walkable(e.n)) e.n = g.step(e.c, e.id);
  e.p += dist;
  while (e.p >= 1) {
    if (e.n < 0) { e.p = 0; break; }
    e.trail.push(e.c); if (e.trail.length > 14) e.trail.shift();
    e.c = e.n; e.p -= 1;
    if (e.c === g.goal) { sim.reachCrystal(e); return; }
    e.n = g.step(e.c, e.id);
  }
  sim.placeEnemy(e);
}

/* ---------- Bosse ---------- */
/** Phasen folgen dem Lebensanteil und gehen nie zurück. Gefährliche Fähigkeiten werden mit `cast` angekündigt. */
function bossStep(sim, e, dt) {
  const ph = bossInfo(e.kind, e.w).phases, f = e.hp / e.max;
  while (e.phase + 1 < ph.length && f <= ph[e.phase + 1][0]) {
    e.phase++; for (const a of ph[e.phase][1]) if (!e.act.includes(a)) { e.act.push(a); e.abt[a] = 2; }
    sim.emit('phase', { x: e.x, y: e.y, n: e.phase + 1, of: ph.length, name: e.name, a: ph[e.phase][1] });
  }
  if (e.cc) return; // Kontrolle hält auch Bossfähigkeiten kurz auf
  if (e.cast) { if ((e.cast.t -= dt) > 0) return; const c = e.cast, a = c.a; e.cast = null; ABIL[a](sim, e, c); sim.emit('bossability', { x: e.x, y: e.y, a }); return; }
  e.act.forEach((a, i) => {
    const A = BOSS_ABILITIES[a]; if (!A.cd) return;
    e.abt[a] = (e.abt[a] ?? A.cd * (0.35 + i * 0.25)) - dt; if (e.abt[a] > 0 || e.cast) return;
    e.abt[a] = A.cd; e.cast = { a, t: A.warn, d: A.warn, ...aim(sim, e, a) }; sim.emit('bosswarn', { x: e.x, y: e.y, a, name: e.name });
  });
}
const FIELD = { wurzeln: 'wurzel', asche: 'asche', eisbann: 'frost', stoerfeld: 'stoer', lava: 'lava', leerefeld: 'leere', windfeld: 'wind', wasserfeld: 'wasser' };
/** Zielpunkt eines angekündigten Felds: Turmfelder treffen den nächsten Turm, Gegnerfelder liegen vor dem Boss. */
function aim(sim, e, a) {
  const k = FIELD[a]; if (!k) return null;
  if (HAZARDS[k].foeSpeed || HAZARDS[k].guard) return { x: e.x, y: e.y, k };
  const t = nearestTowers(sim, e, 7)[0]; return t ? { x: t.x, y: t.y, k } : { x: e.x, y: e.y, k };
}
const nearestTowers = (sim, e, r) => sim.s.towers.filter((t) => Math.hypot(t.x - e.x, t.y - e.y) <= r).sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y) || a.id - b.id);
const giveShield = (o, v) => { o.shMax = Math.max(o.shMax, v); o.sh = Math.max(o.sh, v); };
const ABIL = {
  beschwoeren(sim, e) { for (let i = 0; i < 3; i++) sim.spawnChild(e, i ? 'swarm' : 'std', e.max * (i ? 0.01 : 0.025), i); },
  verjuengen(sim, e) { heal(e, e.max * 0.04); sim.emit('heal', { x: e.x, y: e.y, r: 1.4 }); },
  panzer(sim, e) { e.pl = 4; },
  schild(sim, e) { giveShield(e, e.max * 0.07); },
  sprint(sim, e) { e.sp = 2.5; },
  boen(sim, e) { e.gu = e.gu > 0 ? -1 : 1; },
  aufwind(sim, e) { for (const o of sim.near(e.x, e.y, 4)) o.hs = 3; },
  gezeiten(sim, e) { sim.emit('heal', { x: e.x, y: e.y, r: 3.5 }); for (const o of sim.near(e.x, e.y, 3.5)) if (o !== e) { heal(o, o.max * 0.25); giveShield(o, o.max * 0.25); } },
  kopien(sim, e) { for (let i = 0; i < 2; i++) sim.spawnChild(e, 'schatten', e.max * 0.03, i + 1, { life: 9, own: e.id }); },
  verhuellen(sim, e) { e.van = 2; },
  /** Wechselt zu einem anderen Element; das jeweils nächste wird zur Schwäche. */
  wandlung(sim, e) { const i = (ELEMENTS.indexOf(e.shift) + 1 + sim.rng.int(0, 2)) % ELEMENTS.length; e.shift = ELEMENTS[i]; e.res = { [ELEMENTS[i]]: 0.35, [ELEMENTS[(i + 2) % 4]]: -B.element.weak }; sim.emit('shift', { x: e.x, y: e.y, el: e.shift }); },
};
for (const [a, k] of Object.entries(FIELD)) ABIL[a] = (sim, e, c = null) => { const q = c?.k ? c : aim(sim, e, a); sim.hazard(k, q.x, q.y); };

/** Umgebungseffekte altern und verschwinden vollständig; ihre Turmwirkung wird stets aus den aktiven Feldern berechnet. */
export function updateHazards(sim, dt) {
  const s = sim.s; if (!s.hazards.length && !s.hz) return; for (const z of s.hazards) z.t -= dt; s.hazards = s.hazards.filter((z) => z.t > 0);
  for (const t of s.towers) {
    let sp = 1, dm = 1; for (const z of s.hazards) if ((z.x - t.x) ** 2 + (z.y - t.y) ** 2 <= z.r * z.r) { const H = HAZARDS[z.k]; sp = Math.min(sp, H.speed || 1); dm = Math.min(dm, H.dmg || 1); }
    t.hs = clamp(sp, 0.5, 1); t.hd = clamp(dm, 0.5, 1);
  }
  s.hz = s.hazards.length ? 1 : 0;
}

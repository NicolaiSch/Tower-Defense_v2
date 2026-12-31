// Gegner: Erzeugung, Bewegung, Eigenschaften und Bossfähigkeiten.
import { ENEMIES, BOSS_ABILITIES } from '../../data/enemies.js';
import { slowFactor, damage } from '../gameplay/combat.js';

export function makeEnemy(sim, g, cell, trail = []) {
  const a = ENEMIES[g.k], tr = [...new Set([...(a.traits || []), ...(g.tr || [])])], id = sim.s.nextId++;
  const hp = Math.max(1, Math.round(g.hp));
  let armor = a.armor + (tr.includes('haertung') ? 0.2 : 0);
  const sh = tr.includes('schild') ? hp * 0.45 : 0;
  return {
    id, kind: g.k, w: g.w, name: g.name || null, x: 0, y: 0, px: 0, py: 0, c: cell, n: -1, p: 0, off: ((id * 37) % 9 - 4) * 0.045, trail,
    hp, max: hp, sh, shMax: sh, armor, res: tr.includes('resistenz') ? g.res || null : null, tr, spd: a.speed * g.speed * (tr.includes('hast') ? 1.25 : 1),
    gold: g.gold, dmg: a.dmg * (g.dmgMul || 1), boss: !!a.boss, abil: g.abil || null, abt: g.abil ? Object.fromEntries(g.abil.map((x, i) => [x, (BOSS_ABILITIES[x].cd || 0) * (0.45 + i * 0.3)])) : null,
    sl: {}, cc: null, imm: 0, kim: 0, dot: [], vu: {}, ab: {}, hr: null, ht: 2, sp: 0, van: 0, pl: 0, ph: 0, vo: 0, hs: 0, small: g.small ? 1 : 0,
  };
}

export function updateEnemy(sim, e, dt) {
  // Statusdauern
  if (e.imm > 0) e.imm -= dt; if (e.kim > 0) e.kim -= dt; if (e.sp > 0) e.sp -= dt; if (e.van > 0) e.van -= dt; if (e.pl > 0) e.pl -= dt; if (e.hs > 0) e.hs -= dt;
  if (e.cc && (e.cc.t -= dt) <= 0) e.cc = null;
  if (e.hr && (e.hr.t -= dt) <= 0) e.hr = null;
  for (const k in e.sl) if ((e.sl[k].t -= dt) <= 0) { if (k === 'ice') e.fs = 0; delete e.sl[k]; }
  for (const k in e.vu) if ((e.vu[k].t -= dt) <= 0) delete e.vu[k];
  for (const k in e.ab) if ((e.ab[k].t -= dt) <= 0) delete e.ab[k];
  if (e.dot.length) {
    for (const d of e.dot.slice()) { const st = Math.min(dt, d.t); d.t -= dt; damage(sim, e, d.p * d.n * st, d.el, { ti: d.ti, pen: 0.5, quiet: true }); if (e.dead) return; }
    e.dot = e.dot.filter((d) => d.t > 1e-9);
  }
  if (e.tr.includes('regeneration')) heal(e, e.max * 0.015 * dt);
  if (e.tr.includes('heiler') && !e.cc) { e.ht -= dt; if (e.ht <= 0) { e.ht = 4; sim.emit('heal', { x: e.x, y: e.y, r: 2 }); for (const o of sim.near(e.x, e.y, 2)) heal(o, o.max * (o.boss ? 0.015 : 0.08)); } }
  if (e.boss) bossStep(sim, e, dt);
  if (e.cc) return; // eingefroren, betäubt oder verwurzelt
  let v = e.spd * slowFactor(e);
  if (e.sp > 0) v *= 2; if (e.hs > 0) v *= 1.35;
  if (e.tr.includes('raserei') && e.hp < e.max * 0.5) v *= 1.5;
  if (e.abil?.includes('zorn') && e.hp < e.max * 0.4) v *= 1.6;
  advance(sim, e, v * dt);
}
export function heal(e, v) { if (e.hr) v *= 1 - e.hr.p; e.hp = Math.min(e.max, e.hp + v); }

/** Bewegung entlang des Flussfelds; `n` ist das nächste Feld, `p` der Fortschritt dorthin. */
export function advance(sim, e, dist) {
  const g = sim.grid;
  if (e.n < 0 || !g.walkable(e.n)) e.n = g.next[e.c];
  e.p += dist;
  while (e.p >= 1) {
    if (e.n < 0) { e.p = 0; break; }
    e.trail.push(e.c); if (e.trail.length > 14) e.trail.shift();
    e.c = e.n; e.p -= 1;
    if (e.c === g.goal) { sim.reachCrystal(e); return; }
    e.n = g.next[e.c];
  }
  sim.placeEnemy(e);
}

function bossStep(sim, e, dt) {
  if (!e.abil) return;
  if (e.abil.includes('panzerphasen')) { const f = e.hp / e.max, want = f < 0.35 ? 2 : f < 0.7 ? 1 : 0; if (want > e.ph) { e.ph = want; e.pl = 5; sim.emit('bossability', { x: e.x, y: e.y, a: 'panzerphasen' }); } }
  if (e.cc) return;
  for (const a of e.abil) {
    const cd = BOSS_ABILITIES[a].cd; if (!cd) continue;
    e.abt[a] -= dt; if (e.abt[a] > 0) continue;
    e.abt[a] = cd; let run = a;
    if (a === 'leere') { run = ['kristallhaut', 'beschwoeren', 'eisbann'][e.vo % 3]; e.vo++; }
    ABIL[run](sim, e); sim.emit('bossability', { x: e.x, y: e.y, a });
  }
}
const nearestTowers = (sim, e, r) => sim.s.towers.filter((t) => Math.hypot(t.x - e.x, t.y - e.y) <= r).sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y) || a.id - b.id);
const ABIL = {
  beschwoeren(sim, e) { for (let i = 0; i < 3; i++) sim.spawnChild(e, i ? 'swarm' : 'std', e.max * (i ? 0.012 : 0.03), i); },
  verjuengen(sim, e) { heal(e, e.max * 0.05); },
  ascheregen(sim, e) { for (const t of nearestTowers(sim, e, 3)) t.dz = 4; },
  eisbann(sim, e) { for (const t of nearestTowers(sim, e, 5).slice(0, 2)) t.fz = 3; },
  sprint(sim, e) { e.sp = 2.5; },
  windsprung(sim, e) { if (sim.remaining(e) > 6) advance(sim, e, 2); },
  aufwind(sim, e) { for (const o of sim.near(e.x, e.y, 4)) o.hs = 3; },
  kristallhaut(sim, e) { e.shMax = Math.max(e.shMax, e.max * 0.08); e.sh = Math.max(e.sh, e.max * 0.08); },
  gezeiten(sim, e) { for (const o of sim.near(e.x, e.y, 3.5)) if (o !== e) { heal(o, o.max * 0.25); o.shMax = Math.max(o.shMax, o.max * 0.25); o.sh = Math.max(o.sh, o.max * 0.25); } },
  schattenform(sim, e) { e.van = 2.5; },
};

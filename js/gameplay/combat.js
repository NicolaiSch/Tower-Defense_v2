// Kampfregeln: Schaden, Krits, Statuswirkungen, Turmangriffe und Spezialfähigkeiten.
import { BALANCE as B } from '../../data/balance.js';
import { TOWERS } from '../../data/towers.js';
import { SUPPORT as S } from '../../data/support.js';
import { clamp } from '../core/util.js';

const C = B.caps;
export const isDead = (e) => e.hp <= 0;

/* ---------- Statuswirkungen ---------- */
export function slow(e, key, p, t, el) {
  if (p <= 0 || t <= 0) return;
  const c = e.sl[key];
  if (!c) e.sl[key] = { p, t, el }; else { c.p = Math.max(c.p, p); c.t = Math.max(c.t, t); }
}
/** Verlangsamungen verschiedener Quellen addieren sich bis zur Höchstgrenze; Kontrollresistenz schwächt sie. */
export function slowFactor(e) {
  let p = 0; for (const k in e.sl) p += e.sl[k].p;
  return 1 - Math.min(p * (1 - e.cr), e.boss ? C.bossSlow : C.slow);
}
/** Harte Kontrolle (Einfrieren, Betäuben, Festhalten) mit anschließender Immunität: nie dauerhaft bewegungsunfähig. */
export function hardCc(sim, e, kind, dur, el, k = null, bossBonus = 0) {
  if (e.imm > 0 || dur <= 0 || isDead(e)) return false;
  let d = dur * (1 + (k ? k.ccDuration : 0)) * (1 - e.cr);
  if (e.boss) d *= 1 + bossBonus;
  e.cc = { k: kind, t: d, el }; e.imm = d + Math.max(e.boss ? B.cc.bossImmune : B.cc.immune, d * B.cc.immunePerSec);
  sim.emit('cc', { x: e.x, y: e.y, k: kind });
  return true;
}
export const isControlled = (e, el) => { if (e.cc && e.cc.el === el) return true; for (const k in e.sl) if (e.sl[k].el === el) return true; return false; };
/** Verwundbarkeit wirkt nur für das Element, das sie verursacht hat: keine Elementreaktionen. */
export function vuln(e, key, p, t, el) { if (p <= 0) return; const c = e.vu[key]; e.vu[key] = { p: c ? Math.max(c.p, p) : p, t: c ? Math.max(c.t, t) : t, el }; }
export function armorBreak(e, el, p, t) { if (p <= 0) return; const c = e.ab[el]; e.ab[el] = { p: c ? Math.max(c.p, p) : p, t }; }
export function dot(e, d) {
  const c = e.dot.find((x) => x.k === d.k);
  if (!c) { e.dot.push({ ...d, n: 1 }); return; }
  c.p = Math.max(c.p, d.p); c.t = Math.max(c.t, d.t); c.ti = d.ti; if (d.sp) c.sp = d.sp;
  c.n = Math.min(d.max || 1, c.n + 1);
}
export function knock(sim, e, dist) {
  if (e.kim > 0 || isDead(e)) return false;
  dist *= 1 - e.cr;
  e.kim = e.boss ? B.cc.bossKnockImmune : B.cc.knockImmune;
  e.p -= dist;
  while (e.p < 0) {
    const prev = e.trail.pop();
    if (prev === undefined || !sim.grid.walkable(prev)) { e.p = 0; break; }
    e.n = e.c; e.c = prev; e.p += 1;
  }
  sim.placeEnemy(e); sim.emit('knock', { x: e.x, y: e.y });
  return true;
}

/* ---------- Schaden ---------- */
/** Elementfaktor: unter 1 bei Resistenz, über 1 bei Schwäche. */
export const elementFactor = (e, el) => 1 - Math.min(C.resist, e.res?.[el] || 0);
/** Anteil, den Rüstung von einem Angriff abhält. Schwere Erdtreffer leiden weniger, leichte Blitztreffer mehr. */
export function armorFactor(e, el, pen = 0) {
  const a = clamp(e.armor + (e.pl > 0 ? 0.4 : 0) - (e.ab[el]?.p || 0), 0, C.armor) * (1 - clamp(pen, 0, C.armorPen));
  return 1 - Math.min(0.9, a * (TOWERS[el]?.armorMod || 1));
}
/**
 * Feste Reihenfolge: 1 Rüstung · 2 Elementresistenz oder -schwäche · 3 Verwundbarkeit · 4 Schutzwirkungen
 * (Wasserfeld, Kopien, Seelenband) · 5 Energieschild · 6 Leben. Jede Stufe wirkt genau einmal.
 * `pure` überspringt 1, 2 und 5.
 * @param {{pen?:number,ti?:number,crit?:boolean,pure?:boolean,quiet?:boolean}} o
 */
export function damage(sim, e, amt, el, o = {}) {
  if (isDead(e) || amt <= 0) return 0;
  const m = o.pure ? 1 : armorFactor(e, el, o.pen) * elementFactor(e, el);
  let v = 0; for (const k in e.vu) if (e.vu[k].el === el) v += e.vu[k].p;
  if (e.vs) v += e.vs.p; // Schwächung durch Supportauren gilt für alle Angriffe
  let d = amt * m * (1 + Math.min(v, C.vuln)) * (e.gd ?? 1);
  const dealt = Math.min(d, e.hp + (o.pure ? 0 : e.sh));
  if (e.sh > 0 && !o.pure) { const a = Math.min(e.sh, d); e.sh -= a; d -= a; }
  e.hp -= d;
  const t = o.ti ? sim.towerById(o.ti) : null; if (t) t.dmg += dealt;
  if (!o.quiet) sim.emit('dmg', { x: e.x, y: e.y, v: dealt, crit: !!o.crit, el });
  if (e.hp <= 0) kill(sim, e, t, el);
  return dealt;
}

export function kill(sim, e, t, el) {
  if (e.dead) return; e.dead = 1; e.hp = 0;
  const s = sim.s, k = t ? sim.rt.get(t.id)?.k : null;
  const burn = e.dot.find((d) => d.k === 'burn'), gold = e.gold;
  sim.addGold(gold); s.stats.kills++; if (e.boss) { s.stats.bosses++; s.stats[{ mini: 'minis', mid: 'mids', boss: 'worldBosses' }[e.kind]]++; const q = sim.k.crystal.cShieldKill; if (q) s.shield = Math.min(s.maxShield + 25 + q, s.shield + q); } if (e.armor > 0) s.stats.armored++; if (e.elite) s.stats.elites++; s.seen[`${e.kind}:${e.kind === 'schatten' ? 8 : e.w}`] = 1;
  sim.emit(e.boss ? 'bossdeath' : 'death', { x: e.x, y: e.y, kind: e.kind, el, gold: Math.round(gold) });
  if (t) { t.kills++; if (k?.killHaste) t.kh = 3; if (k?.infernoKill && t.ab.inferno > 0) t.ab.inferno = Math.max(0, t.ab.inferno - k.infernoKill); }
  if (k?.boomKill && t.type === 'fire') blast(sim, e.x, e.y, 1.3 * sim.rt.get(t.id).area, e.max * k.boomKill, 'fire', { ti: t.id });
  if (burn?.sp && sim.rng.chance(burn.sp)) for (const o of sim.near(e.x, e.y, 1.6)) dot(o, { ...burn, t: Math.max(burn.t, 2) });
  if (e.vu.brittle?.b) blast(sim, e.x, e.y, 1.3, e.max * e.vu.brittle.b, 'ice', { ti: t?.id });
  if (e.tr.includes('teilung') && !e.small) for (let i = 0; i < 2; i++) sim.spawnChild(e, 'swarm', e.max * 0.22, i);
  if (e.act?.includes('magmabrut')) for (let i = 0; i < 4; i++) sim.spawnChild(e, 'splitter', e.max * 0.05, i);
}
const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
export function blast(sim, x, y, r, amt, el, o = {}, skip = null, max = B.areaTargets.blast) {
  sim.emit('blast', { x, y, r, el });
  for (const e of sim.nearest(x, y, r, max + (skip ? 1 : 0))) if (e !== skip) damage(sim, e, amt, el, o);
}

/* ---------- Zielwahl ---------- */
export function comparePriority(sim, prio, t) {
  const rem = (e) => sim.remaining(e);
  // Gleichstand: größerer Fortschritt, danach niedrigere ID. Dadurch bleibt die Auswahl stabil.
  const tie = (a, b) => rem(a) - rem(b) || a.id - b.id;
  if (prio === 'strong') return (a, b) => b.hp - a.hp || tie(a, b);
  if (prio === 'weak') return (a, b) => a.hp - b.hp || tie(a, b);
  if (prio === 'near') return (a, b) => dist2(a, t) - dist2(b, t) || tie(a, b);
  return tie;
}
export function pickTarget(sim, t, range, except = null) {
  const cmp = comparePriority(sim, t.prio, t), r2 = range * range; let best = null;
  for (const e of sim.s.enemies) if (!e.dead && !(e.van > 0) && !(except && except.has(e.id)) && dist2(e, t) <= r2 && (!best || cmp(e, best) < 0)) best = e;
  return best;
}

/* ---------- Angriff ---------- */
export function attackSpeed(sim, t, rt) {
  const k = rt.k, s = sim.s; let v = rt.speed;
  if (s.phase === 'wave' && s.waveTime < 12) v += k.rushSpeed;
  if (t.kh > 0) v += k.killHaste;
  if (t.ch > 0) v += k.critHaste;
  if (t.fh > 0) v += k.freezeHaste;
  if (t.oh > 0) v += k.overloadHaste;
  if (t.tb) v += k.bossHaste;
  return Math.min(v, C.speed) * (t.hs ?? 1) * rt.baseRate;
}
/** Krit-Chance über 100 %: Der Überschuss wird in kritischen Schaden umgerechnet (BALANCE.crit.overflow). */
export const critSurplus = (chance) => Math.max(0, chance - C.critChance) * B.crit.overflow;
const critFactor = (rt, bonus) => rt.critMul + critSurplus(rt.crit + bonus);

export function updateTower(sim, t, dt) {
  const rt = sim.rt.get(t.id), k = rt.k;
  for (const f of ['kh', 'ch', 'fh', 'oh']) if (t[f] > 0) t[f] = Math.max(0, t[f] - dt);
  if (rt.support) { updateSupport(sim, t, rt, dt); return; }
  abilities(sim, t, rt, dt);
  if (t.cd > 0) t.cd -= dt * attackSpeed(sim, t, rt); // cd in Angriffen, dadurch wirkt Tempo sofort
  if (t.cd > 0) return;
  const e = pickTarget(sim, t, rt.range);
  if (!e) { t.cd = 0; t.tb = 0; return; }
  t.tb = e.boss ? 1 : 0; t.cd += 1; t.n++;
  t.an = Math.atan2(e.y - t.y, e.x - t.x);
  let shots = 1;
  if (k.tempoEnd && t.n % 8 === 0) shots = 3;
  if (sim.rng.chance(k.doubleShot)) shots++;
  const extra = k.extraShots + (sim.rng.chance(k.extraTarget) ? 1 : 0);
  for (let i = 0; i < shots; i++) launch(sim, t, e, 1, i);
  if (extra > 0) { const seen = new Set([e.id]); for (let i = 0; i < extra; i++) { const o = pickTarget(sim, t, rt.range, seen); if (!o) break; seen.add(o.id); launch(sim, t, o, B.extraTargetDamage, 0); } }
  sim.emit('shot', { x: t.x, y: t.y, type: t.type, tx: e.x, ty: e.y, id: t.id });
}

function launch(sim, t, e, m, delay) {
  const d = TOWERS[t.type];
  if (!d.projectile) { sim.emit('bolt', { x: t.x, y: t.y - 0.5, tx: e.x, ty: e.y, el: t.type }); hit(sim, t, e, m); return; }
  sim.s.projectiles.push({ ti: t.id, e: e.id, el: t.type, x: t.x, y: t.y - 0.35, sp: d.projectile, m, w: delay * 0.09, tx: e.x, ty: e.y, a: 0 });
}
export function updateProjectiles(sim, dt) {
  const l = sim.s.projectiles; let j = 0;
  for (const p of l) {
    if (p.w > 0) { p.w -= dt; l[j++] = p; continue; }
    const e = sim.enemy(p.e); if (e && !e.dead) { p.tx = e.x; p.ty = e.y; }
    const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), st = p.sp * dt; p.a = Math.atan2(dy, dx);
    if (d <= st + 0.08) { const t = sim.towerById(p.ti); if (e && !e.dead && t) hit(sim, t, e, p.m); continue; }
    p.x += (dx / d) * st; p.y += (dy / d) * st; l[j++] = p;
  }
  l.length = j;
}

/** Vollständiger Haupttreffer mit allen Skill-Wirkungen. */
export function hit(sim, t, e, m = 1) {
  const rt = sim.rt.get(t.id); if (!rt || isDead(e)) return 0;
  const k = rt.k, el = t.type, rng = sim.rng; t.hits++;
  const hpf = e.hp / e.max, ctl = isControlled(e, el), brittle = !!e.vu.brittle && el === 'ice';
  const far = Math.sqrt(dist2(e, t)) >= rt.range * 0.65;
  let b = 0;
  if (e.boss) b += k.vsBoss; if (hpf > 0.8) b += k.healthy; if (hpf < 0.35) b += k.execute; if (ctl) b += k.vsControlled;
  if (e.sl.ice) b += el === 'ice' ? k.frostVuln : 0;
  if (k.crowd) b += k.crowd * Math.min(5, sim.near(e.x, e.y, 1.5).length - 1);
  if (far) b += k.farDmg; if (k.boom) b += k.boomCenter;
  let d = rt.dmg * (t.hd ?? 1) * m * (1 + b), over = false, rock = false;
  if (k.bigHit && t.hits % 8 === 0) d *= 3;
  if (k.overload) {
    t.ov++; let need = 10 - k.overloadHits; need = Math.max(3, Math.floor(need) + (rng.chance(need - Math.floor(need)) ? 1 : 0));
    if (t.ov >= need) { over = true; t.ov = 0; d *= 1 + k.overloadDmg; if (k.overloadHaste) t.oh = 2; }
  }
  if (k.rock) { t.rk = (t.rk || 0) + 1; if (t.rk >= Math.max(2, 4 - k.rockHits)) { rock = true; t.rk = 0; d *= 1 + k.rockDmg + (e.boss || e.elite ? k.rockBoss : 0); } }
  // Kritischer Treffer
  let cc = rt.crit;
  if (ctl) cc += k.critControlled; if (e.boss) cc += k.critBoss; if (far) cc += k.farCrit;
  let crit = rng.chance(Math.min(cc, C.critChance));
  if ((k.critEvery && t.n % 5 === 0) || (over && k.overloadEnd)) crit = true;
  let pen = k.armorPen + (far ? k.farPen : 0) + (over ? k.overloadPen : 0) + (rock ? k.rockPen : 0) + (crit ? k.critPen : 0);
  if (crit) {
    let cm = rt.critMul + critSurplus(cc) + (brittle ? k.brittleCrit : 0);
    if (rng.chance(k.superCrit)) cm = 1 + (cm - 1) * 2;
    d *= cm; sim.s.stats.crits++; if (k.critHaste) t.ch = 2;
  }
  const o = { ti: t.id, pen, crit }, x = e.x, y = e.y;
  if (far && k.farEnd) vuln(e, 'mark', 0.25, 3, el);
  damage(sim, e, d, el, o);
  if (over && k.overloadEnd) damage(sim, e, d, el, o);
  if (k.trueDmg) damage(sim, e, d * k.trueDmg, el, { ti: t.id, pure: true, quiet: true });
  if (crit) {
    if (k.critBleed) dot(e, { k: 'cut', el, p: (d * k.critBleed * (1 + k.dotPower)) / 3, t: 3, ti: t.id });
  }
  if (k.splashDamage) blast(sim, x, y, k.splashRadius * rt.area, d * k.splashDamage * rt.areaPow, el, { ti: t.id, pen, quiet: true }, e, B.areaTargets.splash);
  // Verlangsamung: allgemeine Kontrolle und Frost bilden eine gemeinsame Wirkung
  let sp = k.hitSlow; const sd = (k.hitSlowDur + k.frostDur) * (1 + k.ccDuration);
  if (k.frost) { const fz = e.fs || 0; sp += k.frostPower * (e.boss ? 1 + k.frostBoss : 1) + fz * k.frostStack; e.fs = Math.min(4, fz + 1); }
  if (sp > 0 && !isDead(e)) {
    slow(e, el, sp, sd, el);
    if (rng.chance(k.frostSplash)) for (const q of sim.near(x, y, 1.1 * rt.area)) slow(q, el, sp, sd, el);
  }
  if (rng.chance(k.stunChance)) hardCc(sim, e, 'stun', 0.4, el, k);
  ON_HIT[el](sim, t, e, d, rt, { x, y, over, rock, pen, crit });
  return d;
}

const ON_HIT = {
  fire(sim, t, e, d, rt, h) {
    const k = rt.k, rng = sim.rng;
    if (k.burn) {
      const p = d * k.burnDmg * (rng.chance(k.burnCrit) ? 2 : 1) * (e.boss ? 1 + k.burnBoss : 1) * (1 + k.dotPower);
      dot(e, { k: 'burn', el: 'fire', p, t: k.burnDur, ti: t.id, max: k.burnEnd ? 3 : 1, sp: k.burnSpread });
      vuln(e, 'burn', k.burnVuln, k.burnDur, 'fire');
    }
    if (k.boom) {
      t.bm = (t.bm || 0) + 1; const big = k.boomEnd && t.bm % 5 === 0;
      const r = k.boomRadius * rt.area * (big ? 2 : 1), a = d * k.boomDmg * rt.areaPow * (big ? 2 : 1);
      sim.emit('blast', { x: h.x, y: h.y, r, el: 'fire', big });
      for (const o of sim.nearest(h.x, h.y, r, B.areaTargets.blast + 1)) { armorBreak(o, 'fire', k.boomArmor, 4); if (o !== e || big) damage(sim, o, a, 'fire', { ti: t.id, pen: h.pen, quiet: true }); if (rng.chance(k.boomStun)) hardCc(sim, o, 'stun', 0.4, 'fire', k); }
    }
    if (k.ground && !(t.ab.ground > 0)) {
      t.ab.ground = sim.cool(2.6, k, k.groundCd);
      sim.zone({ k: 'ground', x: h.x, y: h.y, r: k.groundRadius * rt.area, t: k.groundDur, dps: rt.dmg * k.groundDmg * rt.areaPow * (1 + k.dotPower), el: 'fire', ti: t.id, sl: k.groundSlow, pct: k.groundEnd ? 0.008 : 0, burst: rt.dmg * k.groundBurst });
    }
  },
  ice(sim, t, e, d, rt, h) {
    const k = rt.k, rng = sim.rng;
    if ((k.freeze || k.brittle) && rng.chance(k.freezeChance + k.brittleChance)) freeze(sim, t, e, d, k, true);
    if (k.shard) shards(sim, t, e, d, rt, h);
    if (k.brittleEnd) for (const o of sim.near(h.x, h.y, 1.5)) if (o.vu.brittle && o.hp < o.max * (o.boss ? 0.02 : 0.1)) damage(sim, o, o.hp * 9 + o.sh * 9, 'ice', { ti: t.id, pure: true });
  },
  lightning(sim, t, e, d, rt, h) {
    const k = rt.k, rng = sim.rng;
    if (h.over) {
      sim.emit('blast', { x: h.x, y: h.y, r: 0.9, el: 'lightning', big: true });
      if (k.overloadArea) blast(sim, h.x, h.y, 1.4 * rt.area, d * k.overloadArea * rt.areaPow, 'lightning', { ti: t.id, quiet: true }, e);
      if (rng.chance(k.overloadStun)) hardCc(sim, e, 'stun', 0.6, 'lightning', k);
    }
    if (k.chain) {
      let from = { x: h.x, y: h.y }, dm = d * k.chainDmg * rt.areaPow; const seen = new Set([e.id]); let last = e;
      for (let n = sim.frac(k.chainJumps) + (k.chainEnd ? 2 : 0); n > 0; n--) {
        const ok = sim.near(from.x, from.y, k.chainRange * rt.area).filter((o) => o !== last && (k.chainEnd || !seen.has(o.id)));
        if (!ok.length) break;
        ok.sort((a, b) => (seen.has(a.id) - seen.has(b.id)) || dist2(a, from) - dist2(b, from) || a.id - b.id);
        const o = ok[0]; seen.add(o.id); last = o;
        const c = rng.chance(Math.min(C.critChance, rt.crit + k.chainCrit));
        sim.emit('bolt', { x: from.x, y: from.y, tx: o.x, ty: o.y, el: 'lightning', thin: true });
        from = { x: o.x, y: o.y };
        if (k.chainSlow) slow(o, 'chain', k.chainSlow, 1.5 * (1 + k.ccDuration), 'lightning');
        damage(sim, o, dm * (c ? critFactor(rt, k.chainCrit) : 1) * (o.sh > 0 || o.armor > 0 ? 1 + k.chainShield : 1), 'lightning', { ti: t.id, crit: c, pen: k.armorPen });
        if (!k.chainEnd) dm *= 0.85;
      }
    }
    if (k.shock) {
      const all = k.shockEnd && t.hits % 20 === 0;
      if (all) for (const o of sim.near(h.x, h.y, 1.5 * rt.area)) shock(sim, t, o, d, k); else if (rng.chance(k.shockChance)) {
        shock(sim, t, e, d, k);
        if (rng.chance(k.shockArea)) for (const o of sim.near(h.x, h.y, 1.3 * rt.area)) if (o !== e) shock(sim, t, o, d, k);
      }
    }
  },
  earth(sim, t, e, d, rt, h) {
    const k = rt.k, rng = sim.rng;
    if (h.rock) {
      sim.emit('blast', { x: h.x, y: h.y, r: 0.8, el: 'earth', big: true });
      armorBreak(e, 'earth', k.rockArmor, 4);
      if (k.rockEnd) damage(sim, e, e.max * (e.boss ? 0.004 : 0.03), 'earth', { ti: t.id, pure: true });
      if (rng.chance(k.rockStun)) hardCc(sim, e, 'stun', 0.6, 'earth', k);
    }
    if (k.shake) {
      const r = k.shakeRadius * rt.area, a = d * k.shakeDmg * rt.areaPow;
      sim.emit('blast', { x: h.x, y: h.y, r, el: 'earth' });
      for (const o of sim.nearest(h.x, h.y, r, B.areaTargets.blast + 1)) {
        armorBreak(o, 'earth', k.shakeArmor, 4); if (k.shakeSlow) slow(o, 'shake', k.shakeSlow, 2 * (1 + k.ccDuration), 'earth');
        if (o !== e) damage(sim, o, a, 'earth', { ti: t.id, pen: h.pen, quiet: true });
        if (rng.chance(k.shakeKnock)) knock(sim, o, 0.7); if (rng.chance(k.shakeStun)) hardCc(sim, o, 'stun', 0.4, 'earth', k);
      }
      if (k.shakeEnd) sim.zone({ k: 'after', x: h.x, y: h.y, r: r / 1.2, t: 0.35, dps: 0, el: 'earth', ti: t.id, burst: a * 0.5 });
    }
    if (k.rift && rng.chance(k.riftChance)) {
      rift(sim, t, e, d, k);
      if (rng.chance(k.riftArea)) for (const o of sim.near(h.x, h.y, 1.3 * rt.area)) if (o !== e) rift(sim, t, o, d, k);
    }
  },
};

function freeze(sim, t, e, d, k, nova) {
  const x = e.x, y = e.y;
  if (!hardCc(sim, e, 'freeze', Math.max(0.8, k.freezeDur), 'ice', k, k.freezeBoss)) return;
  if (k.freezeHaste) t.fh = 3;
  if (k.brittle) { const tt = e.cc.t + k.brittleDur; vuln(e, 'brittle', k.brittleBonus, tt, 'ice'); e.vu.brittle.b = k.brittleBurst; armorBreak(e, 'ice', k.brittleArmor, tt); }
  if (k.freezeShatter) damage(sim, e, d * k.freezeShatter, 'ice', { ti: t.id });
  if (nova && sim.rng.chance(k.freezeNova)) for (const o of sim.near(x, y, 1.4)) if (o !== e) freeze(sim, t, o, d, k, false);
}
function shards(sim, t, e, d, rt, h) {
  const k = rt.k, one = (from, src, n, a) => {
    const l = sim.near(from.x, from.y, k.shardRange * rt.area).filter((o) => o !== src).sort((p, q) => dist2(p, from) - dist2(q, from) || p.id - q.id).slice(0, n), out = [];
    for (const o of l) {
      const c = sim.rng.chance(Math.min(C.critChance, rt.crit + k.shardCrit)), at = { x: o.x, y: o.y };
      sim.emit('beam', { x: from.x, y: from.y, tx: o.x, ty: o.y, el: 'ice' });
      if (k.shardSlow) slow(o, 'shard', k.shardSlow, 1.5 * (1 + k.ccDuration), 'ice');
      damage(sim, o, a * (c ? critFactor(rt, k.shardCrit) : 1), 'ice', { ti: t.id, crit: c, pen: k.armorPen + k.shardPen }); out.push([at, o]);
    }
    return out;
  };
  const a = d * k.shardDmg * rt.areaPow, first = one(h, e, sim.frac(k.shardCount), a);
  if (k.shardEnd) for (const [at, o] of first) one(at, o, 1, a * 0.7);
}
function shock(sim, t, e, d, k) {
  if (!hardCc(sim, e, 'stun', k.shockDur, 'lightning', k, k.shockBoss)) return;
  vuln(e, 'shock', k.shockVuln, 3, 'lightning');
  if (k.shockDmg) damage(sim, e, d * k.shockDmg, 'lightning', { ti: t.id });
}
function rift(sim, t, e, d, k) {
  if (!hardCc(sim, e, 'root', Math.max(0.5, k.riftDur), 'earth', k, k.riftBoss)) return;
  vuln(e, 'rift', k.riftVuln, 3, 'earth');
  if (k.riftDmg) damage(sim, e, d * k.riftDmg, 'earth', { ti: t.id });
}

/* ---------- Regelmäßige Fähigkeiten ---------- */
function abilities(sim, t, rt, dt) {
  const k = rt.k, ab = t.ab, el = t.type;
  for (const n in ab) if (ab[n] > 0) ab[n] = Math.max(0, ab[n] - dt);
  if ((sim.s.tick + t.id) % 6 === 0) { // ständige Wirkungen in Reichweite
    const p = k.controlEnd, f = k.frostEnd;
    if (p || f) for (const e of sim.near(t.x, t.y, rt.range)) {
      if (p) slow(e, 'field' + el, p, 0.35, el); if (f) slow(e, 'perma', 0.2, 0.35, 'ice');
    }
  }
  const ready = (on, n) => on && !(ab[n] > 0);
  if (el === 'fire') {
    if (ab.wave2 === 0) { delete ab.wave2; inferno(sim, t, rt, 0.5); }
    if (ready(k.inferno, 'inferno')) { if (inferno(sim, t, rt)) { ab.inferno = sim.cool(10, k, k.infernoCd); if (k.infernoEnd) ab.wave2 = 0.9; } }
  } else if (el === 'ice') {
    if (ready(k.freezeEnd, 'zero')) { const l = sim.near(t.x, t.y, rt.range); if (l.length) { ab.zero = sim.cool(15, k); sim.emit('nova', { x: t.x, y: t.y, r: rt.range, el }); for (const e of l) { freeze(sim, t, e, rt.dmg, { ...expand(k), freezeDur: Math.max(1.2, k.freezeDur) }, false); } } }
  } else if (el === 'lightning') {
    if (ready(k.storm, 'storm')) {
      const l = sim.near(t.x, t.y, rt.range * (1 + k.stormRange)); if (l.length) {
        ab.storm = sim.cool(9, k, k.stormCd); let n = sim.frac(k.stormCount); sim.rng.shuffle(l);
        for (const e of l) { if (n-- <= 0) break; for (let i = 0; i < (k.stormEnd ? 2 : 1); i++) { sim.emit('bolt', { x: e.x, y: e.y - 5, tx: e.x, ty: e.y, el, sky: true }); damage(sim, e, rt.dmg * k.stormDmg * rt.areaPow * (i ? 0.5 : 1) * (e.boss ? 1 + k.stormBoss : 1), el, { ti: t.id, pen: k.armorPen }); } if (sim.rng.chance(k.stormStun)) hardCc(sim, e, 'stun', 0.5, el, k); }
      }
    }
  } else if (el === 'earth') {
    if (ready(k.riftEnd, 'embrace')) { const l = sim.near(t.x, t.y, rt.range); if (l.length) { ab.embrace = sim.cool(12, k); sim.emit('nova', { x: t.x, y: t.y, r: rt.range, el }); for (const e of l) { rift(sim, t, e, rt.dmg, { ...expand(k), riftDur: Math.max(1.5, k.riftDur) }); } } }
    if (ready(k.tremor, 'tremor')) {
      const e = pickTarget(sim, t, rt.range); if (e) {
        const all = k.tremorEnd, x = all ? t.x : e.x, y = all ? t.y : e.y, r = all ? rt.range : k.tremorRadius * rt.area;
        ab.tremor = sim.cool(9, k, k.tremorCd); sim.emit('nova', { x, y, r, el });
        if (k.tremorStun) for (const o of sim.near(x, y, r)) hardCc(sim, o, 'stun', k.tremorStun, el, k);
        sim.zone({ k: 'tremor', x, y, r, t: k.tremorDur, dps: rt.dmg * k.tremorDmg * rt.areaPow * (1 + k.dotPower), el, ti: t.id, sl: k.tremorSlow });
      }
    }
  }
}
const expand = (k) => { const o = {}; for (const key in k) o[key] = k[key]; return o; };
function inferno(sim, t, rt, m = 1) {
  const k = rt.k, r = rt.range * (1 + k.infernoRange), l = sim.nearest(t.x, t.y, r, B.areaTargets.wave); if (!l.length) return false;
  sim.emit('nova', { x: t.x, y: t.y, r, el: 'fire' });
  for (const e of l) { vuln(e, 'inferno', k.infernoVuln, 4, 'fire'); if (k.infernoStun) hardCc(sim, e, 'stun', k.infernoStun, 'fire', k); damage(sim, e, rt.dmg * k.infernoDmg * rt.areaPow * m, 'fire', { ti: t.id, pen: k.armorPen }); }
  return true;
}
/** Zeitbasierte Effekte und defensive Aura eines Supportturms. Impulse laufen nur ab Stufe 10 und mit erlerntem Skill. */
function updateSupport(sim, t, rt, dt) {
  const k = rt.k, wave = sim.s.phase === 'wave', p = rt.pulse;
  if (k.beat) {
    if (t.ba > 0) { t.ba -= dt; if (t.ba <= 0) { t.ba = 0; sim.dirty = true; } }
    if (wave && (t.bc -= dt) <= 0) {
      t.bc = sim.cool(S.beat.cd, k, k.rhythm); t.ba = S.beat.dur + k.beatDur; sim.dirty = true;
      if (k.beatEnd) for (const id of rt.targets) { const a = sim.towerById(id); if (a) for (const n in a.ab) if (a.ab[n] > 0 && n !== 'wave2') a.ab[n] = Math.max(0, a.ab[n] - 1); }
    }
  }
  if (p) {
    if (t.pa > 0) { t.pa -= dt; if (t.pa <= 0) { t.pa = 0; sim.dirty = true; } }
    else if (wave && (t.pc -= dt) <= 0) { t.pc = sim.cool(p.cd, k, p.red); t.pa = p.dur; sim.dirty = true; sim.emit('pulse', { x: t.x, y: t.y, r: rt.radius, spec: t.spec }); }
  }
  // Defensive Wirkungen auf Gegner stapeln nicht: Je Gegner gilt der stärkste Supportturm.
  if ((k.enemySlow || k.enemyVuln || k.shieldDrain || k.healCut || k.timeEnd) && (sim.s.tick + t.id) % 6 === 0) for (const e of sim.near(t.x, t.y, rt.radius)) {
    slow(e, 'aura', k.enemySlow + (k.timeEnd ? 0.2 : 0), 0.35, 'support');
    if (k.enemyVuln) e.vs = { p: k.enemyVuln, t: 0.35 };
    if (k.healCut && (!e.hr || e.hr.p <= k.healCut)) e.hr = { p: Math.min(0.9, k.healCut), t: 0.35 };
    if (e.au !== undefined && sim.s.tick - e.au < 6) continue; e.au = sim.s.tick;
    if (k.shieldDrain && e.sh > 0) e.sh = Math.max(0, e.sh - e.shMax * k.shieldDrain * dt * 6);
    if (k.timeEnd) damage(sim, e, e.max * (e.boss ? 0.0005 : 0.004) * dt * 6, 'support', { ti: t.id, pure: true, quiet: true });
  }
}
export function updateZones(sim, dt) {
  const l = sim.s.zones, step = 6, act = sim.s.tick % step === 0; let j = 0;
  for (const z of l) {
    z.t -= dt;
    if (act) for (const e of sim.nearest(z.x, z.y, z.r, z.k === 'tremor' && z.r > 2.5 ? B.areaTargets.wave : B.areaTargets.zone)) {
      if (z.sl) slow(e, z.k, z.sl, 0.3, z.el);
      damage(sim, e, z.dps * dt * step, z.el, { ti: z.ti, pen: 0.3, quiet: true });
      if (z.pct && e.pt !== sim.s.tick) { e.pt = sim.s.tick; damage(sim, e, e.max * z.pct * (e.boss ? 0.1 : 1) * dt * step, z.el, { ti: z.ti, pure: true, quiet: true }); }
    }
    if (z.t > 0) l[j++] = z; else if (z.burst > 0) blast(sim, z.x, z.y, z.r * 1.2, z.burst, z.el, { ti: z.ti });
  }
  l.length = j;
}

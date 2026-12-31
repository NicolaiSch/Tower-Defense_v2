// Turmwerte: Stufe, Einzelverbesserungen, dauerhafte Skills und Support-Auren.
// Auraregeln:
//  - Alle Boni aller Supporttürme in Reichweite werden ohne Abschwächung addiert, auch bei gleicher Spezialisierung.
//  - Fähigkeiten (an/aus, Einheit f) liegen vor oder nicht; doppelt gewährt wirken sie einmal.
//  - Auren wirken nur auf Angriffstürme, nie auf andere Supporttürme.
//  - Alles wird bei jeder Änderung aus den aktuell aktiven Auren neu berechnet; es bleiben keine Restboni bestehen.
import { BALANCE as B } from '../../data/balance.js';
import { TOWERS, evolveLevel } from '../../data/towers.js';
import { SUPPORT as S, SPECS } from '../../data/support.js';
import { EFFECTS, isSelf } from '../skills/effects.js';
import { addFx } from '../skills/tree.js';
import { supportConditions } from '../skills/build.js';
import { WEATHER } from '../../data/modes.js';

export const ZERO = Object.fromEntries(Object.keys(EFFECTS).map((k) => [k, 0])); // Prototyp mit Nullwerten, wird nie verändert
const T = B.tower, PRE = { kraft: 'k', tempo: 't', krit: 'c', reichweite: 'r' };

export const levelCost = (type, lv) => Math.round(TOWERS[type].cost * TOWERS[type].levelCost * TOWERS[type].levelGrowth ** (lv - 1) * (lv + 1 === evolveLevel(type) ? T.evolveCost : 1));
export const upgradeCost = (type, rank) => Math.round(TOWERS[type].cost * T.upCost * T.upGrowth ** rank);
export const switchCost = (type, lv) => Math.round(TOWERS[type].cost * (S.switchCost.base + S.switchCost.perLevel * lv));

/** Reiner Stufenbonus einer Spezialisierung, immer aus der aktuellen Stufe berechnet. */
export function specBonus(spec, lv) {
  const d = SPECS[spec]; if (!d || lv < S.specLevel) return 0;
  return d.bonus + d.step * (Math.min(lv, S.lockLevel - 1) - S.specLevel) + (lv >= S.lockLevel ? d.master + d.late * (lv - S.lockLevel) : 0);
}
/** Impulswerte eines Supportturms oder null, solange die Fähigkeit nicht erlernt oder Stufe 10 nicht erreicht ist. */
export function pulseOf(t, k) {
  const p = PRE[t.spec]; if (!p || t.lv < S.lockLevel || !k[p + 'Pulse']) return null;
  const d = SPECS[t.spec], extra = t.lv - S.lockLevel, bonus = {};
  for (const [stat, v] of Object.entries(d.pulse)) bonus[stat] = (v + (stat === d.stat ? k[p + 'PulsePower'] : k.cPulseDmg)) * (1 + S.pulse.strengthPerLevel * extra);
  return { bonus, dur: S.pulse.dur + k[p + 'PulseDur'] + S.pulse.durPerLevel * extra, cd: S.pulse.cd, red: k.rhythm + k[p + 'PulseCd'] };
}
/** Grund-, Spezial- und gewährte Zusatzboni eines Supportturms ohne Berücksichtigung der Umgebung. */
export function supportBonuses(t, k) {
  const mul = 1 + S.strengthUp * t.up.damage, grow = 1 + S.baseGrowth * (t.lv - 1), base = {}, special = {}, extra = {};
  for (const stat in S.base) base[stat] = (S.base[stat] * grow + (stat === 'damage' ? k.dmgAura : stat === 'critChance' ? k.critAura : 0)) * mul;
  if (t.lv === S.focusLevel && t.focus) special[SPECS[t.focus].stat] = SPECS[t.focus].focus * mul;
  if (t.lv >= S.specLevel && t.spec) {
    const d = SPECS[t.spec], v = (specBonus(t.spec, t.lv) + k[PRE[t.spec] + 'Power']) * mul;
    special[d.stat] = v; if (t.spec === 'krit' && k.cDamage) special.critDamage = k.cDamage * mul;
  }
  const conds = supportConditions();
  for (const key of Object.keys(k)) {
    if (!k[key] || isSelf(key) || key === 'coreBonus') continue;
    const c = conds.get(key); if (c && (c.spec !== t.spec || t.lv < c.stage)) continue; // Skill gelernt, Bedingung nicht erfüllt
    extra[key] = k[key];
  }
  return { base, special, extra, radius: (TOWERS[t.type].radius + k.auraRadius) * (1 + S.radiusPerLevel * (t.lv - 1) + S.radiusUp * t.up.range) };
}

export function recomputeStats(sim) {
  const towers = sim.s.towers, rt = sim.rt, sup = []; rt.clear();
  const att = towers.filter((t) => !TOWERS[t.type].support), near = (a, b, r) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= r * r;
  for (const t of towers) if (TOWERS[t.type].support) {
    const k = sim.skill(t.type), b = supportBonuses(t, k), targets = att.filter((a) => near(a, t, b.radius)), elements = new Set(targets.map((a) => a.type)).size;
    if (k.harmonyEnd && elements >= 3) for (const s in b.base) b.base[s] *= 2;
    const pulse = pulseOf(t, k), temp = {};
    if (pulse && t.pa > 0) addFx(temp, pulse.bonus);
    if (k.beat && t.ba > 0) addFx(temp, { atkSpeed: S.beat.power + k.beatPower });
    const s = { t, k, ...b, temp, pulse }; sup.push(s);
    rt.set(t.id, { k, support: true, radius: b.radius, range: b.radius, base: b.base, special: b.special, extra: b.extra, temp, pulse, elements, targets: targets.map((a) => a.id) });
  }
  const w = WEATHER[sim.s.weather] || WEATHER.klar;
  for (const t of att) {
    const d = TOWERS[t.type], k = Object.create(ZERO), own = sim.skill(t.type), from = [];
    for (const key of Object.keys(own)) if (own[key]) k[key] = own[key];
    for (const s of sup) {
      if (near(t, s.t, s.radius)) {
        const sum = {}; addFx(sum, s.base); addFx(sum, s.special); addFx(sum, s.temp);
        addFx(k, sum); addFx(k, s.extra);
        if (s.k.coreBonus && near(t, s.t, S.coreRadius)) { k.damage += s.k.coreBonus; sum.damage += s.k.coreBonus; }
        from.push({ id: s.t.id, lv: s.t.lv, spec: s.t.lv >= S.specLevel ? s.t.spec : null, b: sum });
      } else if (s.k.outerAura && near(t, s.t, s.radius + S.outerRange)) {
        const sum = {}; addFx(sum, s.base, Math.min(1, s.k.outerAura)); addFx(k, sum); from.push({ id: s.t.id, lv: s.t.lv, spec: null, outer: true, b: sum });
      }
    }
    const evo = t.lv >= evolveLevel(t.type) ? 1.1 : 1;
    rt.set(t.id, {
      k, from, auras: from.length,
      dmg: (d.damage + k.flatDamage) * T.dmgPerLevel ** (t.lv - 1) * evo * (1 + T.up.damage * t.up.damage + k.damage) * (w.dmg?.[t.type] || 1),
      baseRate: d.rate * (w.speed || 1),
      speed: 1 + T.speedPerLevel * (t.lv - 1) + T.up.speed * t.up.speed + k.atkSpeed,
      range: d.range * (1 + T.rangePerLevel * (t.lv - 1) + T.up.range * t.up.range + k.range + (sim.grid.isHigh?.(t.c) ? B.height.range : 0)) * (w.range || 1) * (sim.R.rangeMul || 1),
      crit: B.crit.base + k.critChance, critMul: 1 + B.crit.damage + k.critDamage,
      area: 1 + k.areaSize, areaPow: 1 + k.areaPower,
    });
  }
}

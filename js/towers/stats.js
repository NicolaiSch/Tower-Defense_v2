// Turmwerte: Stufe, Einzelverbesserungen, dauerhafte Skills und Support-Auren.
// Auraregel: Gleiche Supportart → stärkste Aura voll, zweite 50 %, dritte 25 %, weitere wirkungslos.
//            Verschiedene Supportarten addieren sich. Auren wirken nie auf Supporttürme (Ausnahme: Skill "wideEnd",
//            der nur aus den Grundwerten berechnet wird und dadurch nicht rekursiv ist).
import { BALANCE as B } from '../../data/balance.js';
import { TOWERS } from '../../data/towers.js';
import { EFFECTS, isSelf } from '../skills/effects.js';
import { addFx } from '../skills/tree.js';
import { WEATHER } from '../../data/modes.js';

export const ZERO = Object.fromEntries(Object.keys(EFFECTS).map((k) => [k, 0])); // Prototyp mit Nullwerten, wird nie verändert
const T = B.tower;

export const levelCost = (type, lv) => Math.round(TOWERS[type].cost * T.levelCost * T.levelGrowth ** (lv - 1));
export const upgradeCost = (type, rank) => Math.round(TOWERS[type].cost * T.upCost * T.upGrowth ** rank);

export function supportBase(t, k) {
  const d = TOWERS[t.type], up = t.up;
  return {
    power: (d.aura + k.auraPower) * (1 + T.auraPerLevel * (t.lv - 1) + T.auraUp * up.damage),
    radius: (d.radius + k.auraRadius) * (1 + T.auraRadiusPerLevel * (t.lv - 1) + T.auraRadiusUp * up.range),
  };
}

export function recomputeStats(sim) {
  const towers = sim.s.towers, rt = sim.rt; rt.clear();
  const sup = [];
  for (const t of towers) if (TOWERS[t.type].support) {
    const k = sim.skill(t.type), b = supportBase(t, k);
    sup.push({ t, k, base: b.power, power: b.power, radius: b.radius, grants: null });
  }
  const att = towers.filter((t) => !TOWERS[t.type].support);
  const near = (a, b, r) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= r * r;
  for (const s of sup) { // Netzwirkung zwischen Supporttürmen: genau einmal, aus Grundwerten
    if (sup.some((o) => o !== s && o.k.wideEnd && near(o.t, s.t, o.radius))) s.power = s.base * 1.25;
    const stat = TOWERS[s.t.type].stat, g = (s.grants = {});
    for (const key of Object.keys(s.k)) if (s.k[key] && !isSelf(key) && key !== 'coreBonus') g[key] = s.k[key];
    g[stat] = (g[stat] || 0) + s.power;
    s.main = s.power;
    if (s.t.pa > 0) {
      const p = s.k.pulsePower; g[stat] += p; s.main += p;
      if (s.k.pulseDmg) g.damage = (g.damage || 0) + s.k.pulseDmg;
      if (s.k.pulseCrit) g.critChance = (g.critChance || 0) + s.k.pulseCrit;
      if (s.k.pulseSpeed) g.atkSpeed = (g.atkSpeed || 0) + s.k.pulseSpeed;
    }
    s.stat = stat;
    const els = new Set(att.filter((a) => near(a, s.t, s.radius)).map((a) => a.type));
    s.elements = els.size;
    if (s.k.reso && els.size > 1) {
      const n = (els.size - 1) * (s.k.resoEnd && els.size >= 4 ? 2 : 1);
      for (const [a, b] of [['resoDmg', 'damage'], ['resoSpeed', 'atkSpeed'], ['resoCrit', 'critChance'], ['resoRange', 'range'], ['resoCritDmg', 'critDamage'], ['resoDot', 'dotPower']]) if (s.k[a]) g[b] = (g[b] || 0) + s.k[a] * n;
    }
    rt.set(s.t.id, { k: s.k, support: true, power: s.main, radius: s.radius, range: s.radius, elements: s.elements, stat });
  }
  const w = WEATHER[sim.s.weather] || WEATHER.klar;
  for (const t of att) {
    const d = TOWERS[t.type], k = Object.create(ZERO), own = sim.skill(t.type);
    for (const key of Object.keys(own)) if (own[key]) k[key] = own[key];
    const groups = {}; let auras = 0;
    for (const s of sup) {
      if (near(t, s.t, s.radius)) { (groups[s.t.type] ||= []).push(s); auras++; }
      else if (s.t.pa > 0 && s.k.pulseEnd) k[s.stat] += s.main * 0.5;
    }
    for (const type in groups) {
      const l = groups[type].sort((a, b) => b.power - a.power || a.t.id - b.t.id);
      l.slice(0, B.aura.sameTypeWeights.length).forEach((s, i) => {
        const wt = B.aura.sameTypeWeights[i];
        addFx(k, s.grants, wt);
        if (s.k.coreBonus && near(t, s.t, B.aura.coreRadius)) k.damage += s.k.coreBonus * wt;
      });
    }
    const evo = t.lv >= T.evolveLevel ? 1.1 : 1;
    rt.set(t.id, {
      k, auras,
      dmg: (d.damage + k.flatDamage) * T.dmgPerLevel ** (t.lv - 1) * evo * (1 + T.up.damage * t.up.damage + k.damage) * (w.dmg?.[t.type] || 1),
      baseRate: d.rate * (w.speed || 1),
      speed: 1 + T.speedPerLevel * (t.lv - 1) + T.up.speed * t.up.speed + k.atkSpeed,
      range: d.range * (1 + T.rangePerLevel * (t.lv - 1) + T.up.range * t.up.range + k.range) * (w.range || 1),
      crit: B.crit.base + k.critChance, critMul: 1 + B.crit.damage + k.critDamage,
      area: 1 + k.areaSize, areaPow: 1 + k.areaPower,
    });
  }
}

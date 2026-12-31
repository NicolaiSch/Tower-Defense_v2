import test from 'node:test'; import assert from 'node:assert/strict';
import { SUPPORT as S, SPECS, SPEC_IDS } from '../data/support.js';
import { TOWER_IDS, ELEMENTS, SUPPORTS, TOWERS } from '../data/towers.js';
import { BALANCE as B } from '../data/balance.js';
import { getTree, supportConditions } from '../js/skills/build.js';
import { specBonus } from '../js/towers/stats.js';
import { critSurplus, hit } from '../js/gameplay/combat.js';
import { Store, validateRun } from '../js/storage/storage.js';
import { Simulation } from '../js/gameplay/simulation.js';
import { endlessConfig, randomConfig } from '../js/gameplay/modes.js';
import { CHALLENGES } from '../data/modes.js'; import { LEVELS, BONUS_LEVELS } from '../data/levels.js';
import { lab, foe, cell, sec, mem } from './helpers.mjs';

const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);
const ids = (...b) => getTree('support').nodes.filter((n) => b.includes(n.branch)).map((n) => n.id);
/** Supportturm auf Stufe `lv` mit Spezialisierung `spec`. */
const sup = (s, x, y, lv = 1, spec = 'kraft') => { const t = s.place('support', cell(s, x, y)).tower; while (t.lv < lv) assert.ok(s.levelUp(t.id, { spec, confirm: true }).ok); return t; };
const setup = (skills = {}) => { const s = lab({ skills }), f = s.place('fire', cell(s, 8, 2)).tower; return { s, f, r: () => s.rt.get(f.id), k: () => s.rt.get(f.id).k }; };
const base = (stat, lv) => S.base[stat] * (1 + S.baseGrowth * (lv - 1));

test('Genau vier Hauptturmarten und ein Supportturm; keine alten Arten in Modi und Leveln', () => {
  assert.deepEqual(TOWER_IDS, ['fire', 'lightning', 'ice', 'earth', 'support']); assert.equal(ELEMENTS.length, 4); assert.deepEqual(SUPPORTS, ['support']); assert.equal(SPEC_IDS.length, 4);
  const lists = [...CHALLENGES, ...BONUS_LEVELS].map((c) => c.allowed).filter(Boolean); for (let i = 0; i < 200; i++) { const a = randomConfig('x' + i, 0).allowed; if (a) { lists.push(a); assert.ok(a.includes('support') && a.length === 4); } }
  assert.ok(lists.flat().every((t) => TOWERS[t])); assert.ok(LEVELS.every((l) => l.tasks.every((t) => (!t.type || TOWERS[t.type]) && (!t.types || t.types.every((x) => TOWERS[x])))));
});
test('1. Stufe 1: alle vier Grundboni wirken, kein direkter Angriff', () => {
  const { s, f, r } = setup(), a = { ...r() }; const t = sup(s, 7, 2); near(r().dmg / a.dmg, 1.03); near(r().speed - a.speed, .03); near(r().crit - a.crit, .01); near(r().range / a.range, 1.03);
  s.sell(f.id); const e = foe(s, 6, { hp: 1e4 }); sec(s, 4); assert.equal(e.hp, 1e4); assert.equal(t.dmg, 0); assert.equal(s.s.projectiles.length, 0);
});
test('2. Stufe 2: Schwerpunkt wählbar, kostenlos änderbar, kleiner Zusatzbonus', () => {
  const { s, k } = setup(), t = sup(s, 7, 2); assert.equal(s.setFocus(t.id, 'kraft').ok, false); s.levelUp(t.id); const g = s.s.gold;
  for (const id of SPEC_IDS) { assert.ok(s.setFocus(t.id, id).ok); const d = SPECS[id]; near(k()[d.stat], base(d.stat, 2) + d.focus); for (const o of SPEC_IDS) if (o !== id) near(k()[SPECS[o].stat], base(SPECS[o].stat, 2)); } assert.equal(s.s.gold, g);
});
test('3./4./5. Stufe 3: Pflichtauswahl, Schwerpunkt änderbar, Grundboni bleiben', () => {
  for (const id of SPEC_IDS) {
    const { s, k } = setup(), t = sup(s, 7, 2, 2); s.setFocus(t.id, id === 'kraft' ? 'krit' : 'kraft'); const g = s.s.gold; const no = s.levelUp(t.id); assert.equal(no.need, 'spec'); assert.equal(s.s.gold, g); assert.equal(t.lv, 2);
    assert.ok(s.levelUp(t.id, { spec: id }).ok); assert.equal(t.spec, id); const d = SPECS[id]; near(k()[d.stat], base(d.stat, 3) + d.bonus); assert.ok(d.bonus > d.focus * 2); for (const o of SPEC_IDS) if (o !== id) near(k()[SPECS[o].stat], base(SPECS[o].stat, 3));
    near(k().critDamage, 0); // zusätzlicher Krit-Schaden muss erlernt werden
  }
});
test('6./14. Wechsel auf Stufe 3 bis 9 kostet Gold und hinterlässt keine alten Boni', () => {
  const { s, k } = setup(), t = sup(s, 7, 2, 6, 'kraft'); const g = s.s.gold, inv = t.inv, c = s.switchPrice(t); assert.ok(c > 0); assert.ok(s.switchSpec(t.id, 'krit').ok); assert.equal(g - s.s.gold, c); assert.equal(t.inv, inv + c);
  near(k().damage, base('damage', 6)); near(k().critChance, base('critChance', 6) + specBonus('krit', 6)); assert.equal(s.switchSpec(t.id, 'krit').ok, false);
  for (let i = 0; i < 12; i++) s.switchSpec(t.id, SPEC_IDS[i % 4]); s.switchSpec(t.id, 'kraft'); const fresh = setup(); sup(fresh.s, 7, 2, 6, 'kraft'); for (const x of ['damage', 'atkSpeed', 'critChance', 'range', 'critDamage']) near(k()[x], fresh.k()[x]);
  s.s.gold = 0; assert.equal(s.switchSpec(t.id, 'krit').ok, false); assert.equal(t.spec, 'kraft');
});
test('7./8./9. Stufe 10: Bestätigung, Sperre, Entwicklung; Stufe 15 erreichbar', () => {
  for (const id of SPEC_IDS) { const { s, k } = setup(), d = SPECS[id], t = sup(s, 7, 2, 9, id), v9 = k()[d.stat], g = s.s.gold; assert.equal(s.levelUp(t.id).need, 'confirm'); assert.equal(s.s.gold, g); assert.equal(t.lv, 9); s.drain(); assert.ok(s.levelUp(t.id, { confirm: true }).ok); assert.equal(t.locked, true); assert.ok(s.drain().some((e) => e.t === 'level' && e.evo)); assert.ok(k()[d.stat] - v9 > d.step * 2, 'deutlicher Sprung'); assert.equal(s.switchPrice(t), null); assert.match(s.switchSpec(t.id, id === 'kraft' ? 'krit' : 'kraft').why, /endgültig/); let v = k()[d.stat]; for (let l = 11; l <= 15; l++) { assert.ok(s.levelUp(t.id).ok); assert.ok(k()[d.stat] > v); v = k()[d.stat]; } assert.equal(t.lv, 15); for (const o of SPEC_IDS) assert.ok(k()[SPECS[o].stat] >= base(SPECS[o].stat, 15) - 1e-9); }
});
test('10./11. Auren stapeln vollständig additiv, gleiche und verschiedene', () => {
  const { s, r, k } = setup(), d0 = r().dmg, spots = [[7, 1], [8, 1], [9, 1], [7, 2], [9, 2], [7, 3], [8, 3]]; let sum = 0;
  spots.forEach(([x, y], i) => { const lv = 3 + i; sup(s, x, y, lv, 'kraft'); sum += base('damage', lv) + specBonus('kraft', lv); near(r().dmg / d0, 1 + sum); });
  const a = k().atkSpeed; sup(s, 9, 3, 5, 'tempo'); near(k().atkSpeed - a, base('atkSpeed', 5) + specBonus('tempo', 5)); near(r().dmg / d0, 1 + sum + base('damage', 5)); assert.equal(r().from.length, 8); near(r().from.reduce((x, q) => x + q.b.damage, 0), sum + base('damage', 5));
});
test('12./13. Verkauf und Entfernung beenden Boni; Auraradius ist nicht Angriffsreichweite', () => {
  const { s, r } = setup(), a = JSON.stringify(r().k), t = sup(s, 7, 2, 7, 'reichweite'); assert.notEqual(JSON.stringify(r().k), a); s.sell(t.id); assert.equal(JSON.stringify(r().k), a);
  const far = sup(s, 16, 2, 7); assert.equal(JSON.stringify(r().k), a); assert.ok(!s.rt.get(far.id).targets.length); const x = lab(), p = sup(x, 5, 2, 8, 'reichweite'), q = sup(x, 9, 2, 8, 'kraft'); near(x.rt.get(p.id).radius, x.rt.get(q.id).radius);
});
test('15. Supporttürme verstärken sich nicht gegenseitig', () => { const all = getTree('support').nodes.map((n) => n.id), s = lab({ skills: { support: all } }), t = sup(s, 7, 2, 12), v = JSON.stringify([s.rt.get(t.id).base, s.rt.get(t.id).special, s.rt.get(t.id).radius]); sup(s, 8, 2, 12, 'reichweite'); sup(s, 6, 2, 12, 'kraft'); assert.equal(JSON.stringify([s.rt.get(t.id).base, s.rt.get(t.id).special, s.rt.get(t.id).radius]), v); });
test('16./17. Spezialskills: erlernt, passende Spezialisierung und Stufe nötig', () => {
  const PULSE = { kraft: 'kraft', tempo: 'tempospez', krit: 'krit', reichweite: 'reichweite' };
  for (const id of SPEC_IDS) {
    const run = (skills, lv, spec = id) => { const { s, k } = setup(skills), t = sup(s, 7, 2, lv, spec), v = k()[SPECS[id].stat]; s.s.phase = 'wave'; s.s.queue = [{ g: {}, n: 1, at: 1e9, sp: 0 }]; let max = v; for (let i = 0; i < 200; i++) { s.step(); max = Math.max(max, k()[SPECS[id].stat]); } return { up: max - v, t, s, k }; };
    const root = [`support.${PULSE[id]}.R`]; assert.equal(run({}, 15).up, 0, 'nicht erlernt'); assert.equal(run({ support: root }, 9).up, 0, 'Stufe 9'); assert.equal(run({ support: root }, 10, id === 'kraft' ? 'krit' : 'kraft').up, 0, 'andere Spezialisierung');
    const a = run({ support: root }, 10), b = run({ support: root }, 15); near(a.up, SPECS[id].pulse[SPECS[id].stat], 1e-9); assert.ok(b.up > a.up * 1.3); assert.ok(b.s.rt.get(b.t.id).pulse.dur > a.s.rt.get(a.t.id).pulse.dur);
  }
  const { s, k } = setup({ support: ids('kraft') }), t = sup(s, 7, 2, 2); s.setFocus(t.id, 'kraft'); assert.equal(k().execute, 0); s.levelUp(t.id, { spec: 'kraft' }); assert.ok(k().execute > 0); assert.equal(k().bigHit, 0); while (t.lv < 9) s.levelUp(t.id); assert.equal(k().bigHit, 0); s.switchSpec(t.id, 'krit'); assert.equal(k().execute, 0); s.switchSpec(t.id, 'kraft'); s.levelUp(t.id, { confirm: true }); assert.equal(k().bigHit, 1);
});
test('Allgemeine Zweige wirken ab Stufe 1, Verlangsamung nur mit Skill', () => {
  const go = (skills) => { const { s } = setup(skills); sup(s, 7, 3); s.sell(s.s.towers[0].id); const e = foe(s, 6, { hp: 1e4 }); sec(s, 1); return !!e.sl.aura; }; assert.equal(go({}), false); assert.equal(go({ support: ['support.kontrolle.R'] }), true);
  const { k } = (() => { const q = setup({ support: ids('schaden') }); sup(q.s, 7, 2); return q; })(); assert.ok(k().damage > .05 && k().armorPen > 0 && k().trueDmg > 0);
  // Schlüssel der Spezialzweige kommen nirgends sonst vor
  const owner = new Map(); for (const n of getTree('support').nodes) for (const x of Object.keys(n.fx)) { const o = n.spec || 'allgemein'; assert.ok(!owner.has(x) || owner.get(x) === o, x); owner.set(x, o); } assert.ok(supportConditions().size > 15); assert.equal(getTree('support').branches.length, 9);
});
test('Krit-Chance über 100 % wird zu kritischem Schaden', () => {
  assert.equal(critSurplus(.7), 0); near(critSurplus(1.25), .25 * B.crit.overflow); const { s, f, r } = setup(), e = foe(s, 8, { hp: 1e9 }); r().crit = 1; const a = hit(s, f, e); r().crit = 1.5; const b = hit(s, f, e); near(b / a, (r().critMul + .5) / r().critMul, 1e-6);
});
test('18. Speichern und Laden: Spezialisierung, Sperre, Impuls und Abklingzeiten', () => {
  const skills = { support: ids('kraft', 'krit', 'tempo') }, s = new Simulation(endlessConfig('e-hain', 0), skills); s.s.gold = 1e6; const free = []; for (let c = 0; c < s.grid.cells.length && free.length < 6; c++) if (s.grid.buildable(c)) free.push(c);
  s.place('fire', free[0]); [[1], [2, 'krit'], [6, 'krit'], [12, 'kraft']].forEach(([lv, sp], i) => { const t = s.place('support', free[i + 1]).tower; while (t.lv < lv) s.levelUp(t.id, { spec: sp, confirm: true }); if (lv === 2) s.setFocus(t.id, sp); });
  s.s.countdown = .1; for (let i = 0; i < 4000 && !(s.s.towers[4].pa > .5 && s.s.towers[4].ba > 0); i++) s.step(); const t = s.s.towers[4]; assert.ok(t.pa > 0 && t.bc > 0 && t.locked);
  const st = new Store(mem()); st.saveRun('p', s); const r = st.loadRun('p', 'endless'), q = new Simulation(r.cfg, skills, r.state); assert.deepEqual(q.snapshot(), s.snapshot()); assert.equal(q.s.towers[2].focus, 'krit'); for (let i = 0; i < 1200; i++) { s.step(); q.step(); } assert.equal(JSON.stringify(q.snapshot()), JSON.stringify(s.snapshot()));
  const bad = JSON.parse(JSON.stringify(r)); bad.state.towers[4].locked = false; assert.equal(validateRun(bad), null);
});
test('20. Verkauf erstattet 75 % einschließlich Wechsel; kein Goldgewinn', () => {
  const s = lab(), g0 = s.s.gold, t = sup(s, 7, 2, 5); s.upgrade(t.id, 'damage'); s.switchSpec(t.id, 'krit'); s.switchSpec(t.id, 'kraft'); const paid = g0 - s.s.gold; assert.equal(t.inv, paid); assert.equal(s.sell(t.id).gold, Math.floor(paid * .75)); let last = s.s.gold;
  for (let i = 0; i < 15; i++) { const q = sup(s, 7, 2, 3 + (i % 9)); if (!q.locked) s.switchSpec(q.id, 'tempo'); s.sell(q.id); assert.ok(s.s.gold < last); last = s.s.gold; }
});
test('Zusätzlicher Krit-Schaden ist ein erlernbarer Spezialbonus', () => { const { s, k } = setup({ support: ids('krit') }); const t = sup(s, 7, 2, 5, 'krit'); assert.ok(k().critDamage > .1); s.switchSpec(t.id, 'kraft'); near(k().critDamage, 0); });
test('Große Supportgruppe: 24 Auren bleiben exakt additiv und verschwinden restlos', () => {
  const { s, r, k } = setup(), a = JSON.stringify(r().k), d0 = r().dmg, l = []; let sum = 0; for (let y = 0; y < 9; y++) for (let x = 0; x < 16 && l.length < 24; x++) { const c = cell(s, x, y); if (!s.grid.buildable(c) || Math.hypot(x - 8, y - 2) > 2.6) continue; const t = s.place('support', c).tower; while (t.lv < 15) s.levelUp(t.id, { spec: 'kraft', confirm: true }); if (r().from.some((f) => f.id === t.id)) { l.push(t); sum += base('damage', 15) + specBonus('kraft', 15); } }
  assert.ok(l.length >= 12, String(l.length)); near(r().dmg / d0, 1 + sum, 1e-6); near(k().damage, sum, 1e-6); s.dirty = true; s.refresh(); near(k().damage, sum, 1e-6); for (const t of s.s.towers.slice()) if (t.type === 'support') s.sell(t.id); assert.equal(JSON.stringify(r().k), a);
});

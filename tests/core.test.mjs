import test from 'node:test'; import assert from 'node:assert/strict';
import { Grid, TILE } from '../js/pathfinding/grid.js';
import { generateMap, isValid } from '../js/pathfinding/mapgen.js';
import { Stepper } from '../js/core/loop.js';
import { Simulation } from '../js/gameplay/simulation.js';
import { campaignConfig, randomConfig, challengeConfig, endlessConfig } from '../js/gameplay/modes.js';
import { LEVELS, BONUS_LEVELS } from '../data/levels.js';
import { CHALLENGES, ENDLESS_MAPS } from '../data/modes.js';
import { buildWave } from '../js/gameplay/waves.js';
import { BALANCE as B } from '../data/balance.js';
import { lab, foe, cell, steps, sec } from './helpers.mjs';

test('Wegfindung liefert kürzeste Route und umgeht Hindernisse', () => {
  const w = 7, h = 5, cells = new Array(35).fill(0); cells[2 * 7] = 3; cells[2 * 7 + 6] = 4;
  const g = new Grid({ type: 'free', w, h, cells, spawns: [14], goal: 20 });
  assert.equal(g.route(14).length, 7);
  for (const y of [1, 2, 3]) cells[y * 7 + 3] = TILE.BLOCK;
  const g2 = new Grid({ type: 'free', w, h, cells, spawns: [14], goal: 20 }), r = g2.route(14);
  assert.equal(r.length, 11); assert.ok(r.every((c) => g2.walkable(c)));
});
test('Feste Wege folgen der vorgegebenen Reihenfolge', () => { const s = lab(); assert.deepEqual(s.routes()[0], s.grid.route(s.map.spawns[0])); assert.equal(s.grid.buildable(cell(s, 5, 4)), false); });
test('Letzter Weg kann nicht blockiert werden', () => {
  const s = lab({ type: 'free', w: 10, h: 9 });
  for (const y of [0, 1, 2, 3, 4, 5, 6, 7]) assert.ok(s.place('nature', cell(s, 5, y)).ok, 'y' + y);
  const r = s.canPlace('nature', cell(s, 5, 8)); assert.equal(r.ok, false); assert.match(r.why, /letzten Weg/);
  assert.equal(s.place('nature', cell(s, 5, 8)).ok, false); assert.ok(s.grid.route(s.map.spawns[0]));
});
test('Laufende Gegner dürfen nicht eingesperrt oder überbaut werden', () => {
  const s = lab({ type: 'free', w: 12, h: 9 }), e = foe(s, 5); sec(s, .3);
  assert.equal(s.canPlace('nature', e.c).ok, false); assert.equal(s.canPlace('nature', e.n).ok, false);
  const [x, y] = [2, 2]; e.c = cell(s, x, y); e.n = s.grid.next[e.c]; e.p = 0; s.placeEnemy(e); // Kammer um den Gegner
  for (const [a, b] of [[1, 2], [2, 1], [3, 2]]) assert.ok(s.place('nature', cell(s, a, b)).ok);
  const r = s.canPlace('nature', cell(s, 2, 3)); assert.equal(r.ok, false);
});
test('Gegner folgen nach Bau und Verkauf der neuen Route', () => {
  const s = lab({ type: 'free', w: 14, h: 9 }), e = foe(s, 1, { hp: 1e6, speed: 2 }); s.s.gold = 1e5;
  const v = s.grid.version, t = s.place('nature', cell(s, 7, 4)).tower; assert.ok(s.grid.version > v); assert.ok(!s.routes()[0].includes(t.c));
  s.sell(t.id); assert.ok(s.routes()[0].includes(t.c)); s.place('nature', t.c);
  let hit = false; for (let i = 0; i < 900 && !e.dead; i++) { s.step(); if (e.c === t.c) hit = true; } assert.equal(hit, false); assert.ok(s.s.hp < s.s.maxHp);
});
test('Turmplatzierung prüft Feld, Gold und erlaubte Arten', () => {
  const s = lab(); s.s.gold = 70; assert.ok(s.place('fire', cell(s, 5, 3)).ok); assert.equal(s.s.gold, 0);
  assert.match(s.place('fire', cell(s, 6, 3)).why, /Gold/); s.s.gold = 999; assert.match(s.place('fire', cell(s, 5, 3)).why, /bereits/);
  s.cfg.allowed = ['ice']; assert.match(s.place('fire', cell(s, 7, 3)).why, /nicht erlaubt/);
});
test('Alle 100 Level, 30 Bonuslevel, Endloskarten und Prüfungen haben gültige Wege', () => {
  assert.equal(LEVELS.length, 100); assert.equal(BONUS_LEVELS.length, 30); assert.equal(new Set(LEVELS.map((l) => l.name)).size, 100);
  const seen = new Set();
  for (const l of [...LEVELS, ...BONUS_LEVELS]) { const m = generateMap(l.map, l.seed); assert.ok(isValid(m), l.id); seen.add(m.cells.join('')); assert.ok(m.w >= 12 && m.w <= 50 && m.h >= 16 - (l.bonus ? 0 : 0) && m.h <= 50, l.id); }
  assert.equal(seen.size, 130); assert.ok(LEVELS.some((l) => l.map.w === 50 && l.map.h === 50)); assert.ok(LEVELS.some((l) => l.map.w === 12 && l.map.h === 16));
  assert.ok(LEVELS.some((l) => l.map.type === 'free') && LEVELS.some((l) => l.map.type === 'path'));
  for (const c of CHALLENGES) for (const t of [1, 2, 3]) assert.ok(isValid(new Simulation(challengeConfig(c.id, t)).map)); for (const m of ENDLESS_MAPS) assert.ok(isValid(new Simulation(endlessConfig(m.id, 0)).map));
});
test('400 Zufallskarten sind gültig und über den Seed reproduzierbar', () => {
  for (let i = 0; i < 400; i++) { const a = randomConfig('Seed ' + i, 1), m = generateMap(a.map, a.seed); assert.ok(isValid(m)); if (i < 40) { const b = randomConfig(' seed ' + i, 1); assert.deepEqual(generateMap(b.map, b.seed), m); assert.deepEqual(b.rules, a.rules); } }
});
test('Pause hält alles an; 1×, 2× und 3× liefern dasselbe Ergebnis', () => {
  const run = (speed) => { const s = new Simulation({ ...campaignConfig('w1-3', 1), runId: 'x' }), st = new Stepper(B.tick); let c = 0; for (let i = 0; i < s.grid.cells.length && c < 3; i++) if (s.canPlace(['fire', 'ice', 'nature'][c], i).ok) s.place(['fire', 'ice', 'nature'][c++], i); let n = 0; const total = 30 * 70; while (n < total) st.advance(1 / 60, speed, false, () => { if (n++ < total) s.step(); }); return JSON.stringify(s.snapshot()); };
  const a = run(1); assert.equal(run(2), a); assert.equal(run(3), a);
  const s = new Simulation(campaignConfig('w1-1', 0)), b = JSON.stringify(s.snapshot()), st = new Stepper(B.tick); for (let i = 0; i < 100; i++) assert.equal(st.advance(.016, 3, true, () => s.step()), 0); assert.equal(JSON.stringify(s.snapshot()), b);
});
test('Countdown startet Wellen automatisch, danach folgt eine Baupause', () => {
  const s = lab(); s.s.countdown = 1; sec(s, 1.1); assert.equal(s.s.phase, 'wave'); assert.equal(s.s.wave, 1);
  for (let i = 0; i < 9000 && s.s.phase === 'wave'; i++) { s.step(); for (const e of s.s.enemies) e.hp = Math.min(e.hp, .001); if (!s.s.towers.length) s.place('lightning', cell(s, 3, 3)); }
  assert.equal(s.s.phase, 'break'); assert.ok(s.s.countdown > 0); assert.equal(s.s.stats.waves, 1);
});
test('Wellen: Bosse, Schwierigkeitseigenschaften und Endlosregeln', () => {
  const boss = campaignConfig('w3-10', 0), w = buildWave(boss, boss.waves); assert.ok(w.boss); assert.equal(w.groups.at(-1).name, 'Eiskönigin'); assert.deepEqual(buildWave(boss, boss.waves), w); assert.equal(buildWave(boss, 2).boss, false);
  const names = new Set(LEVELS.filter((l) => l.boss).map((l) => buildWave(campaignConfig(l.id, 0), l.waves).groups.at(-1).name)); assert.equal(names.size, 10);
  const traits = (d) => new Set(LEVELS.slice(0, 40).flatMap((l) => [3, 5, 7].flatMap((n) => buildWave(campaignConfig(l.id, d), n).groups.flatMap((g) => g.tr))));
  assert.equal(traits(0).size, 0); assert.deepEqual([...traits(1)], ['schild']); assert.ok(traits(2).has('resistenz') && traits(2).has('heiler')); assert.ok(traits(4).size > traits(2).size);
  const e = endlessConfig('e-hain', 0); for (const n of [10, 20, 30]) assert.ok(buildWave(e, n).boss); assert.equal(buildWave(e, 15).boss, false); assert.ok(buildWave(e, 30).groups[0].hp > buildWave(e, 10).groups[0].hp * 3);
  const et = (from) => new Set(Array.from({ length: 19 }, (_, i) => buildWave(e, from + i)).flatMap((x) => x.groups.flatMap((g) => g.tr))); assert.equal(et(1).size, 0); assert.ok(et(21).has('schild')); assert.ok(et(61).size > et(21).size);
});

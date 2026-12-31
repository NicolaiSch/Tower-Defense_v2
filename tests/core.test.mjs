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
import { TOWERS } from '../data/towers.js';
import { WAVE_KINDS } from '../data/waves.js';
import { estimateDuration } from '../js/gameplay/waves.js';
import { bossInfo } from '../data/bosses.js';
import { playBot, orderFor } from '../tools/bot.mjs';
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
  for (const y of [0, 1, 2, 3, 4, 5, 6, 7]) assert.ok(s.place('earth', cell(s, 5, y)).ok, 'y' + y);
  const r = s.canPlace('earth', cell(s, 5, 8)); assert.equal(r.ok, false); assert.match(r.why, /letzten Weg/);
  assert.equal(s.place('earth', cell(s, 5, 8)).ok, false); assert.ok(s.grid.route(s.map.spawns[0]));
});
test('Laufende Gegner dürfen nicht eingesperrt oder überbaut werden', () => {
  const s = lab({ type: 'free', w: 12, h: 9 }), e = foe(s, 5); sec(s, .3);
  assert.equal(s.canPlace('earth', e.c).ok, false); assert.equal(s.canPlace('earth', e.n).ok, false);
  const [x, y] = [2, 2]; e.c = cell(s, x, y); e.n = s.grid.next[e.c]; e.p = 0; s.placeEnemy(e); // Kammer um den Gegner
  for (const [a, b] of [[1, 2], [2, 1], [3, 2]]) assert.ok(s.place('earth', cell(s, a, b)).ok);
  const r = s.canPlace('earth', cell(s, 2, 3)); assert.equal(r.ok, false);
});
test('Gegner folgen nach Bau und Verkauf der neuen Route', () => {
  const s = lab({ type: 'free', w: 14, h: 9 }), e = foe(s, 1, { hp: 1e6, speed: 2 }); s.s.gold = 1e5;
  const v = s.grid.version, t = s.place('earth', cell(s, 7, 4)).tower; assert.ok(s.grid.version > v); assert.ok(!s.routes()[0].includes(t.c));
  s.sell(t.id); assert.ok(s.routes()[0].includes(t.c)); s.place('earth', t.c);
  let hit = false; for (let i = 0; i < 900 && !e.dead; i++) { s.step(); if (e.c === t.c) hit = true; } assert.equal(hit, false); assert.ok(s.s.hp < s.s.maxHp);
});
test('Turmplatzierung prüft Feld, Gold und erlaubte Arten', () => {
  const s = lab(); s.s.gold = TOWERS.fire.cost; assert.ok(s.place('fire', cell(s, 5, 3)).ok); assert.equal(s.s.gold, 0);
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
  const run = (speed) => { const s = new Simulation({ ...campaignConfig('w1-3', 1), runId: 'x' }), st = new Stepper(B.tick); let c = 0; for (let i = 0; i < s.grid.cells.length && c < 3; i++) if (s.canPlace(['fire', 'ice', 'earth'][c], i).ok) s.place(['fire', 'ice', 'earth'][c++], i); let n = 0; const total = 30 * 70; while (n < total) st.advance(1 / 60, speed, false, () => { if (n++ < total) s.step(); }); return JSON.stringify(s.snapshot()); };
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
  const names = new Set(LEVELS.filter((l) => l.boss === true).map((l) => buildWave(campaignConfig(l.id, 0), l.waves).groups.at(-1).name)); assert.equal(names.size, 10);
  const traits = (d) => new Set(LEVELS.slice(0, 40).flatMap((l) => [3, 5, 7].flatMap((n) => buildWave(campaignConfig(l.id, d), n).groups.filter((g) => !g.elite).flatMap((g) => g.tr))));
  assert.equal(traits(0).size, 0); assert.deepEqual([...traits(1)], ['schild']);
   assert.ok(traits(2).has('resistenz') && traits(2).has('heiler')); assert.ok(traits(4).size > traits(2).size);
  const e = endlessConfig('e-hain', 0); for (const n of [10, 20, 30]) assert.ok(buildWave(e, n).boss); assert.equal(buildWave(e, 12).boss, false); assert.equal(buildWave(e, 15).rank, 'mini'); assert.equal(buildWave(e, 25).rank, 'mid'); assert.ok(buildWave(e, 30).groups[0].hp > buildWave(e, 10).groups[0].hp * 3);
  const et = (from) => new Set(Array.from({ length: 19 }, (_, i) => buildWave(e, from + i)).flatMap((x) => x.groups.filter((g) => !g.elite).flatMap((g) => g.tr))); assert.equal(et(1).size, 0); assert.ok(et(21).has('schild')); assert.ok(et(61).size > et(21).size);
});

test('Verzweigte Wege: Gegner verteilen sich auf beide Äste und treffen wieder zusammen', () => {
  const l = LEVELS.filter((x) => x.map.forks); assert.ok(l.length >= 15); let n = 0;
  for (const x of l) { const s = new Simulation(campaignConfig(x.id, 0)); if (!s.grid.forks.size) continue; n++; const [c, f] = [...s.grid.forks][0]; assert.equal(f.length, 2); for (const who of [0, 1]) { let q = c, k = 0; do { q = s.grid.step(q, who); assert.ok(s.grid.walkable(q)); } while (q !== s.grid.goal && k++ < 999); assert.equal(q, s.grid.goal, x.id); } }
  assert.equal(n, l.length); const s = new Simulation(campaignConfig('w1-3', 0)), seen = new Set(), [c] = [...s.grid.forks][0]; for (let i = 0; i < 6; i++) s.spawn({ k: 'std', w: 1, hp: 1e6, speed: 2, gold: 1, tr: [] }, s.map.spawns[0]); s.s.phase = 'wave';
  for (let i = 0; i < 3000 && !s.over; i++) { for (const e of s.s.enemies) if (e.trail.at(-1) === c) seen.add(e.c); s.step(); if (!s.s.enemies.length) break; } assert.equal(seen.size, 2);
});
test('Höhenplätze: bebaubar, für Gegner gesperrt, mehr Angriffsreichweite, gleicher Auraradius', () => {
  for (const x of LEVELS) { const m = generateMap(x.map, x.seed), g = new Grid(m); assert.ok(m.high.length >= 3 && m.high.length < g.cells.filter((c) => c === 0).length * .2, x.id); for (const c of m.high) { assert.ok(g.buildable(c)); if (m.type === 'free') assert.equal(g.walkable(c), false); } }
  const s = lab(), a = cell(s, 6, 3); s.grid.high.add(a); const t = s.place('fire', a).tower, u = s.place('fire', cell(s, 8, 3)).tower; assert.ok(Math.abs(s.rt.get(t.id).range / s.rt.get(u.id).range - 1 - B.height.range) < 1e-9);
  const b = cell(s, 10, 3); s.grid.high.add(b); assert.equal(s.rt.get(s.place('support', b).tower.id).radius, s.rt.get(s.place('support', cell(s, 12, 3)).tower.id).radius);
});
test('Hindernisse: Abgründe, Gebirge und Ruinen sind unbebaubar; keine Portale', () => { const kinds = new Set(); for (const x of LEVELS) { const m = generateMap(x.map, x.seed), g = new Grid(m); for (const [c, k] of Object.entries(m.feat)) { kinds.add(k); assert.equal(g.buildable(Number(c)), false); assert.equal(g.walkable(Number(c)), false); } } assert.deepEqual([...kinds].sort(), ['abgrund', 'gebirge', 'ruine']); });
test('Vorschau stimmt mit der tatsächlichen Welle überein: Anzahl, Werte, Eingänge, Reihenfolge', () => {
  for (const [id, d] of [['w1-3', 0], ['w5-4', 2], ['w7-8', 3], ['w10-10', 4]]) {
    const s = new Simulation(campaignConfig(id, d)); s.s.wave = Math.floor(s.cfg.waves / 2) - 1; const p = JSON.parse(JSON.stringify(s.wavePlan())), got = [], spawn = s.spawn.bind(s); s.spawn = (g, c) => { const e = spawn(g, c); got.push([g.k, e.name, e.max, s.map.spawns.indexOf(c), !!e.elite]); return e; };
    s.s.hp = 1e9; s.startWave(); for (let i = 0; i < 6000 && s.s.queue.length; i++) s.step(); assert.equal(got.length, p.total, id);
    for (const g of p.groups) { const l = got.filter((x) => x[0] === g.k && x[1] === g.name && x[2] === Math.round(g.hp) && x[4] === !!g.elite); assert.ok(l.length >= g.n); assert.ok(l.every((x) => p.gates.includes(x[3]))); }
    const firsts = p.groups.map((g) => got.findIndex((x) => x[1] === g.name)); assert.equal(firsts[0], 0);
  }
});
test('Alle Wellenarten kommen vor, Wellen sind reproduzierbar', () => { const seen = new Set(); for (const x of LEVELS) for (let w = 1; w <= x.waves; w++) { const c = campaignConfig(x.id, 2), p = buildWave(c, w); seen.add(p.kind); if (w % 5 === 0) assert.deepEqual(buildWave(c, w), p); } assert.deepEqual([...seen].sort(), Object.keys(WAVE_KINDS).sort()); });
test('Bossverteilung: Level 3 Miniboss, 5 Zwischenboss, 8 Minibosse, 10 Weltboss', () => { for (const x of LEVELS) { const c = campaignConfig(x.id, 0), r = Array.from({ length: x.waves }, (_, i) => buildWave(c, i + 1).rank).filter(Boolean); assert.deepEqual(r, { 3: ['mini'], 5: ['mid'], 8: ['mini', 'mini'], 10: ['mini', 'boss'] }[x.index] || [], x.id); if (x.index === 10) assert.equal(buildWave(c, x.waves).groups.at(-1).name, bossInfo('boss', x.world).name); } });
test('Startgold: individuell je Level und Schwierigkeit, reicht für den Anfang', () => { const g = LEVELS.map((l) => new Simulation(campaignConfig(l.id, 0)).s.gold); assert.ok(new Set(g).size > 25); assert.ok(Math.min(...g) >= TOWERS.earth.cost * 2); const x = [0, 1, 2, 3, 4].map((d) => new Simulation(campaignConfig('w5-5', d)).s.gold); assert.ok(x[0] > x[1] && x[1] > x[4]); });
test('Geschätzte Spieldauer liegt nahe an der gemessenen', () => { for (const id of ['w1-1', 'w1-5', 'w2-4', 'w4-9']) { const s = playBot({ ...campaignConfig(id, 0), runId: 'bot' }, {}, { order: orderFor(null) }), real = s.s.time + (s.s.stats.waves - 1) * (s.pauseTime() - 1), est = estimateDuration(s); assert.equal(s.s.phase, 'won', id); assert.ok(est / real > .7 && est / real < 1.45, `${id}: ${est.toFixed(0)} s geschätzt, ${real.toFixed(0)} s gemessen`); } });
test('Alle fünf Schwierigkeitsgrade: Gegner werden stärker', () => { for (const id of ['w1-5', 'w6-6', 'w10-9']) { const h = [0, 1, 2, 3, 4].map((d) => buildWave(campaignConfig(id, d), 4).groups[0].hp); for (let i = 1; i < 5; i++) assert.ok(h[i] > h[i - 1] * 1.2); } });

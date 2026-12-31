import test from 'node:test'; import assert from 'node:assert/strict';
import { damage, hardCc, slow, slowFactor, knock, dot, pickTarget, hit, vuln } from '../js/gameplay/combat.js';
import { elementFactor, armorFactor } from '../js/gameplay/combat.js';
import { elementTable } from '../js/enemies/enemies.js';
import { FOE_KINDS, elementProfile } from '../data/enemies.js';
import { BOSS_ABILITIES, HAZARDS, bossInfo, bossAbilities } from '../data/bosses.js';
import { getTree } from '../js/skills/build.js';
import { BALANCE as B } from '../data/balance.js';
import { TOWER_IDS, TOWERS, ELEMENTS } from '../data/towers.js';
import { lab, foe, cell, steps, sec } from './helpers.mjs';
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);

test('Schaden: Rüstung, Durchdringung, Resistenz und Schild', () => {
  const s = lab(); const a = foe(s, 6, { armor: .4 }); damage(s, a, 100, 'fire'); near(a.hp, 940); damage(s, a, 100, 'fire', { pen: .5 }); near(a.hp, 860); damage(s, a, 100, 'fire', { pure: true }); near(a.hp, 760);
  const r = foe(s, 6, { tr: ['resistenz'], res: 'fire', real: true, w: 5 }); damage(s, r, 100, 'fire'); near(r.hp, 1000 - 100 * (1 - B.element.traitResist)); const h = r.hp; damage(s, r, 100, 'ice'); near(r.hp, h - 100);
  const b = foe(s, 6, { tr: ['schild'] }); near(b.sh, 450); damage(s, b, 500, 'ice'); near(b.sh, 0); near(b.hp, 950);
});
test('Kritische Treffer verursachen erhöhten Schaden', () => {
  const s = lab(), t = s.place('fire', cell(s, 6, 3)).tower, rt = s.rt.get(t.id), e = foe(s, 6, { hp: 1e5 });
  rt.crit = 0; const n = hit(s, t, e); rt.crit = 1; rt.k.critChance = 1; s.rng.chance = (p) => p >= .8; const c = hit(s, t, e); near(c / n, 1 + B.crit.damage);
});
test('Verwundbarkeit gilt nur für das eigene Element (keine Elementreaktionen)', () => { const s = lab(), e = foe(s); vuln(e, 'burn', .5, 9, 'fire'); damage(s, e, 100, 'ice'); near(e.hp, 900); damage(s, e, 100, 'fire'); near(e.hp, 750); });
test('Statuswirkungen: Schaden über Zeit, Verlangsamung, Festhalten, Ablauf', () => {
  const s = lab(), e = foe(s); dot(e, { k: 'burn', el: 'fire', p: 30, t: 2, ti: 0 }); sec(s, 3); near(e.hp, 940, .01); assert.equal(e.dot.length, 0);
  const a = foe(s, 2), b = foe(s, 2); slow(a, 'x', .5, 9, 'ice'); const ra = s.remaining(a), rb = s.remaining(b); sec(s, 2); near((ra - s.remaining(a)) / (rb - s.remaining(b)), .5, .02);
  hardCc(s, b, 'freeze', 1, 'ice'); const p = b.x; sec(s, .9); assert.equal(b.x, p); assert.equal(hardCc(s, b, 'stun', 1, 'ice'), false, 'Immunität'); sec(s, .5); assert.ok(b.x > p);
});
test('Bosse: Kontrolle verkürzt, Immunität, begrenzte Verlangsamung und Rückstoß', () => {
  const s = lab(), b = foe(s, 8, { k: 'boss' }), n = foe(s, 8); hardCc(s, b, 'stun', 2, 'ice'); hardCc(s, n, 'stun', 2, 'ice'); near(b.cc.t, n.cc.t * (1 - b.cr)); assert.ok(b.imm > 5);
  for (const k of 'abcdef') slow(b, k, .6, 5, 'ice'); near(slowFactor(b), 1 - B.caps.bossSlow);
  const rb = s.remaining(b); b.trail = [s.map.spawns[0] + 6, s.map.spawns[0] + 7]; knock(s, b, 2); near(s.remaining(b) - rb, 2 * (1 - b.cr), 1e-6); assert.equal(knock(s, b, 2), false);
  // Dauerbetäubung ist auch bei ständigen Versuchen unmöglich
  let moved = 0; for (let i = 0; i < 900; i++) { const x = s.remaining(b); hardCc(s, b, 'stun', 3, 'ice'); s.step(); if (s.remaining(b) < x) moved++; } assert.ok(moved > 600);
});
test('Rückstoß schiebt entlang des Wegs zurück', () => { const s = lab(), e = foe(s, 0, { hp: 1e6 }); sec(s, 6); const c = e.c, r = s.remaining(e); knock(s, e, 2.5); near(s.remaining(e) - r, 2.5, 1e-6); assert.ok(e.c < c); });
test('Zielprioritäten und stabiler Gleichstand', () => {
  const s = lab(), t = s.place('fire', cell(s, 10, 3)).tower; t.x = 10.5; const a = foe(s, 11, { hp: 50 }), b = foe(s, 10, { hp: 500 }), c = foe(s, 9, { hp: 10 });
  const pick = (p) => { s.setPriority(t.id, p); return pickTarget(s, t, 3); };
  assert.equal(pick('first'), a); assert.equal(pick('strong'), b); assert.equal(pick('weak'), c); assert.equal(pick('near'), b);
  const d = foe(s, 11, { hp: 500 }), e2 = foe(s, 11, { hp: 500 }); assert.equal(pick('strong'), d); d.off = e2.off; assert.equal(pick('strong').id < e2.id, true);
});
test('Alle fünf Türme funktionieren und erreichen Stufe 15', () => {
  for (const id of TOWER_IDS) {
    const s = lab(), t = s.place(id, cell(s, 6, 3)).tower; const v0 = TOWERS[id].support ? s.rt.get(t.id).base.damage : s.rt.get(t.id).dmg; for (let i = 0; i < 14; i++) assert.ok(s.levelUp(t.id, { spec: 'kraft', confirm: true }).ok); assert.equal(t.lv, 15); assert.equal(s.levelUp(t.id, { confirm: true }).ok, false);
    assert.ok((TOWERS[id].support ? s.rt.get(t.id).base.damage : s.rt.get(t.id).dmg) > v0 * 1.5);
    if (!TOWERS[id].support) { const e = foe(s, 5, { hp: 1e6 }); sec(s, 3); assert.ok(e.hp < 1e6, id); assert.ok(t.dmg > 0); }
  }
});
test('Einzelverbesserungen sind durch die Turmstufe begrenzt', () => { const s = lab(), t = s.place('ice', cell(s, 6, 3)).tower, r = s.rt.get(t.id).range; assert.ok(s.upgrade(t.id, 'range').ok); assert.ok(s.rt.get(t.id).range > r); assert.equal(s.upgrade(t.id, 'range').ok, false); s.levelUp(t.id); assert.ok(s.upgrade(t.id, 'range').ok); });
test('Weltbosse: vier Phasen, angekündigte Fähigkeiten, besiegbar', () => {
  for (let w = 1; w <= 10; w++) {
    const info = bossInfo('boss', w), s = lab({ w: 60 }); s.s.countdown = 1e6; s.s.hp = s.s.maxHp = 1e6; for (let x = 4; x < 40; x += 4) s.place('fire', cell(s, x, 3)); for (const t of s.s.towers) t.cd = 1e9;
    const b = foe(s, 1, { k: 'boss', w, hp: 1e5, speed: .5 }), done = new Set(), warned = new Set(), phases = []; assert.equal(info.phases.length, 4);
    for (const [i, [at]] of info.phases.entries()) { b.hp = b.max * at * (i ? .999 : 1); for (let k = 0; k < 30 * 24 && !b.dead; k++) { s.step(); b.hp = Math.max(b.hp, b.max * at * .97); if (b.hp > b.max * at) b.hp = b.max * at * .999; for (const e of s.drain()) { if (e.t === 'bosswarn') warned.add(e.a); if (e.t === 'bossability') { assert.ok(warned.has(e.a), 'ohne Ankündigung: ' + e.a); done.add(e.a); } if (e.t === 'phase') phases.push(e.n); } if (b.c % 60 > 50) { b.c = cell(s, 5, 4); b.n = -1; b.p = 0; b.trail = []; } } }
    assert.deepEqual(phases, [2, 3, 4], info.name); for (const a of bossAbilities('boss', w)) if (BOSS_ABILITIES[a].cd) assert.ok(done.has(a), info.name + ' ' + a);
    b.sh = 0; damage(s, b, 1e9, 'x', { pure: true }); assert.equal(s.s.stats.worldBosses, 1); assert.equal(s.s.stats.bosses, 1);
  }
});
test('Bossphasen gehen auch nach Heilung nicht zurück', () => { const s = lab(), b = foe(s, 3, { k: 'boss', hp: 1000 }); s.s.countdown = 99; b.hp = 400; s.step(); assert.equal(b.phase, 2); b.hp = 1000; s.step(); assert.equal(b.phase, 2); });
test('Umgebungseffekte: Türme werden geschwächt, nie abgeschaltet, und erholen sich', () => {
  for (const [k, H] of Object.entries(HAZARDS)) { const s = lab(), t = s.place('fire', cell(s, 6, 3)).tower; s.s.countdown = 99; for (let i = 0; i < 5; i++) s.hazard(k, 6.5, 3.5); assert.equal(s.s.hazards.length, 1); s.step(); assert.ok(t.hs >= .5 && t.hd >= .5); if (H.speed) near(t.hs, H.speed); if (H.dmg) near(t.hd, H.dmg); assert.equal(s.canPlace('fire', cell(s, 7, 3)).ok, !H.noBuild); sec(s, H.dur + .2); assert.equal(s.s.hazards.length, 0); near(t.hs, 1); near(t.hd, 1); assert.ok(s.canPlace('fire', cell(s, 7, 3)).ok); }
  const f = lab(), a = foe(f, 5), b = foe(f, 5); f.hazard('wasser', a.x, a.y); f.s.countdown = 99; f.step(); damage(f, a, 100, 'fire'); near(a.hp, 930); assert.ok(b.gd < 1);
});
test('Schattenkopien schützen das Original und vergehen', () => { const s = lab({ w: 60 }), b = foe(s, 5, { k: 'boss', w: 8, hp: 1e5, speed: .3 }); s.s.countdown = 999; let seen = false; for (let i = 0; i < 400 && !seen; i++) { s.step(); seen = s.s.enemies.some((e) => e.kind === 'schatten'); } assert.ok(seen); s.step(); near(b.gd, .6); for (const e of s.s.enemies) if (e.kind === 'schatten') e.life = .01; sec(s, .2); assert.ok(!s.s.enemies.some((e) => e.kind === 'schatten')); near(b.gd, 1); });
test('Elementresistenz, Elementschwäche und Reihenfolge der Schadensberechnung', () => {
  const s = lab(), e = foe(s, 6, { table: { fire: .3, ice: -.25 }, armor: .5 }); near(elementFactor(e, 'fire'), .7); near(elementFactor(e, 'ice'), 1.25); vuln(e, 'x', .2, 9, 'ice'); e.sh = e.shMax = 10; e.gd = .8;
  const want = 100 * .5 * 1.25 * 1.2 * .8; damage(s, e, 100, 'ice'); near(e.sh, 0); near(1000 - e.hp, want - 10);
  for (let w = 1; w <= 10; w++) for (const k of FOE_KINDS) { const p = elementProfile(w, k); assert.ok(p.weak, `${w} ${k}`); assert.notEqual(p.weak, p.res); const t = elementTable(w, k, 4); assert.ok(ELEMENTS.some((x) => !(t[x] > 0)), 'nie gegen alle Elemente resistent'); }
});
test('Rüstung bremst Blitz stärker und Erde schwächer', () => { const s = lab(), e = foe(s, 6, { armor: .42 }); assert.ok(armorFactor(e, 'lightning') < armorFactor(e, 'fire') && armorFactor(e, 'fire') < armorFactor(e, 'earth')); });
test('Kontrollgrenzen: Verlangsamung addiert sich bis zum Höchstwert, keine Dauerkontrolle', () => {
  const s = lab(), e = foe(s, 5); slow(e, 'a', .2, 9, 'ice'); slow(e, 'b', .15, 9, 'earth'); near(slowFactor(e), .65); slow(e, 'c', .5, 9, 'ice'); near(slowFactor(e), 1 - B.caps.slow);
  // Viele voll ausgebaute Wasser/Eis- und Erdtürme mit gestapelten Auren gegen einen Gegner und einen Boss
  const all = (...t) => Object.fromEntries(t.map((x) => [x, getTree(x).nodes.map((n) => n.id)])), q = lab({ w: 40, skills: all('ice', 'earth', 'support') }); q.s.countdown = 1e6;
  for (let x = 10; x < 22; x++) { q.place(x % 2 ? 'ice' : 'earth', cell(q, x, 3)); q.place(x % 3 ? 'earth' : 'ice', cell(q, x, 5)); if (x % 2) for (const y of [2, 6]) { const t = q.place('support', cell(q, x, y)).tower; for (let i = 0; i < 11; i++) q.levelUp(t.id, { spec: 'tempo', confirm: true }); } }
  for (const k of ['std', 'boss']) { const f = foe(q, 8, { k, hp: 1e12 }); let still = 0, run = 0, max = 0; const n = 30 * 40; for (let i = 0; i < n; i++) { q.step(); if (f.cc) { still++; run++; max = Math.max(max, run); } else run = 0; } assert.ok(still / n < .5, `${k}: ${(100 * still / n).toFixed(0)} % der Zeit bewegungsunfähig`); assert.ok(max < 30 * 4); assert.ok(q.map.goal % 40 - f.c % 40 < 31 || f.dead || k === 'boss'); }
});
test('Elitegegner sind stärker und werden gezählt', () => { const s = lab(), e = foe(s, 5, { elite: 1, real: true }); assert.ok(e.elite && e.cr >= .2); damage(s, e, 1e9, 'fire'); assert.equal(s.s.stats.elites, 1); assert.ok(s.s.seen['std:1']); });
test('Kristall: Schaden, Niederlage, Schild und Regeneration', () => {
  const s = lab(); const hp = s.s.hp; foe(s, 22, { speed: 3 }); sec(s, 2); near(s.s.hp, hp - 5); s.hurtCrystal(1e5); assert.equal(s.s.phase, 'lost'); const t = s.s.tick; s.step(); assert.equal(s.s.tick, t);
  const ids = (b) => ['R', 'A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3', 'M1', 'END'].map((k) => `crystal.${b}.${k}`);
  const q = lab({ skills: { crystal: [...ids('lebenskraft'), ...ids('energieschild'), ...ids('regeneration')] } }); assert.ok(q.s.maxHp > 180); assert.ok(q.s.shield > 30);
  assert.equal(q.hurtCrystal(50), 0, 'erster Treffer absorbiert'); q.s.shield = 0; const h = q.s.hp; q.hurtCrystal(20); assert.ok(h - q.s.hp < 20 && h - q.s.hp > 5); const m = q.s.hp; q.s.countdown = 99; sec(q, 10); assert.ok(q.s.hp > m + 2);
  q.s.hp = 5; q.hurtCrystal(1e6); assert.equal(q.s.hp, 1); assert.equal(q.s.phase, 'break'); q.s.shield = 0; q.hurtCrystal(1e6); assert.equal(q.s.phase, 'lost');
});
test('Gold aus Gegnern und Wellen, keine Zinsen, Verkauf zu 75 %', () => {
  const wave = (gold) => { const x = lab(); x.s.gold = gold; x.s.phase = 'wave'; x.s.wave = 2; x.step(); return x.s.gold - gold; }; assert.equal(wave(0), wave(1e6), 'gespartes Gold bringt nichts'); assert.equal(wave(0), B.gold.waveBase + 2 * B.gold.wavePerWave); const s = lab(); assert.equal(s.interest, undefined);
  const e = foe(s, 6, { gold: 7 }), g = s.s.gold; damage(s, e, 1e9, 'fire'); near(s.s.gold - g, 7);
  const g0 = s.s.gold, t = s.place('fire', cell(s, 6, 3)).tower; s.levelUp(t.id); s.upgrade(t.id, 'damage'); const inv = g0 - s.s.gold; assert.equal(t.inv, inv); const r = s.sell(t.id); assert.equal(r.gold, Math.floor(inv * .75)); near(s.s.gold, g0 - inv + r.gold);
  let last = s.s.gold; for (let i = 0; i < 20; i++) { const q = s.place('earth', cell(s, 6, 3)).tower; s.sell(q.id); assert.ok(s.s.gold < last); last = s.s.gold; }
});
test('Kampagnenpartie läuft bis zum Sieg', async () => { const { playBot } = await import('../tools/bot.mjs'), { campaignConfig } = await import('../js/gameplay/modes.js'); const s = playBot(campaignConfig('w1-1', 0)); assert.equal(s.s.phase, 'won'); });
test('Partie ohne Türme endet in der Niederlage', async () => { const { campaignConfig } = await import('../js/gameplay/modes.js'), { Simulation } = await import('../js/gameplay/simulation.js'); const s = new Simulation(campaignConfig('w1-1', 0)); for (let i = 0; i < 30000 && !s.over; i++) s.step(); assert.equal(s.s.phase, 'lost'); });
test('Früher Wellenstart: kleiner, fester Bonus; Gold bleibt immer eine Zahl', () => { const s = lab(); s.s.wave = 1; s.s.countdown = 10; const g = s.s.gold; assert.equal(s.startWave(true), Math.floor(10 * B.gold.early)); near(s.s.gold, g + Math.floor(10 * B.gold.early)); assert.ok(Number.isFinite(s.s.gold)); });
test('Alle zentralen Balancewerte sind gültige Zahlen', () => { const walk = (o, p) => { for (const [k, v] of Object.entries(o)) if (typeof v === 'object') walk(v, p + '.' + k); else assert.ok(Number.isFinite(v), p + '.' + k); }; walk(B, 'B'); });

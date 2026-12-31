import test from 'node:test'; import assert from 'node:assert/strict';
import { damage, hardCc, slow, slowFactor, knock, dot, pickTarget, hit, vuln } from '../js/gameplay/combat.js';
import { WORLDS } from '../data/worlds.js';
import { BALANCE as B } from '../data/balance.js';
import { TOWER_IDS, TOWERS, ELEMENTS } from '../data/towers.js';
import { lab, foe, cell, steps, sec } from './helpers.mjs';
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);

test('Schaden: Rüstung, Durchdringung, Resistenz und Schild', () => {
  const s = lab(); const a = foe(s, 6, { armor: .4 }); damage(s, a, 100, 'fire'); near(a.hp, 940); damage(s, a, 100, 'fire', { pen: .5 }); near(a.hp, 860); damage(s, a, 100, 'fire', { pure: true }); near(a.hp, 760);
  const r = foe(s, 6, { tr: ['resistenz'], res: 'fire' }); damage(s, r, 100, 'fire'); near(r.hp, 940); damage(s, r, 100, 'ice'); near(r.hp, 840);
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
  const s = lab(), b = foe(s, 8, { k: 'boss' }), n = foe(s, 8); hardCc(s, b, 'stun', 2, 'ice'); hardCc(s, n, 'stun', 2, 'ice'); assert.ok(b.cc.t < n.cc.t * .4); assert.ok(b.imm > 5);
  for (const k of 'abcdef') slow(b, k, .6, 5, 'ice'); near(slowFactor(b), 1 - B.caps.bossSlow);
  const rb = s.remaining(b); b.trail = [s.map.spawns[0] + 6, s.map.spawns[0] + 7]; knock(s, b, 2); near(s.remaining(b) - rb, .5, 1e-6); assert.equal(knock(s, b, 2), false);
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
test('Alle neun Türme funktionieren und erreichen Stufe 15', () => {
  for (const id of TOWER_IDS) {
    const s = lab(), t = s.place(id, cell(s, 6, 3)).tower; const v0 = TOWERS[id].support ? s.rt.get(t.id).power : s.rt.get(t.id).dmg; for (let i = 0; i < 14; i++) assert.ok(s.levelUp(t.id).ok); assert.equal(t.lv, 15); assert.equal(s.levelUp(t.id).ok, false);
    assert.ok((TOWERS[id].support ? s.rt.get(t.id).power : s.rt.get(t.id).dmg) > v0 * 1.5);
    if (!TOWERS[id].support) { const e = foe(s, 5, { hp: 1e6 }); sec(s, 3); assert.ok(e.hp < 1e6, id); assert.ok(t.dmg > 0); }
  }
});
test('Einzelverbesserungen sind durch die Turmstufe begrenzt', () => { const s = lab(), t = s.place('ice', cell(s, 6, 3)).tower, r = s.rt.get(t.id).range; assert.ok(s.upgrade(t.id, 'range').ok); assert.ok(s.rt.get(t.id).range > r); assert.equal(s.upgrade(t.id, 'range').ok, false); s.levelUp(t.id); assert.ok(s.upgrade(t.id, 'range').ok); });
test('Support-Auren: Radius, Stapelregel, keine Verstärkung anderer Supports', () => {
  const s = lab({ w: 24, h: 9 }), f = s.place('fire', cell(s, 8, 2)).tower, d0 = s.rt.get(f.id).dmg, far = s.place('fire', cell(s, 20, 2)).tower;
  const a = TOWERS.power.aura, exp = [1, 1.5, 1.75, 1.75]; const cells = [[7, 2], [9, 2], [8, 1], [8, 3]];
  cells.forEach(([x, y], i) => { s.place('power', cell(s, x, y)); near(s.rt.get(f.id).dmg / d0, 1 + a * exp[i], 1e-9); });
  near(s.rt.get(far.id).dmg, d0); for (const t of s.s.towers.filter((t) => t.type === 'power')) near(s.rt.get(t.id).power, a);
  const sp = s.rt.get(f.id).speed; s.place('tempo', cell(s, 7, 1)); near(s.rt.get(f.id).speed - sp, TOWERS.tempo.aura); near(s.rt.get(f.id).dmg / d0, 1 + a * 1.75, 1e-9);
});
test('Alle zehn Weltbosse lösen ihre Fähigkeiten aus und sind besiegbar', () => {
  for (const w of WORLDS) {
    const s = lab({ w: 40 }); s.s.countdown = 1e6; for (const x of [4, 6, 8]) s.place('fire', cell(s, x, 3)); const b = foe(s, 1, { k: 'boss', hp: 5000, abil: w.boss.abil, speed: .6 }), seen = new Set();
    for (let i = 0; i < 1400 && !b.dead; i++) { s.step(); if (i % 100 === 0) damage(s, b, 350, 'x', { pure: true }); for (const e of s.drain()) if (e.t === 'bossability') seen.add(e.a); }
    if (!b.dead) damage(s, b, 1e9, 'x', { pure: true }); assert.equal(s.s.stats.bosses, 1, w.boss.name); for (const a of w.boss.abil) if (!['zorn', 'magmabrut'].includes(a)) assert.ok(seen.has(a), w.boss.name + ' ' + a);
  }
});
test('Kristall: Schaden, Niederlage, Schild und Regeneration', () => {
  const s = lab(); const hp = s.s.hp; foe(s, 22, { speed: 3 }); sec(s, 2); near(s.s.hp, hp - 5); s.hurtCrystal(1e5); assert.equal(s.s.phase, 'lost'); const t = s.s.tick; s.step(); assert.equal(s.s.tick, t);
  const ids = (b) => ['R', 'A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3', 'M1', 'END'].map((k) => `crystal.${b}.${k}`);
  const q = lab({ skills: { crystal: [...ids('lebenskraft'), ...ids('energieschild'), ...ids('regeneration')] } }); assert.ok(q.s.maxHp > 180); assert.ok(q.s.shield > 30);
  assert.equal(q.hurtCrystal(50), 0, 'erster Treffer absorbiert'); q.s.shield = 0; const h = q.s.hp; q.hurtCrystal(20); assert.ok(h - q.s.hp < 20 && h - q.s.hp > 5); const m = q.s.hp; q.s.countdown = 99; sec(q, 10); assert.ok(q.s.hp > m + 2);
  q.s.hp = 5; q.hurtCrystal(1e6); assert.equal(q.s.hp, 1); assert.equal(q.s.phase, 'break'); q.s.shield = 0; q.hurtCrystal(1e6); assert.equal(q.s.phase, 'lost');
});
test('Gold, Zinsen mit Obergrenze und Verkauf zu 75 %', () => {
  const s = lab(); assert.equal(s.interest(100, 1), 6); assert.equal(s.interest(1e9, 1), B.gold.interestCapBase + B.gold.interestCapPerWave); s.cfg.rules = { noInterest: true }; assert.equal(s.interest(500, 3), 0); s.cfg.rules = {};
  const e = foe(s, 6, { gold: 7 }), g = s.s.gold; damage(s, e, 1e9, 'fire'); near(s.s.gold - g, 7);
  const g0 = s.s.gold, t = s.place('fire', cell(s, 6, 3)).tower; s.levelUp(t.id); s.upgrade(t.id, 'damage'); const inv = g0 - s.s.gold; assert.equal(t.inv, inv); const r = s.sell(t.id); assert.equal(r.gold, Math.floor(inv * .75)); near(s.s.gold, g0 - inv + r.gold);
  let last = s.s.gold; for (let i = 0; i < 20; i++) { const q = s.place('nature', cell(s, 6, 3)).tower; s.sell(q.id); assert.ok(s.s.gold < last); last = s.s.gold; }
});
test('Kampagnenpartie läuft bis zum Sieg', async () => { const { playBot } = await import('../tools/bot.mjs'), { campaignConfig } = await import('../js/gameplay/modes.js'); const s = playBot(campaignConfig('w1-1', 0)); assert.equal(s.s.phase, 'won'); });
test('Partie ohne Türme endet in der Niederlage', async () => { const { campaignConfig } = await import('../js/gameplay/modes.js'), { Simulation } = await import('../js/gameplay/simulation.js'); const s = new Simulation(campaignConfig('w1-1', 0)); for (let i = 0; i < 30000 && !s.over; i++) s.step(); assert.equal(s.s.phase, 'lost'); });

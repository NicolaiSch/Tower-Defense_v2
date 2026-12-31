import test from 'node:test'; import assert from 'node:assert/strict';
import { getTree, TREE_IDS, CENTER, buildTree } from '../js/skills/build.js';
import { validateTree, buyNode, nodeState, canBuy, totals } from '../js/skills/tree.js';
import * as treeApi from '../js/skills/tree.js';
import { newProfile } from '../js/storage/storage.js';
import { EFFECTS, isSelf } from '../js/skills/effects.js';
import { TOWER_IDS, TOWERS } from '../data/towers.js';
import { BALANCE as B } from '../data/balance.js';
import { lab, foe, cell } from './helpers.mjs';

test('Umfang: 9 Zweige, 220–350 Knoten je Turm, 1.980–3.150 insgesamt', () => {
  let sum = 0; for (const id of TOWER_IDS) { const t = getTree(id); sum += t.nodes.length; assert.ok(t.nodes.length >= 220 && t.nodes.length <= 350); assert.equal(t.branches.length, 9);
    for (const b of t.branches) { const n = t.nodes.filter((x) => x.branch === b.id).length; if (b.kind === 'general') assert.ok(n >= 20 && n <= 30); else assert.ok(n >= 30 && n <= 50); } }
  assert.ok(sum >= 1980 && sum <= 3150, String(sum)); assert.equal(getTree('crystal').branches.length, 3);
});
test('Skilldaten: IDs, Referenzen, Erreichbarkeit, Kosten, Effekte, Endfähigkeiten', () => {
  const all = new Set(); for (const id of TREE_IDS) { const t = getTree(id); assert.deepEqual(validateTree(t), []); for (const n of t.nodes) { assert.ok(!all.has(n.id)); all.add(n.id); assert.ok(n.desc.every((d) => !d.includes('{v}'))); if (n.tier === 'end') assert.ok(n.cost >= 25 && n.cost <= 50); } }
});
test('Prüfroutine erkennt fehlerhafte Daten', () => {
  const t = buildTree('fire'); t.nodes[3].fx = { quatsch: 1 }; t.nodes[4].cost = 0; t.nodes[5].links = ['fire.nix']; t.nodes.push({ ...t.nodes[6] }); t.nodes = t.nodes.filter((n) => n.id !== 'fire.inferno.END');
  const e = validateTree(t).join('|'); for (const m of ['Unbekannter Effekt', 'Ungültige Kosten', 'Fehlende Referenz', 'Doppelte ID', 'Endfähigkeit fehlt']) assert.match(e, new RegExp(m));
});
test('Knoten liegen nicht übereinander', () => { for (const id of TREE_IDS) { const n = getTree(id).nodes; for (let i = 0; i < n.length; i++) for (let j = i + 1; j < n.length; j++) assert.ok(Math.hypot(n[i].x - n[j].x, n[i].y - n[j].y) > .5, n[i].id + ' ' + n[j].id); } });
test('Freischaltung braucht eine direkte Verbindung und genug Punkte', () => {
  const p = newProfile('T'), t = getTree('fire'); p.sp = 6; const r = t.byId.get('fire.verbrennung.R'), a1 = t.byId.get('fire.verbrennung.A1'), end = t.byId.get('fire.verbrennung.END');
  assert.equal(nodeState(p, a1), 'locked'); assert.equal(buyNode(p, 'fire', a1.id).ok, false); assert.equal(p.sp, 6); assert.ok(buyNode(p, 'fire', r.id).ok); assert.equal(p.sp, 0); assert.equal(nodeState(p, a1), 'available'); assert.match(canBuy(p, a1).why, /fehlen/); assert.equal(buyNode(p, 'fire', r.id).ok, false); assert.equal(nodeState(p, end), 'locked');
  p.sp = 1e5; const pool = t.nodes.slice(); let left = pool.filter((n) => n !== r), guard = 99; while (left.length && guard--) left = left.filter((n) => !buyNode(p, 'fire', n.id).ok); assert.equal(left.length, 0); assert.equal(p.spSpent, t.total);
});
test('Käufe sind dauerhaft: keine Rücksetzfunktion', () => { assert.ok(!Object.keys(treeApi).some((k) => /reset|refund|unlearn|remove/i.test(k))); });
test('Erst der Skill verleiht die Fähigkeit', () => {
  const go = (skills) => { const s = lab({ skills }); s.place('fire', cell(s, 6, 3)); const e = foe(s, 5, { hp: 1e5 }); let burn = false; for (let i = 0; i < 90; i++) { s.step(); burn ||= e.dot.length > 0; } return burn; };
  assert.equal(go({}), false); assert.equal(go({ fire: ['fire.verbrennung.R'] }), true);
});
test('Netz der Macht verstärkt andere Supporttürme genau einmal (nicht rekursiv)', () => {
  const all = getTree('power').nodes.filter((n) => n.branch === 'weite').map((n) => n.id), s = lab({ skills: { power: all } }); const a = s.place('power', cell(s, 5, 2)).tower, v = s.rt.get(a.id).power; s.place('power', cell(s, 6, 2)); const v2 = s.rt.get(a.id).power; assert.ok(Math.abs(v2 / v - 1.25) < 1e-9); s.place('power', cell(s, 7, 2)); s.place('power', cell(s, 6, 1)); assert.ok(Math.abs(s.rt.get(a.id).power - v2) < 1e-9);
});

// Nachweis, dass jeder Effektschlüssel jedes Turms den Spielverlauf verändert.
const keysOf = (id) => [...new Set(getTree(id).nodes.flatMap((n) => Object.keys(n.fx)))];
function scenario(id, extra, v = 0, only = null) {
  const sup = !!TOWERS[id].support, s = lab({ w: 20, h: 9, cfg: { seed: 5 + v } }); s.s.countdown = 1e9; const own = s.k[id];
  // Basis: alle Wurzeln der Spezialzweige, damit abhängige Verbesserungen greifen können
  for (const n of getTree(id).nodes) if (n.key === 'R' && (!only || n.branch === only)) for (const [k, v] of Object.entries(n.fx)) own[k] = Math.max(own[k], v);
  Object.assign(own, extra(own)); s.dirty = true;
  const put = (t, x, y) => { const r = s.place(t, cell(s, x, y)); for (let i = 0; i < 5; i++) s.levelUp(r.tower.id); return r.tower; };
  const main = put(id, 7, 3), g = (k, hp, n, gap, at, o = {}) => ({ g: { k, w: 1, hp, speed: 1, gold: 5, tr: [], abil: null, gap, ...o }, n, at, sp: 0 });
  if (sup) {
    for (const k of ['fire', 'nature']) for (const n of getTree(k).nodes) if (n.key === 'R' && ['verbrennung', 'gift', 'inferno', 'dornenfeld'].includes(n.branch)) Object.assign(s.k[k], n.fx);
    for (const [t, x, y] of [['fire', 6, 3], ['ice', 8, 3], ['lightning', 7, 2], ['nature', 6, 2], ['crit', 8, 2], ['wind', 7, 5], ['fire', 10, 3], ['wind', 7, 7]]) put(t, x, y); put('fire', 15, 3); s.upgrade(s.s.towers[1].id, 'damage');
  }
  // Gegnerbilder: schwache Kette mit Lücken, dichter Schwarm, Boss mit Begleitung, zähe Mischung
  s.s.phase = 'wave'; s.s.queue = [
    [g('std', 70, 40, 1.1, .1, { tr: ['schild'] }), g('swarm', 45, 12, 3.4, 2)],
    [g('swarm', 260, 200, .22, .1), g('std', 900, 14, 2, 3)],
    [g('boss', 60000, 1, 1, .1), g('swarm', 200, 60, .6, 1)],
    [g('std', 400, 90, .7, .1, { tr: ['schild'] }), g('armor', 900, 20, 3, 1, { tr: ['regeneration'] }), g('swarm', 3000, 20, 1.1, 2, { speed: .5 })],
    [g('std', 700, 12, 6.3, .1), g('boss', 9000, 3, 20, 4)],
    [g('boss', 60000, 6, 9, .1)],
    [g('std', 250, 30, 2.9, .1)],
    [g('std', 60, 30, 4.2, .1)],
  ][v];
  s.s.hp = s.s.maxHp = 1e6; let trace = 0; for (let i = 0; i < 2100; i++) { s.step(); if (i % 15 === 0) for (const e of s.s.enemies) trace += (e.hp + e.sh) * (1 + (i % 7)) + s.remaining(e); }
  return JSON.stringify([trace.toFixed(3), s.s.gold.toFixed(4), s.s.enemies.map((e) => [e.id, e.hp.toFixed(4), s.remaining(e).toFixed(4)]), s.s.stats.kills, s.s.towers.map((t) => [t.dmg.toFixed(3), t.inv])]) + main.id;
}
for (const id of TOWER_IDS) test(`Jeder Effekt wirkt: ${TOWERS[id].name}`, () => {
  const t = getTree(id), full = totals(id, t.nodes.map((n) => n.id)), base = [], dead = [];
  const live = (k, v, only) => {
    const key = v + (only || ''); base[key] ??= scenario(id, () => ({}), v, only);
    const isRootFlag = EFFECTS[k][0] === 'f' && t.nodes.some((n) => n.key === 'R' && n.fx[k]);
    return scenario(id, (o) => ({ [k]: isRootFlag ? 0 : o[k] + full[k] }), v, only) !== base[key];
  };
  for (const k of keysOf(id)) { // mehrere Seeds, zuletzt nur mit der zugehörigen Fähigkeit
    const branch = t.nodes.find((n) => n.fx[k]).branch;
    if (![0, 1, 2, 3, 4, 5, 6, 7].some((v) => live(k, v) || live(k, v, branch))) dead.push(k);
  }
  assert.deepEqual(dead, []);
});
test('Jeder Kristalleffekt wirkt', () => {
  const run = (extra) => { const s = lab(); Object.assign(s.k.crystal, { cRegen: .5 }, extra); s.reset(); const hp = [s.s.hp, s.s.shield]; s.s.countdown = 1e9; s.hurtCrystal(20); s.hurtCrystal(30, true); s.hurtCrystal(40); const e = foe(s, 5, { k: 'boss', hp: 1 }); s.place('lightning', cell(s, 5, 3)); s.s.gold = 0; for (let i = 0; i < 300; i++) s.step(); s.s.phase = 'wave'; s.step(); const a = s.s.hp, b = s.s.shield; s.hurtCrystal(400); return JSON.stringify([hp, a, b, s.s.hp, s.s.phase, e.dead]); };
  const base = run({}), full = totals('crystal', getTree('crystal').nodes.map((n) => n.id)); for (const k of Object.keys(full)) if (k !== 'cRegen') assert.notEqual(run({ [k]: full[k] }), base, k); assert.notEqual(run({ cRegen: 3 }), base);
});
test('Alle Effektschlüssel des Registers werden von Knoten benutzt', () => { const used = new Set(TREE_IDS.flatMap(keysOf)); used.add('dotPower'); /* wird über Resonanz gewährt */ assert.deepEqual(Object.keys(EFFECTS).filter((k) => !used.has(k)), []); assert.ok(isSelf('auraPower')); assert.ok(CENTER); assert.ok(B); });

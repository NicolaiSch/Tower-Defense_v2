import test from 'node:test'; import assert from 'node:assert/strict';
import { Store, newProfile, validateProfile, validateRun } from '../js/storage/storage.js';
import { Simulation } from '../js/gameplay/simulation.js';
import { campaignConfig, endlessConfig, randomConfig, challengeConfig } from '../js/gameplay/modes.js';
import { settleRun, claimTask, isUnlocked, totalStars, worldUnlocked, taskReady } from '../js/gameplay/rewards.js';
import { LEVELS, BONUS_LEVELS } from '../data/levels.js';
import { TASKS } from '../data/tasks.js';
import { buyNode } from '../js/skills/tree.js';
import { getTree } from '../js/skills/build.js';
import { spendSkills, playBot } from '../tools/bot.mjs';
import { mem } from './helpers.mjs';

test('Speichern und Laden setzt die Partie in allen vier Modi exakt fort', () => {
  const skills = spendSkills(1500, ['fire', 'ice', 'lightning', 'earth', 'support']);
  for (const cfg of [campaignConfig('w4-10', 3), endlessConfig('e-inseln', 2), randomConfig('Test', 4), challengeConfig('c-boss-3', 1)]) {
    const s = new Simulation(cfg, skills), types = s.allowed; s.s.gold = 6000; let n = 0; for (let c = 0; c < s.grid.cells.length && n < 14; c += 3) if (s.canPlace(types[n % types.length], c).ok) { const t = s.place(types[n % types.length], c).tower; for (let i = 0; i < 4; i++) s.levelUp(t.id, { spec: 'krit', confirm: true }); n++; }
    s.s.countdown = .5; for (let i = 0; i < 1100; i++) s.step();
    const store = new Store(mem()), p = newProfile('A'); assert.ok(store.saveRun(p.id, s)); const r = store.loadRun(p.id, cfg.mode, p); assert.ok(r, cfg.mode); const q = new Simulation(r.cfg, skills, r.state); assert.deepEqual(q.snapshot(), s.snapshot());
    for (let i = 0; i < 900; i++) { s.step(); q.step(); } assert.equal(JSON.stringify(q.snapshot()), JSON.stringify(s.snapshot()), cfg.mode);
  }
});
test('Profile sind getrennt, beschädigte Daten werden erkannt, Sicherung greift', () => {
  const m = mem(), st = new Store(m), a = newProfile('Anna'), b = newProfile('Ben'); a.sp = 50; st.saveProfile(a); st.saveProfile(b); assert.equal(st.profiles().length, 2); buyNode(a, 'ice', 'ice.frost.R'); st.saveProfile(a); assert.deepEqual(st.loadProfile(a.id).skills.ice, ['ice.frost.R']); assert.deepEqual(st.loadProfile(b.id).skills, {});
  m.setItem('ed2:p:' + a.id, m.getItem('ed2:p:' + a.id).replace('Anna', 'Hexe')); const r = st.loadProfile(a.id); assert.equal(r.name, 'Anna'); m.setItem('ed2:p:' + a.id + ':bak', '{kaputt'); assert.equal(st.loadProfile(a.id), null); st.deleteProfile(b.id); assert.equal(st.loadProfile(b.id), null);
});
test('Profilprüfung entfernt unmögliche Einträge und lehnt fremde Versionen ab', () => {
  const p = newProfile('X'); p.skills = { fire: ['fire.verbrennung.END', 'gibtsnicht', 'fire.tempo.R'] }; p.sp = -5; p.stars = { 'w1-1': 99, foo: 1 }; const v = validateProfile(p); assert.deepEqual(v.skills.fire, ['fire.tempo.R']); assert.equal(v.sp, 0); assert.deepEqual(v.stars, { 'w1-1': 7 }); assert.equal(validateProfile({ ...p, v: 99 }), null); assert.equal(validateProfile(null), null); assert.equal(validateRun({ cfg: {}, state: {} }), null);
});
test('Export und Import eines Profils', () => { const st = new Store(mem()), p = newProfile('Exp'); p.sp = 77; const q = st.importProfile(st.exportProfile(p)); assert.equal(q.sp, 77); assert.notEqual(q.id, p.id); assert.equal(st.importProfile('unsinn'), null); });
test('Ohne nutzbaren Browserspeicher läuft das Spiel flüchtig weiter', () => { const st = new Store({ setItem() { throw new Error('gesperrt'); }, getItem() { return null; }, removeItem() {} }); assert.ok(st.volatile); const p = newProfile('F'); st.saveProfile(p); assert.equal(st.loadProfile(p.id).name, 'F'); });
test('Belohnung einer Partie wird nur einmal gezahlt, auch nach erneutem Laden', () => {
  const s = playBot(campaignConfig('w1-1', 0)), p = newProfile('R'), a = settleRun(p, s.cfg, s.s, s.objectives()); assert.ok(a.sp > 5); const sp = p.sp, k = p.stats.kills; assert.equal(settleRun(p, s.cfg, s.s, s.objectives()), null); assert.equal(p.sp, sp); assert.equal(p.stats.kills, k);
  const st = new Store(mem()); const t = new Simulation(s.cfg); st.saveRun(p.id, t); assert.equal(st.loadRun(p.id, 'campaign', p), null, 'abgerechnete Partie ist nicht ladbar');
  const again = playBot(campaignConfig('w1-1', 0)), b = settleRun(p, again.cfg, again.s, again.objectives()); assert.ok(b.sp < a.sp, 'Wiederholung lohnt weniger');
});
test('Kampagne: Freischaltung der Reihe nach, Weltbosse, Bonuslevel über Sterne', () => {
  const p = newProfile('K'); assert.ok(isUnlocked(p, 'w1-1')); assert.ok(!isUnlocked(p, 'w1-2')); p.stars['w1-1'] = 1; assert.ok(isUnlocked(p, 'w1-2')); assert.ok(!worldUnlocked(p, 2)); for (const l of LEVELS.slice(0, 10)) p.stars[l.id] = 7; assert.ok(worldUnlocked(p, 2) && isUnlocked(p, 'w2-1')); assert.equal(totalStars(p), 30); assert.ok(isUnlocked(p, BONUS_LEVELS[0].id)); assert.ok(!isUnlocked(p, BONUS_LEVELS[29].id)); assert.ok(BONUS_LEVELS[29].stars <= 300);
});
test('Aufgaben zahlen genau einmal', () => { const p = newProfile('Q'), t = TASKS[0]; assert.equal(claimTask(p, t.id), 0); p.stats.kills = t.goal; assert.ok(taskReady(p, t)); const sp = p.sp; assert.equal(claimTask(p, t.id), t.sp); assert.equal(claimTask(p, t.id), 0); assert.equal(p.sp, sp + t.sp); assert.equal(new Set(TASKS.map((x) => x.id)).size, TASKS.length); });
test('Herausforderungen belohnen je Stufe einmalig, höhere Schwierigkeit gibt mehr', () => {
  const p = newProfile('C'), fake = (cfg) => { const s = new Simulation(cfg); s.s.phase = 'won'; s.s.stats.waves = 5; return s; }; const c = fake(challengeConfig('c-turm-1', 1)), r1 = settleRun(p, c.cfg, c.s), d = fake(challengeConfig('c-turm-1', 1)), r2 = settleRun(p, d.cfg, d.s); assert.ok(r1.sp - r2.sp >= 12);
  const a = fake(campaignConfig('w1-2', 0)), b = fake(campaignConfig('w1-2', 4)); assert.ok(settleRun(newProfile('1'), b.cfg, b.s).sp > settleRun(newProfile('2'), a.cfg, a.s).sp * 2);
});
test('Endlosrekorde je Karte und Schwierigkeit', () => { const p = newProfile('E'); const s = new Simulation(endlessConfig('e-hain', 1)); s.s.phase = 'lost'; s.s.stats.waves = 23; const r = settleRun(p, s.cfg, s.s); assert.ok(r.record && r.sp > 10); assert.equal(p.records['e-hain:1'].waves, 23); assert.ok(getTree('fire')); });

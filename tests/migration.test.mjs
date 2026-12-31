import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { Store, PROFILE_VERSION } from '../js/storage/storage.js';
import { migrateSkills, migrateProfile, legacyCost, BRANCH_MAP, retireRun } from '../js/storage/migrate.js';
import { getTree, CENTER } from '../js/skills/build.js';
import { newProfile } from '../js/storage/storage.js';
import { totalStars } from '../js/gameplay/rewards.js';
import { mem } from './helpers.mjs';

const KEYS = { general: ['R', ...['A', 'B', 'C'].flatMap((l) => [1, 2, 3, 4, 5].map((i) => l + i)), 'D1', 'D2', 'D3', 'E1', 'E2', 'E3', 'M', 'END'], special: ['R', ...['A', 'B', 'C', 'D'].flatMap((l) => [1, 2, 3, 4, 5].map((i) => l + i)), ...['E', 'F'].flatMap((l) => [1, 2, 3, 4].map((i) => l + i)), 'M1', 'M2', 'END'] };
const GEN = ['tempo', 'schaden', 'intelligenz', 'flaeche', 'kontrolle'], all = (t, b) => KEYS[GEN.includes(b) ? 'general' : 'special'].map((k) => `${t}.${b}.${k}`);
const value = (skills) => Object.entries(skills).reduce((a, [t, l]) => a + l.reduce((q, id) => q + getTree(t).byId.get(id).cost, 0), 0);
const connected = (skills) => { for (const [t, l] of Object.entries(skills)) { const own = new Set(l), seen = new Set(), q = [CENTER]; while (q.length) for (const n of getTree(t).adj.get(q.pop())) if (own.has(n) && !seen.has(n)) { seen.add(n); q.push(n); } assert.equal(seen.size, own.size, t); } };
const load = () => { const m = mem(), fx = JSON.parse(readFileSync(new URL('./fixtures-v1.json', import.meta.url), 'utf8')); for (const [k, v] of Object.entries(fx.store)) m.setItem(k, v); return new Store(m); };

test('Echter Spielstand der Version 2.0: kein Skillpunkt geht verloren oder zählt doppelt', () => {
  const st = load(), old = st.read('p:altprofil1'), run = st.read('run:altprofil1:campaign'), p = st.loadProfile('altprofil1'); assert.equal(old.v, 1); assert.equal(p.v, PROFILE_VERSION);
  const bonus = p.notice.runs.reduce((a, r) => a + r.sp, 0); assert.equal(p.sp + p.spSpent, old.sp + old.spSpent + bonus); assert.ok(p.notice.nodes > 0); connected(p.skills);
  for (const t of ['nature', 'wind', 'power', 'crit', 'range']) assert.equal(p.skills[t], undefined); assert.equal(p.notice.rows.reduce((a, r) => a + r.kept, 0) + p.notice.refund, p.notice.paid);
  assert.equal(totalStars(p), totalStars(old)); for (const k of ['stars', 'cleared', 'records', 'challenges']) assert.deepEqual(p[k], old[k]); for (const k of Object.keys(old.tasks)) if (k !== 'gold1') assert.ok(p.tasks[k]); assert.deepEqual(p.settings, { ...p.settings, ...old.settings });
  // Laufende Partie: einmal abgerechnet, danach nicht mehr ladbar
  assert.ok(run.state.v < 3); assert.equal(p.notice.runs.length, 1); assert.equal(st.loadRun('altprofil1', 'campaign', p), null); assert.ok(p.settled.includes(run.cfg.runId));
  const sum = p.sp; for (let i = 0; i < 4; i++) { const q = st.loadProfile('altprofil1'); assert.equal(q.sp, sum); st.saveProfile(q); } st.write('run:altprofil1:campaign', run); assert.equal(st.loadProfile('altprofil1').sp, sum, 'keine zweite Zahlung'); assert.equal(retireRun(p, run).sp, -1); assert.equal(p.sp, sum);
  assert.equal(st.read('p:altprofil1:v1').sp, old.sp, 'Original bleibt als Sicherung');
});
test('Wiederhergestellte Sicherung einer alten Datei wird nur in ein neues Profil eingelesen', () => { const st = load(), raw = st.read('p:altprofil1'), q = st.importProfile(st.exportProfile(raw)); assert.equal(q.v, PROFILE_VERSION); assert.notEqual(q.id, raw.id); assert.equal(q.sp + q.spSpent, raw.sp + raw.spSpent); });
test('Zuordnung: Natur wird Erde, Eis bleibt, Wind wird voll erstattet, vier Supporttürme verschmelzen', () => {
  const n = migrateSkills({ nature: [...all('nature', 'wurzelfalle'), ...all('nature', 'gift')] }); assert.ok(n.skills.earth.includes('earth.erdspalte.R') && n.skills.earth.includes('earth.erdspalte.END')); assert.equal(value(n.skills) + n.refund, n.paid);
  const w = migrateSkills({ wind: [...all('wind', 'tempo'), ...all('wind', 'rueckstoss')] }); assert.deepEqual(w.skills, {}); assert.equal(w.refund, w.paid); assert.ok(w.paid > 200);
  const s = migrateSkills({ power: [...all('power', 'tempo'), ...all('power', 'kraftimpuls')], tempo: all('tempo', 'tempo') }); assert.ok(s.skills.support.includes('support.kraft.END')); assert.equal(s.skills.support.filter((x) => x.startsWith('support.tempo.')).length, 7); assert.equal(value(s.skills) + s.refund, s.paid); connected(s.skills);
});
test('Jeder alte Zweig wird vollständig verrechnet, erlernte Fähigkeiten bleiben erhalten', () => {
  for (const [t, map] of Object.entries(BRANCH_MAP)) for (const [b, target] of Object.entries(map)) {
    const kind = GEN.includes(b) ? 'general' : 'special', paid = KEYS[kind].reduce((a, k) => a + legacyCost(kind, k), 0), f = migrateSkills({ [t]: all(t, b) }); assert.equal(f.paid, paid); assert.equal(value(f.skills) + f.refund, paid, `${t}.${b}`); connected(f.skills);
    if (target) { assert.equal(f.skills[target[0]].length, getTree(target[0]).nodes.filter((n) => n.branch === target[1]).length, 'voller Zweig bleibt voll'); }
  }
  const one = migrateSkills({ fire: ['fire.verbrennung.R'] }); assert.deepEqual(one.skills.fire, ['fire.verbrennung.R']); assert.equal(one.refund, 0); assert.equal(migrateSkills({}).paid, 0); assert.equal(migrateSkills({ fire: ['quatsch', 3, null] }).paid, 0);
});
test('Version 2 (universeller Supportturm) wird ebenso übernommen, Version 3 bleibt unberührt', () => {
  const p = { ...newProfile('Zwei', 'nature'), v: 2, sp: 10, skills: { support: all('support', 'krit'), nature: ['nature.tempo.R'], crystal: ['crystal.lebenskraft.R'] } }, m = migrateProfile(p); assert.equal(m.v, 3); assert.equal(m.emblem, 'earth'); assert.deepEqual(m.skills.crystal, ['crystal.lebenskraft.R']); const c = m.skills.crystal; delete m.skills.crystal; assert.equal(value(m.skills) + m.sp, 10 + m.notice.paid); m.skills.crystal = c; assert.equal(migrateProfile(m), m);
});

// Lokale Speicherung: Profile und laufende Partien, versioniert, mit Prüfsumme und Validierung.
import { hash } from '../core/util.js';
import { TREE_IDS, getTree, CENTER } from '../skills/build.js';
import { TASKS } from '../../data/tasks.js';
import { LEVEL_BY_ID } from '../../data/levels.js';
import { TOWERS } from '../../data/towers.js';
import { SPECS, SUPPORT } from '../../data/support.js';
import { migrateProfile, retireRun } from './migrate.js';
import { RUN_VERSION } from '../gameplay/simulation.js';

export const PROFILE_VERSION = 3;
export const MODES = ['campaign', 'endless', 'random', 'challenge'];
const PRE = 'ed2:';

export const DEFAULT_SETTINGS = { music: 0.5, sfx: 0.7, mute: false, quality: 'auto', motion: 'auto', colorblind: false, font: 1, buttons: 1, confirmBuild: true, numbers: true, grid: false, autosave: 20 };
const EMPTY_STATS = () => ({ kills: 0, bosses: 0, armored: 0, crits: 0, towers: 0, upgrades: 0, maxLevel: 0, types: [], waves: 0, elites: 0, worldBosses: 0, perfect: 0, wins: 0, games: 0, endlessBest: 0, randomWins: 0 });

export function newProfile(name, emblem = 'fire') {
  return { v: PROFILE_VERSION, id: Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), name, emblem, created: Date.now(), played: Date.now(), sp: 5, spEarned: 5, spSpent: 0, skills: {}, stars: {}, cleared: {}, challenges: {}, records: {}, tasks: {}, settled: [], stats: EMPTY_STATS(), story: [], bestiary: {}, seenVersion: null, settings: { ...DEFAULT_SETTINGS }, notice: null };
}

const cleanNotice = (n) => ({ kind: 'v3', paid: num(n.paid), refund: num(n.refund), nodes: num(n.nodes), rows: (Array.isArray(n.rows) ? n.rows : []).slice(0, 20).map((r) => ({ from: String(r.from).slice(0, 60), to: String(r.to).slice(0, 80), paid: num(r.paid), kept: num(r.kept) })), runs: (Array.isArray(n.runs) ? n.runs : []).slice(0, 4).map((r) => ({ name: String(r.name).slice(0, 60), wave: num(r.wave), sp: num(r.sp) })) });
const num = (v, d = 0, min = 0, max = 1e12) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
/** Prüft und bereinigt ein Profil. Gibt null zurück, wenn es unbrauchbar ist. */
export function validateProfile(raw) {
  raw = migrateProfile(raw);
  if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || typeof raw.name !== 'string') return null;
  if (!Number.isInteger(raw.v) || raw.v > PROFILE_VERSION || raw.v < 1) return null;
  const p = newProfile(raw.name.slice(0, 20) || 'Spieler', TOWERS[raw.emblem] ? raw.emblem : 'fire');
  p.id = raw.id.replace(/[^a-z0-9]/gi, '').slice(0, 40); if (!p.id) return null;
  p.created = num(raw.created, Date.now()); p.played = num(raw.played, p.created);
  p.sp = Math.floor(num(raw.sp)); p.spEarned = Math.floor(num(raw.spEarned)); 
  for (const id of TREE_IDS) { // nur vorhandene Knoten mit gültiger Verbindung zum Zentrum übernehmen
    const t = getTree(id), want = new Set((Array.isArray(raw.skills?.[id]) ? raw.skills[id] : []).filter((n) => t.byId.has(n))), got = [], q = [CENTER], seen = new Set();
    while (q.length) for (const n of t.adj.get(q.shift())) if (want.has(n) && !seen.has(n)) { seen.add(n); q.push(n); got.push(n); }
    if (got.length) { p.skills[id] = got; p.spSpent += got.reduce((a, n) => a + t.byId.get(n).cost, 0); }
  }
  for (const [k, v] of Object.entries(obj(raw.stars))) if (LEVEL_BY_ID.has(k)) p.stars[k] = num(v, 0, 0, 7) | 0;
  for (const f of ['cleared', 'challenges']) for (const k of Object.keys(obj(raw[f]))) p[f][k] = 1;
  for (const [k, v] of Object.entries(obj(raw.records))) p.records[k] = { waves: num(v?.waves), kills: num(v?.kills), date: String(v?.date || '').slice(0, 10) };
  for (const t of TASKS) if (raw.tasks?.[t.id]) p.tasks[t.id] = 1;
  if (Array.isArray(raw.settled)) p.settled = raw.settled.filter((x) => typeof x === 'string').slice(-400);
  if (Array.isArray(raw.story)) p.story = raw.story.filter((x) => typeof x === 'string').slice(0, 100);
  for (const k in p.stats) p.stats[k] = k === 'types' ? (Array.isArray(raw.stats?.types) ? raw.stats.types.filter((x) => TOWERS[x]) : []) : num(raw.stats?.[k]);
  for (const k in DEFAULT_SETTINGS) if (typeof raw.settings?.[k] === typeof DEFAULT_SETTINGS[k]) p.settings[k] = raw.settings[k];
  for (const k of Object.keys(obj(raw.bestiary))) if (/^[a-z]+:\d+$/.test(k)) p.bestiary[k] = 1;
  if (typeof raw.seenVersion === 'string') p.seenVersion = raw.seenVersion.slice(0, 20);
  if (raw.notice?.kind === 'v3') p.notice = cleanNotice(raw.notice);
  return p;
}
/** Supporttürme: Spezialisierung passend zur Stufe, Restzeiten gültig. */
const okSupport = (t) => !TOWERS[t.type].support || ((t.focus === null || !!SPECS[t.focus]) && (t.lv >= SUPPORT.specLevel ? !!SPECS[t.spec] : t.spec === null) && t.locked === (t.lv >= SUPPORT.lockLevel) && ['pa', 'pc', 'ba', 'bc'].every((k) => Number.isFinite(t[k])));
export function validateRun(raw) {
  const c = raw?.cfg, s = raw?.state;
  if (!c || !s || s.v !== RUN_VERSION || !MODES.includes(c.mode) || typeof c.runId !== 'string' || !c.map) return null;
  if (!['break', 'wave'].includes(s.phase)) return null;
  for (const k of ['gold', 'hp', 'maxHp', 'wave', 'tick', 'countdown', 'rng', 'nextId']) if (!Number.isFinite(s[k])) return null;
  const n = c.map.w * c.map.h, inMap = (i) => Number.isInteger(i) && i >= 0 && i < n;
  if (![s.towers, s.enemies, s.projectiles, s.zones, s.queue, s.hazards].every(Array.isArray) || !s.stats) return null;
  if (!s.towers.every((t) => TOWERS[t.type] && inMap(t.c) && t.lv >= 1 && t.lv <= 15 && Number.isFinite(t.inv) && okSupport(t))) return null;
  if (!s.enemies.every((e) => inMap(e.c) && Number.isFinite(e.hp) && Number.isFinite(e.max))) return null;
  return raw;
}

export class Store {
  /** @param {Storage|null} backend localStorage oder kompatibles Objekt; ohne Speicher wird flüchtig gearbeitet */
  constructor(backend) { this.mem = new Map(); this.b = backend; this.volatile = !backend; this.failed = false; if (backend) try { backend.setItem(PRE + 'test', '1'); backend.removeItem(PRE + 'test'); } catch { this.b = null; this.volatile = true; } }
  get(k) { try { return this.b ? this.b.getItem(PRE + k) : this.mem.get(k) ?? null; } catch { return null; } }
  set(k, v) { try { if (this.b) this.b.setItem(PRE + k, v); else this.mem.set(k, v); this.failed = false; return true; } catch { this.failed = true; return false; } }
  del(k) { try { if (this.b) this.b.removeItem(PRE + k); this.mem.delete(k); } catch { /* Speicher gesperrt */ } }
  write(k, data) { const d = JSON.stringify(data); return this.set(k, JSON.stringify({ f: 'elemental-defense', v: 1, h: hash(d), d })); }
  read(k) { try { const e = JSON.parse(this.get(k)); if (!e || e.f !== 'elemental-defense' || hash(e.d) !== e.h) return null; return JSON.parse(e.d); } catch { return null; } }

  index() { const i = this.read('index'); return i && Array.isArray(i.list) ? { list: i.list.filter((x) => typeof x === 'string'), last: i.last || null } : { list: [], last: null }; }
  profiles() { return this.index().list.map((id) => this.loadProfile(id)).filter(Boolean); }
  /** Lädt ein Profil. Ältere Formate werden einmalig umgestellt und sofort gespeichert; das Original bleibt als Sicherung liegen. */
  loadProfile(id) {
    const old = this.read('p:' + id);
    if (old && old.v < PROFILE_VERSION) {
      if (!this.get(`p:${id}:v${old.v}`)) this.write(`p:${id}:v${old.v}`, old);
      const p = validateProfile(old); if (!p) return null;
      const rows = []; for (const m of MODES) { const r = retireRun(p, this.read(`run:${id}:${m}`)); if (r) { if (r.sp >= 0) rows.push(r); this.deleteRun(id, m); } }
      if (rows.length) p.notice = { ...(p.notice || { kind: 'v3', paid: 0, refund: 0, nodes: 0, rows: [] }), runs: rows };
      this.write('p:' + id, p); return p;
    }
    return validateProfile(this.read('p:' + id)) || validateProfile(this.read('p:' + id + ':bak'));
  }
  saveProfile(p) {
    const i = this.index(); if (!i.list.includes(p.id)) i.list.push(p.id); i.last = p.id; p.played = Date.now();
    const old = this.get('p:' + p.id); if (old && this.read('p:' + p.id)) this.set('p:' + p.id + ':bak', old);
    return this.write('p:' + p.id, p) && this.write('index', i);
  }
  deleteProfile(id) { const i = this.index(); i.list = i.list.filter((x) => x !== id); if (i.last === id) i.last = i.list[0] || null; this.write('index', i); this.del('p:' + id); this.del('p:' + id + ':bak'); for (const v of [1, 2]) this.del(`p:${id}:v${v}`); for (const m of MODES) this.deleteRun(id, m); }

  saveRun(pid, sim, view = null) { return this.write(`run:${pid}:${sim.cfg.mode}`, { cfg: sim.cfg, state: sim.snapshot(), view, at: Date.now() }); }
  loadRun(pid, mode, profile = null) { const r = validateRun(this.read(`run:${pid}:${mode}`)); return r && !(profile && profile.settled.includes(r.cfg.runId)) ? r : null; }
  deleteRun(pid, mode) { this.del(`run:${pid}:${mode}`); }

  exportProfile(p) { const d = JSON.stringify(p); return JSON.stringify({ f: 'elemental-defense', v: 1, h: hash(d), d }); }
  importProfile(text) {
    let raw; try { const e = JSON.parse(text); if (e.f !== 'elemental-defense' || hash(e.d) !== e.h) return null; raw = JSON.parse(e.d); } catch { return null; }
    const p = validateProfile(raw); if (!p) return null;
    p.id = newProfile('x').id; this.saveProfile(p); return p; // Import legt immer ein neues Profil an
  }
}

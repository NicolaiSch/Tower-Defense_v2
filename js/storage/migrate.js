// Migration alter Spielstände auf Version 3 (fünf Turmarten, kompakte Skilltrees).
// Version 1: neun Türme mit vier getrennten Supporttürmen. Version 2: sechs Türme mit universellem Supportturm.
// Grundsatz: Jeder gezahlte Skillpunkt steckt danach entweder in einem neuen Knoten oder ist wieder frei.
import { getTree, CENTER } from '../skills/build.js';
import { BALANCE as B, DIFFICULTIES } from '../../data/balance.js';

const GENERAL = ['tempo', 'schaden', 'intelligenz', 'flaeche', 'kontrolle'];
const gen = (t) => Object.fromEntries(GENERAL.map((b) => [b, [t, b]]));
/** Alter Baum → alter Zweig → [neuer Baum, neuer Zweig]. null = keine Entsprechung, volle Erstattung. */
export const BRANCH_MAP = {
  fire: { ...gen('fire'), verbrennung: ['fire', 'verbrennung'], explosion: ['fire', 'explosion'], glutpfad: ['fire', 'glutpfad'], inferno: ['fire', 'inferno'] },
  ice: { ...gen('ice'), frost: ['ice', 'frost'], eisgefaengnis: ['ice', 'eisgefaengnis'], frostsplitter: ['ice', 'frostsplitter'], zerbrechlich: ['ice', 'zerbrechlich'] },
  lightning: { ...gen('lightning'), kettenblitz: ['lightning', 'kettenblitz'], ueberladung: ['lightning', 'ueberladung'], schock: ['lightning', 'schock'], blitzsturm: ['lightning', 'blitzsturm'] },
  nature: { ...gen('earth'), wurzelfalle: ['earth', 'erdspalte'], dornenfeld: ['earth', 'erdbeben'], gift: null, wucherung: null },
  wind: Object.fromEntries([...GENERAL, 'rueckstoss', 'wirbelwind', 'windklingen', 'sturmtempo'].map((b) => [b, null])),
  power: { ...gen('support'), kraftimpuls: ['support', 'kraft'], kraftfeld: null, weite: null, resonanz: null },
  tempo: { ...gen('support'), zeitimpuls: ['support', 'tempospez'], beschleunigung: null, zeitfeld: null, anlauf: null },
  crit: { ...gen('support'), praezision: ['support', 'krit'], vernichtung: null, weitsicht: null, fokus: null },
  range: { ...gen('support'), reichweitenimpuls: ['support', 'reichweite'], fernwirkung: null, feld: null, fernschlag: null },
  support: { ...gen('support'), kraft: ['support', 'kraft'], tempospez: ['support', 'tempospez'], krit: ['support', 'krit'], reichweite: ['support', 'reichweite'] },
};
export const OLD_NAMES = { fire: 'Feuerturm', ice: 'Eisturm', lightning: 'Blitzturm', nature: 'Naturturm', wind: 'Windturm', power: 'Kraftturm', tempo: 'Tempoturm', crit: 'Kritturm', range: 'Reichweitenturm', support: 'Supportturm' };
const NEW_NAMES = { fire: 'Feuerturm', ice: 'Wasser-/Eisturm', lightning: 'Blitzturm', nature: 'Erdturm', wind: null, power: 'Supportturm (Kraft)', tempo: 'Supportturm (Tempo)', crit: 'Supportturm (Krit)', range: 'Supportturm (Reichweite)', support: 'Supportturm' };
/** Turmart für Wappen und Statistik. Der Windturm hat keine Entsprechung. */
const TYPE = { nature: 'earth', wind: null, power: 'support', tempo: 'support', crit: 'support', range: 'support' };
export const mapType = (t) => (t in TYPE ? TYPE[t] : t);

// Kosten der alten Versionen, bewusst festgeschrieben: Spätere Balanceänderungen dürfen die Erstattung nicht verändern.
const OLD_COST = {
  general: { R: 1, A: [1, 1, 2, 3, 4], B: [1, 1, 2, 3, 4], C: [1, 1, 2, 3, 4], D: [3, 4, 5], E: [3, 4, 5], M: 11, END: 25 },
  special: { R: 6, A: [2, 3, 3, 4, 5], B: [2, 3, 3, 4, 5], C: [2, 3, 3, 4, 5], D: [2, 3, 3, 4, 5], E: [3, 4, 5, 7], F: [3, 4, 5, 7], M1: 13, M2: 13, END: 40 },
};
export function legacyCost(kind, key) { const c = OLD_COST[kind]; if (typeof c[key] === 'number') return c[key]; return c[key[0]]?.[Number(key.slice(1)) - 1] ?? 0; }

/**
 * Überträgt alte Skillbäume in drei Durchgängen: 1. erlernte Fähigkeiten, 2. erlernte Endfähigkeiten samt Weg dorthin,
 * 3. Verbesserungen desselben Zweigs bis zu den dort früher gezahlten Punkten. Der Rest wird frei.
 */
export function migrateSkills(skills) {
  const branches = [], own = {}; let pool = 0;
  for (const [type, map] of Object.entries(BRANCH_MAP)) for (const [branch, target] of Object.entries(map)) {
    const pre = `${type}.${branch}.`, kind = GENERAL.includes(branch) ? 'general' : 'special', keys = new Set((Array.isArray(skills?.[type]) ? skills[type] : []).filter((x) => typeof x === 'string' && x.startsWith(pre)).map((x) => x.slice(pre.length)));
    let paid = 0; for (const k of keys) paid += legacyCost(kind, k); if (!paid) continue; pool += paid; branches.push({ type, target, keys, paid, kept: 0 });
  }
  const paid = pool, buy = (b, n) => {
    const set = (own[n.tree] ||= new Set()); if (set.has(n.id)) return true; const t = getTree(n.tree);
    if (n.cost > pool || ![...t.adj.get(n.id)].some((l) => l === CENTER || set.has(l))) return false;
    set.add(n.id); pool -= n.cost; b.kept += n.cost; return true;
  };
  const at = (b, key) => getTree(b.target[0]).byId.get(`${b.target.join('.')}.${key}`), live = branches.filter((b) => b.target);
  for (const b of live) if (b.keys.has('R')) buy(b, at(b, 'R'));
  for (const b of live) if (b.keys.has('END')) {
    const way = (at(b, 'M') ? ['A1', 'A2', 'A3', 'M', 'END'] : ['A1', 'A2', 'A3', 'END']).map((k) => at(b, k)), cost = way.reduce((a, n) => a + (own[n.tree]?.has(n.id) ? 0 : n.cost), 0);
    if (cost <= pool) for (const n of way) buy(b, n);
  }
  for (const b of live) for (const k of ['A1', 'B1', 'C1', 'A2', 'B2', 'C2', 'A3', 'B3', 'C3', 'M']) { const n = at(b, k); if (n && b.keys.has('R') && b.kept + n.cost <= b.paid) buy(b, n); }
  const out = Object.fromEntries(Object.entries(own).map(([t, s]) => [t, [...s]]));
  const rows = Object.keys(BRANCH_MAP).map((t) => { const l = branches.filter((b) => b.type === t); return { from: OLD_NAMES[t], to: NEW_NAMES[t] || 'entfällt, volle Erstattung', paid: l.reduce((a, b) => a + b.paid, 0), kept: l.reduce((a, b) => a + b.kept, 0) }; }).filter((r) => r.paid);
  return { skills: out, paid, refund: pool, nodes: Object.values(out).reduce((a, l) => a + l.length, 0), rows };
}

/** Hebt ein Profil der Version 1 oder 2 auf Version 3. Neuere oder unbekannte Daten bleiben unverändert. */
export function migrateProfile(raw) {
  if (!raw || typeof raw !== 'object' || (raw.v !== 1 && raw.v !== 2)) return raw;
  const p = JSON.parse(JSON.stringify(raw)), m = migrateSkills(p.skills), crystal = Array.isArray(p.skills?.crystal) ? p.skills.crystal : null;
  p.skills = m.skills; if (crystal) p.skills.crystal = crystal; // Kristallbaum: unveränderte Knoten und Kosten
  p.sp = (Number.isFinite(p.sp) ? Math.max(0, Math.floor(p.sp)) : 0) + m.refund;
  p.emblem = mapType(p.emblem) || 'fire';
  if (Array.isArray(p.stats?.types)) p.stats.types = [...new Set(p.stats.types.map(mapType).filter(Boolean))];
  p.v = 3; p.notice = m.paid ? { kind: 'v3', paid: m.paid, refund: m.refund, nodes: m.nodes, rows: m.rows, runs: [] } : null;
  return p;
}

/**
 * Laufende Partien der Versionen 1 und 2 lassen sich nicht zuverlässig fortsetzen: Karten, Wege, Gegner und Türme haben
 * sich geändert. Sie werden einmalig mit den Skillpunkten ihrer abgewehrten Wellen und besiegten Bosse abgerechnet.
 */
export function retireRun(p, raw) {
  const c = raw?.cfg, s = raw?.state; if (!c || !s || !(s.v < 3) || typeof c.runId !== 'string') return null;
  if (p.settled.includes(c.runId)) return { sp: -1 };
  const n = (v) => (Number.isFinite(v) && v > 0 ? v : 0), d = DIFFICULTIES[c.difficulty] || DIFFICULTIES[0], waves = n(s.stats?.waves);
  const sp = Math.round((waves * B.reward.wave * (c.mode === 'endless' ? 3 * (1 + waves / 40) : 1) + n(s.stats?.bosses) * B.reward.mini) * d.sp);
  p.settled.push(c.runId); p.sp += sp; p.spEarned += sp;
  return { name: String(c.name || 'Partie'), wave: n(s.wave), sp };
}

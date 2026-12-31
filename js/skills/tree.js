// Regeln für dauerhafte Skillkäufe. Es gibt bewusst keine Funktion zum Zurücksetzen.
import { getTree, CENTER, TREE_IDS } from './build.js';
import { EFFECTS } from './effects.js';

export function nodeState(profile, node) {
  if (profile.skills[node.tree]?.includes(node.id)) return 'learned';
  return isConnected(profile, node) ? 'available' : 'locked';
}
export function isConnected(profile, node) {
  const own = new Set(profile.skills[node.tree] || []), adj = getTree(node.tree).adj.get(node.id);
  for (const l of adj) if (l === CENTER || own.has(l)) return true;
  return false;
}
export function canBuy(profile, node) {
  const s = nodeState(profile, node);
  if (s === 'learned') return { ok: false, why: 'Bereits erlernt' };
  if (s === 'locked') return { ok: false, why: 'Zuerst einen verbundenen Knoten erlernen' };
  if (profile.sp < node.cost) return { ok: false, why: `Es fehlen ${node.cost - profile.sp} Skillpunkte` };
  return { ok: true };
}
/** Kauft einen Knoten endgültig. Verändert das Profil nur bei Erfolg. */
export function buyNode(profile, treeId, nodeId) {
  const node = getTree(treeId).byId.get(nodeId);
  if (!node) return { ok: false, why: 'Unbekannter Knoten' };
  const c = canBuy(profile, node);
  if (!c.ok) return c;
  profile.sp -= node.cost; profile.spSpent = (profile.spSpent || 0) + node.cost;
  (profile.skills[treeId] ||= []).push(node.id);
  return { ok: true, node };
}

/** Summiert die Wirkungen gelernter Knoten. Fähigkeiten (Einheit f) sind 0 oder 1. */
export function totals(treeId, ids) {
  const t = getTree(treeId), out = {};
  for (const id of ids || []) { const n = t.byId.get(id); if (n) addFx(out, n.fx); }
  return out;
}
export function addFx(out, fx, w = 1) {
  for (const k in fx) { if (EFFECTS[k][0] === 'f') out[k] = Math.max(out[k] || 0, fx[k]); else out[k] = (out[k] || 0) + fx[k] * w; }
  return out;
}
export function allTotals(skills) { return Object.fromEntries(TREE_IDS.map((id) => [id, totals(id, skills?.[id])])); }
export function nextInLane(node) { return node.lane ? getTree(node.tree).byId.get(`${node.lane}${node.rank + 2}`) || null : null; }

/** Prüft einen Baum auf Datenfehler. Leere Liste bedeutet: in Ordnung. */
export function validateTree(tree) {
  const err = [], ids = new Set();
  for (const n of tree.nodes) {
    if (ids.has(n.id)) err.push('Doppelte ID ' + n.id); ids.add(n.id);
    if (!Number.isInteger(n.cost) || n.cost < 1 || n.cost > 50) err.push('Ungültige Kosten ' + n.id);
    if (!n.name) err.push('Name fehlt ' + n.id);
    if (!Object.keys(n.fx).length) err.push('Keine Wirkung ' + n.id);
    for (const [k, v] of Object.entries(n.fx)) { if (!EFFECTS[k]) err.push(`Unbekannter Effekt ${k} in ${n.id}`); if (!(v > 0)) err.push(`Wirkungsloser Wert ${k} in ${n.id}`); }
    if (!n.links.length) err.push('Keine Verbindung ' + n.id);
    for (const l of n.links) if (l !== CENTER && !tree.byId.has(l)) err.push(`Fehlende Referenz ${l} in ${n.id}`);
  }
  const seen = new Set([CENTER]), q = [CENTER];
  while (q.length) for (const m of tree.adj.get(q.pop()) || []) if (!seen.has(m)) { seen.add(m); q.push(m); }
  for (const n of tree.nodes) if (!seen.has(n.id)) err.push('Unerreichbar ' + n.id);
  for (const b of tree.branches) if (!tree.nodes.some((n) => n.branch === b.id && n.tier === 'end')) err.push('Endfähigkeit fehlt in ' + b.id);
  return err;
}

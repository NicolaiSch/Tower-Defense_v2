// Baut aus den kompakten Zweigdaten vollständige Skilltrees mit Knoten, Kanten, Kosten und Positionen.
// Kanten sind ungerichtet: Ein Knoten ist kaufbar, sobald ein direkt verbundener Knoten erlernt ist.
import { BALANCE } from '../../data/balance.js';
import { TOWERS, TOWER_IDS } from '../../data/towers.js';
import { generalBranches } from '../../data/skilltrees/general.js';
import { SPECS, SUPPORT } from '../../data/support.js';
import { EFFECTS, describe } from './effects.js';
import fire from '../../data/skilltrees/fire.js';
import ice from '../../data/skilltrees/ice.js';
import lightning from '../../data/skilltrees/lightning.js';
import earth from '../../data/skilltrees/earth.js';
import support from '../../data/skilltrees/support.js';
import crystal from '../../data/skilltrees/crystal.js';

export const RAW_TREES = { fire, ice, lightning, earth, support, crystal };
export const CENTER = 'center';
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const r4 = (v) => Math.round(v * 1e5) / 1e5;

// Fest vorgegebene Topologien: [Schlüssel, Abstand vom Zentrum, seitlicher Versatz, direkte Verbindungen]
const LAYOUTS = {
  general: [['R', 2.1, 0, [CENTER]], ['A1', 3.4, -.5, ['R']], ['A2', 4.6, -.75, ['A1']], ['A3', 5.8, -.8, ['A2']], ['B1', 4, .75, ['R']], ['B2', 5.4, .95, ['B1']], ['END', 7.1, 0, ['A3', 'B2']]],
  special: [['R', 2.1, 0, [CENTER]], ...['A', 'B', 'C'].flatMap((l, i) => [1, 2, 3].map((n) => [l + n, 3.6 + (n - 1) * 1.15, (i - 1) * (1 + (n - 1) * .14), [n > 1 ? l + (n - 1) : 'R']])), ['M', 7.05, 0, ['A3', 'B3', 'C3']], ['END', 8.4, 0, ['M']]],
  crystal: [['R', 2, 0, [CENTER]], ...['A', 'B', 'C'].flatMap((l, i) => [1, 2, 3].map((n) => [l + n, 3.2 + (n - 1) * 1.1, (i - 1) * (1 + (n - 1) * .2), [n > 1 ? l + (n - 1) : 'R']])), ['M1', 6.7, 0, ['A3', 'B3', 'C3']], ['END', 8.1, 0, ['M1']]],
};

function branchNodes(treeId, br, index, count, support) {
  const kind = treeId === 'crystal' ? 'crystal' : br.kind, costs = BALANCE.skillCost[kind], ang = -Math.PI / 2 + (index * 2 * Math.PI) / count;
  return LAYOUTS[kind].map(([key, d, off, links]) => {
    const l = key[0], i = Number(key.slice(1)) - 1, spec = br.spec || null; let name, fx;
    if (br.nodes) [name, fx] = br.nodes[key];
    else if (key === 'R') [name, fx] = br.root; else if (br[key]) [name, fx] = br[key]; else { const [n, stat, v0, step] = br[l]; name = `${n} ${ROMAN[i]}`; fx = { [stat]: v0 + step * i }; }
    const tier = key === 'END' ? 'end' : l === 'M' ? 'mastery' : key === 'R' && kind === 'special' ? 'ability' : 'normal';
    const cost = key === 'R' ? costs.root : tier === 'end' ? costs.end : tier === 'mastery' ? costs.mastery : (costs[l] || costs.lane)[i];
    fx = Object.fromEntries(Object.entries(fx).map(([k, v]) => [k, r4(v)]));
    const pulse = Object.keys(fx).some((k) => /Pulse/.test(k)), stage = !spec ? 1 : key === 'END' || Object.keys(fx).every((k) => /Pulse/.test(k)) ? SUPPORT.lockLevel : SUPPORT.specLevel;
    return {
      spec, stage, cond: spec ? `Wirkt bei Supporttürmen mit Spezialisierung ${SPECS[spec].name} ab Stufe ${stage}${stage < SUPPORT.lockLevel && pulse ? ', der Impuls ab Stufe ' + SUPPORT.lockLevel : ''}.` : null,
      id: `${treeId}.${br.id}.${key}`, tree: treeId, branch: br.id, key, name, fx, cost, tier, lane: tier === 'normal' && key !== 'R' ? `${treeId}.${br.id}.${l}` : null, rank: i,
      links: links.map((x) => (x === CENTER ? CENTER : `${treeId}.${br.id}.${x}`)),
      x: r4(Math.cos(ang) * d - Math.sin(ang) * off), y: r4(Math.sin(ang) * d + Math.cos(ang) * off),
      desc: Object.entries(fx).map(([k, v]) => describe(k, v, support)),
    };
  });
}

export function buildTree(id) {
  const raw = RAW_TREES[id], t = TOWERS[id], hues = { fire: 18, ice: 200, lightning: 270, earth: 32, support: 45 };
  const general = id === 'crystal' ? [] : raw.general ? raw.general : generalBranches({ names: raw.names, focus: raw.focus, slowDur: raw.slowDur, support: raw.support, baseDamage: t.damage || 12 });
  const special = raw.special.map((b, i) => ({ kind: id === 'crystal' ? 'crystal' : 'special', hue: ((hues[id] ?? 200) + (i - 1.5) * 14 + 360) % 360, ...b }));
  // Allgemeine und Spezialzweige im Wechsel anordnen, damit der Stern ausgewogen wirkt.
  const order = []; const g = general.slice(), s = special.slice();
  while (g.length || s.length) { if (g.length) order.push(g.shift()); if (s.length) order.push(s.shift()); }
  const nodes = order.flatMap((b, i) => branchNodes(id, b, i, order.length, !!raw.support));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const adj = new Map(nodes.map((n) => [n.id, new Set()])); adj.set(CENTER, new Set());
  const edges = [];
  for (const n of nodes) for (const l of n.links) { adj.get(n.id).add(l); adj.get(l)?.add(n.id); edges.push([l, n.id]); }
  return { id, name: id === 'crystal' ? 'Elementarkristall' : t.name, support: !!raw.support, branches: order.map((b, i) => ({ id: b.id, name: b.name, kind: b.kind, hue: b.hue, angle: -Math.PI / 2 + (i * 2 * Math.PI) / order.length })), nodes, byId, adj, edges, total: nodes.reduce((a, n) => a + n.cost, 0) };
}

const cache = new Map();
export function getTree(id) { if (!cache.has(id)) cache.set(id, buildTree(id)); return cache.get(id); }
export const TREE_IDS = [...TOWER_IDS, 'crystal'];

/** Ordnet jeden Effektschlüssel der Spezialzweige seiner Spezialisierung und Mindeststufe zu. */
let conds = null;
export function supportConditions() {
  if (conds) return conds; conds = new Map();
  for (const n of getTree('support').nodes) if (n.spec) for (const k of Object.keys(n.fx)) conds.set(k, { spec: n.spec, stage: n.key === 'END' || /Pulse/.test(k) ? SUPPORT.lockLevel : SUPPORT.specLevel });
  return conds;
}

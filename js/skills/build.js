// Baut aus den kompakten Zweigdaten vollständige Skilltrees mit Knoten, Kanten, Kosten und Positionen.
// Kanten sind ungerichtet: Ein Knoten ist kaufbar, sobald ein direkt verbundener Knoten erlernt ist.
import { BALANCE } from '../../data/balance.js';
import { TOWERS, TOWER_IDS } from '../../data/towers.js';
import { generalBranches } from '../../data/skilltrees/general.js';
import { EFFECTS, describe } from './effects.js';
import fire from '../../data/skilltrees/fire.js';
import ice from '../../data/skilltrees/ice.js';
import lightning from '../../data/skilltrees/lightning.js';
import nature from '../../data/skilltrees/nature.js';
import wind from '../../data/skilltrees/wind.js';
import power from '../../data/skilltrees/power.js';
import tempo from '../../data/skilltrees/tempo.js';
import crit from '../../data/skilltrees/crit.js';
import range from '../../data/skilltrees/range.js';
import crystal from '../../data/skilltrees/crystal.js';

export const RAW_TREES = { fire, ice, lightning, nature, wind, power, tempo, crit, range, crystal };
export const CENTER = 'center';
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const r4 = (v) => Math.round(v * 1e5) / 1e5;

// Topologien: [Schlüssel, Abstand vom Zentrum, seitlicher Versatz, Nachbarn]
const lane = (id, n, d0, dd, o0, o1, first) => Array.from({ length: n }, (_, i) => [id + (i + 1), d0 + dd * i, o0 + (o1 - o0) * (i / Math.max(1, n - 1)), i ? [id + i] : first]);
const LAYOUTS = {
  general: [['R', 2.2, 0, [CENTER]], ...lane('A', 5, 3.3, 1.05, -.8, -1.7, ['R']), ...lane('B', 5, 3.4, 1.05, 0, 0, ['R']), ...lane('C', 5, 3.3, 1.05, .8, 1.7, ['R']),
    ...lane('D', 3, 7.5, 1.05, -2.3, -2.95, ['A3']), ...lane('E', 3, 7.5, 1.05, 2.3, 2.95, ['C3']), ['M', 8.9, 0, ['A5', 'B5', 'C5']], ['END', 10.3, 0, ['M']]],
  special: [['R', 2.2, 0, [CENTER]], ...lane('A', 5, 3.5, 1.1, -1.05, -2.1, ['R']), ...lane('B', 5, 3.5, 1.1, -.35, -.7, ['R']), ...lane('C', 5, 3.5, 1.1, .35, .7, ['R']), ...lane('D', 5, 3.5, 1.1, 1.05, 2.1, ['R']),
    ...lane('E', 4, 7.7, 1.05, -2.6, -3.4, ['A3']), ...lane('F', 4, 7.7, 1.05, 2.6, 3.4, ['D3']), ['M1', 9.5, -1.1, ['A5', 'B5', 'E4']], ['M2', 9.5, 1.1, ['C5', 'D5', 'F4']], ['END', 11, 0, ['M1', 'M2']]],
  crystal: [['R', 2, 0, [CENTER]], ...lane('A', 3, 3.2, 1.1, -1, -1.4, ['R']), ...lane('B', 3, 3.2, 1.1, 0, 0, ['R']), ...lane('C', 3, 3.2, 1.1, 1, 1.4, ['R']), ['M1', 6.7, 0, ['A3', 'B3', 'C3']], ['END', 8.1, 0, ['M1']]],
};
// Querverbindungen zwischen Pfaden: ergeben mehrere Wege zum selben Knoten.
const CROSS = { general: [['D2', 'A5'], ['E2', 'C5'], ['A3', 'B4'], ['C3', 'B4']], special: [['B3', 'C3'], ['A4', 'B5'], ['D4', 'C5'], ['E2', 'A5'], ['F2', 'D5']], crystal: [['A2', 'B3'], ['C2', 'B3']] };

function branchNodes(treeId, br, index, count, support) {
  const kind = treeId === 'crystal' ? 'crystal' : br.kind || 'special';
  const costs = BALANCE.skillCost[kind], ang = -Math.PI / 2 + (index * 2 * Math.PI) / count;
  const nodes = [];
  for (const [key, d, off, links] of LAYOUTS[kind]) {
    const base = key[0], i = Number(key.slice(1)) - 1;
    let name, fx, cost, tier = 'normal';
    if (key === 'R') { [name, fx] = br.root; cost = costs.root; tier = kind === 'special' ? 'ability' : 'normal'; }
    else if (key === 'END') { [name, fx] = br.END; cost = costs.end; tier = 'end'; }
    else if (base === 'M') { [name, fx] = br[key]; cost = costs.mastery; tier = 'mastery'; }
    else {
      const [n, stat, v0, step, minor, mv] = br[base];
      name = `${n} ${ROMAN[i]}`; fx = { [stat]: v0 + step * i };
      if (minor && (i === 2 || i === 4)) fx[minor] = (fx[minor] || 0) + mv;
      cost = (base === 'E' || base === 'F' || (kind === 'general' && base === 'D') ? costs.twig || costs.lane : costs.lane)[i];
    }
    fx = Object.fromEntries(Object.entries(fx).map(([k, v]) => [k, r4(v)]));
    nodes.push({
      id: `${treeId}.${br.id}.${key}`, tree: treeId, branch: br.id, key, name, fx, cost, tier,
      lane: base === 'M' || key === 'END' || key === 'R' ? null : `${treeId}.${br.id}.${base}`, rank: i,
      links: links.map((l) => (l === CENTER ? CENTER : `${treeId}.${br.id}.${l}`)),
      x: r4(Math.cos(ang) * d - Math.sin(ang) * off), y: r4(Math.sin(ang) * d + Math.cos(ang) * off),
      desc: Object.entries(fx).filter(([k, v]) => !(EFFECTS[k]?.[0] === 'f' && !v)).map(([k, v]) => describe(k, v, support)),
    });
  }
  const byKey = new Map(nodes.map((n) => [n.key, n]));
  for (const [a, b] of CROSS[kind]) byKey.get(b).links.push(byKey.get(a).id);
  return nodes;
}

export function buildTree(id) {
  const raw = RAW_TREES[id], t = TOWERS[id], hues = { fire: 18, ice: 200, lightning: 270, nature: 100, wind: 165, power: 355, tempo: 45, crit: 315, range: 218 };
  const general = id === 'crystal' ? [] : generalBranches({ names: raw.names, focus: raw.focus, support: raw.support, baseDamage: t.damage || 12 });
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

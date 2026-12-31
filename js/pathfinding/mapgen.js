// Deterministische Kartengenerierung. Gleicher Seed und gleiche Vorgaben ergeben immer dieselbe Karte.
import { Rng, hash, clamp } from '../core/util.js';
import { Grid, TILE } from './grid.js';

/** @param {{type:'path'|'free',w:number,h:number,len?:number,spawns?:number,step?:number,style?:string,obst?:number,pads?:number}} spec */
export function generateMap(spec, seed) {
  for (let k = 0; k < 40; k++) {
    const rng = new Rng(hash(seed, 'map', k));
    const m = spec.type === 'free' ? freeMap(spec, rng) : pathMap(spec, rng, k < 30);
    if (!m) continue; landscape(m, rng, spec); if (isValid(m)) return m;
  }
  throw new Error('Karte konnte nicht erzeugt werden: ' + JSON.stringify(spec));
}

export function isValid(m) {
  const g = new Grid(m);
  return m.spawns.length > 0 && m.spawns.every((s) => { const r = g.route(s); return r && r.length >= 8; });
}

function pathMap(spec, rng, strict = true) {
  const { w, h } = spec, step = spec.step || 3;
  const cols = Math.floor((w - 2) / step) + 1, rows = Math.floor((h - 2) / step) + 1;
  const ox = Math.floor((w - 1 - (cols - 1) * step) / 2), oy = Math.floor((h - 1 - (rows - 1) * step) / 2);
  const N = cols * rows, at = (c, r) => r * cols + c;
  const nbs = (n) => { const c = n % cols, r = (n / cols) | 0, o = []; if (r > 0) o.push(n - cols); if (r < rows - 1) o.push(n + cols); if (c > 0) o.push(n - 1); if (c < cols - 1) o.push(n + 1); return o; };
  const edge = (n) => { const c = n % cols, r = (n / cols) | 0; return c === 0 || r === 0 || c === cols - 1 || r === rows - 1; };
  const target = clamp(Math.round((spec.len || 45) / step), 4, Math.floor(N * 0.85));
  let best = null, bestScore = -1, hits = 0;
  const span = (p) => { const c = p.map((n) => n % cols), r = p.map((n) => (n / cols) | 0); return (Math.max(...c) - Math.min(...c) + 1) * (Math.max(...r) - Math.min(...r) + 1) / N; };
  for (let a = 0; a < 80; a++) {
    const side = spec.style === 'side' ? at(0, rng.int(0, rows - 1)) : spec.style === 'corner' ? rng.pick([at(0, 0), at(cols - 1, 0)]) : at(rng.int(0, cols - 1), 0);
    const seen = new Set([side]), p = [side];
    let dir = 0;
    while (p.length < target) {
      const c = p[p.length - 1], free = nbs(c).filter((n) => !seen.has(n));
      if (!free.length) break;
      // Felder mit wenigen Ausgängen bevorzugen: lange, verwinkelte Wege ohne Sackgassen.
      let pickN = null, bs = 1e9;
      for (const n of free) {
        const s = nbs(n).filter((m) => !seen.has(m)).length + rng.next() * 2.4 + (n - c === dir ? -(spec.straight || 0) : 0);
        if (s < bs) { bs = s; pickN = n; }
      }
      dir = pickN - c; seen.add(pickN); p.push(pickN);
    }
    // Unter mehreren passenden Wegen gewinnt der, der die Karte am besten ausfüllt.
    const score = Math.min(p.length, target) + span(p) * 3;
    if (score > bestScore) { bestScore = score; best = p; }
    if (p.length >= target && ++hits >= 10) break;
  }
  if (best.length < 4) return null;
  const cells = new Array(w * h).fill(TILE.FREE);
  const pos = (n) => [ox + (n % cols) * step, oy + ((n / cols) | 0) * step];
  const expand = (nodes) => {
    const out = [];
    for (let i = 0; i < nodes.length; i++) {
      const [x, y] = pos(nodes[i]);
      if (!i) { out.push([x, y]); continue; }
      let [px, py] = pos(nodes[i - 1]);
      while (px !== x || py !== y) { px += Math.sign(x - px); py += Math.sign(y - py); out.push([px, py]); }
    }
    return out;
  };
  const toEdge = (n) => { // Eingang bis an den Kartenrand verlängern
    const c = n % cols, r = (n / cols) | 0; const [x, y] = pos(n); const out = [];
    if (r === 0) for (let i = 0; i < y; i++) out.push([x, i]);
    else if (c === 0) for (let i = 0; i < x; i++) out.push([i, y]);
    else if (c === cols - 1) for (let i = w - 1; i > x; i--) out.push([i, y]);
    else for (let i = h - 1; i > y; i--) out.push([x, i]);
    return out;
  };
  const id = ([x, y]) => y * w + x;
  const main = [...toEdge(best[0]), ...expand(best)].map(id);
  const paths = [main];
  const used = new Set(best);
  for (let s = 1; s < (spec.spawns || 1); s++) {
    const starts = rng.shuffle([...Array(N).keys()].filter((n) => edge(n) && !used.has(n)));
    const joinable = new Set(best.slice(1, Math.max(2, Math.ceil(best.length * 0.6))));
    let found = null;
    for (const st of starts) {
      const prev = new Map([[st, -1]]), q = [st];
      while (q.length && !found) {
        const c = q.shift();
        for (const n of rng.shuffle(nbs(c))) {
          if (prev.has(n)) continue;
          if (joinable.has(n)) { const p = [n]; let k = c; while (k !== -1) { p.unshift(k); k = prev.get(k); } found = p; break; }
          if (!used.has(n)) { prev.set(n, c); q.push(n); }
        }
      }
      if (found && found.length >= 2) break; else found = null;
    }
    if (!found) return null;
    found.slice(0, -1).forEach((n) => used.add(n));
    const joined = [...toEdge(found[0]), ...expand(found)].map(id);
    paths.push([...joined, ...main.slice(main.indexOf(joined[joined.length - 1]) + 1)]);
  }
  // Gabelung: ein zweiter Ast verlässt den Hauptweg und trifft später wieder auf ihn
  if (spec.forks) {
    const alt = findFork(best, nbs, used, rng);
    if (alt) { const j = expand(alt).map(id), a = main.indexOf(j[0]), b = main.indexOf(j[j.length - 1]); paths.push([...main.slice(0, a), ...j, ...main.slice(b + 1)]); }
    else if (strict) return null;
  }
  for (const p of paths) for (const c of p) cells[c] = TILE.PATH;
  const goal = main[main.length - 1], spawns = [...new Set(paths.map((p) => p[0]))];
  if (spawns.length !== (spec.spawns || 1)) return null;
  spawns.forEach((s) => { cells[s] = TILE.SPAWN; }); cells[goal] = TILE.GOAL;
  scatter(cells, w, h, rng, spec.obst ?? 0.12, new Set());
  const m = { type: 'path', w, h, cells, spawns, goal, paths };
  if (spec.pads) m.pads = choosePads(m, spec.pads, rng);
  return m;
}

/** Sucht zwischen zwei Knoten des Hauptwegs einen freien Umweg. Startknoten liegen im mittleren Wegteil. */
function findFork(main, nbs, used, rng) {
  const cand = []; for (let i = 1; i < main.length - 4; i++) for (let j = i + 3; j < Math.min(main.length - 1, i + 12); j++) cand.push([i, j]);
  for (const [i, j] of rng.shuffle(cand)) {
    const prev = new Map([[main[i], -1]]), q = [main[i]];
    while (q.length) {
      const c = q.shift(); if (c === main[j]) break;
      for (const n of nbs(c)) if (!prev.has(n) && (n === main[j] ? c !== main[i] : !used.has(n))) { prev.set(n, c); q.push(n); }
    }
    if (!prev.has(main[j])) continue;
    const p = []; let k = main[j]; while (k !== -1) { p.unshift(k); k = prev.get(k); }
    if (p.length >= 3 && p.length <= j - i + 5) return p;
  }
  return null;
}

/** Größere Landschaftsformen (Abgründe, Gebirge, Ruinen) und erhöhte Bauplätze. */
function landscape(m, rng, spec) {
  const { w, h } = m, g = new Grid(m), n = w * h, at = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? y * w + x : -1);
  const route = new Set(); for (const s of m.spawns) for (const c of g.route(s) || []) route.add(c); if (m.paths) for (const p of m.paths) for (const c of p) route.add(c);
  const dist = (c) => { const x = c % w, y = (c / w) | 0; let d = 99; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const q = at(x + a, y + b); if (q >= 0 && route.has(q)) d = Math.min(d, Math.max(Math.abs(a), Math.abs(b))); } return d; };
  m.feat = {}; const free = (c) => c >= 0 && m.cells[c] === TILE.FREE && !(m.pads || []).includes(c);
  const forms = Math.max(1, Math.round(n / 130)), kinds = rng.shuffle(['abgrund', 'gebirge', 'ruine']);
  for (let i = 0; i < forms; i++) {
    const kind = kinds[i % 3], size = rng.int(3, n > 700 ? 8 : 5); let c = -1; for (let t = 0; t < 30 && c < 0; t++) { const q = rng.int(0, n - 1); if (free(q) && dist(q) >= 2) c = q; }
    if (c < 0) continue; let x = c % w, y = (c / w) | 0; const [dx, dy] = rng.pick([[1, 0], [0, 1], [1, 1], [-1, 1]]);
    for (let s = 0; s < size; s++) { const q = at(x, y); if (free(q) && dist(q) >= (m.type === 'path' ? 2 : 1)) { m.cells[q] = TILE.BLOCK; m.feat[q] = kind; } if (kind === 'gebirge') { x += dx; y += dy; if (rng.chance(0.3)) x++; } else if (rng.chance(0.5)) x += rng.pick([-1, 1]); else y += rng.pick([-1, 1]); }
  }
  // Höhenplätze: wenige, nahe am Weg, meist paarweise. Normale Bauplätze bleiben in der Überzahl.
  const want = spec.high ?? Math.max(3, Math.min(16, Math.round(n * 0.014))), pool = rng.shuffle([...Array(n).keys()].filter((c) => m.cells[c] === TILE.FREE && (!m.pads || m.pads.includes(c)) && dist(c) >= 1 && dist(c) <= 2)), high = [];
  const clear = (c) => m.type === 'path' || ![...m.spawns, m.goal].some((s) => Math.max(Math.abs((s % w) - (c % w)), Math.abs(((s / w) | 0) - ((c / w) | 0))) < 3);
  for (const c of pool) { if (high.length >= want) break; if (high.includes(c) || !clear(c)) continue; high.push(c); const q = rng.pick([c + 1, c + w]); if (high.length < want && pool.includes(q) && clear(q) && !high.includes(q)) high.push(q); }
  m.high = high.sort((a, b) => a - b);
}

function freeMap(spec, rng) {
  const { w, h } = spec, cells = new Array(w * h).fill(TILE.FREE), id = (x, y) => y * w + x;
  const wide = w > h * 1.15, ns = spec.spawns || 1, spawns = [];
  for (let s = 0; s < ns; s++) {
    const f = (s + 0.5) / ns, j = Math.round(clamp(f * (wide ? h : w) + rng.range(-1.5, 1.5), 1, (wide ? h : w) - 2));
    spawns.push(wide ? id(0, j) : id(j, 0));
  }
  if (new Set(spawns).size !== ns) return null;
  const goal = wide ? id(w - 2, rng.int(2, h - 3)) : id(rng.int(2, w - 3), h - 2);
  const block = (x, y) => { if (x >= 0 && y >= 0 && x < w && y < h) cells[id(x, y)] = TILE.BLOCK; };
  const style = spec.style || 'scatter', L = wide ? w : h, B = wide ? h : w, set = (a, b) => (wide ? block(a, b) : block(b, a));
  if (style === 'walls') { // Querriegel mit Lücken
    const n = Math.max(2, Math.floor(L / 7));
    for (let i = 1; i <= n; i++) { const a = Math.round((i * L) / (n + 1)), gap = rng.int(1, B - 3), gw = rng.int(2, 3); for (let b = 0; b < B; b++) if (b < gap || b >= gap + gw) if (rng.next() < 0.8) set(a, b); }
  } else if (style === 'islands') { // Blockinseln
    const n = Math.round((w * h) / 45);
    for (let i = 0; i < n; i++) { const x = rng.int(1, w - 3), y = rng.int(2, h - 4), s = rng.int(1, 2); for (let a = 0; a <= s; a++) for (let b = 0; b <= s; b++) if (rng.next() < 0.85) block(x + a, y + b); }
  } else if (style === 'rings') { // Bögen um die Mitte
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = Math.hypot(x + .5 - cx, y + .5 - cy); if (Math.abs(d - R * 0.8) < 0.5 && rng.next() < 0.62) block(x, y); if (Math.abs(d - R * 0.35) < 0.5 && rng.next() < 0.7) block(x, y); }
  }
  const keep = new Set([...spawns, goal]);
  scatter(cells, w, h, rng, spec.obst ?? 0.08, keep);
  for (const k of keep) { const x = k % w, y = (k / w) | 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (x + a >= 0 && x + a < w && y + b >= 0 && y + b < h) cells[id(x + a, y + b)] = TILE.FREE; }
  spawns.forEach((s) => { cells[s] = TILE.SPAWN; }); cells[goal] = TILE.GOAL;
  const m = { type: 'free', w, h, cells, spawns, goal };
  if (spec.pads) m.pads = choosePads(m, spec.pads, rng);
  return m;
}

function scatter(cells, w, h, rng, share, keep) {
  const n = Math.round(w * h * share);
  for (let i = 0; i < n; i++) { const c = rng.int(0, w * h - 1); if (cells[c] === TILE.FREE && !keep.has(c)) cells[c] = TILE.BLOCK; }
}

/** Begrenzte Bauflächen: bevorzugt nahe am Weg. */
function choosePads(m, count, rng) {
  const g = new Grid(m), near = new Set();
  for (const s of m.spawns) for (const c of g.route(s) || []) {
    const [x, y] = g.xy(c);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (g.inside(x + a, y + b)) near.add(g.idx(x + a, y + b));
  }
  return rng.shuffle([...near].filter((c) => m.cells[c] === TILE.FREE)).slice(0, count).sort((a, b) => a - b);
}

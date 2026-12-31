// Spielfeldraster und Wegfindung (Flussfeld per Breitensuche vom Kristall aus).
export const TILE = { FREE: 0, PATH: 1, BLOCK: 2, SPAWN: 3, GOAL: 4 };
const UNREACHED = 1e9;

export class Grid {
  /** @param {{type:'path'|'free',w:number,h:number,cells:number[],spawns:number[],goal:number,paths?:number[][],pads?:number[]|null}} m */
  constructor(m) {
    this.type = m.type; this.w = m.w; this.h = m.h;
    this.cells = Uint8Array.from(m.cells);
    this.spawns = m.spawns.slice(); this.goal = m.goal;
    this.paths = m.paths || null;
    this.pads = m.pads ? new Set(m.pads) : null;
    this.high = new Set(m.high || []); // erhöhte Bauplätze: bebaubar, für Gegner nicht begehbar
    this.forks = new Map();           // Weggabelungen fester Wege: Feld → mögliche nächste Felder
    this.tower = new Int32Array(this.w * this.h); // Turm-ID je Feld, 0 = frei
    this.next = new Int32Array(this.w * this.h).fill(-1);
    this.dist = new Int32Array(this.w * this.h).fill(UNREACHED);
    this.version = 0;
    this.recompute();
  }
  idx(x, y) { return y * this.w + x; }
  xy(i) { return [i % this.w, (i / this.w) | 0]; }
  inside(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }

  walkable(i) {
    const c = this.cells[i];
    if (this.type === 'path') return c === TILE.PATH || c === TILE.SPAWN || c === TILE.GOAL;
    return c !== TILE.BLOCK && !this.tower[i] && !this.high.has(i);
  }

  isHigh(i) { return this.high.has(i); }
  /** Nächstes Feld eines Gegners. An Gabelungen verteilt `who` (die Gegner-ID) die Gegner gleichmäßig und reproduzierbar. */
  step(c, who = 0) { const f = this.forks.get(c); return f ? f[who % f.length] : this.next[c]; }

  /** Breitensuche ab Kristall; `extra` gilt als zusätzlich blockiert (Platzierungsvorschau). */
  flow(extra = -1) {
    const n = this.w * this.h, dist = new Int32Array(n).fill(UNREACHED), next = new Int32Array(n).fill(-1);
    const q = new Int32Array(n); let a = 0, b = 0;
    q[b++] = this.goal; dist[this.goal] = 0;
    while (a < b) {
      const c = q[a++], x = c % this.w, y = (c / this.w) | 0, d = dist[c] + 1;
      const nb = [y > 0 ? c - this.w : -1, x > 0 ? c - 1 : -1, x < this.w - 1 ? c + 1 : -1, y < this.h - 1 ? c + this.w : -1];
      for (const m of nb) if (m >= 0 && dist[m] === UNREACHED && m !== extra && this.walkable(m)) { dist[m] = d; next[m] = c; q[b++] = m; }
    }
    return { dist, next };
  }

  recompute() {
    this.version++;
    if (this.type === 'free') { const f = this.flow(); this.dist = f.dist; this.next = f.next; return; }
    // Feste Wege: Reihenfolge kommt aus den Wegdaten, nicht aus einer Suche.
    this.next.fill(-1); this.dist.fill(UNREACHED); this.dist[this.goal] = 0; this.forks.clear();
    for (const p of this.paths) {
      for (let i = p.length - 2; i >= 0; i--) {
        const known = this.next[p[i]];
        if (known !== -1) { if (known !== p[i + 1]) { const f = this.forks.get(p[i]) || [known]; if (!f.includes(p[i + 1])) f.push(p[i + 1]); this.forks.set(p[i], f); } continue; }
        this.next[p[i]] = p[i + 1]; this.dist[p[i]] = this.dist[p[i + 1]] + 1;
      }
    }
  }

  reachable(i, dist = this.dist) { return dist[i] < UNREACHED; }

  /** Prüft, ob nach Bebauung von `i` alle Eingänge und alle angegebenen Felder erreichbar bleiben. */
  keepsRoute(i, mustReach = []) {
    if (this.type === 'path') return true;
    const { dist } = this.flow(i);
    return this.spawns.every((s) => dist[s] < UNREACHED) && mustReach.every((c) => dist[c] < UNREACHED);
  }

  buildable(i) {
    if (i < 0 || i >= this.cells.length) return false;
    return this.cells[i] === TILE.FREE && !this.tower[i] && (!this.pads || this.pads.has(i));
  }

  route(spawn, next = this.next) {
    const out = [spawn]; let c = spawn, guard = this.w * this.h + 2;
    while (c !== this.goal && guard-- > 0) { c = next[c]; if (c < 0) return null; out.push(c); }
    return c === this.goal ? out : null;
  }
}

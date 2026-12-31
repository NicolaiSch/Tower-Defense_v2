// Kleine, reine Hilfsfunktionen (ohne DOM), nutzbar in Browser und Node.
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const round = (v, n = 2) => { const f = 10 ** n; return Math.round(v * f) / f; };

/** Stabiler 32-Bit-Hash für Texte und Zahlen (Seeds). */
export function hash(...parts) {
  let h = 2166136261;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return h >>> 0;
}

/** Zufallsgenerator (mulberry32). Der Zustand `s` ist speicherbar. */
export class Rng {
  constructor(seed) { this.s = seed >>> 0; }
  next() {
    this.s = (this.s + 0x6D2B79F5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + this.next() * (b - a); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  chance(p) { return p > 0 && this.next() < p; }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
  weighted(obj) {
    const e = Object.entries(obj); let sum = 0; for (const [, w] of e) sum += w;
    let r = this.next() * sum;
    for (const [k, w] of e) { r -= w; if (r <= 0) return k; }
    return e[e.length - 1][0];
  }
}

const nf = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
const nf1 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
export const fmt = (v) => nf.format(v);
export function short(v) {
  v = Math.round(v);
  if (v >= 1e9) return nf1.format(v / 1e9) + ' Mrd.';
  if (v >= 1e6) return nf1.format(v / 1e6) + ' Mio.';
  if (v >= 1e4) return nf1.format(v / 1e3) + ' Tsd.';
  return nf.format(v);
}
export const pct = (v) => nf1.format(v * 100) + ' %';

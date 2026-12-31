// Prozedurale Musik und Soundeffekte mit der Web Audio API. Keine Audiodateien, keine Stimmen.
const NOTE = (n) => 440 * 2 ** ((n - 69) / 12);
// Jede Welt: Grundton, Tonleiter und Akkordfolge (Stufen)
const MOODS = [
  { r: 45, s: [0, 2, 3, 5, 7, 8, 10], p: [0, 5, 3, 4] }, { r: 43, s: [0, 1, 4, 5, 7, 8, 10], p: [0, 1, 0, 5] }, { r: 47, s: [0, 2, 3, 5, 7, 9, 10], p: [0, 3, 5, 4] }, { r: 44, s: [0, 2, 3, 6, 7, 8, 11], p: [0, 4, 5, 3] }, { r: 48, s: [0, 2, 4, 6, 7, 9, 11], p: [0, 1, 4, 5] },
  { r: 46, s: [0, 2, 3, 5, 7, 9, 10], p: [0, 6, 3, 4] }, { r: 41, s: [0, 2, 3, 5, 7, 8, 10], p: [0, 2, 5, 6] }, { r: 42, s: [0, 1, 3, 5, 6, 8, 10], p: [0, 1, 5, 0] }, { r: 40, s: [0, 1, 4, 5, 7, 8, 11], p: [0, 5, 1, 4] }, { r: 39, s: [0, 2, 3, 6, 7, 8, 11], p: [0, 5, 2, 6] },
];
export class AudioEngine {
  constructor(settings) { this.s = settings; this.ctx = null; this.mode = 'menu'; this.world = 1; this.last = {}; this.step = 0; }
  /** Darf erst nach einer Nutzerinteraktion aufgerufen werden. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return;
    try { this.ctx = new A(); } catch { return; }
    const c = this.ctx; this.master = c.createDynamicsCompressor(); this.master.connect(c.destination);
    this.mus = c.createGain(); this.sfx = c.createGain(); this.mus.connect(this.master); this.sfx.connect(this.master);
    const len = c.sampleRate * 2.2, ir = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6; }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const w = c.createGain(); w.gain.value = .35; this.rev.connect(w); w.connect(this.mus);
    const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; this.noise = nb;
    this.volumes(); this.next = c.currentTime + .1; this.timer = setInterval(() => this.schedule(), 60);
  }
  volumes() { if (!this.ctx) return; const t = this.ctx.currentTime, m = this.s.mute ? 0 : 1; this.mus.gain.setTargetAtTime(this.s.music * .55 * m, t, .08); this.sfx.gain.setTargetAtTime(this.s.sfx * .8 * m, t, .02); }
  setMode(mode, world = this.world) { this.mode = mode; this.world = world; }
  suspend(v) { if (this.ctx) v ? this.ctx.suspend() : this.ctx.resume(); }

  tone(f, t, d, type, g, out = this.mus, o = {}) {
    const c = this.ctx, a = c.createOscillator(), e = c.createGain(); a.type = type; a.frequency.setValueAtTime(f, t); if (o.to) a.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + d); if (o.det) a.detune.value = o.det;
    e.gain.setValueAtTime(.0001, t); e.gain.linearRampToValueAtTime(g, t + (o.att ?? .01)); e.gain.exponentialRampToValueAtTime(.0001, t + d); let n = a;
    if (o.lp) { const f2 = c.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = o.lp; a.connect(f2); n = f2; }
    n.connect(e); e.connect(out); if (o.rev) e.connect(this.rev); a.start(t); a.stop(t + d + .05);
  }
  hiss(t, d, g, f, out = this.sfx, type = 'bandpass', q = 1, to = 0) { const c = this.ctx, n = c.createBufferSource(), b = c.createBiquadFilter(), e = c.createGain(); n.buffer = this.noise; n.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); b.Q.value = q; e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(.0001, t + d); n.connect(b); b.connect(e); e.connect(out); n.start(t, Math.random() * .5); n.stop(t + d + .02); }

  schedule() { // Vorausplanung in Sechzehnteln
    const c = this.ctx; if (!c || c.state !== 'running') return; if (this.next < c.currentTime - .5) this.next = c.currentTime + .05;
    const bpm = { menu: 66, build: 72, wave: 92, boss: 118, end: 60 }[this.mode] || 72;
    while (this.next < c.currentTime + .25) { this.beat(this.step++, this.next); this.next += 15 / bpm; }
  }
  beat(i, t) {
    const M = MOODS[(this.world - 1) % 10], bar = Math.floor(i / 16), k = i % 16, deg = M.p[bar % 4], n = (d, o = 0) => M.r + 12 * (o + Math.floor(d / 7)) + M.s[((d % 7) + 7) % 7], md = this.mode, h = (a) => { const v = Math.sin((bar * 16 + k) * 12.9 + a * 78.2 + this.world) * 43758.5; return v - Math.floor(v); };
    if (k === 0) { for (const d of [0, 2, 4]) for (const de of [-6, 6]) this.tone(NOTE(n(deg + d, 1)), t, md === 'boss' ? 2.4 : 3.6, 'sawtooth', .018, this.mus, { att: .7, lp: md === 'boss' ? 1100 : 650, det: de, rev: 1 }); this.tone(NOTE(n(deg)), t, 3, 'sine', .11, this.mus, { att: .06 }); }
    const den = { menu: .3, build: .34, wave: .5, boss: .62, end: .2 }[md] || .3; // Harfenmotiv, wiederholt sich leicht verändert
    if (k % 2 === 0 && h(bar % 2) < den) this.tone(NOTE(n(deg + [0, 2, 4, 7, 9, 4][Math.floor(h(3) * 6)], 2)), t, 1.3, 'triangle', .05, this.mus, { rev: 1 });
    if (k === 8 && bar % 4 === 3 && md !== 'boss') this.tone(NOTE(n(deg + 4, 3)), t, 2.6, 'sine', .035, this.mus, { rev: 1, att: .02 });
    if (md === 'wave' || md === 'boss') {
      if (k % 8 === 0 || (md === 'boss' && k % 8 === 6)) this.tone(105, t, .24, 'sine', .22, this.mus, { to: 42 });
      if (k % 8 === 4) this.hiss(t, .13, .06, 1700, this.mus); if (md === 'boss' ? k % 2 === 0 : k % 4 === 2) this.hiss(t, .035, .022, 7600, this.mus, 'highpass');
      if (k % (md === 'boss' ? 2 : 4) === 0) this.tone(NOTE(n(deg, 0) + (k % 8 === 6 ? 7 : 0)), t, .2, 'sawtooth', .05, this.mus, { lp: 420 });
      if (md === 'boss' && k % 8 === 0 && bar % 2) this.tone(NOTE(n(deg + (k ? 5 : 1), 1)), t, .5, 'square', .02, this.mus, { lp: 900, rev: 1 });
    }
  }

  /** Soundeffekt; gleiche Geräusche werden zeitlich begrenzt, damit viele Türme nicht übersteuern. */
  play(name, gap = .06) {
    const c = this.ctx; if (!c || c.state !== 'running' || this.s.mute || this.s.sfx <= 0) return; const t = c.currentTime; if (t - (this.last[name] || -9) < gap) return; this.last[name] = t; const S = this.sfx, r = .94 + Math.random() * .12;
    ({
      fire: () => { this.hiss(t, .22, .13, 700 * r, S, 'lowpass', 1, 180); this.tone(170 * r, t, .16, 'sawtooth', .05, S, { to: 70, lp: 700 }); },
      ice: () => { this.tone(1700 * r, t, .13, 'triangle', .06, S, { to: 900 }); this.tone(2600 * r, t + .02, .1, 'sine', .035, S); },
      lightning: () => { this.hiss(t, .1, .14, 3400 * r, S, 'highpass'); this.tone(900 * r, t, .11, 'square', .035, S, { to: 110 }); },
      earth: () => { this.tone(88 * r, t, .2, 'sine', .3, S, { to: 42 }); this.hiss(t, .13, .16, 420, S); },
      bosswarn: () => { this.tone(330, t, .22, 'sawtooth', .07, S, { to: 247 }); this.tone(330, t + .26, .22, 'sawtooth', .07, S, { to: 247 }); },
      phase: () => { this.tone(110, t, .9, 'sawtooth', .14, S, { to: 55 }); this.hiss(t, .7, .14, 700, S); this.tone(440, t + .1, .6, 'triangle', .08, S, { to: 220 }); },
      blast: () => { this.hiss(t, .32, .16, 420, S, 'lowpass', 1, 80); this.tone(95, t, .26, 'sine', .16, S, { to: 38 }); },
      nova: () => { this.tone(280, t, .55, 'triangle', .09, S, { to: 880 }); this.hiss(t, .5, .1, 500, S, 'bandpass', 1, 2800); },
      pulse_kraft: () => this.tone(150, t, .45, 'sawtooth', .06, S, { to: 300, lp: 900, att: .05 }), pulse_tempo: () => [0, 1, 2].forEach((i) => this.tone(1100 + i * 90, t + i * .07, .06, 'triangle', .05, S)), pulse_krit: () => { this.tone(1500, t, .3, 'sine', .05, S, { to: 2200 }); this.tone(1505, t + .1, .3, 'sine', .04, S); }, pulse_reichweite: () => this.tone(720, t, .7, 'sine', .06, S, { to: 690, att: .03 }),
      crit: () => this.tone(1250 * r, t, .1, 'square', .025, S, { to: 1900 }), cc: () => this.tone(2100 * r, t, .14, 'sine', .04, S, { to: 1300 }),
      death: () => { this.tone(300 * r, t, .13, 'triangle', .07, S, { to: 90 }); this.tone(1320, t + .03, .07, 'sine', .03, S); },
      bossdeath: () => { this.hiss(t, 1.3, .25, 500, S, 'lowpass', 1, 50); [0, 4, 7, 12, 16].forEach((n, i) => this.tone(NOTE(57 + n), t + .15 + i * .1, .9, 'triangle', .1, S)); },
      boss: () => { [33, 34, 33].forEach((n, i) => this.tone(NOTE(n), t + i * .42, .75, 'sawtooth', .17, S, { lp: 650, att: .05 })); this.hiss(t, 1.3, .1, 130, S, 'lowpass'); },
      bossability: () => { this.tone(130, t, .5, 'sawtooth', .1, S, { to: 58, lp: 800 }); this.hiss(t, .35, .08, 300, S); },
      crystal: () => { this.tone(880, t, .5, 'sine', .11, S, { to: 220 }); this.tone(1175, t, .4, 'triangle', .07, S, { to: 311 }); },
      build: () => { this.tone(150, t, .12, 'square', .07, S, { lp: 600 }); this.tone(520, t + .07, .18, 'triangle', .08, S); }, upgrade: () => [0, 7].forEach((n, i) => this.tone(NOTE(74 + n), t + i * .06, .2, 'triangle', .07, S)),
      level: () => [0, 4, 7].forEach((n, i) => this.tone(NOTE(69 + n), t + i * .06, .28, 'triangle', .08, S)), evolve: () => [0, 4, 7, 12, 16, 19].forEach((n, i) => this.tone(NOTE(62 + n), t + i * .08, .8, 'triangle', .1, S)), sell: () => [0, 1, 2].forEach((i) => this.tone(1500 + i * 260, t + i * .05, .09, 'sine', .06, S)),
      wave: () => { this.tone(NOTE(45), t, .6, 'sawtooth', .09, S, { lp: 850, att: .04 }); this.tone(NOTE(52), t + .22, .7, 'sawtooth', .09, S, { lp: 850, att: .04 }); }, waveend: () => [0, 5, 9].forEach((n, i) => this.tone(NOTE(67 + n), t + i * .09, .4, 'sine', .08, S)),
      skill: () => { [0, 7, 12, 19, 24].forEach((n, i) => this.tone(NOTE(60 + n), t + i * .055, .7, 'sine', .07, S)); this.hiss(t, .4, .04, 4200, S, 'highpass'); }, skillbig: () => { [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => this.tone(NOTE(55 + n), t + i * .08, 1.3, 'triangle', .09, S)); this.hiss(t, .9, .08, 900, S, 'bandpass', 1, 5200); },
      click: () => this.tone(620, t, .045, 'sine', .05, S), error: () => this.tone(180, t, .16, 'square', .05, S, { to: 130, lp: 700 }), won: () => [0, 4, 7, 12, 7, 12, 16].forEach((n, i) => this.tone(NOTE(60 + n), t + i * .13, .9, 'triangle', .11, S)), lost: () => [0, -2, -5, -9].forEach((n, i) => this.tone(NOTE(57 + n), t + i * .26, 1, 'triangle', .11, S)),
    })[name]?.();
  }
  events(list) { for (const e of list) { if (e.t === 'shot') { this.play(e.type, .07); } else if (e.t === 'dmg') { if (e.crit) this.play('crit', .12); } else if (e.t === 'blast') { if (e.big) this.play('blast', .15); } else if (e.t === 'level') this.play(e.evo ? 'evolve' : 'level'); else if (e.t === 'pulse') this.play('pulse_' + e.spec, .4); else if (e.t === 'wave') this.play(e.boss ? 'boss' : 'wave'); else if (['nova', 'cc', 'death', 'bossdeath', 'bossability', 'bosswarn', 'phase', 'crystal', 'build', 'upgrade', 'sell', 'waveend', 'won', 'lost'].includes(e.t)) this.play(e.t, e.t === 'cc' ? .15 : .08); } }
}

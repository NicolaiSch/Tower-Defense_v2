// Spielschleife: feste Simulationsschritte, davon getrennte Darstellung.
/** Wandelt echte Zeit in feste Schritte um. Reine Logik, daher testbar. */
export class Stepper {
  constructor(step, maxSteps = 12) { this.step = step; this.maxSteps = maxSteps; this.acc = 0; }
  /** @returns {number} Anzahl der ausgeführten Schritte */
  advance(realDt, speed, paused, fn) {
    if (paused) return 0;
    this.acc += Math.min(realDt, 0.25) * speed;
    let n = 0;
    while (this.acc >= this.step - 1e-9 && n < this.maxSteps) { fn(); this.acc -= this.step; n++; }
    if (n >= this.maxSteps) this.acc = Math.min(this.acc, this.step); // schwache Geräte: Spiel wird langsamer, nie ungenau
    return n;
  }
  get alpha() { return Math.max(0, Math.min(1, this.acc / this.step)); }
}

export class Loop {
  constructor(cb) { this.cb = cb; this.running = false; this.last = 0; this.frame = this.frame.bind(this); }
  start() { if (this.running) return; this.running = true; this.last = performance.now(); this.id = requestAnimationFrame(this.frame); }
  stop() { this.running = false; cancelAnimationFrame(this.id); }
  frame(now) {
    if (!this.running) return;
    const dt = Math.max(0, (now - this.last) / 1000); this.last = now;
    this.cb(dt, now / 1000);
    this.id = requestAnimationFrame(this.frame);
  }
}

// Einstiegspunkt: Bildschirmverwaltung, Profil, Audio und Partieabrechnung.
import { Store, DEFAULT_SETTINGS } from './storage/storage.js';
import { AudioEngine } from './audio/audio.js';
import { settleRun } from './gameplay/rewards.js';
import { Simulation } from './gameplay/simulation.js';
import { LEVEL_BY_ID } from '../data/levels.js';
import { RULES } from '../data/modes.js';
import { h, toast, confirmDialog, dialog } from './ui/dom.js';
import { skillScreen } from './ui/skillview.js';
import { gameScreen } from './ui/game.js';
import { VERSION } from '../data/version.js';
import * as S from './ui/screens.js';

let backend = null; try { backend = globalThis.localStorage; } catch { /* Speicher gesperrt */ }
const SCREENS = { profiles: S.profileScreen, home: S.homeScreen, map: S.mapScreen, world: S.worldScreen, endless: S.endlessScreen, random: S.randomScreen, challenges: S.challengeScreen, tasks: S.taskScreen, bestiary: S.bestiaryScreen, result: S.resultScreen, skills: (app, a) => skillScreen(app, a?.t || app.lastTree || 'fire'), game: (app, a) => gameScreen(app, a.cfg, a.saved) };
const PARENT = { map: 'home', world: 'map', endless: 'home', random: 'home', challenges: 'home', tasks: 'home', bestiary: 'home', skills: 'home', result: 'home' };

class App {
  constructor() { this.store = new Store(backend); this.profile = null; this.guest = { ...DEFAULT_SETTINGS }; this.audio = new AudioEngine(this.settings); this.cur = null; this.stack = []; this.root = document.getElementById('app'); }
  get settings() { return this.profile?.settings || this.guest; }
  get motion() { const m = this.settings.motion; return m === 'voll' || (m === 'auto' && !matchMedia('(prefers-reduced-motion: reduce)').matches); }
  setProfile(p) { this.profile = p; this.audio.s = p.settings; this.applySettings(); }
  applySettings() { const s = this.settings, d = document.documentElement; d.style.setProperty('--fs', s.font); d.style.setProperty('--bs', s.buttons); d.classList.toggle('still', !this.motion); d.classList.toggle('cb', s.colorblind); this.audio.volumes(); }
  save() { return this.profile ? this.store.saveProfile(this.profile) : false; }

  go(name, args = {}, replace = false) {
    const old = this.cur; if (old && !replace && old.name !== name && !['game', 'result'].includes(old.name)) this.stack.push({ name: old.name, args: old.args });
    old?.view.destroy?.(); if (old?.name === 'game') document.getElementById('toast')?.remove(); this.root.replaceChildren(); const view = SCREENS[name](this, args); this.cur = { name, args, view }; this.root.append(view.el); if (!this.motion) view.el.style.animation = 'none';
    if (name !== 'game') { this.audio.setMode(name === 'result' ? 'end' : 'menu', name === 'world' ? args.w : name === 'result' ? args.cfg.world : 1); view.el.querySelector('h1')?.setAttribute('tabindex', '-1'); }
    if (name !== 'game') history.replaceState({ s: name }, '');
  }
  back() { this.audio.play('click'); const p = this.stack.pop(); if (p) this.go(p.name, p.args, true); else this.go(PARENT[this.cur?.name] || 'home', {}, true); }
  home() {
    this.stack = []; this.go('home', {}, true); const p = this.profile; if (!p) return;
    const hint = () => { if (p.seenVersion === VERSION) return; const fresh = !p.seenVersion && !p.stats.games && !p.spSpent; p.seenVersion = VERSION; this.save(); if (!fresh) S.updateHint(); };
    if (p.notice) { const n = p.notice; p.notice = null; this.save(); S.migrationDialog(n, hint); } else hint();
  }

  /** Startet eine Partie; eine noch laufende im selben Modus wird vorher abgerechnet. */
  start(cfg) {
    const old = this.store.loadRun(this.profile.id, cfg.mode, this.profile); const run = () => this.withStory(cfg, () => this.play(cfg));
    if (!old) return run();
    confirmDialog('Laufende Partie ersetzen?', `In diesem Modus läuft noch „${old.cfg.name}“ (Welle ${old.state.wave}). Sie wird beendet und mit ihren bisherigen Skillpunkten abgerechnet.`, 'Neue Partie starten', () => { const s = new Simulation(old.cfg, this.profile.skills, old.state); s.s.phase = 'lost'; const r = settleRun(this.profile, old.cfg, s.s, []); this.store.deleteRun(this.profile.id, cfg.mode); this.save(); if (r?.sp) toast(`+${r.sp} Skillpunkte für die beendete Partie`); run(); });
  }
  withStory(cfg, then) { const l = cfg.levelId && LEVEL_BY_ID.get(cfg.levelId), k = l && !l.bonus && l.index === 1 ? `${l.world}a` : null; if (k && !this.profile.story.includes(k)) { this.profile.story.push(k); this.save(); this.story([[l.world, 0]], then); } else then(); }
  play(cfg, saved = null) { this.stack = []; this.go('game', { cfg, saved }, true); }
  endRun(cfg, sim, quit) {
    if (this.cur?.name !== 'game') return; const r = settleRun(this.profile, cfg, sim.s, sim.objectives()); this.store.deleteRun(this.profile.id, cfg.mode); if (!this.save()) toast('Fortschritt konnte nicht gespeichert werden. Der Browserspeicher ist voll oder gesperrt.', 'bad'); if (!r) { this.home(); return; }
    const l = cfg.levelId && LEVEL_BY_ID.get(cfg.levelId), show = () => this.go('result', { cfg, sim, r, quit }, true), k = l && l.boss && !l.bonus && r.won ? `${l.world}b` : null;
    if (cfg.mode === 'campaign' && l) this.stack = [{ name: 'home', args: {} }, { name: 'map', args: {} }]; if (k && !this.profile.story.includes(k)) { this.profile.story.push(k); this.save(); this.story([[l.world, 1]], show); } else show();
  }
  story(parts, then) { S.storyOverlay(this, parts, then); }
  levelDialog(l) { S.levelDialog(this, l); }
  settingsDialog(after) { S.settingsDialog(this, after); }
  help() { S.helpDialog(); }
  ruleText(cfg) { return (cfg.ruleIds || []).map((r) => RULES[r].name + ' (' + RULES[r].text + ')').join(' '); }
  exportProfile(p) { const u = URL.createObjectURL(new Blob([this.store.exportProfile(p)], { type: 'application/json' })), a = h('a', { href: u, download: `elemental-defense-${p.name.replace(/[^\p{L}\p{N}]+/gu, '-')}.json` }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); toast('Sicherung wird heruntergeladen'); }
}

const app = new App(); globalThis.elementalDefense = app;
const unlock = () => app.audio.unlock(); addEventListener('pointerdown', unlock, { passive: true }); addEventListener('keydown', unlock);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]') && !['game', 'home', 'profiles'].includes(app.cur?.name) && !document.querySelector('.story')) app.back(); });
addEventListener('error', (e) => { if (!app.crashed) { app.crashed = true; dialog({ title: 'Unerwarteter Fehler', body: h('p', {}, `${e.message}. Der letzte Spielstand ist gespeichert. Lade die Seite neu, um fortzufahren.`), actions: [{ label: 'Neu laden', cls: 'btn primary', run: () => location.reload() }] }); } });
{ const last = app.store.index().last, p = last && app.store.loadProfile(last); app.applySettings(); if (p) { app.setProfile(p); app.home(); } else app.go('profiles', {}, true); }
document.getElementById('boot')?.remove();
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  // Bereits geladene Dateien nachträglich zwischenspeichern, damit schon der zweite Start ohne Netz funktioniert.
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then(async () => { const c = await caches.open('elemental-defense-v3.0.0'); await Promise.all([...new Set(performance.getEntriesByType('resource').map((r) => r.name).filter((u) => u.startsWith(new URL('./', location.href).href)))].map((u) => c.add(u).catch(() => {}))); }).catch(() => {});
}

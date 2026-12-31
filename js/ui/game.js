// Spielbildschirm: verbindet Simulation, Darstellung, Eingaben und Bedienleisten.
import { Simulation } from '../gameplay/simulation.js';
import { Renderer } from '../rendering/renderer.js';
import { Loop, Stepper } from '../core/loop.js';
import { BALANCE as B, DIFFICULTIES } from '../../data/balance.js';
import { TOWERS, PRIORITIES } from '../../data/towers.js';
import { ENEMIES, TRAITS, BOSS_ABILITIES } from '../../data/enemies.js';
import { WEATHER } from '../../data/modes.js';
import { objectiveText } from '../../data/objectives.js';
import { attackSpeed } from '../gameplay/combat.js';
import { recomputeStats } from '../towers/stats.js';
import { preload, svgUrl } from '../rendering/sprites.js';
import { towerIcon, towerSvg } from '../rendering/art-towers.js';
import { enemySvg } from '../rendering/art-enemies.js';
import { h, btn, icon, dialog, confirmDialog, toast } from './dom.js';
import { fmt, short, pct } from '../core/util.js';

const n1 = (v) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 }).format(v), n2 = (v) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 }).format(v);
export function gameScreen(app, cfg, saved = null) {
  const st = app.settings, sim = new Simulation(cfg, app.profile.skills, saved?.state), cv = h('canvas.g-canvas', { tabIndex: 0, role: 'application', 'aria-label': 'Spielfeld. Pfeiltasten bewegen die Auswahl, 1 bis 9 wählt einen Turm, Eingabe baut, Leertaste pausiert.' });
  const ren = new Renderer(cv, st), stepper = new Stepper(B.tick); let speed = saved?.view?.speed || 1, paused = !!saved, modal = 0, picked = null, ghost = null, selected = 0, cursor = -1, finished = false, tick = 0, lastSave = performance.now(), panelKey = '', sellArm = 0;
  const txt = {}, T = (k, cls) => (txt[k] = h('span', { class: cls || '' }));

  /* ---------- Oberfläche ---------- */
  const hpBar = h('i'), shBar = h('i'), waveBtn = btn('', () => { if (sim.s.phase !== 'break') return; const g = sim.startWave(true); if (g) toast(`+${g} Gold für den frühen Start`); stepOnce(); }, { cls: 'btn wavebtn', icon: 'next', aria: 'Nächste Welle sofort starten' });
  const speedBtn = btn('1×', () => setSpeed(speed % 3 + 1), { cls: 'iconbtn txt', aria: 'Spielgeschwindigkeit ändern' }), pauseBtn = btn(null, () => setPaused(!paused), { cls: 'iconbtn', icon: 'pause', aria: 'Pause' });
  const top = h('header.g-top', {}, h('div.g-stats', {}, h('div.pill.gold', { title: 'Gold und erwartete Zinsen nach dieser Welle' }, icon('gold'), T('gold'), T('zins', 'sub')), h('div.pill.hp', { title: 'Kristall' }, icon('heart'), h('div.bar', {}, hpBar, shBar), T('hp')), h('button.pill.wave', { type: 'button', title: 'Wellenvorschau', onclick: () => wavePreview() }, icon('wave'), T('wave'), T('phase', 'sub'))), h('div.g-ctrl', {}, waveBtn, speedBtn, pauseBtn, btn(null, () => menu(), { cls: 'iconbtn', icon: 'menu', aria: 'Partiemenü' })));
  const bar = h('div.g-bar', { role: 'toolbar', 'aria-label': 'Türme bauen' }), panel = h('section.g-panel', { 'aria-label': 'Turmdetails' }), build = h('div.g-build', { role: 'group', 'aria-label': 'Bauen bestätigen' }), weather = h('div.g-weather'), pauseVeil = h('button.g-veil', { type: 'button', onclick: () => setPaused(false) }, icon('play'), h('b', {}, 'Pausiert'), h('span', {}, 'Tippen zum Fortsetzen'));
  const cards = sim.allowed.map((id, i) => { const t = TOWERS[id], c = h('button.tcard', { type: 'button', 'data-t': id, title: `${t.name}: ${t.text}`, 'aria-label': `${t.name}, ${t.cost} Gold, Taste ${i + 1}` }, h('img', { src: svgUrl(towerIcon(id)), alt: '', draggable: false }), h('b', {}, t.name.replace('turm', '').replace('weiten', 'weite')), h('span.cost', {}, icon('gold'), t.cost), st.colorblind && h('i.sym', {}, t.symbol)); dragCard(c, id); bar.append(c); return c; });
  const root = h('div.screen.game', {}, cv, top, weather, bar, panel, build, pauseVeil);

  function setSpeed(v) { speed = v; speedBtn.lastChild.textContent = v + '×'; app.audio.play('click'); }
  function setPaused(v) { paused = v; pauseVeil.classList.toggle('on', v); pauseBtn.replaceChildren(icon(v ? 'play' : 'pause')); pauseBtn.setAttribute('aria-label', v ? 'Fortsetzen' : 'Pause'); if (v) save(); }
  const stepOnce = () => { hud(true); };

  /* ---------- Bauen ---------- */
  function pick(id) { picked = picked === id ? null : id; selected = 0; app.audio.play('click'); if (!picked) ghost = null; else if (ghost) ghost.type = id; if (picked && cursor >= 0 && sim.grid.buildable(cursor)) ghost = { type: picked, cell: cursor }; update(); if (picked && !ghost) toast('Tippe auf ein freies Feld oder ziehe den Turm dorthin'); }
  function ghostAt(cell) { if (!picked || cell < 0) return; ghost = { type: picked, cell }; cursor = cell; update(); }
  function evalGhost() {
    if (!ghost) { ren.view.ghost = null; ren.view.routes = null; return; } const r = sim.canPlace(ghost.type, ghost.cell); ghost.ok = r.ok; ghost.why = r.why; ghost.onlyGold = r.gold;
    const d = TOWERS[ghost.type]; ghost.range = d.support ? d.radius + sim.skill(ghost.type).auraRadius : d.range * (1 + sim.skill(ghost.type).range); ren.view.ghost = ghost;
    ren.view.routes = sim.grid.type === 'free' && (r.ok || r.gold) ? sim.routes(ghost.cell) : null;
  }
  function doBuild() { if (!ghost) return; const r = sim.place(ghost.type, ghost.cell); if (!r.ok) { toast(r.why, 'bad'); app.audio.play('error'); evalGhost(); drawBuild(); return; } ghost = null; cursor = -1; if (sim.s.gold < TOWERS[picked].cost) picked = null; flush(); update(); }
  function cancel() { if (ghost) ghost = null; else if (picked) picked = null; else selected = 0; cursor = -1; update(); }
  function drawBuild() {
    build.replaceChildren(); build.classList.toggle('on', !!ghost); if (!ghost) return; const d = TOWERS[ghost.type];
    build.append(h('div', {}, h('b', {}, d.name), h('small', { class: ghost.ok ? '' : 'warn' }, ghost.ok ? (d.support ? `${d.attack} · Radius ${n1(ghost.range)}` : `${d.attack} · Reichweite ${n1(ghost.range)}`) : ghost.why)), btn('Abbrechen', cancel, { cls: 'btn ghost' }), btn(`Bauen · ${d.cost}`, doBuild, { cls: 'btn primary', icon: 'gold', disabled: !ghost.ok }));
  }
  function dragCard(c, id) {
    let sx, sy, drag = false, pid = null;
    c.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; drag = false; pid = e.pointerId; });
    c.addEventListener('pointermove', (e) => { if (pid !== e.pointerId) return; const dx = e.clientX - sx, dy = e.clientY - sy, side = root.classList.contains('side'); if (!drag && (side ? dx > 14 && dx > Math.abs(dy) : dy < -14 && -dy > Math.abs(dx) * .8)) { drag = true; c.setPointerCapture(pid); picked = id; selected = 0; update(); } if (drag) { const r = cv.getBoundingClientRect(), cell = ren.cellAt(e.clientX - r.left, e.clientY - r.top - (e.pointerType === 'touch' ? 46 : 0)); if (cell >= 0) { if (!ghost || ghost.cell !== cell || ghost.type !== id) ghostAt(cell); } else if (ghost) { ghost = null; update(); } } });
    const end = (e) => { if (pid !== e.pointerId) return; pid = null; if (drag) { c.dataset.drag = 1; setTimeout(() => delete c.dataset.drag, 60); if (e.type === 'pointerup' && ghost && !st.confirmBuild) doBuild(); } };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end); c.addEventListener('click', () => { if (!c.dataset.drag) pick(id); });
  }

  /* ---------- Turmdetails ---------- */
  function peek(t, fn) { const lv = t.lv, up = { ...t.up }; fn(t); recomputeStats(sim); const r = stats(t); t.lv = lv; t.up = up; recomputeStats(sim); return r; }
  function stats(t) { const r = sim.rt.get(t.id); return r.support ? { power: r.power, radius: r.radius, elements: r.elements } : { dmg: r.dmg, speed: attackSpeed(sim, { ...t, kh: 0, ch: 0, fh: 0, oh: 0, dz: 0, tb: 0 }, r), range: r.range, crit: Math.min(B.caps.critChance, r.crit), cm: r.critMul, auras: r.auras }; }
  function drawPanel() {
    const t = selected && sim.towerById(selected); panel.classList.toggle('on', !!t && !ghost); if (!t) { panelKey = ''; panel.replaceChildren(); return; }
    const lp = sim.levelPrice(t), ups = sim.upgradeStats(t), key = [t.id, t.lv, ups.map((u) => t.up[u]), t.prio, lp <= sim.s.gold, ups.map((u) => { const c = sim.upgradePrice(t, u); return c != null && c <= sim.s.gold; }), sellArm, sim.over, sim.rt.get(t.id).auras, lp].join('|');
    if (key === panelKey) { txt.kills.textContent = `${fmt(t.kills)} besiegt · ${short(t.dmg)} Schaden`; return; } panelKey = key; const focus = document.activeElement?.dataset?.k;
    const d = TOWERS[t.type], s = stats(t), sup = !!d.support, nx = lp != null ? peek(t, (x) => { x.lv++; }) : null, evo = t.lv + 1 === B.tower.evolveLevel, evolved = t.lv >= B.tower.evolveLevel;
    const row = (l, a, b) => [h('dt', {}, l), h('dd', {}, a, b && b !== a && h('em', {}, '→ ' + b))];
    const NAMES = sup ? { damage: 'Aurastärke', range: 'Auraradius' } : { damage: 'Schaden', speed: 'Tempo', range: 'Reichweite' }, GAIN = sup ? { damage: B.tower.auraUp, range: B.tower.auraRadiusUp } : B.tower.up;
    const kb = (b, k) => { b.dataset.k = k; return b; };
    panel.replaceChildren(h('header', {}, h('img', { src: svgUrl(towerSvg(t.type, t.lv)), alt: '' }), h('div', {}, h('h2', {}, evolved ? d.evolved : d.name), h('small', {}, `Stufe ${t.lv} von ${B.tower.maxLevel}`), T('kills', 'sub')), btn(null, () => { selected = 0; update(); }, { cls: 'iconbtn', icon: 'close', aria: 'Schließen' })),
      h('dl.stats', {}, sup ? [row(d.attack, '+' + pct(s.power), nx && '+' + pct(nx.power)), row('Radius', n2(s.radius), nx && n2(nx.radius)), s.elements != null && row('Elementarten in der Aura', String(s.elements))] : [row('Schaden', n1(s.dmg), nx && n1(nx.dmg)), row('Angriffe/s', n2(s.speed), nx && n2(nx.speed)), row('Reichweite', n2(s.range), nx && n2(nx.range)), row('Krit', `${pct(s.crit)} · ×${n2(s.cm)}`), s.auras > 0 && row('Auren', String(s.auras))]),
      kb(btn(lp == null ? 'Höchststufe erreicht' : `${evo ? `Zu ${d.evolved} entwickeln` : `Stufe ${t.lv + 1}`} · ${lp} Gold`, () => act(sim.levelUp(t.id)), { cls: 'btn primary wide' + (evo ? ' evo' : ''), icon: 'plus', disabled: lp == null || lp > sim.s.gold }), 'lv'),
      h('div.ups', {}, ups.map((u) => { const c = sim.upgradePrice(t, u); return kb(h('button.up', { type: 'button', disabled: c == null || c > sim.s.gold, onclick: () => act(sim.upgrade(t.id, u)), title: `+${pct(GAIN[u])} je Rang, höchstens so viele Ränge wie Turmstufen` }, h('b', {}, NAMES[u]), h('span', {}, `Rang ${t.up[u]}/${t.lv}`), h('span.cost', {}, c == null ? 'Turmstufe erhöhen' : [icon('gold'), c])), u); })),
      !sup && h('div.prio', { role: 'group', 'aria-label': 'Zielpriorität' }, PRIORITIES.map((p) => kb(h('button', { type: 'button', 'aria-pressed': String(t.prio === p.id), title: p.text, onclick: () => { sim.setPriority(t.id, p.id); app.audio.play('click'); update(); } }, p.name), 'p' + p.id))),
      sim.R.noSell ? h('p.hint', {}, 'In dieser Prüfung ist jeder Bau endgültig.') : kb(btn(sellArm === t.id ? `Wirklich für ${sim.sellValue(t)} Gold verkaufen?` : `Verkaufen: ${sim.sellValue(t)} Gold (75 % von ${t.inv})`, () => { if (sellArm !== t.id) { sellArm = t.id; update(); setTimeout(() => { if (sellArm === t.id) { sellArm = 0; update(); } }, 3000); return; } sellArm = 0; selected = 0; sim.sell(t.id); flush(); update(); }, { cls: 'btn wide ' + (sellArm === t.id ? 'danger' : 'ghost') }), 'sell'));
    txt.kills.textContent = `${fmt(t.kills)} besiegt · ${short(t.dmg)} Schaden`; if (focus) panel.querySelector(`[data-k="${focus}"]`)?.focus({ preventScroll: true });
  }
  function act(r) { if (!r.ok) { toast(r.why, 'bad'); app.audio.play('error'); } flush(); update(); }

  function update() {
    evalGhost(); drawBuild(); drawPanel(); ren.view.selected = selected; ren.view.placing = !!picked; ren.view.cell = cursor; for (const c of cards) c.setAttribute('aria-pressed', String(c.dataset.t === picked)); insets(); hud(true);
  }
  function insets() { const W = root.clientWidth, H = root.clientHeight; root.classList.toggle('side', H < 520 && W > H); const side = root.classList.contains('side'); const o = { top: top.offsetHeight, bottom: side ? 0 : bar.offsetHeight, left: side ? bar.offsetWidth : 0, right: 0 }; if (JSON.stringify(o) !== JSON.stringify(ren.insets)) { ren.insets = o; if (ren.sim) ren.clampCam(); } }
  const set = (k, v) => { if (txt[k].textContent !== v) txt[k].textContent = v; };
  function hud(force) {
    const s = sim.s; if (!force && tick++ % 6) return; set('gold', fmt(Math.floor(s.gold))); set('zins', sim.R.noInterest ? 'ohne Zinsen' : `+${sim.interest()} Zinsen`); set('hp', `${Math.ceil(s.hp)}${s.shield >= 1 ? ` +${Math.round(s.shield)}` : ''}`); hpBar.style.width = 100 * s.hp / s.maxHp + '%'; shBar.style.width = (s.maxShield ? 100 * Math.min(1, s.shield / s.maxShield) : 0) + '%';
    set('wave', cfg.waves ? `${s.wave}/${cfg.waves}` : String(s.wave)); set('phase', s.phase === 'break' ? `Start in ${Math.ceil(s.countdown)} s` : `${s.enemies.length + s.queue.reduce((a, q) => a + q.n, 0)} Gegner`);
    const br = s.phase === 'break'; waveBtn.disabled = !br; const lab = br ? (s.wave ? `Start +${Math.floor(s.countdown * B.gold.early)}` : 'Start') : 'Läuft'; if (waveBtn.lastChild.textContent !== lab) waveBtn.lastChild.textContent = lab;
    for (const c of cards) c.classList.toggle('poor', s.gold < TOWERS[c.dataset.t].cost);
    if (cfg.weather) { const w = WEATHER[s.weather]; if (weather.dataset.w !== s.weather) { weather.dataset.w = s.weather; weather.replaceChildren(h('b', {}, `${w.symbol} ${w.name}`), h('span', {}, w.text)); } }
    if (ghost && !force) { const ok = ghost.ok; evalGhost(); if (ok !== ghost.ok) drawBuild(); } if (selected && !force) drawPanel();
  }

  /* ---------- Dialoge ---------- */
  function hold(o) { modal++; const oc = o.onclose; return dialog({ ...o, onclose() { modal--; oc?.(); } }); }
  function wavePreview() {
    const n = sim.s.phase === 'break' ? sim.s.wave + 1 : sim.s.wave, list = [n, n + 1].filter((w) => w > 0 && (!cfg.waves || w <= cfg.waves));
    hold({ title: 'Wellenvorschau', body: list.map((w) => { const p = sim.wavePlan(w); return h('section.wp', {}, h('h3', {}, `Welle ${w}${p.boss ? ' · Boss' : ''}`), p.groups.map((g) => h('div.wp-row', {}, h('img', { src: svgUrl(enemySvg(g.k, g.w)), alt: '' }), h('div', {}, h('b', {}, `${g.n}× ${g.name}`), h('small', {}, `${ENEMIES[g.k].cat} · ${short(g.hp)} Leben${ENEMIES[g.k].armor ? ' · gepanzert' : ''}`), [...(ENEMIES[g.k].traits || []), ...g.tr].map((t) => h('small.trait', {}, `${TRAITS[t].symbol} ${TRAITS[t].name}: ${TRAITS[t].text}${t === 'resistenz' && TOWERS[g.res] ? ` (${TOWERS[g.res].name.replace('turm', '')})` : ''}`)), (g.abil || []).map((a) => h('small.trait.boss', {}, `${BOSS_ABILITIES[a].name}: ${BOSS_ABILITIES[a].text}`)))))); }), actions: [{ label: 'Schließen', cls: 'btn primary' }] });
  }
  function menu() {
    const obj = cfg.tasks?.length > 1 ? h('ul.obj', {}, cfg.tasks.map((o, i) => h('li', {}, icon('star', 'on'), `${i + 1}. ${objectiveText(o)}`))) : null, rules = (cfg.ruleIds || []).length ? h('p', {}, 'Sonderregeln: ' + app.ruleText(cfg)) : null;
    hold({ title: cfg.name, body: h('div.stack', {}, h('p', {}, `${DIFFICULTIES[cfg.difficulty].name} · Welle ${sim.s.wave}${cfg.waves ? ` von ${cfg.waves}` : ''}`), obj, rules, h('div.menu-list', {}, btn('Partie speichern', () => { if (save()) toast('Partie gespeichert'); else toast('Speichern nicht möglich. Der Browserspeicher ist voll oder gesperrt.', 'bad'); }, { icon: 'save' }), btn('Einstellungen', () => { app.settingsDialog(() => { ren.applyQuality(); ren.resize(); }); }, { icon: 'gear' }), btn('Spielhilfe', () => app.help(), { icon: 'help' }), btn('Speichern und zum Hauptmenü', () => { save(); closeAll(); app.home(); }, { icon: 'back' }), btn('Partie beenden und abrechnen', () => confirmDialog('Partie beenden?', 'Du erhältst die Skillpunkte für bereits abgewehrte Wellen und besiegte Bosse. Die Partie kann danach nicht fortgesetzt werden.', 'Beenden und abrechnen', () => { closeAll(); sim.s.phase = 'lost'; finish(true); }, 'btn danger'), { cls: 'btn danger', icon: 'close' }))), actions: [{ label: 'Weiterspielen', cls: 'btn primary', icon: 'play' }] });
  }
  const closeAll = () => document.querySelectorAll('dialog[open]').forEach((d) => { d.close(); d.remove(); });
  function save() { if (finished || sim.over) return false; lastSave = performance.now(); return app.store.saveRun(app.profile.id, sim, { speed }); }
  function finish(quit = false) { if (finished) return; finished = true; loop.stop(); app.audio.setMode('end'); setTimeout(() => app.endRun(cfg, sim, quit), quit ? 0 : 1100); }

  /* ---------- Schleife ---------- */
  function flush() { const e = sim.drain(); if (!e.length) return; ren.events(e); app.audio.events(e); for (const x of e) { if (x.t === 'waveend') { toast(`Welle ${x.n} geschafft: +${x.gold} Gold, +${x.zins} Zinsen`); save(); app.audio.setMode('build', cfg.world); } else if (x.t === 'wave') { app.audio.setMode(x.boss ? 'boss' : 'wave', cfg.world); if (x.boss) toast('Ein Boss erscheint!', 'boss'); } else if (x.t === 'weather') toast(`Wetter: ${WEATHER[x.w].name}. ${WEATHER[x.w].text}`); else if (x.t === 'won' || x.t === 'lost') finish(); } }
  const loop = new Loop((dt) => { stepper.advance(dt, speed, paused || modal > 0 || finished, () => sim.step()); flush(); ren.frame(paused || modal ? 1 : stepper.alpha, dt); hud(); if (!paused && !modal && performance.now() - lastSave > st.autosave * 1000) save(); });

  /* ---------- Eingabe auf dem Spielfeld ---------- */
  const ptr = new Map(); let moved = 0, pinch = 0;
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.offsetX, e.offsetY]); moved = ptr.size > 1 ? 99 : 0; pinch = 0; });
  cv.addEventListener('pointermove', (e) => {
    const o = ptr.get(e.pointerId); if (!o) { if (picked && e.pointerType === 'mouse') { const c = ren.cellAt(e.offsetX, e.offsetY); if (c >= 0 && (!ghost || ghost.cell !== c) && !build.dataset.lock) ghostAt(c); } return; }
    const dx = e.offsetX - o[0], dy = e.offsetY - o[1]; ptr.set(e.pointerId, [e.offsetX, e.offsetY]); moved += Math.abs(dx) + Math.abs(dy);
    if (ptr.size === 1) { if (moved > 8) ren.pan(dx, dy); } else { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) ren.zoomAt(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; }
  });
  const up = (e) => { if (!ptr.delete(e.pointerId)) return; pinch = 0; if (e.type === 'pointerup' && moved <= 9 && !ptr.size) tap(e); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); ren.zoomAt(Math.exp(-e.deltaY * .0014), e.offsetX, e.offsetY); }, { passive: false }); cv.addEventListener('contextmenu', (e) => { e.preventDefault(); cancel(); });
  function towerNear(cell, e) { if (cell >= 0 && sim.grid.tower[cell]) return sim.grid.tower[cell]; const [x, y] = ren.toWorld(e.offsetX, e.offsetY); const below = sim.grid.inside(Math.floor(x), Math.floor(y) + 1) ? sim.grid.tower[sim.grid.idx(Math.floor(x), Math.floor(y) + 1)] : 0; return below && y % 1 > .45 && !picked ? below : 0; }
  function tap(e) {
    const c = ren.cellAt(e.offsetX, e.offsetY), t = towerNear(c, e); if (t) { selected = selected === t && !picked ? 0 : t; picked = null; ghost = null; cursor = -1; app.audio.play('click'); update(); return; }
    if (c < 0) { cancel(); return; }
    if (picked) { const same = ghost && ghost.cell === c; ghostAt(c); if (ghost.ok && (!st.confirmBuild || (e.pointerType === 'mouse') || (same && build.dataset.tapped === String(c)))) doBuild(); else build.dataset.tapped = c; return; }
    selected = 0; cursor = sim.grid.buildable(c) ? c : -1; if (cursor >= 0) toast('Wähle unten einen Turm für dieses Feld'); update();
  }
  function key(e) {
    if (modal || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key, onBtn = document.activeElement?.tagName === 'BUTTON'; const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[k], g = sim.grid;
    if (dir) { if (cursor < 0) cursor = selected ? sim.towerById(selected).c : g.idx(g.w >> 1, g.h >> 1); const [x, y] = g.xy(cursor), a = x + dir[0], b = y + dir[1]; if (g.inside(a, b)) cursor = g.idx(a, b); if (picked) ghost = { type: picked, cell: cursor }; const [sx, sy] = ren.toScreen(cursor % g.w, (cursor / g.w) | 0); if (sx < 60 || sy < 90 || sx > ren.w - 60 || sy > ren.h - 130) { ren.cam.x = cursor % g.w; ren.cam.y = (cursor / g.w) | 0; ren.clampCam(); } e.preventDefault(); update(); return; }
    if (k >= '1' && k <= '9' && cards[k - 1]) { pick(cards[k - 1].dataset.t); return; }
    if ((k === 'Enter' || k === ' ') && onBtn) return;
    if (k === 'Enter') { if (ghost) doBuild(); else if (cursor >= 0 && g.tower[cursor]) { selected = g.tower[cursor]; update(); } }
    else if (k === ' ' || k === 'p') { e.preventDefault(); setPaused(!paused); } else if (k === 'Escape') { if (ghost || picked || selected || cursor >= 0) cancel(); else menu(); } else if (k === '+') ren.zoomAt(1.2, ren.w / 2, ren.h / 2); else if (k === '-') ren.zoomAt(1 / 1.2, ren.w / 2, ren.h / 2);
    else if (k === 'n') waveBtn.click(); else if (k === 'f') setSpeed(speed % 3 + 1); else if (k === 'u' && selected) act(sim.levelUp(selected)); else if (k === 'x' && selected) panel.querySelector('[data-k=sell]')?.click(); else if (k === 'w') wavePreview();
  }
  const vis = () => { if (document.hidden) { save(); if (!paused) setPaused(true); app.audio.suspend(true); } else app.audio.suspend(false); }, hide = () => save();
  const ro = new ResizeObserver(() => { const fresh = !ren.sim || ren.w < 2; ren.resize(); insets(); if (fresh && ren.sim) ren.fit(); });
  requestAnimationFrame(async () => {
    insets(); ren.setSim(sim); ro.observe(cv); app.audio.setMode(sim.s.phase === 'wave' ? 'wave' : 'build', cfg.world); setSpeed(speed); if (paused) setPaused(true); update();
    const kinds = new Set(); for (let w = 1; w <= 2; w++) for (const g of sim.wavePlan(Math.max(1, sim.s.wave + w - 1)).groups) kinds.add(g.k + ':' + g.w); await preload([['c'], ...sim.allowed.map((t) => ['t', t, 1]), ...[...kinds].map((k) => ['e', k.split(':')[0], Number(k.split(':')[1])])]); loop.start(); if (!saved) save();
  });
  addEventListener('keydown', key); document.addEventListener('visibilitychange', vis); addEventListener('pagehide', hide);
  return { el: root, sim, ren, destroy() { loop.stop(); ro.disconnect(); removeEventListener('keydown', key); document.removeEventListener('visibilitychange', vis); removeEventListener('pagehide', hide); } };
}

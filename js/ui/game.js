// Spielbildschirm: verbindet Simulation, Darstellung, Eingaben und Bedienleisten.
import { Simulation } from '../gameplay/simulation.js';
import { Renderer } from '../rendering/renderer.js';
import { Loop, Stepper } from '../core/loop.js';
import { BALANCE as B, DIFFICULTIES } from '../../data/balance.js';
import { TOWERS, PRIORITIES, evolveLevel } from '../../data/towers.js';
import { SUPPORT as S, SPECS, SPEC_IDS, STAT_NAMES } from '../../data/support.js';
import { VERSION } from '../../data/version.js';
import { WEATHER } from '../../data/modes.js';
import { objectiveText } from '../../data/objectives.js';
import { attackSpeed } from '../gameplay/combat.js';
import { recomputeStats, specBonus } from '../towers/stats.js';
import { preload, svgUrl } from '../rendering/sprites.js';
import { towerIcon, towerSvg } from '../rendering/art-towers.js';
import { groupRow, mergeGroups, foePanel, bossBar } from './bestiary.js';
import { h, btn, icon, dialog, confirmDialog, toast } from './dom.js';
import { fmt, short, pct } from '../core/util.js';

const n1 = (v) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 }).format(v), n2 = (v) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 }).format(v);
export function gameScreen(app, cfg, saved = null) {
  const st = app.settings, sim = new Simulation(cfg, app.profile.skills, saved?.state), cv = h('canvas.g-canvas', { tabIndex: 0, role: 'application', 'aria-label': 'Spielfeld. Pfeiltasten bewegen die Auswahl, 1 bis 5 wählt einen Turm, Eingabe baut, Leertaste pausiert.' });
  const ren = new Renderer(cv, st), stepper = new Stepper(B.tick); let speed = saved?.view?.speed || 1, paused = !!saved, modal = 0, picked = null, ghost = null, selected = 0, cursor = -1, finished = false, tick = 0, lastSave = performance.now(), panelKey = '', sellArm = 0;
  const txt = {}, T = (k, cls) => (txt[k] = h('span', { class: cls || '' }));

  /* ---------- Oberfläche ---------- */
  const hpBar = h('i'), shBar = h('i'), waveBtn = btn('', () => { if (sim.s.phase !== 'break') return; const g = sim.startWave(true); if (g) toast(`+${g} Gold für den frühen Start`); stepOnce(); }, { cls: 'btn wavebtn', icon: 'next', aria: 'Nächste Welle sofort starten' });
  const speedBtn = btn('1×', () => setSpeed(speed % 3 + 1), { cls: 'iconbtn txt', aria: 'Spielgeschwindigkeit ändern' }), pauseBtn = btn(null, () => setPaused(!paused), { cls: 'iconbtn', icon: 'pause', aria: 'Pause' });
  const top = h('header.g-top', {}, h('div.g-stats', {}, h('div.pill.gold', { title: 'Gold' }, icon('gold'), T('gold')), h('div.pill.hp', { title: 'Kristall' }, icon('heart'), h('div.bar', {}, hpBar, shBar), T('hp')), h('button.pill.wave', { type: 'button', title: 'Wellenvorschau', onclick: () => wavePreview() }, icon('wave'), T('wave'), T('phase', 'sub'))), h('div.g-ctrl', {}, waveBtn, speedBtn, pauseBtn, btn(null, () => menu(), { cls: 'iconbtn', icon: 'menu', aria: 'Partiemenü' })));
  const bar = h('div.g-bar', { role: 'toolbar', 'aria-label': 'Türme bauen' }), panel = h('section.g-panel', { 'aria-label': 'Turmdetails' }), build = h('div.g-build', { role: 'group', 'aria-label': 'Bauen bestätigen' }), weather = h('div.g-weather'), pauseVeil = h('button.g-veil', { type: 'button', onclick: () => setPaused(false) }, icon('play'), h('b', {}, 'Pausiert'), h('span', {}, 'Tippen zum Fortsetzen'));
  const cards = sim.allowed.map((id, i) => { const t = TOWERS[id], c = h('button.tcard', { type: 'button', 'data-t': id, title: `${t.name}: ${t.text}`, 'aria-label': `${t.name}, ${t.cost} Gold, Taste ${i + 1}` }, h('img', { src: svgUrl(towerIcon(id)), alt: '', draggable: false }), h('b', {}, t.short), h('span.cost', {}, icon('gold'), t.cost), st.colorblind && h('i.sym', {}, t.symbol)); dragCard(c, id); bar.append(c); return c; });
  const boss = bossBar(), barBtn = btn(null, () => toggleBar(), { cls: 'iconbtn', icon: 'hide', aria: 'Turmleiste ausblenden' }), tools = h('div.g-tools', { role: 'group', 'aria-label': 'Ansicht' }, btn(null, () => { ren.overview(); app.audio.play('click'); }, { cls: 'iconbtn', icon: 'full', aria: 'Gesamtkarte anzeigen' }), barBtn);
  const root = h('div.screen.game', {}, cv, top, boss.el, weather, bar, tools, panel, build, pauseVeil);
  /** Turmleiste ein- und ausblenden: Das Spielfeld nutzt den frei werdenden Platz. */
  function toggleBar(v = !root.classList.contains('nobar')) { root.classList.toggle('nobar', v); barBtn.replaceChildren(icon(v ? 'show' : 'hide')); barBtn.setAttribute('aria-label', v ? 'Turmleiste einblenden' : 'Turmleiste ausblenden'); barBtn.setAttribute('aria-pressed', String(v)); if (v) { picked = null; ghost = null; } update(); }

  function setSpeed(v) { speed = v; speedBtn.lastChild.textContent = v + '×'; app.audio.play('click'); }
  function setPaused(v) { paused = v; pauseVeil.classList.toggle('on', v); pauseBtn.replaceChildren(icon(v ? 'play' : 'pause')); pauseBtn.setAttribute('aria-label', v ? 'Fortsetzen' : 'Pause'); if (v) save(); }
  const stepOnce = () => { hud(true); };

  /* ---------- Bauen ---------- */
  function pick(id) { foe = 0; picked = picked === id ? null : id; selected = 0; app.audio.play('click'); if (!picked) ghost = null; else if (ghost) ghost.type = id; if (picked && cursor >= 0 && sim.grid.buildable(cursor)) ghost = { type: picked, cell: cursor }; update(); if (picked && !ghost) toast('Tippe auf ein freies Feld oder ziehe den Turm dorthin'); }
  function ghostAt(cell) { if (!picked || cell < 0) return; ghost = { type: picked, cell }; cursor = cell; update(); }
  function evalGhost() {
    if (!ghost) { ren.view.ghost = null; ren.view.routes = null; return; } const r = sim.canPlace(ghost.type, ghost.cell); ghost.ok = r.ok; ghost.why = r.why; ghost.onlyGold = r.gold;
    ghost.range = sim.previewRange(ghost.type, ghost.cell); ghost.high = sim.grid.isHigh(ghost.cell); ren.view.ghost = ghost;
    ren.view.routes = sim.grid.type === 'free' && (r.ok || r.gold) ? sim.routes(ghost.cell) : null;
  }
  function doBuild() { if (!ghost) return; const r = sim.place(ghost.type, ghost.cell); if (!r.ok) { toast(r.why, 'bad'); app.audio.play('error'); evalGhost(); drawBuild(); return; } ghost = null; cursor = -1; if (sim.s.gold < TOWERS[picked].cost) picked = null; flush(); update(); }
  function cancel() { if (ghost) ghost = null; else if (picked) picked = null; else { selected = 0; foe = 0; } cursor = -1; update(); }
  function drawBuild() {
    build.replaceChildren(); build.classList.toggle('on', !!ghost); if (!ghost) return; const d = TOWERS[ghost.type];
    build.append(h('div', {}, h('b', {}, d.name), h('small', { class: ghost.ok ? '' : 'warn' }, ghost.ok ? (d.support ? `Auraradius ${n2(ghost.range)} · stärkt Türme in der Nähe` : `${d.role} · Reichweite ${n2(ghost.range)}${ghost.high ? ` (Höhenplatz +${pct(B.height.range)})` : ''}`) : ghost.why)), btn('Abbrechen', cancel, { cls: 'btn ghost' }), btn(`Bauen · ${d.cost}`, doBuild, { cls: 'btn primary', icon: 'gold', disabled: !ghost.ok }));
  }
  function dragCard(c, id) {
    let sx, sy, drag = false, pid = null;
    c.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; drag = false; pid = e.pointerId; });
    c.addEventListener('pointermove', (e) => { if (pid !== e.pointerId) return; const dx = e.clientX - sx, dy = e.clientY - sy, side = root.classList.contains('side'); if (!drag && (side ? dx > 14 && dx > Math.abs(dy) : dy < -14 && -dy > Math.abs(dx) * .8)) { drag = true; c.setPointerCapture(pid); picked = id; selected = 0; update(); } if (drag) { const r = cv.getBoundingClientRect(), cell = ren.cellAt(e.clientX - r.left, e.clientY - r.top - (e.pointerType === 'touch' ? 46 : 0)); if (cell >= 0) { if (!ghost || ghost.cell !== cell || ghost.type !== id) ghostAt(cell); } else if (ghost) { ghost = null; update(); } } });
    const end = (e) => { if (pid !== e.pointerId) return; pid = null; if (drag) { c.dataset.drag = 1; setTimeout(() => delete c.dataset.drag, 60); if (e.type === 'pointerup' && ghost && !st.confirmBuild) doBuild(); } };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end); c.addEventListener('click', () => { if (!c.dataset.drag) pick(id); });
  }

  /* ---------- Turmdetails ---------- */
  let statKey = '', supOpen = false, foe = 0, foeView = null;
  function peek(t, fn) { const old = { lv: t.lv, up: { ...t.up }, spec: t.spec }; fn(t); recomputeStats(sim); const r = stats(t); Object.assign(t, old); if (old.spec === undefined) delete t.spec; recomputeStats(sim); return r; }
  function stats(t) { const r = sim.rt.get(t.id); return r.support ? { base: r.base, special: r.special, radius: r.radius, n: r.targets.length, pulse: r.pulse, on: t.pa > 0 } : { dmg: r.dmg, speed: attackSpeed(sim, { ...t, kh: 0, ch: 0, fh: 0, oh: 0, dz: 0, tb: 0 }, r), range: r.range, crit: r.crit, cm: r.critMul, from: r.from }; }
  const bonus = (k, v) => '+' + (k === 'critChance' ? `${n1(v * 100)} PP` : pct(v)), bonusText = (b) => Object.entries(b).filter(([, v]) => v > 1e-6).map(([k, v]) => `${bonus(k, v)} ${STAT_NAMES[k] || ''}`).join(', ');
  const row = (l, a, b) => [h('dt', {}, l), h('dd', {}, a, b && b !== a && h('em', {}, '→ ' + b))];
  const spIcon = (id) => h('i.spic', { style: { '--s': SPECS[id].color } }, icon(SPECS[id].icon));

  /** Werteblock: wird getrennt von den Schaltflächen erneuert, damit Impulse keinen Tastendruck unterbrechen. */
  function statNodes(t) {
    const s = stats(t), lp = sim.levelPrice(t), next = t.lv + 1, sup = TOWERS[t.type].support, nx = lp == null ? null : peek(t, (x) => { x.lv++; if (sup && next === S.specLevel) x.spec = x.focus; });
    if (sup) {
      const sp = t.lv >= S.specLevel ? t.spec : t.lv === S.focusLevel ? t.focus : null, d = sp && SPECS[sp];
      let pulse = null; if (d && t.lv >= S.specLevel) { const p = s.pulse || (nx && nx.pulse); pulse = s.pulse ? `${bonusText(s.pulse.bonus)} für ${n1(s.pulse.dur)} s${s.on ? ' · gerade aktiv' : ''}` : !sim.skill('support')[{ kraft: 'k', tempo: 't', krit: 'c', reichweite: 'r' }[sp] + 'Pulse'] ? 'gesperrt, im Skilltree erlernbar' : p ? `ab Stufe ${S.lockLevel}: ${bonusText(p.bonus)}` : `erlernt, ab Stufe ${S.lockLevel}`; }
      return [h('dl.stats.one', {}, row('Auraradius', n2(s.radius), nx && n2(nx.radius)), row('Unterstützte Türme', String(s.n))),
        h('h3.mini-h', {}, 'Grundboni, immer aktiv'), h('dl.stats.one', {}, Object.keys(S.base).map((k) => row(STAT_NAMES[k], bonus(k, s.base[k]), nx && bonus(k, nx.base[k])))),
        d && h('h3.mini-h', {}, spIcon(sp), t.lv >= S.specLevel ? `Spezialbonus ${d.name}` : `Schwerpunkt ${d.name}`), d && h('dl.stats.one', {}, Object.keys(s.special).map((k) => row(STAT_NAMES[k], bonus(k, s.special[k]), nx && nx.special[k] && bonus(k, nx.special[k]))), pulse && row(d.pulseName, pulse, nx?.pulse && s.pulse ? `${bonusText(nx.pulse.bonus)}, ${n1(nx.pulse.dur)} s` : null))];
    }
    const sum = {}; for (const f of s.from) for (const k in f.b) sum[k] = (sum[k] || 0) + f.b[k];
    const crit = (x) => `${pct(Math.min(B.caps.critChance, x.crit))} · ×${n2(x.cm + Math.max(0, x.crit - B.caps.critChance) * B.crit.overflow)}`;
    return [h('dl.stats', {}, row('Schaden', n1(s.dmg), nx && n1(nx.dmg)), row('Angriffe/s', n2(s.speed), nx && n2(nx.speed)), row('Reichweite', n2(s.range), nx && n2(nx.range)), row('Krit', crit(s))),
      s.from.length > 0 && h('details.sup', { open: supOpen, ontoggle: (e) => { supOpen = e.currentTarget.open; } }, h('summary', {}, h('b', {}, `Support gesamt (${s.from.length})`), h('span', {}, bonusText(sum))), h('ul', {}, s.from.map((f) => h('li', {}, f.spec ? spIcon(f.spec) : h('i.spic', {}, icon('skill')), h('span', {}, h('b', {}, `${f.outer ? 'Ausläufer' : f.spec ? SPECS[f.spec].name : 'Universell'}, Stufe ${f.lv}`), ' ' + bonusText(f.b))))))];
  }
  function refreshStats(t) { const k = JSON.stringify([t.id, t.lv, stats(t)], (_, v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v)); if (k === statKey) return; statKey = k; panel.querySelector('.statbox')?.replaceChildren(...statNodes(t).flat(9).filter(Boolean)); }

  /** Auswahlkarten der vier Spezialisierungen. */
  function specDialog({ title, text, lv, current = null, preset = null, price, pick }) {
    let close; const k = sim.skill('support'), PRE = { kraft: 'kPulse', tempo: 'tPulse', krit: 'cPulse', reichweite: 'rPulse' };
    close = hold({ title, cls: 'wide', body: h('div.stack', {}, h('p', {}, text), h('div.specs', {}, SPEC_IDS.map((id) => { const d = SPECS[id], v = specBonus(id, lv), poor = price > sim.s.gold; return h('button.spec', { type: 'button', disabled: id === current || poor, style: { '--s': d.color }, class: id === preset ? 'preset' : '', onclick: () => { close(); pick(id); } }, icon(d.icon), h('b', {}, d.name), h('span', {}, d.text), h('small', {}, `Stufe ${lv}: ${bonusText({ [d.stat]: v })} zusätzlich`), h('small', {}, `Ab Stufe ${S.lockLevel}: ${d.pulseName}${k[PRE[id]] ? ' (erlernt)' : ' (im Skilltree noch gesperrt)'}`), id === current ? h('em', {}, 'Aktuell aktiv') : id === preset ? h('em', {}, 'Dein Schwerpunkt') : null); })), price > sim.s.gold && h('p.warn', {}, `Es fehlen ${Math.ceil(price - sim.s.gold)} Gold.`)), actions: [{ label: 'Abbrechen' }] });
  }
  function levelUp(t) {
    const next = t.lv + 1, price = sim.levelPrice(t);
    if (!TOWERS[t.type].support || price > sim.s.gold) { act(sim.levelUp(t.id)); return; }
    if (next === S.specLevel) specDialog({ title: 'Spezialisierung wählen', text: `Aufstieg auf Stufe 3 für ${price} Gold. Die vier Grundboni bleiben erhalten. Bis Stufe 9 kannst du gegen Gold wechseln.`, lv: next, preset: t.focus, price, pick: (spec) => act(sim.levelUp(t.id, { spec })) });
    else if (next === S.lockLevel) { const d = SPECS[t.spec], known = stats(t).pulse || peek(t, (x) => { x.lv++; }).pulse; hold({ title: `${d.name} endgültig festlegen?`, body: h('div.stack', {}, h('div.final', {}, h('img', { src: svgUrl(towerSvg('support', S.lockLevel, t.spec)), alt: '' }), h('div', {}, h('b', {}, `Entwicklung: ${d.evolved}`), h('p', {}, `Der Spezialbonus steigt von ${bonus(d.stat, stats(t).special[d.stat])} auf ${bonus(d.stat, peek(t, (x) => { x.lv++; }).special[d.stat])}.`), h('p', {}, known ? `${d.pulseName} wird aktiv: ${bonusText(known.bonus)} für ${n1(known.dur)} s.` : `${d.pulseName} ist noch nicht im Skilltree erlernt und bleibt gesperrt.`))), h('p.warn', {}, 'Ab Stufe 10 ist für diesen Turm kein Wechsel der Spezialisierung mehr möglich.')), actions: [{ label: 'Noch nicht' }, { label: `Endgültig aufsteigen · ${price} Gold`, cls: 'btn primary', run: () => act(sim.levelUp(t.id, { confirm: true })) }] }); }
    else act(sim.levelUp(t.id));
  }
  /** Bereich für Schwerpunkt, Wechsel oder Sperre. */
  function specControls(t, kb) {
    if (t.lv < S.focusLevel) return h('p.hint', {}, 'Ab Stufe 2 wählst du einen Schwerpunkt, ab Stufe 3 eine Spezialisierung.');
    if (t.lv === S.focusLevel) return h('div', {}, h('h3.mini-h', {}, 'Vorläufiger Schwerpunkt, kostenlos änderbar'), h('div.focus', { role: 'group', 'aria-label': 'Schwerpunkt' }, SPEC_IDS.map((id) => kb(h('button', { type: 'button', 'aria-pressed': String(t.focus === id), style: { '--s': SPECS[id].color }, onclick: () => act(sim.setFocus(t.id, id)) }, icon(SPECS[id].icon), h('span', {}, SPECS[id].name), h('small', {}, bonus(SPECS[id].stat, SPECS[id].focus))), 'f' + id))));
    const price = sim.switchPrice(t);
    if (price == null) return h('p.locked', {}, icon('lock'), h('span', {}, `${SPECS[t.spec].name} ist seit Stufe ${S.lockLevel} endgültig. Ein Wechsel ist nicht mehr möglich.`));
    return kb(btn(`Spezialisierung wechseln · ${price} Gold`, () => specDialog({ title: 'Spezialisierung wechseln', text: `Der Wechsel kostet ${price} Gold und ist bis Stufe ${S.lockLevel - 1} möglich. Der bisherige Spezialbonus entfällt, der neue gilt sofort für Stufe ${t.lv}. Die Grundboni bleiben.`, lv: t.lv, current: t.spec, price, pick: (spec) => act(sim.switchSpec(t.id, spec)) }), { cls: 'btn ghost wide', icon: 'swap', disabled: price > sim.s.gold }), 'switch');
  }
  function drawPanel() {
    const f = foe && sim.enemy(foe);
    if (foe && !f) { foe = 0; ren.view.foe = 0; }
    if (f && !ghost) { panel.classList.add('on'); if (foeView?.id !== f.id) { foeView = { id: f.id, ...foePanel(f, () => { foe = 0; update(); }) }; panelKey = statKey = ''; panel.replaceChildren(...foeView.el); } foeView.update(); return; } foeView = null;
    const t = selected && sim.towerById(selected); panel.classList.toggle('on', !!t && !ghost); if (!t) { panelKey = statKey = ''; panel.replaceChildren(); return; }
    const d = TOWERS[t.type], sup = !!d.support, info = () => { txt.kills.textContent = sup ? `Stärkt Angriffstürme, greift nicht selbst an` : `${fmt(t.kills)} besiegt · ${short(t.dmg)} Schaden`; refreshStats(t); };
    const lp = sim.levelPrice(t), ups = sim.upgradeStats(t), sw = sim.switchPrice(t), key = [t.id, t.lv, ups.map((u) => t.up[u]), t.prio, t.focus, t.spec, lp <= sim.s.gold, sw <= sim.s.gold, ups.map((u) => { const c = sim.upgradePrice(t, u); return c != null && c <= sim.s.gold; }), sellArm, sim.over, lp].join('|');
    if (key === panelKey) { info(); return; } panelKey = key; statKey = ''; const focus = document.activeElement?.dataset?.k;
    const evAt = evolveLevel(t.type), evo = t.lv + 1 === evAt, sp = sup && (t.lv >= S.specLevel ? t.spec : t.lv === S.focusLevel ? t.focus : null);
    const name = sup ? (t.locked ? SPECS[t.spec].evolved : sp && t.lv >= S.specLevel ? `${d.name}: ${SPECS[sp].name}` : d.name) : t.lv >= evAt ? d.evolved : d.name;
    const NAMES = sup ? { damage: 'Aurastärke', range: 'Auraradius' } : { damage: 'Schaden', speed: 'Tempo', range: 'Reichweite' }, GAIN = sup ? { damage: S.strengthUp, range: S.radiusUp } : B.tower.up;
    const kb = (b, k) => { b.dataset.k = k; return b; }, lvText = lp == null ? 'Höchststufe erreicht' : `${sup && t.lv + 1 === S.specLevel ? 'Stufe 3: Spezialisierung wählen' : evo ? `Entwicklung: ${sup ? SPECS[t.spec].evolved : d.evolved}` : `Stufe ${t.lv + 1}`} · ${lp} Gold`;
    panel.replaceChildren(...[h('header', {}, h('img', { src: svgUrl(towerSvg(t.type, t.lv, sp || null)), alt: '' }), h('div', {}, h('h2', {}, name), h('small', {}, `Stufe ${t.lv} von ${B.tower.maxLevel}`), T('kills', 'sub')), btn(null, () => { selected = 0; update(); }, { cls: 'iconbtn', icon: 'close', aria: 'Schließen' })),
      h('div.statbox'), sup && specControls(t, kb),
      kb(btn(lvText, () => levelUp(t), { cls: 'btn primary wide' + (evo ? ' evo' : ''), icon: 'plus', disabled: lp == null || lp > sim.s.gold }), 'lv'),
      h('div.ups', {}, ups.map((u) => { const c = sim.upgradePrice(t, u); return kb(h('button.up', { type: 'button', disabled: c == null || c > sim.s.gold, onclick: () => act(sim.upgrade(t.id, u)), title: `+${pct(GAIN[u])} je Rang, höchstens so viele Ränge wie Turmstufen` }, h('b', {}, NAMES[u]), h('span', {}, `Rang ${t.up[u]}/${t.lv}`), h('span.cost', {}, c == null ? 'Turmstufe erhöhen' : [icon('gold'), c])), u); })),
      !sup && h('div.prio', { role: 'group', 'aria-label': 'Zielpriorität' }, PRIORITIES.map((p) => kb(h('button', { type: 'button', 'aria-pressed': String(t.prio === p.id), title: p.text, onclick: () => { sim.setPriority(t.id, p.id); app.audio.play('click'); update(); } }, p.name), 'p' + p.id))),
      sim.R.noSell ? h('p.hint', {}, 'In dieser Prüfung ist jeder Bau endgültig.') : kb(btn(sellArm === t.id ? `Wirklich für ${sim.sellValue(t)} Gold verkaufen?` : `Verkaufen: ${sim.sellValue(t)} Gold (75 % von ${t.inv})`, () => { if (sellArm !== t.id) { sellArm = t.id; update(); setTimeout(() => { if (sellArm === t.id) { sellArm = 0; update(); } }, 3000); return; } sellArm = 0; selected = 0; sim.sell(t.id); flush(); update(); }, { cls: 'btn wide ' + (sellArm === t.id ? 'danger' : 'ghost') }), 'sell')].filter(Boolean));
    info(); if (focus) panel.querySelector(`[data-k="${focus}"]`)?.focus({ preventScroll: true });
  }
  function act(r) { if (!r.ok) { toast(r.why, 'bad'); app.audio.play('error'); } flush(); update(); }

  function update() {
    evalGhost(); drawBuild(); drawPanel(); ren.view.selected = selected; ren.view.foe = foe; { const t = selected && sim.towerById(selected); ren.view.next = t && sim.levelPrice(t) != null ? peek(t, (x) => { x.lv++; if (x.type === 'support' && x.lv === S.specLevel) x.spec = x.focus; })[t.type === 'support' ? 'radius' : 'range'] : 0; } ren.view.placing = !!picked; ren.view.cell = cursor; for (const c of cards) c.setAttribute('aria-pressed', String(c.dataset.t === picked)); insets(); reveal(); hud(true);
  }
  /** Hält den gewählten Turm neben oder über der Detailansicht sichtbar. */
  let shown = 0;
  function reveal() {
    const key = selected || -foe; if (key === shown || !ren.sim) return; shown = key; const t = selected ? sim.towerById(selected) : foe ? sim.enemy(foe) : null; if (!t) return;
    const [x, y] = ren.toScreen(t.x, t.y), i = ren.insets, right = panel.offsetWidth < root.clientWidth * .6 ? panel.offsetWidth : 0;
    if (y > i.top + 40 && y < ren.h - i.bottom - 40 && x < ren.w - right - 30) return; ren.cam.x = t.x + right / 2 / ren.cam.z; ren.cam.y = t.y; ren.clampCam();
  }
  function insets() { const W = root.clientWidth, H = root.clientHeight; root.classList.toggle('side', H < 520 && W > H); const side = root.classList.contains('side'); const o = { top: boss.el.classList.contains('on') ? boss.el.offsetTop + bossH() : top.offsetHeight, bottom: side ? 0 : (root.classList.contains('nobar') ? 0 : bar.offsetHeight) + (W <= 620 && panel.classList.contains('on') ? panel.offsetHeight : 0), left: side && !root.classList.contains('nobar') ? bar.offsetWidth : 0, right: 0 }; if (JSON.stringify(o) !== JSON.stringify(ren.insets)) { const whole = ren.sim && !panel.classList.contains('on') && ren.cam.z <= ren.minZoom() * 1.02; ren.insets = o; if (ren.sim) { if (whole) { ren.cam.z = ren.minZoom(); } ren.clampCam(); } } }
  /** Höhe der Bossanzeige ohne Vorwarnung, damit die Karte bei Ankündigungen nicht springt. */
  const bossH = () => { const w = boss.el.querySelector('.bosswarn'); return boss.el.offsetHeight - (w.offsetHeight ? w.offsetHeight + 5 : 0) + 6; };
  const set = (k, v) => { if (txt[k].textContent !== v) txt[k].textContent = v; };
  function hud(force) {
    const s = sim.s; if (!force && tick++ % 6) return; set('gold', fmt(Math.floor(s.gold))); set('hp', `${Math.ceil(s.hp)}${s.shield >= 1 ? ` +${Math.round(s.shield)}` : ''}`); hpBar.style.width = 100 * s.hp / s.maxHp + '%'; shBar.style.width = (s.maxShield ? 100 * Math.min(1, s.shield / s.maxShield) : 0) + '%';
    set('wave', cfg.waves ? `${s.wave}/${cfg.waves}` : String(s.wave)); set('phase', s.phase === 'break' ? `Start in ${Math.ceil(s.countdown)} s` : `${s.enemies.length + s.queue.reduce((a, q) => a + q.n, 0)} Gegner`);
    const br = s.phase === 'break'; waveBtn.disabled = !br; const lab = br ? (s.wave ? `Start +${Math.floor(s.countdown * B.gold.early)}` : 'Start') : 'Läuft'; if (waveBtn.lastChild.textContent !== lab) waveBtn.lastChild.textContent = lab;
    for (const c of cards) c.classList.toggle('poor', s.gold < TOWERS[c.dataset.t].cost);
    if (cfg.weather) { const w = WEATHER[s.weather]; if (weather.dataset.w !== s.weather) { weather.dataset.w = s.weather; weather.replaceChildren(h('b', {}, `${w.symbol} ${w.name}`), h('span', {}, w.text)); } }
    if (ghost && !force) { const ok = ghost.ok; evalGhost(); if (ok !== ghost.ok) drawBuild(); } if ((selected || foe) && !force) drawPanel(); { const was = boss.el.classList.contains('on'); boss.update(sim); if (was !== boss.el.classList.contains('on')) insets(); }
  }

  /* ---------- Dialoge ---------- */
  function hold(o) { modal++; const oc = o.onclose; return dialog({ ...o, onclose() { modal--; oc?.(); } }); }
  function wavePreview() {
    const n = sim.s.phase === 'break' ? sim.s.wave + 1 : sim.s.wave, list = [n, n + 1].filter((w) => w > 0 && (!cfg.waves || w <= cfg.waves));
    hold({ title: 'Wellenvorschau', cls: 'wide', body: h('div.stack', {}, list.map((w) => { const p = sim.wavePlan(w), n = sim.map.spawns.length; return h('section.wp', {}, h('h3', {}, `Welle ${w}: ${p.label}`), h('p.hint', {}, `${p.text} ${p.total} Gegner.${n > 1 ? ` Angriffspunkte: ${p.gates.length === n ? 'alle Eingänge' : 'Eingang ' + p.gates.map((i) => 'ABCDE'[i]).join(', ')}.` : ''}`), mergeGroups(p.groups).map((g) => groupRow(g, cfg.difficulty, n))); })), actions: [{ label: 'Schließen', cls: 'btn primary' }] });
  }
  function menu() {
    const obj = cfg.tasks?.length > 1 ? h('ul.obj', {}, cfg.tasks.map((o, i) => h('li', {}, icon('star', 'on'), `${i + 1}. ${objectiveText(o)}`))) : null, rules = (cfg.ruleIds || []).length ? h('p', {}, 'Sonderregeln: ' + app.ruleText(cfg)) : null;
    hold({ title: cfg.name, body: h('div.stack', {}, h('p', {}, `${DIFFICULTIES[cfg.difficulty].name} · Welle ${sim.s.wave}${cfg.waves ? ` von ${cfg.waves}` : ''}`), obj, rules, h('div.menu-list', {}, btn('Partie speichern', () => { if (save()) toast('Partie gespeichert'); else toast('Speichern nicht möglich. Der Browserspeicher ist voll oder gesperrt.', 'bad'); }, { icon: 'save' }), btn('Einstellungen', () => { app.settingsDialog(() => { ren.applyQuality(); ren.resize(); }); }, { icon: 'gear' }), btn('Spielhilfe', () => app.help(), { icon: 'help' }), btn('Speichern und zum Hauptmenü', () => { save(); closeAll(); app.home(); }, { icon: 'back' }), btn('Partie beenden und abrechnen', () => confirmDialog('Partie beenden?', 'Du erhältst die Skillpunkte für bereits abgewehrte Wellen und besiegte Bosse. Die Partie kann danach nicht fortgesetzt werden.', 'Beenden und abrechnen', () => { closeAll(); sim.s.phase = 'lost'; finish(true); }, 'btn danger'), { cls: 'btn danger', icon: 'close' })), h('p.version', {}, `Elemental Defense · v${VERSION}`)), actions: [{ label: 'Weiterspielen', cls: 'btn primary', icon: 'play' }] });
  }
  const closeAll = () => document.querySelectorAll('dialog[open]').forEach((d) => { d.close(); d.remove(); });
  function save() { if (finished || sim.over) return false; lastSave = performance.now(); return app.store.saveRun(app.profile.id, sim, { speed }); }
  function finish(quit = false) { if (finished) return; finished = true; loop.stop(); app.audio.setMode('end'); setTimeout(() => app.endRun(cfg, sim, quit), quit ? 0 : 1100); }

  /* ---------- Schleife ---------- */
  function flush() { const e = sim.drain(); if (!e.length) return; ren.events(e); app.audio.events(e); for (const x of e) { if (x.t === 'waveend') { toast(`Welle ${x.n} geschafft: +${x.gold} Gold`); save(); app.audio.setMode('build', cfg.world); } else if (x.t === 'wave') { app.audio.setMode(x.boss ? 'boss' : 'wave', cfg.world); if (x.boss) toast({ mini: 'Ein Miniboss führt diese Welle an', mid: 'Ein Zwischenboss erscheint', boss: 'Der Weltboss erscheint' }[x.rank], 'boss'); } else if (x.t === 'weather') toast(`Wetter: ${WEATHER[x.w].name}. ${WEATHER[x.w].text}`); else if (x.t === 'won' || x.t === 'lost') finish(); } }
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
  /** Gegner unter dem Finger; große Bosse haben eine größere Trefferfläche. */
  function foeNear(e) { const [x, y] = ren.toWorld(e.offsetX, e.offsetY), pad = Math.max(.4, 16 / ren.cam.z); let best = null, bd = 9; for (const o of sim.s.enemies) { if (o.dead) continue; const d = Math.hypot(o.x - x, o.y - .25 * (o.boss ? 2 : 1) - y) - (o.boss ? .45 : 0); if (d < pad && d < bd) { bd = d; best = o; } } return best; }
  function tap(e) {
    const c = ren.cellAt(e.offsetX, e.offsetY), f = picked ? null : foeNear(e);
    if (f) { foe = foe === f.id ? 0 : f.id; selected = 0; cursor = -1; app.audio.play('click'); update(); return; } foe = 0;
    const t = towerNear(c, e); if (t) { selected = selected === t && !picked ? 0 : t; picked = null; ghost = null; cursor = -1; app.audio.play('click'); update(); return; }
    if (c < 0) { cancel(); return; }
    if (picked) { const same = ghost && ghost.cell === c; ghostAt(c); if (ghost.ok && (!st.confirmBuild || (e.pointerType === 'mouse') || (same && build.dataset.tapped === String(c)))) doBuild(); else build.dataset.tapped = c; return; }
    selected = 0; cursor = sim.grid.buildable(c) ? c : -1; const k = sim.map.feat?.[c]; if (cursor >= 0) { if (root.classList.contains('nobar')) toggleBar(false); toast(sim.grid.isHigh(c) ? `Höhenplatz: Angriffstürme haben hier ${pct(B.height.range)} mehr Reichweite` : 'Wähle unten einen Turm für dieses Feld'); } else if (k) toast({ abgrund: 'Abgrund', gebirge: 'Gebirge', ruine: 'Ruine' }[k] + ': Hier kann nicht gebaut werden'); update();
  }
  function key(e) {
    if (modal || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key, onBtn = document.activeElement?.tagName === 'BUTTON'; const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[k], g = sim.grid;
    if (dir) { if (cursor < 0) cursor = selected ? sim.towerById(selected).c : g.idx(g.w >> 1, g.h >> 1); const [x, y] = g.xy(cursor), a = x + dir[0], b = y + dir[1]; if (g.inside(a, b)) cursor = g.idx(a, b); if (picked) ghost = { type: picked, cell: cursor }; const [sx, sy] = ren.toScreen(cursor % g.w, (cursor / g.w) | 0); if (sx < 60 || sy < 90 || sx > ren.w - 60 || sy > ren.h - 130) { ren.cam.x = cursor % g.w; ren.cam.y = (cursor / g.w) | 0; ren.clampCam(); } e.preventDefault(); update(); return; }
    if (k >= '1' && k <= '9' && cards[k - 1]) { pick(cards[k - 1].dataset.t); return; }
    if ((k === 'Enter' || k === ' ') && onBtn) return;
    if (k === 'Enter') { if (ghost) doBuild(); else if (cursor >= 0 && g.tower[cursor]) { selected = g.tower[cursor]; update(); } }
    else if (k === ' ' || k === 'p') { e.preventDefault(); setPaused(!paused); } else if (k === 'Escape') { if (ghost || picked || selected || foe || cursor >= 0) cancel(); else menu(); } else if (k === '+') ren.zoomAt(1.2, ren.w / 2, ren.h / 2); else if (k === '-') ren.zoomAt(1 / 1.2, ren.w / 2, ren.h / 2);
    else if (k === 'n') waveBtn.click(); else if (k === 'f') setSpeed(speed % 3 + 1); else if (k === 'u' && selected) levelUp(sim.towerById(selected)); else if (k === 'x' && selected) panel.querySelector('[data-k=sell]')?.click(); else if (k === 'w') wavePreview(); else if (k === 'm') ren.overview(); else if (k === 't') toggleBar();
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

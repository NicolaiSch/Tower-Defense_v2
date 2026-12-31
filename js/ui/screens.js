// Menübildschirme: Profile, Hauptmenü, Weltkarte, Spielmodi, Aufgaben, Einstellungen, Erzählung, Ergebnis.
import { h, btn, icon, dialog, confirmDialog, toast, stars } from './dom.js';
import { WORLDS } from '../../data/worlds.js';
import { LEVELS, BONUS_LEVELS, BONUS_KINDS, LEVEL_BY_ID } from '../../data/levels.js';
import { TOWERS, TOWER_IDS, ELEMENTS } from '../../data/towers.js';
import { BALANCE as B, DIFFICULTIES } from '../../data/balance.js';
import { ENDLESS_MAPS, RULES, CHALLENGES, CHALLENGE_KINDS, TIERS } from '../../data/modes.js';
import { TASKS, TASK_KINDS } from '../../data/tasks.js';
import { BOSS_ABILITIES } from '../../data/enemies.js';
import { objectiveText } from '../../data/objectives.js';
import { campaignConfig, endlessConfig, randomConfig, challengeConfig } from '../gameplay/modes.js';
import { generateMap } from '../pathfinding/mapgen.js';
import { totalStars, isUnlocked, nextLevel, worldUnlocked, taskValue, taskReady, claimTask, readyTasks } from '../gameplay/rewards.js';
import { sceneSvg, worldMapSvg, MAP_POS } from '../rendering/art-scenes.js';
import { towerIcon } from '../rendering/art-towers.js';
import { bossSvg } from '../rendering/art-enemies.js';
import { svgUrl } from '../rendering/sprites.js';
import { newProfile, DEFAULT_SETTINGS } from '../storage/storage.js';
import { fmt } from '../core/util.js';

const MODE_NAME = { campaign: 'Kampagne', endless: 'Endlosmodus', random: 'Zufallsmodus', challenge: 'Herausforderung' };
const img = (svg, cls = '', alt = '') => h('img', { src: svgUrl(svg), alt, class: cls, draggable: false });
const spBadge = (app) => h('button.sp', { type: 'button', title: 'Skillpunkte: zum Skilltree', onclick: () => app.go('skills') }, icon('skill'), h('b', {}, app.profile.sp));
const topBar = (app, title, sub, extra) => h('header.top', {}, btn('Zurück', () => app.back(), { cls: 'btn ghost', icon: 'back' }), h('div.sk-title', {}, h('h1', {}, title), sub && h('span', {}, sub)), extra || spBadge(app));

/* ---------- Profile ---------- */
export function profileScreen(app) {
  const list = app.store.profiles(), full = list.length >= 8;
  const create = () => {
    let em = 'fire'; const inp = h('input', { type: 'text', maxLength: 20, placeholder: 'Dein Name', 'aria-label': 'Profilname', autocomplete: 'off' }); const picks = h('div.emblems', { role: 'group', 'aria-label': 'Wappen' }, TOWER_IDS.map((t) => h('button', { type: 'button', 'aria-pressed': String(t === em), 'aria-label': TOWERS[t].name, onclick: (e) => { em = t; for (const b of picks.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); } }, img(towerIcon(t)))));
    const go = () => { const n = inp.value.trim(); if (!n) { toast('Bitte einen Namen eingeben', 'bad'); inp.focus(); return; } close(); const p = newProfile(n, em); app.setProfile(p); if (!app.save()) toast('Der Browser erlaubt kein Speichern. Fortschritt bleibt nur bis zum Schließen erhalten.', 'bad'); app.home(); };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); }); const close = dialog({ title: 'Neues Profil', body: h('div.stack', {}, inp, picks), actions: [{ label: 'Abbrechen' }, { label: 'Profil anlegen', cls: 'btn primary', keep: true, run: go }] }); inp.focus();
  };
  const imp = () => { const f = h('input', { type: 'file', accept: '.json,application/json' }); f.onchange = async () => { const p = app.store.importProfile(await f.files[0].text()); if (!p) { toast('Diese Datei ist keine gültige Sicherung', 'bad'); return; } toast(`Profil „${p.name}“ eingelesen`); app.go('profiles', {}, true); }; f.click(); };
  return { el: h('div.screen.scroll.title', { style: { '--scene': `url("${svgUrl(sceneSvg(10, { shard: true, seed: 3 }))}")` } }, h('div.title-in', {}, h('h1.logo', {}, 'Elemental', h('b', {}, 'Defense')), h('p.lead', {}, 'Wer verteidigt heute den Kristall?'),
    h('div.profiles', {}, list.map((p) => h('div.profile', {}, h('button.p-main', { type: 'button', onclick: () => { app.setProfile(p); app.home(); } }, img(towerIcon(p.emblem)), h('span', {}, h('b', {}, p.name), h('small', {}, `${totalStars(p)} Sterne · ${LEVELS.filter((l) => p.stars[l.id] & 1).length}/100 Level · ${p.sp} SP`))),
      btn(null, () => app.exportProfile(p), { cls: 'iconbtn', icon: 'save', aria: `${p.name} als Datei sichern` }), btn(null, () => confirmDialog(`Profil „${p.name}“ löschen?`, 'Skilltrees, Sterne, Rekorde und laufende Partien dieses Profils gehen endgültig verloren.', 'Endgültig löschen', () => { app.store.deleteProfile(p.id); app.go('profiles', {}, true); }, 'btn danger'), { cls: 'iconbtn', icon: 'close', aria: `${p.name} löschen` })))),
    h('div.row', {}, btn('Neues Profil', create, { cls: 'btn primary big', icon: 'plus', disabled: full }), btn('Sicherung einlesen', imp, { cls: 'btn ghost', icon: 'save' })),
    h('p.note', {}, app.store.volatile ? 'Dieser Browser sperrt den lokalen Speicher. Dein Fortschritt geht beim Schließen verloren.' : 'Alle Spielstände liegen nur in diesem Browser. Wer die Websitedaten löscht, löscht auch die Profile. Mit dem Speichersymbol sicherst du ein Profil als Datei.'))) };
}

/* ---------- Hauptmenü ---------- */
export function homeScreen(app) {
  const p = app.profile, n = nextLevel(p), runs = ['campaign', 'endless', 'random', 'challenge'].map((m) => app.store.loadRun(p.id, m, p)).filter(Boolean).sort((a, b) => b.at - a.at), ready = readyTasks(p).length, w = n ? n.world : 10;
  const tile = (name, text, ic, go, o = {}) => h('button.tile', { type: 'button', onclick: go, class: o.cls }, icon(ic), h('b', {}, name), h('small', {}, text), o.badge ? h('i.badge', {}, o.badge) : null);
  return { el: h('div.screen.scroll.home', { style: { '--scene': `url("${svgUrl(sceneSvg(w, { shard: true }))}")` } }, h('header.home-top', {}, h('button.who', { type: 'button', onclick: () => app.go('profiles'), title: 'Profil wechseln' }, img(towerIcon(p.emblem)), h('span', {}, h('b', {}, p.name), h('small', {}, 'Profil wechseln'))), h('div.row', {}, h('span.sp.plain', {}, icon('star'), h('b', {}, totalStars(p))), spBadge(app))),
    h('div.home-in', {}, h('h1.logo', {}, 'Elemental', h('b', {}, 'Defense')),
      runs.map((r) => h('div.resume', {}, h('div', {}, h('small', {}, `${MODE_NAME[r.cfg.mode]} · gespeichert ${new Date(r.at).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`), h('b', {}, r.cfg.name), h('small', {}, `Welle ${r.state.wave}${r.cfg.waves ? ` von ${r.cfg.waves}` : ''} · ${DIFFICULTIES[r.cfg.difficulty].name}`)), btn('Fortsetzen', () => app.play(r.cfg, r), { cls: 'btn primary', icon: 'play' }))),
      h('button.campaign', { type: 'button', onclick: () => app.go('map') }, img(sceneSvg(w, { seed: 2 }), 'bg'), h('span', {}, h('small', {}, n ? `Welt ${w}: ${WORLDS[w - 1].name}` : 'Alle 100 Level geschafft'), h('b', {}, 'Kampagne'), h('small', {}, n ? `Weiter mit Level ${n.index}: ${n.name}` : 'Sterne und höhere Schwierigkeiten warten')), icon('map')),
      h('div.tiles', {}, tile('Skilltrees', `${fmt(Object.values(p.skills).reduce((a, l) => a + l.length, 0))} Knoten erlernt`, 'skill', () => app.go('skills'), { cls: 'gold', badge: p.sp > 0 ? p.sp : '' }), tile('Endlosmodus', 'Halte so lange durch wie möglich', 'inf', () => app.go('endless')), tile('Zufallsmodus', 'Neue Karten, Wetter, Sonderregeln', 'dice', () => app.go('random')), tile('Herausforderungen', `${Object.keys(p.challenges).length} von ${CHALLENGES.length * 3} Stufen`, 'sword', () => app.go('challenges')), tile('Aufgaben', ready ? 'Belohnung abholbereit' : 'Fortschritt und Belohnungen', 'task', () => app.go('tasks'), { badge: ready || '' }), tile('Einstellungen', 'Ton, Grafik, Bedienhilfen', 'gear', () => app.settingsDialog())),
      h('div.row.center', {}, btn('Spielhilfe', () => app.help(), { cls: 'btn ghost', icon: 'help' })))) };
}

/* ---------- Weltkarte ---------- */
export function mapScreen(app) {
  const p = app.profile, n = nextLevel(p), stage = h('div.wmap'); let tall = null;
  const draw = () => { const t = innerHeight > innerWidth; if (t === tall) return; tall = t; stage.className = 'wmap ' + (t ? 'tall' : 'wide'); stage.replaceChildren(img(worldMapSvg(t), 'wmap-bg'), ...WORLDS.map((W, i) => { const open = worldUnlocked(p, W.id), [x, y] = MAP_POS[t ? 'tall' : 'wide'][i], ls = LEVELS.filter((l) => l.world === W.id), st = ls.reduce((a, l) => a + [0, 1, 2].filter((b) => (p.stars[l.id] || 0) & (1 << b)).length, 0); return h('button.wnode', { type: 'button', disabled: !open, class: n?.world === W.id ? 'now' : '', style: { left: x + '%', top: y + '%', '--a': W.pal.accent }, 'aria-label': `Welt ${W.id}, ${W.name}, ${open ? `${st} von 30 Sternen` : 'gesperrt'}`, onclick: () => app.go('world', { w: W.id }) }, h('span.disc', {}, open ? img(sceneSvg(W.id, { boss: !!(p.stars[`w${W.id}-10`] & 1) })) : icon('lock')), h('b', {}, `${W.id}. ${W.name}`), open && h('small', {}, icon('star', 'on'), `${st}/30`)); })); const now = stage.querySelector('.now'); requestAnimationFrame(() => now?.scrollIntoView({ block: 'center', inline: 'center' })); };
  draw(); addEventListener('resize', draw);
  return { el: h('div.screen.mapscreen', {}, topBar(app, 'Weltkarte', `${totalStars(p)} Sterne gesammelt`), h('div.wmap-scroll', {}, stage)), destroy() { removeEventListener('resize', draw); } };
}

export function worldScreen(app, { w }) {
  const p = app.profile, W = WORLDS[w - 1], ls = LEVELS.filter((l) => l.world === w), nx = nextLevel(p), bonus = BONUS_LEVELS.filter((b) => b.world === w), done = !!(p.stars[`w${w}-10`] & 1);
  const el = h('div.screen.scroll', { style: { '--a': W.pal.accent } }, topBar(app, W.name, `Welt ${w} von 10`), h('div.world-hero', {}, img(sceneSvg(w, { shard: true })), h('p', {}, W.story[0]), h('div.row', {}, btn('Erzählung ansehen', () => app.story([[w, 0], ...(done ? [[w, 1]] : [])]), { cls: 'btn ghost', icon: 'map' }))),
    h('ol.levels', {}, ls.map((l) => { const open = isUnlocked(p, l.id); return h('li', {}, h('button.level', { type: 'button', disabled: !open, class: (l.boss ? 'boss ' : '') + (nx === l ? 'now' : ''), onclick: () => app.levelDialog(l) }, h('span.num', {}, open ? l.index : icon('lock')), h('b', {}, l.name), h('small', {}, l.boss ? `Weltboss: ${W.boss.name}` : `${l.map.type === 'path' ? 'Fester Weg' : 'Freies Bauen'} · ${l.waves} Wellen`), stars(p.stars[l.id] || 0))); })),
    h('h2.sec', {}, 'Bonuslevel'), h('ol.levels', {}, bonus.map((l) => { const open = isUnlocked(p, l.id); return h('li', {}, h('button.level.bonus', { type: 'button', disabled: !open, onclick: () => app.levelDialog(l) }, h('span.num', {}, open ? icon('star', 'on') : icon('lock')), h('b', {}, l.name), h('small', {}, open ? BONUS_KINDS[l.bonus].name : `${BONUS_KINDS[l.bonus].name} · ab ${l.stars} Sternen`), stars(p.stars[l.id] || 0))); })));
  requestAnimationFrame(() => el.querySelector('.level.now')?.scrollIntoView({ block: 'center' })); return { el };
}

export function miniMap(map, seed, world, px = 6) {
  const m = generateMap(map, seed), p = WORLDS[world - 1].pal, k = Math.max(2, Math.floor(px * 18 / Math.max(m.w, m.h) * 1.6)), c = h('canvas.mini', { 'aria-hidden': 'true' }); c.width = m.w * k; c.height = m.h * k; const g = c.getContext('2d'); g.fillStyle = p.ground2; g.fillRect(0, 0, c.width, c.height);
  m.cells.forEach((v, i) => { const f = [null, p.path, p.deco2, p.accent, '#bff6ff'][v]; const pad = m.pads?.includes(i); if (!f && !pad) return; g.fillStyle = f || p.accent + '88'; g.fillRect((i % m.w) * k, ((i / m.w) | 0) * k, k, k); }); return c;
}
export function difficultyPicker(app, key, done = null) {
  let d = Math.min(4, Number(app.lastDiff ?? 0)); const info = h('p.hint', {}), box = h('div.diff', { role: 'group', 'aria-label': 'Schwierigkeitsgrad' }), sync = () => { [...box.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === d))); info.textContent = `${DIFFICULTIES[d].text} Skillpunkte ×${fmt(DIFFICULTIES[d].sp)}.`; };
  DIFFICULTIES.forEach((D, i) => box.append(h('button', { type: 'button', onclick: () => { d = i; app.lastDiff = i; sync(); } }, D.name, done?.(i) ? ' ✓' : ''))); sync(); return { el: h('div', {}, box, info), get value() { return d; } };
}
export function levelDialog(app, l) {
  const p = app.profile, W = WORLDS[l.world - 1], pick = difficultyPicker(app, l.id, (i) => p.cleared[`${l.id}:${i}`]), mask = p.stars[l.id] || 0;
  dialog({ title: l.name, cls: 'wide', body: h('div.lvl', {}, h('div.lvl-map', {}, miniMap(l.map, l.seed, l.world), h('small', {}, `${l.map.w} × ${l.map.h} Felder · ${l.map.type === 'path' ? 'Feste Gegnerwege' : 'Freies Bauen'}${l.map.spawns > 1 ? ` · ${l.map.spawns} Eingänge` : ''} · ${l.waves} Wellen`)), h('div.stack', {}, l.bonus && h('p', {}, `${BONUS_KINDS[l.bonus].name}: ${BONUS_KINDS[l.bonus].text}${l.allowed ? ' Erlaubt: ' + l.allowed.filter((t) => ELEMENTS.includes(t)).map((t) => TOWERS[t].name).join(', ') + ' und alle Supporttürme.' : ''}`), l.boss && !l.bonus && h('div.bossinfo', {}, img(bossSvg(l.world)), h('div', {}, h('b', {}, W.boss.name), W.boss.abil.map((a) => h('small', {}, `${BOSS_ABILITIES[a].name}: ${BOSS_ABILITIES[a].text}`)))), h('ul.obj', {}, l.tasks.map((o, i) => h('li', {}, icon('star', mask & (1 << i) ? 'on' : ''), objectiveText(o)))), pick.el)), actions: [{ label: 'Abbrechen' }, { label: 'Level starten', cls: 'btn primary', icon: 'play', run: () => app.start(campaignConfig(l.id, pick.value)) }] });
}

/* ---------- Weitere Modi ---------- */
export function endlessScreen(app) {
  const p = app.profile, pick = difficultyPicker(app, 'endless');
  return { el: h('div.screen.scroll', {}, topBar(app, 'Endlosmodus', 'Alle zehn Wellen ein Boss, alle zwanzig neue Fähigkeiten'), h('div.wrap', {}, pick.el, h('div.cards', {}, ENDLESS_MAPS.map((m) => h('button.card', { type: 'button', onclick: () => app.start(endlessConfig(m.id, pick.value)) }, miniMap(m.map, m.seed, m.world), h('b', {}, m.name), h('small', {}, `${m.map.w} × ${m.map.h} · ${m.map.type === 'path' ? 'Fester Weg' : 'Freies Bauen'} · ${m.map.spawns === 1 ? '1 Eingang' : m.map.spawns + ' Eingänge'}`), h('span.rec', {}, DIFFICULTIES.map((d, i) => p.records[`${m.id}:${i}`] ? h('small', {}, `${d.name}: Welle ${p.records[`${m.id}:${i}`].waves}`) : null), !DIFFICULTIES.some((_, i) => p.records[`${m.id}:${i}`]) && h('small', {}, 'Noch kein Rekord'))))))) };
}
export function randomScreen(app) {
  const WORDS = ['Asche', 'Birke', 'Donner', 'Eule', 'Falke', 'Glut', 'Hagel', 'Insel', 'Jade', 'Kupfer', 'Luchs', 'Moor', 'Nebel', 'Orkan', 'Perle', 'Quarz', 'Rabe', 'Silber', 'Tau', 'Ulme', 'Vulkan', 'Wolf', 'Zeder'], roll = () => WORDS[Math.floor(Math.random() * WORDS.length)] + '-' + Math.floor(Math.random() * 9000 + 1000);
  const inp = h('input', { type: 'text', maxLength: 30, value: roll(), 'aria-label': 'Seed' }), out = h('div.rand'), pick = difficultyPicker(app, 'random'); const show = () => { const c = randomConfig(inp.value || 'leer', 0); out.replaceChildren(miniMap(c.map, c.seed, c.world, 11), h('div.stack', {}, h('b', {}, `${c.map.w} × ${c.map.h} Felder · ${c.map.type === 'path' ? 'Feste Gegnerwege' : 'Freies Bauen'} · ${c.waves} Wellen`), h('p', {}, 'Wechselndes Wetter verändert zeitweise die Turmwerte.'), h('ul.fx', {}, c.ruleIds.map((r) => h('li', {}, `${RULES[r].name}: ${RULES[r].text}`))), c.allowed && h('p', {}, 'Türme: ' + c.allowed.map((t) => TOWERS[t].name).join(', ')))); }; inp.addEventListener('input', show); show();
  return { el: h('div.screen.scroll', {}, topBar(app, 'Zufallsmodus', 'Gleicher Seed, gleiche Karte'), h('div.wrap', {}, h('div.row.seed', {}, inp, btn('Würfeln', () => { inp.value = roll(); show(); app.audio.play('click'); }, { icon: 'dice' })), out, pick.el, btn('Partie starten', () => app.start(randomConfig(inp.value || 'leer', pick.value)), { cls: 'btn primary big', icon: 'play' }))) };
}
export function challengeScreen(app) {
  const p = app.profile;
  return { el: h('div.screen.scroll', {}, topBar(app, 'Herausforderungen', 'Jede Stufe zahlt ihre Belohnung einmal'), h('div.wrap', {}, Object.entries(CHALLENGE_KINDS).map(([k, K]) => [h('h2.sec', {}, K.name, h('small', {}, K.text)), h('div.chals', {}, CHALLENGES.filter((c) => c.kind === k).map((c) => h('article.chal', {}, miniMap(c.map, c.seed, c.world), h('div', {}, h('b', {}, c.name), h('small', {}, [c.allowed ? 'Nur ' + c.allowed.map((t) => TOWERS[t].name.replace('turm', '')).join(', ') : '', c.rules?.crystalMul ? `Kristall mit ${Math.round(c.rules.crystalMul * 100)} % Leben` : '', c.bossExtra ? 'Bosse zusätzlich mit ' + c.bossExtra.map((a) => BOSS_ABILITIES[a].name).join(', ') : '', c.map.pads ? `Nur ${c.map.pads} Bauplätze` : '', c.rules?.maxTowers ? `Höchstens ${c.rules.maxTowers} Türme` : '', c.rules?.noSell ? 'Kein Verkauf, keine Zinsen' : '', c.rules?.speedMul ? 'Gegner 45 % schneller' : '', c.map.spawns === 3 ? 'Drei Eingänge' : ''].filter(Boolean).join(' · ') || `${c.waves} Wellen`), h('div.tiers', {}, TIERS.map((t) => { const done = p.challenges[`${c.id}:${t.id}`], open = t.id === 1 || p.challenges[`${c.id}:${t.id - 1}`]; return h('button', { type: 'button', class: 't' + t.id + (done ? ' done' : ''), disabled: !open, onclick: () => app.start(challengeConfig(c.id, t.id)) }, done ? '✓ ' : '', t.name, h('small', {}, done ? 'bestanden' : open ? `+${t.sp} SP` : 'gesperrt')); }))))))]))) };
}

/* ---------- Aufgaben ---------- */
export function taskScreen(app) {
  const p = app.profile, draw = () => { const all = readyTasks(p); body.replaceChildren(...[all.length > 1 && btn(`Alle ${all.length} Belohnungen abholen`, () => { let s = 0; for (const t of all) s += claimTask(p, t.id); app.save(); app.audio.play('skillbig'); toast(`+${s} Skillpunkte`); draw(); }, { cls: 'btn primary big', icon: 'skill' }), h('p.hint', {}, 'Kampfwerte werden am Ende einer Partie gutgeschrieben.'), ...Object.entries(TASK_KINDS).flatMap(([k, n]) => [h('h2.sec', {}, n), h('ul.tasks', {}, TASKS.filter((t) => t.kind === k).sort((a, b) => !!p.tasks[a.id] - !!p.tasks[b.id]).map((t) => { const v = Math.min(t.goal, taskValue(p, t)), done = p.tasks[t.id]; return h('li', { class: done ? 'done' : taskReady(p, t) ? 'ready' : '' }, h('div', {}, h('b', {}, t.name), h('div.bar', { role: 'progressbar', 'aria-valuenow': v, 'aria-valuemax': t.goal, 'aria-label': t.name }, h('i', { style: { width: 100 * v / t.goal + '%' } })), h('small', {}, `${fmt(v)} / ${fmt(t.goal)}`)), done ? h('span.got', {}, '✓ erhalten') : btn(`+${t.sp} SP`, () => { const s = claimTask(p, t.id); if (!s) return; app.save(); app.audio.play('skill'); toast(`+${s} Skillpunkte`); draw(); }, { cls: 'btn ' + (taskReady(p, t) ? 'primary' : 'ghost'), disabled: !taskReady(p, t) })); }))])].filter(Boolean)); badge.replaceChildren(spBadge(app)); };
  const body = h('div.wrap'), badge = h('div'); draw(); return { el: h('div.screen.scroll', {}, topBar(app, 'Aufgaben', null, badge), body) };
}

/* ---------- Einstellungen und Hilfe ---------- */
export function settingsDialog(app, after) {
  const s = app.settings, ch = () => { app.applySettings(); app.save(); after?.(); };
  const range = (l, k, min, max, step, f) => { const o = h('output', {}, f(s[k])); return h('label.set', {}, h('span', {}, l), h('input', { type: 'range', min, max, step, value: s[k], oninput: (e) => { s[k] = Number(e.target.value); o.textContent = f(s[k]); ch(); } }), o); };
  const check = (l, k, t) => h('label.set.chk', {}, h('span', {}, l, t && h('small', {}, t)), h('input', { type: 'checkbox', checked: s[k], onchange: (e) => { s[k] = e.target.checked; ch(); } }));
  const sel = (l, k, o) => h('label.set', {}, h('span', {}, l), h('select', { onchange: (e) => { s[k] = e.target.value; ch(); } }, o.map(([v, n]) => h('option', { value: v, selected: s[k] === v }, n)))), P = (v) => Math.round(v * 100) + ' %';
  dialog({ title: 'Einstellungen', cls: 'wide', body: h('div.settings', {}, h('h3', {}, 'Ton'), range('Musik', 'music', 0, 1, .05, P), range('Effekte', 'sfx', 0, 1, .05, P), check('Stumm', 'mute'), h('h3', {}, 'Grafik'), sel('Grafikqualität', 'quality', [['auto', 'Automatisch'], ['hoch', 'Hoch'], ['mittel', 'Mittel'], ['niedrig', 'Niedrig']]), sel('Bewegungen', 'motion', [['auto', 'Wie im System'], ['voll', 'Voll'], ['reduziert', 'Reduziert']]), check('Schadenszahlen', 'numbers'), check('Raster immer zeigen', 'grid'), h('h3', {}, 'Bedienung'), check('Bauen bestätigen', 'confirmBuild', 'Auf Touchgeräten erst Vorschau, dann Schaltfläche'), check('Farbblind-Modus', 'colorblind', 'Symbole auf Türmen, eindeutige Balkenfarben'), range('Schriftgröße', 'font', .85, 1.4, .05, P), range('Schaltflächengröße', 'buttons', .9, 1.4, .05, P), range('Automatisches Speichern', 'autosave', 10, 60, 5, (v) => `alle ${v} s`)), actions: [{ label: 'Zurücksetzen', run: () => { Object.assign(s, DEFAULT_SETTINGS); ch(); settingsDialog(app, after); } }, { label: 'Fertig', cls: 'btn primary' }] });
}
export function helpDialog() {
  const R = (t, ...b) => h('section', {}, h('h3', {}, t), b.map((x) => h('p', {}, x)));
  dialog({ title: 'Spielhilfe', cls: 'wide', body: h('div.help', {}, R('Bauen', 'Tippe auf ein freies Feld und wähle unten einen Turm, oder ziehe den Turm auf die Karte. Auf freien Karten lenken Türme die Gegner um. Der letzte Weg zum Kristall lässt sich nie versperren.'), R('Aufwerten', `Türme steigen bis Stufe ${B.tower.maxLevel}. Ab Stufe ${B.tower.evolveLevel} nehmen sie ihre weiterentwickelte Form an. Einzelverbesserungen erhöhen Schaden, Tempo oder Reichweite. Pro Wert sind so viele Ränge möglich, wie der Turm Stufen hat. Ein Verkauf bringt 75 % des investierten Goldes zurück.`), R('Supporttürme', 'Auren wirken auf alle Angriffstürme im Radius. Bei gleichen Auren zählt die stärkste voll, die zweite zu 50 % und die dritte zu 25 %, weitere gar nicht. Verschiedene Auren addieren sich. Supporttürme verstärken einander nur durch bestimmte Endfähigkeiten.'), R('Gold', `Gegner und Wellen geben Gold. Nach jeder Welle bringt Erspartes ${Math.round(B.gold.interest * 100)} % Zinsen bis zu einer Obergrenze. Wer die nächste Welle früher startet, erhält einen kleinen Bonus.`), R('Kontrolleffekte', 'Nach Einfrieren, Betäubung oder Wurzeln sind Gegner kurz immun. Bosse sind deutlich widerstandsfähiger. Schwächungen eines Elements helfen nur Türmen desselben Elements.'), R('Skillpunkte', 'Skillpunkte gibt es am Ende jeder Partie, auch nach einer Niederlage, und für Aufgaben. Einmal erlernte Knoten bleiben für immer.'), h('section', {}, h('h3', {}, 'Tastatur'), h('dl.keys', {}, [['1 – 9', 'Turm wählen'], ['Pfeile', 'Feld wählen'], ['Eingabe', 'Bauen oder Turm öffnen'], ['Leertaste', 'Pause'], ['N', 'Nächste Welle'], ['F', 'Geschwindigkeit'], ['U / X', 'Aufwerten / Verkaufen'], ['W', 'Wellenvorschau'], ['+ / −', 'Zoom'], ['Esc', 'Abbrechen, Menü']].flatMap(([a, b]) => [h('dt', {}, a), h('dd', {}, b)])))), actions: [{ label: 'Verstanden', cls: 'btn primary' }] });
}

/* ---------- Erzählung ---------- */
export function storyOverlay(app, parts, then) {
  let i = 0; const box = h('div.story', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Erzählung' }); const show = () => { const [w, e] = parts[i], W = WORLDS[w - 1]; box.replaceChildren(img(sceneSvg(w, { shard: true, boss: !!e || w === 10, end: !!e }), 'story-bg'), h('div.story-t', {}, h('small', {}, `Welt ${w}`), h('h2', {}, W.name), h('p', {}, W.story[e]), btn(i < parts.length - 1 ? 'Weiter' : 'Fortfahren', () => { i++; if (i < parts.length) show(); else { box.remove(); then?.(); } }, { cls: 'btn primary', icon: 'play' }))); box.querySelector('button').focus(); }; document.body.append(box); show();
}

/* ---------- Ergebnis ---------- */
export function resultScreen(app, { cfg, sim, r, quit }) {
  const won = r.won, s = sim.s, obj = sim.objectives(), l = cfg.levelId && LEVEL_BY_ID.get(cfg.levelId), nx = l && !l.bonus && won ? LEVELS[LEVELS.indexOf(l) + 1] : null, all = l ? app.profile.stars[l.id] || 0 : 0;
  const again = () => app.start({ campaign: () => campaignConfig(cfg.levelId, cfg.difficulty), endless: () => endlessConfig(cfg.mapId, cfg.difficulty), random: () => randomConfig(cfg.seedText, cfg.difficulty), challenge: () => challengeConfig(cfg.challengeId, cfg.tier) }[cfg.mode]());
  const best = s.towers.slice().sort((a, b) => b.dmg - a.dmg)[0], ready = readyTasks(app.profile).length;
  return { el: h('div.screen.scroll.result', { class: won ? 'won' : 'lost', style: { '--scene': `url("${svgUrl(sceneSvg(cfg.world, { end: won, shard: won }))}")` } }, h('div.res-in', {}, h('small', {}, `${cfg.name} · ${DIFFICULTIES[cfg.difficulty].name}`), h('h1', {}, won ? 'Der Kristall leuchtet' : quit ? 'Partie beendet' : cfg.mode === 'endless' ? `Welle ${s.wave} war die letzte` : 'Der Kristall ist erloschen'), r.record && h('p.record', {}, `Neuer Rekord: ${s.stats.waves} Wellen`),
    cfg.mode === 'campaign' && h('ul.obj.big', {}, cfg.tasks.map((o, i) => h('li', {}, icon('star', all & (1 << i) ? 'on' : ''), h('span', {}, objectiveText(o), won && !obj[i].done && !(all & (1 << i)) && h('small', {}, ' noch offen'))))), h('dl.sum', {}, r.lines.map((x) => [h('dt', {}, x.label), h('dd', {}, '+' + x.sp)]), h('dt.t', {}, 'Skillpunkte'), h('dd.t', {}, '+' + r.sp)), h('p.hint', {}, `${fmt(s.stats.kills)} Gegner besiegt · ${s.stats.waves} Wellen abgewehrt${best && best.dmg > 0 ? ` · bester Turm: ${TOWERS[best.type].name} Stufe ${best.lv}` : ''}`),
    h('div.row.center', {}, nx && btn(`Weiter: ${nx.name}`, () => { app.go('world', { w: nx.world }, true); app.levelDialog(nx); }, { cls: 'btn primary', icon: 'play' }), btn('Nochmal', again, { cls: nx ? 'btn' : 'btn primary' }), btn('Skilltrees', () => app.go('skills'), { icon: 'skill' }), ready > 0 && btn(`${ready} Aufgaben abholbereit`, () => app.go('tasks'), { icon: 'task' }), btn('Hauptmenü', () => app.home(), { cls: 'btn ghost' })))) };
}

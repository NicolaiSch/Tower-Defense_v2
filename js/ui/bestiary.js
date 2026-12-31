// Gegner-Informationen: Bestiarium, Detailkarten, Wellenvorschau-Zeilen und Symbole. Nutzt dieselben Werte wie die Simulation.
import { h, btn, icon, dialog } from './dom.js';
import { ENEMIES, FOE_KINDS, TRAITS, elementProfile, controlResist } from '../../data/enemies.js';
import { BOSS_ABILITIES, bossInfo } from '../../data/bosses.js';
import { LORE, SHADOW_LORE } from '../../data/bestiary.js';
import { WORLDS } from '../../data/worlds.js';
import { TOWERS, ELEMENTS } from '../../data/towers.js';
import { foeStats } from '../enemies/enemies.js';
import { enemySvg } from '../rendering/art-enemies.js';
import { svgUrl } from '../rendering/sprites.js';
import { short } from '../core/util.js';

const n1 = (v) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 }).format(v), p0 = (v) => Math.round(v * 100) + ' %';
export const FACTS = { armor: ['▣', 'Rüstung'], shield: ['⬡', 'Schild'], heal: ['✚︎', 'Heilung'], control: ['⚓︎', 'Kontrollresistenz'] };
const tag = (cls, sym, text, title) => h('span.tag', { class: cls, title: title || text }, h('i', { 'aria-hidden': 'true' }, sym), text);
/** Resistenzen und Schwächen mit Symbol, Wort und Zahl: ohne Farbe verständlich. */
export const elementTags = (res) => ELEMENTS.filter((e) => res[e]).map((e) => (res[e] > 0 ? tag('res', TOWERS[e].symbol + '↓', `${TOWERS[e].short} −${p0(res[e])}`, `Resistenz: ${p0(res[e])} weniger Schaden durch ${TOWERS[e].short}`) : tag('weak', TOWERS[e].symbol + '↑', `${TOWERS[e].short} +${p0(-res[e])}`, `Schwäche: ${p0(-res[e])} mehr Schaden durch ${TOWERS[e].short}`)));
export const factTags = (v) => [v.armor > 0 && tag('', FACTS.armor[0], `Rüstung ${p0(v.armor)}`), v.sh > 0 && tag('', FACTS.shield[0], `Schild ${short(v.sh)}`), v.cr > 0 && tag('', FACTS.control[0], `Kontrolle −${p0(v.cr)}`, 'Kontrollresistenz')].filter(Boolean);
const abilityRow = (a, now) => h('li', { class: now === false ? 'later' : '' }, h('b', {}, BOSS_ABILITIES[a].name), ' ' + BOSS_ABILITIES[a].text);

/** Fasst gleiche Gruppen einer Welle für die Anzeige zusammen; die Gesamtzahl bleibt unverändert. */
export function mergeGroups(groups) { const m = new Map(); for (const g of groups) { const k = [g.k, g.w, g.name, Math.round(g.hp), g.tr.join(), g.res, g.gate.join(), g.elite].join('|'), o = m.get(k); if (o) o.n += g.n; else m.set(k, { ...g }); } return [...m.values()]; }
/** Zeile der Wellenvorschau für eine Gegnergruppe. */
export function groupRow(g, difficulty, gates) {
  const v = foeStats(g, difficulty), a = ENEMIES[g.k], info = a.boss ? bossInfo(g.k, g.w) : null;
  return h('div.wp-row', { class: a.boss ? 'boss' : g.elite ? 'elite' : '' }, h('img', { src: svgUrl(enemySvg(g.k, g.w)), alt: '' }), h('div', {}, h('b', {}, `${g.n}× ${g.name}`), h('small', {}, `${a.cat} · ${short(v.hp)} Leben · Tempo ${n1(v.speed)}${gates > 1 ? ` · ${g.gate.length === gates ? 'alle Eingänge' : 'Eingang ' + g.gate.map((i) => 'ABCDE'[i]).join(', ')}` : ''}`),
    h('div.tags', {}, elementTags(v.res), factTags(v), v.tr.filter((t) => t !== 'schild' && t !== 'resistenz').map((t) => tag('', TRAITS[t].symbol, TRAITS[t].name, TRAITS[t].text))),
    info && h('ul.abil', {}, info.phases.flatMap(([at, l]) => l.map((x) => h('li', {}, h('b', {}, BOSS_ABILITIES[x].name), at < 1 ? ` ab ${p0(at)} Leben` : ''))), (g.extra || []).map((x) => h('li', {}, h('b', {}, BOSS_ABILITIES[x].name), ' zusätzlich')))));
}

/* ---------- Bestiarium ---------- */
const KINDS = [...FOE_KINDS, 'mini', 'mid', 'boss'], isBoss = (k) => ['mini', 'mid', 'boss'].includes(k);
export function entry(kind, w) {
  const a = ENEMIES[kind], b = isBoss(kind) ? bossInfo(kind, w) : null, p = elementProfile(w, kind);
  return { kind, w, id: `${kind}:${w}`, name: b ? b.name : kind === 'schatten' ? a.name : WORLDS[w - 1].foes[kind], cat: a.cat, lore: b ? b.lore : kind === 'schatten' ? SHADOW_LORE : LORE[w - 1][kind], tip: b ? b.tip : a.tip, armor: b?.armor ?? a.armor, cr: b ? b.cr : controlResist(w, kind), res: p.res, weak: p.weak, phases: b?.phases || null, traits: a.traits || [], a };
}
export const allEntries = () => [...WORLDS.flatMap((W) => KINDS.map((k) => entry(k, W.id))), entry('schatten', 8)];
export function entryDialog(e, seen = true) {
  const a = e.a, list = (t, items) => items.length > 0 && [h('h3', {}, t), h('ul.fx', {}, items.map((x) => h('li', {}, x)))], strong = [e.armor >= 0.2 && 'Rüstung fängt leichte Treffer ab', a.speed >= 1.2 && 'Hohes Tempo', a.count > 1.5 && 'Große Anzahl', a.hp >= 3 && 'Sehr viele Lebenspunkte', e.cr >= 0.4 && 'Widersteht Kontrolleffekten', e.traits.includes('schild') && 'Trägt einen Schild', e.traits.includes('heiler') && 'Heilt Verbündete', e.res && `Resistent gegen ${TOWERS[e.res].short}`].filter(Boolean), weak = [e.weak && `Anfällig für ${TOWERS[e.weak].short} (+25 % Schaden)`, a.hp < 0.6 && 'Wenig Leben', a.speed <= 0.62 && 'Langsam', e.armor === 0 && 'Keine Rüstung', e.cr < 0.05 && 'Volle Wirkung von Kontrolleffekten'].filter(Boolean);
  dialog({ title: e.name, cls: 'wide', body: h('div.beast', {}, h('div.beast-pic', { style: { '--a': WORLDS[e.w - 1].pal.accent } }, h('img', { src: svgUrl(enemySvg(e.kind, e.w)), alt: `Illustration: ${e.name}` }), h('b', {}, e.cat), h('small', {}, WORLDS[e.w - 1].name), !seen && h('small', {}, 'Noch nicht besiegt')), h('div.stack', {}, h('p.lore', {}, e.lore),
    h('dl.stats.one', {}, [['Leben', `×${n1(a.hp)} eines Standardgegners`], ['Tempo', `${n1(a.speed)} Felder/s`], [`${FACTS.armor[0]} Rüstung`, p0(e.armor)], [`${FACTS.control[0]} Kontrollresistenz`, p0(e.cr)], ['Schaden am Kristall', String(a.dmg)]].flatMap(([x, y]) => [h('dt', {}, x), h('dd', {}, y)])),
    h('div.tags', {}, e.res && tag('res', TOWERS[e.res].symbol + '↓', `Resistenz: ${TOWERS[e.res].short} (15 %, ab Schwer 30 %)`), e.weak && tag('weak', TOWERS[e.weak].symbol + '↑', `Schwäche: ${TOWERS[e.weak].short}`), !e.res && !e.weak && tag('', '◈', e.kind === 'boss' ? 'Wechselnde Resistenzen im Kampf' : 'Keine Elementeigenschaften')),
    list('Stärken', strong), list('Schwächen', weak), e.traits.length > 0 && list('Besondere Fähigkeiten', e.traits.map((t) => `${TRAITS[t].symbol} ${TRAITS[t].name}: ${TRAITS[t].text}`)),
    e.phases && h('h3', {}, e.phases.length > 1 ? 'Kampfphasen' : 'Besondere Fähigkeit'), e.phases && e.phases.map(([at, l], i) => h('div.phase', {}, e.phases.length > 1 && h('small', {}, `Phase ${i + 1}: ${i ? 'ab ' + p0(at) + ' Leben' : 'von Beginn an'}`), h('ul.abil', {}, l.map((x) => abilityRow(x))))),
    h('h3', {}, 'Verteidigung'), h('p', {}, e.tip))), actions: [{ label: 'Schließen', cls: 'btn primary' }] });
}
export function bestiaryScreen(app, topBar) {
  const p = app.profile, all = allEntries(), box = h('div.wrap'), n = Object.keys(p.bestiary).length; let w = app.beastWorld || 1;
  const tabs = h('div.diff', { role: 'group', 'aria-label': 'Welt' }, WORLDS.map((W) => h('button', { type: 'button', 'data-w': W.id, onclick: () => { w = app.beastWorld = W.id; app.audio.play('click'); draw(); } }, W.name)));
  const card = (e) => { const seen = !!p.bestiary[e.id]; return h('button.foecard', { type: 'button', class: isBoss(e.kind) ? 'boss' : '', style: { '--a': WORLDS[e.w - 1].pal.accent }, onclick: () => entryDialog(e, seen) }, h('img', { src: svgUrl(enemySvg(e.kind, e.w)), alt: '', loading: 'lazy' }), h('b', {}, e.name), h('small', {}, e.cat), h('span.sym', { 'aria-label': e.weak ? `Schwäche: ${TOWERS[e.weak].short}` : '' }, e.weak && `${TOWERS[e.weak].symbol}↑`, e.armor >= .2 && ' ▣', e.cr >= .4 && ' ⚓︎'), seen && icon('check', 'seen')); };
  function draw() { for (const b of tabs.children) b.setAttribute('aria-pressed', String(Number(b.dataset.w) === w)); const l = all.filter((e) => e.w === w); box.replaceChildren(tabs, h('p.hint', {}, 'Symbol↑ Schwäche · ▣ starke Rüstung · ⚓︎ widersteht Kontrolle · Haken: bereits besiegt'), h('h2.sec', {}, 'Bosse'), h('div.foes', {}, l.filter((e) => isBoss(e.kind)).reverse().map(card)), h('h2.sec', {}, 'Gegner'), h('div.foes', {}, l.filter((e) => !isBoss(e.kind)).map(card))); }
  draw(); return { el: h('div.screen.scroll', {}, topBar(app, 'Bestiarium', `${n} von ${all.length} Gegnern besiegt`), box) };
}

/* ---------- Gegner und Boss im Kampf ---------- */
const CC = { freeze: 'Eingefroren', stun: 'Betäubt', root: 'Festgehalten' }, DOT = { burn: 'Brennt', cut: 'Nachwirkung' };
export function statusList(e) {
  const out = []; if (e.cc) out.push(['✱', `${CC[e.cc.k]} ${n1(Math.max(0, e.cc.t))} s`]); else if (e.imm > 0) out.push(['⚓︎', 'Kurz immun gegen Kontrolle']);
  let sl = 0; for (const k in e.sl) sl += e.sl[k].p; if (sl) out.push(['▼', 'Verlangsamt']); for (const d of e.dot) out.push(['▲', `${DOT[d.k] || 'Schaden über Zeit'}${d.n > 1 ? ` ×${d.n}` : ''}`]);
  if (Object.keys(e.vu).length || e.vs) out.push(['◎', 'Verwundbar']); if (Object.keys(e.ab).length) out.push(['▢', 'Rüstung gesenkt']); if (e.pl > 0) out.push(['▣', 'Gepanzert']); if (e.gd < 1) out.push(['⛨', `Geschützt (−${p0(1 - e.gd)} Schaden)`]); if (e.van > 0) out.push(['◌', 'Nicht anvisierbar']); if (e.sp > 0 || e.hs > 0 || e.gu > 0) out.push(['»', 'Beschleunigt']); if (e.gu < 0) out.push(['‹', 'Langsame Phase']); return out;
}
export function foePanel(e, close) {
  const a = ENEMIES[e.kind], refs = { hp: h('b'), bar: h('i'), st: h('div.tags'), tags: h('div.tags'), sh: h('dd') }, info = a.boss ? bossInfo(e.kind, e.w) : null; let key = '';
  const el = [h('header', {}, h('img', { src: svgUrl(enemySvg(e.kind, e.w)), alt: '' }), h('div', {}, h('h2', {}, e.name || a.name), h('small', {}, e.elite ? `Elitegegner · ${a.cat}` : a.cat)), btn(null, close, { cls: 'iconbtn', icon: 'close', aria: 'Schließen' })),
    h('div.foebar', {}, refs.bar, refs.hp), h('dl.stats.one', {}, h('dt', {}, 'Tempo'), h('dd', {}, `${n1(e.spd)} Felder/s`), h('dt', {}, `${FACTS.armor[0]} Rüstung`), h('dd', {}, p0(e.armor)), h('dt', {}, `${FACTS.shield[0]} Schild`), refs.sh, h('dt', {}, `${FACTS.control[0]} Kontrollresistenz`), h('dd', {}, p0(e.cr))), refs.tags,
    e.tr.length > 0 && h('ul.abil', {}, e.tr.map((t) => h('li', {}, h('b', {}, `${TRAITS[t].symbol} ${TRAITS[t].name}`), ' ' + TRAITS[t].text))), info && h('ul.abil', {}, info.phases.flatMap((q) => q[1]).map((x) => abilityRow(x))), h('h3.mini-h', {}, 'Aktive Wirkungen'), refs.st].filter(Boolean);
  const update = () => { refs.hp.textContent = `${short(Math.max(0, e.hp))} / ${short(e.max)}`; refs.bar.style.width = 100 * Math.max(0, e.hp) / e.max + '%'; refs.sh.textContent = e.sh > 0 ? short(e.sh) : 'keiner'; const s = statusList(e), k = JSON.stringify([s.map((x) => x[1]), e.res]); if (k === key) return; key = k; refs.st.replaceChildren(...(s.length ? s.map(([a1, b]) => tag('', a1, b)) : [h('small', {}, 'Keine')])); const t = elementTags(e.res || {}); refs.tags.replaceChildren(...(t.length ? t : [h('small', {}, 'Keine Elementresistenz oder -schwäche')])); };
  update(); return { el, update };
}
/** Eigene Anzeige für den ranghöchsten Boss auf dem Feld. */
export function bossBar() {
  const r = { name: h('b'), sub: h('small'), hp: h('i.hp'), sh: h('i.sh'), marks: h('div.marks'), st: h('div.tags'), warn: h('div.bosswarn', { role: 'status' }), wbar: h('i'), wtxt: h('b') }; r.warn.append(r.wbar, r.wtxt); const el = h('div.g-boss', {}, h('div.bb-head', {}, r.name, r.sub), h('div.bb-bar', {}, r.hp, r.sh, r.marks), r.st, r.warn); let id = 0, key = '';
  return { el, update(sim) {
    let e = null; for (const x of sim.s.enemies) if (x.boss && !x.dead && (!e || ENEMIES[x.kind].rank > ENEMIES[e.kind].rank)) e = x; el.classList.toggle('on', !!e); if (!e) { id = 0; return; }
    const I = bossInfo(e.kind, e.w); if (id !== e.id) { id = e.id; key = ''; r.name.textContent = I.name; r.marks.replaceChildren(...I.phases.slice(1).map(([a]) => h('i', { style: { left: a * 100 + '%' } }))); }
    r.hp.style.width = 100 * Math.max(0, e.hp) / e.max + '%'; r.sh.style.width = e.sh > 0 ? 100 * Math.min(1, e.sh / Math.max(1, e.shMax)) + '%' : '0'; const s = statusList(e), k = JSON.stringify([e.phase, s.map((x) => x[1].replace(/[\d,]+ s/, '')), e.res, Math.round(100 * e.hp / e.max), e.sh > 0]);
    if (k !== key) { key = k; r.sub.textContent = `${ENEMIES[e.kind].cat}${I.phases.length > 1 ? ` · Phase ${e.phase + 1} von ${I.phases.length}` : ''} · ${Math.max(1, Math.round(100 * e.hp / e.max))} %${e.sh > 0 ? ` · Schild ${short(e.sh)}` : ''}`; r.st.replaceChildren(...elementTags(e.res || {}), ...s.slice(0, 4).map(([a, b]) => tag('', a, b.replace(/ [\d,]+ s$/, '')))); }
    r.warn.classList.toggle('on', !!e.cast); if (e.cast) { r.wtxt.textContent = `⚠ ${BOSS_ABILITIES[e.cast.a].name}: ${BOSS_ABILITIES[e.cast.a].text}`; r.wbar.style.width = 100 * (1 - e.cast.t / e.cast.d) + '%'; }
  } };
}

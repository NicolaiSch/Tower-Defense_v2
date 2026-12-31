// Verschiebbare Skillkarte auf Canvas mit Minikarte, Detailansicht und Tastaturbedienung.
import { getTree, TREE_IDS, CENTER } from '../skills/build.js';
import { nodeState, canBuy, buyNode, totals, nextInLane } from '../skills/tree.js';
import { describe, EFFECTS, formatValue } from '../skills/effects.js';
import { TOWERS } from '../../data/towers.js';
import { h, btn, icon, confirmDialog, toast } from './dom.js';
import { towerIcon, towerSvg } from '../rendering/art-towers.js';
import { crystalSvg } from '../rendering/art-enemies.js';
import { svgUrl } from '../rendering/sprites.js';
import { clamp } from '../core/util.js';
import { GLYPH } from './glyphs.js';

const PATHS = Object.fromEntries(Object.entries(GLYPH).map(([k, d]) => [k, new Path2D(d)]));
const U = 54, SIZE = { normal: 17, ability: 24, mastery: 21, end: 28 }, TIER = { normal: 'Verbesserung', ability: 'Neue Fähigkeit', mastery: 'Meisterschaft', end: 'Endfähigkeit' }, TAU = Math.PI * 2;
export function skillScreen(app, start = 'fire') {
  const p = app.profile; let tree, id = start, cam = { x: 0, y: 0, z: 1 }, sel = null, raf = 0, dirty = true, alive = true, states = new Map(), mini, mscale = 1, t0 = 0;
  const cv = h('canvas.sk-canvas', { tabIndex: 0, role: 'application', 'aria-label': 'Skillkarte. Pfeiltasten wechseln den Knoten, Eingabe öffnet den Kauf.' }), g = cv.getContext('2d'), mm = h('canvas.sk-mini', { 'aria-hidden': 'true' }), mg = mm.getContext('2d');
  const sp = h('b'), prog = h('span'), panel = h('section.sk-panel', { 'aria-live': 'polite' }), tabs = h('nav.sk-tabs', { 'aria-label': 'Skilltree wählen' });
  const center = new Image(); center.onload = () => { dirty = true; };
  const root = h('div.screen.sk', {}, h('header.top', {}, btn('Zurück', () => app.back(), { cls: 'btn ghost', icon: 'back' }), h('div.sk-title', {}, h('h1', {}), prog), h('div.sp', { title: 'Verfügbare Skillpunkte' }, icon('skill'), sp)), tabs,
    h('div.sk-stage', {}, cv, h('div.sk-tools', {}, btn(null, () => zoom(1.35), { cls: 'iconbtn', icon: 'plus', aria: 'Vergrößern' }), btn(null, () => zoom(1 / 1.35), { cls: 'iconbtn', icon: 'minus', aria: 'Verkleinern' }), btn(null, () => { fit(); }, { cls: 'iconbtn', icon: 'center', aria: 'Auf den Turm zentrieren' })), mm,
      h('div.sk-legend', {}, h('span.l1', {}, 'Erlernt'), h('span.l2', {}, 'Verfügbar'), h('span.l3', {}, 'Gesperrt')), panel));

  function refresh() { states = new Map(tree.nodes.map((n) => [n.id, nodeState(p, n)])); sp.textContent = p.sp; const own = p.skills[id]?.length || 0; prog.textContent = `${own} von ${tree.nodes.length} Knoten`; drawMini(); dirty = true; for (const b of tabs.children) { const t = b.dataset.id, any = getTree(t).nodes.some((n) => n.cost <= p.sp && nodeState(p, n) === 'available'); b.classList.toggle('dot', any); } }
  function open(t) { id = t; tree = getTree(t); sel = null; root.querySelector('h1').textContent = tree.name; center.src = svgUrl(t === 'crystal' ? crystalSvg(1) : towerSvg(t, t === 'support' ? 1 : p.skills[t]?.length > 40 ? 15 : p.skills[t]?.length > 10 ? 8 : 4)); for (const b of tabs.children) { const on = b.dataset.id === t; b.setAttribute('aria-pressed', on); if (on) b.scrollIntoView({ block: 'nearest', inline: 'center' }); } refresh(); fit(); detail(); }
  for (const t of TREE_IDS) tabs.append(h('button', { type: 'button', 'data-id': t, 'aria-label': t === 'crystal' ? 'Elementarkristall' : TOWERS[t].name, title: t === 'crystal' ? 'Elementarkristall' : TOWERS[t].name, onclick: () => { app.audio.play('click'); open(t); } }, h('img', { src: svgUrl(t === 'crystal' ? crystalSvg(1) : towerIcon(t)), alt: '' })));

  /* ---------- Kamera ---------- */
  let W = 1, H = 1, D = 1; const ext = () => 9.6 * U;
  const minZ = () => Math.min(W, H) / (ext() * 2.15);
  function size() { const r = cv.getBoundingClientRect(); D = Math.min(devicePixelRatio || 1, app.settings.quality === 'niedrig' ? 1 : 2); W = r.width; H = r.height; if (!W) return; cv.width = W * D; cv.height = H * D; dirty = true; }
  function fit() { size(); cam = { x: 0, y: 0, z: Math.max(minZ(), id === 'crystal' ? .5 : Math.min(.62, minZ() * 1.5)) }; dirty = true; }
  function limit() { cam.z = clamp(cam.z, minZ(), 2.2); const e = ext(); cam.x = clamp(cam.x, -e, e); cam.y = clamp(cam.y, -e, e); dirty = true; }
  function zoom(f, sx = W / 2, sy = H / 2) { const x = (sx - W / 2) / cam.z + cam.x, y = (sy - H / 2) / cam.z + cam.y; cam.z *= f; limit(); cam.x = x - (sx - W / 2) / cam.z; cam.y = y - (sy - H / 2) / cam.z; limit(); }
  const hue = (n) => tree.branches.find((b) => b.id === n.branch).hue;

  /* ---------- Zeichnen ---------- */
  function shape(c, x, y, r, tier) { c.beginPath(); if (tier === 'ability') { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 - Math.PI / 2; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); } else if (tier === 'mastery') { c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); } else if (tier === 'end') { for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 - Math.PI / 2, q = i % 2 ? r * .74 : r; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); } else c.arc(x, y, r, 0, TAU); }
  function draw(t) {
    dirty = false; const z = cam.z; g.setTransform(D, 0, 0, D, 0, 0); g.fillStyle = '#0b0810'; g.fillRect(0, 0, W, H); g.translate(W / 2, H / 2); g.scale(z, z); g.translate(-cam.x, -cam.y);
    const x0 = cam.x - W / 2 / z, x1 = cam.x + W / 2 / z, y0 = cam.y - H / 2 / z, y1 = cam.y + H / 2 / z, vis = (x, y, r) => x > x0 - r && x < x1 + r && y > y0 - r && y < y1 + r, lod = z < .42;
    for (const b of tree.branches) { // Sektoren mit Zweignamen
      const a = b.angle, w = Math.PI / tree.branches.length, R = ext(); const q = g.createRadialGradient(0, 0, U * 1.4, 0, 0, R); q.addColorStop(0, `hsla(${b.hue},70%,55%,.16)`); q.addColorStop(1, `hsla(${b.hue},70%,45%,.02)`); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, a - w * .94, a + w * .94); g.closePath(); g.fill();
    }
    g.lineCap = 'round';
    for (const pass of [0, 1]) for (const [a, b] of tree.edges) {
      const n = tree.byId.get(b), m = a === CENTER ? { x: 0, y: 0 } : tree.byId.get(a), la = a === CENTER || states.get(a) === 'learned', on = la && states.get(b) === 'learned'; if ((pass === 1) !== on) continue; const ax = m.x * U, ay = m.y * U, bx = n.x * U, by = n.y * U; if (!vis((ax + bx) / 2, (ay + by) / 2, U * 3)) continue;
      const half = la || states.get(b) === 'learned'; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by);
      if (on) { g.strokeStyle = `hsla(${hue(n)},95%,62%,.28)`; g.lineWidth = 9; g.stroke(); g.strokeStyle = `hsl(${hue(n)},95%,78%)`; g.lineWidth = 3; } else { g.strokeStyle = half ? '#e3b95c' : '#333c52'; g.lineWidth = half ? 2.2 : 1.6; if (half) g.setLineDash([5, 5]); } g.stroke(); g.setLineDash([]);
    }
    if (center.complete && center.naturalWidth) g.drawImage(center, -U * 1.05, -U * 1.75, U * 2.1, U * (id === 'crystal' ? 2.75 : 2.98));
    const pulse = .5 + .5 * Math.sin(t * 3.2); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const n of tree.nodes) {
      const x = n.x * U, y = n.y * U, r = SIZE[n.tier], s = states.get(n.id), hu = hue(n); if (!vis(x, y, r * 2)) continue;
      if (lod && n.tier === 'normal') { g.fillStyle = s === 'learned' ? `hsl(${hu},95%,72%)` : s === 'available' ? '#e3b95c' : '#39435a'; g.beginPath(); g.arc(x, y, s === 'locked' ? 9 : 11, 0, TAU); g.fill(); continue; }
      if (s === 'learned') { g.fillStyle = `hsla(${hu},95%,60%,.25)`; g.beginPath(); g.arc(x, y, r * 1.55, 0, TAU); g.fill(); shape(g, x, y, r, n.tier); g.fillStyle = `hsl(${hu},80%,56%)`; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }
      else if (s === 'available') { const can = n.cost <= p.sp; if (can) { g.strokeStyle = `rgba(227,185,92,${.18 + pulse * .4})`; g.lineWidth = 5; shape(g, x, y, r + 5, n.tier); g.stroke(); } shape(g, x, y, r, n.tier); g.fillStyle = `hsl(${hu},35%,20%)`; g.fill(); g.strokeStyle = '#e3b95c'; g.lineWidth = 2.4; g.stroke(); }
      else { shape(g, x, y, r, n.tier); g.fillStyle = '#161c29'; g.fill(); g.strokeStyle = n.tier === 'normal' ? '#39435a' : '#5b678a'; g.lineWidth = 1.6; g.stroke(); }
      const q = r * (n.tier === 'normal' ? 1.05 : 1.12) / 24; g.save(); g.translate(x - 12 * q, y - 12 * q); g.scale(q, q); g.strokeStyle = s === 'learned' ? '#0c0a12' : s === 'available' ? '#ffe9b5' : '#77829c'; g.lineWidth = 2.4; g.lineCap = g.lineJoin = 'round'; g.stroke(PATHS[n.branch]); g.restore();
      if (s === 'learned') { g.fillStyle = '#ffe9b5'; g.beginPath(); g.arc(x + r * .74, y - r * .74, 7, 0, TAU); g.fill(); g.strokeStyle = '#241804'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + r * .74 - 3, y - r * .74); g.lineTo(x + r * .74 - .6, y - r * .74 + 2.6); g.lineTo(x + r * .74 + 3.4, y - r * .74 - 2.6); g.stroke(); }
      else { g.font = '700 11px system-ui'; const t = String(n.cost), w = g.measureText(t).width + 9; g.fillStyle = '#0c0a12'; g.beginPath(); g.roundRect(x - w / 2, y + r - 5, w, 14, 7); g.fill(); g.strokeStyle = s === 'available' ? '#e3b95c' : '#39435a'; g.lineWidth = 1; g.stroke(); g.fillStyle = s === 'available' ? '#ffe9b5' : '#8390ad'; g.fillText(t, x, y + r + 2.5); }
      if (n.id === sel) { g.strokeStyle = '#fff'; g.lineWidth = 2.6; g.beginPath(); g.arc(x, y, r + 9, 0, TAU); g.stroke(); }
      if (z > 1.05 && n.tier !== 'normal') { g.font = '600 11px system-ui'; g.fillStyle = '#dfe6f5'; g.strokeStyle = '#0a0d15'; g.lineWidth = 3; g.strokeText(n.name, x, y + r + 20); g.fillText(n.name, x, y + r + 20); }
    }
    g.setTransform(D, 0, 0, D, 0, 0); // Zweignamen in gleichbleibender Lesegröße
    for (const b of tree.branches) { const d = (z < .8 ? 9.1 : 5) * U, X = (Math.cos(b.angle) * d * (z < .8 ? 1.02 : .34) - cam.x) * z + W / 2, Y = (Math.sin(b.angle) * d * (z < .8 ? 1.02 : .34) - cam.y) * z + H / 2; if (X < -W * .45 || Y < -20 || X > W * 1.45 || Y > H + 20) continue; g.font = `600 ${13 * app.settings.font}px system-ui`; const w = g.measureText(b.name).width + 16, xx = clamp(X, w / 2 + 4, W - w / 2 - 4); g.fillStyle = 'rgba(10,13,21,.84)'; g.beginPath(); g.roundRect(xx - w / 2, Y - 12, w, 24, 12); g.fill(); g.strokeStyle = `hsl(${b.hue},70%,60%)`; g.lineWidth = 1.2; g.stroke(); g.fillStyle = `hsl(${b.hue},90%,84%)`; g.fillText(b.name, xx, Y + 1); }
    frameMini();
  }
  let miniBg; function drawMini() { const S = 118; mm.width = mm.height = S * 2; miniBg = document.createElement('canvas'); miniBg.width = miniBg.height = S * 2; mini = miniBg.getContext('2d'); mscale = S / (ext()); mini.translate(S, S); for (const n of tree.nodes) { const s = states.get(n.id); mini.fillStyle = s === 'learned' ? `hsl(${hue(n)},95%,70%)` : s === 'available' ? '#e3b95c' : '#3a445c'; mini.beginPath(); mini.arc(n.x * U * mscale, n.y * U * mscale, n.tier === 'normal' ? 2.6 : 4.6, 0, TAU); mini.fill(); } }
  function frameMini() { const S = 118; mg.clearRect(0, 0, S * 2, S * 2); mg.drawImage(miniBg, 0, 0); mg.strokeStyle = '#fff'; mg.lineWidth = 2.4; mg.strokeRect(S + (cam.x - W / 2 / cam.z) * mscale, S + (cam.y - H / 2 / cam.z) * mscale, W / cam.z * mscale, H / cam.z * mscale); }
  function loop(t) { if (!alive) return; t /= 1000; const live = app.motion && tree.nodes.some((n) => states.get(n.id) === 'available' && n.cost <= p.sp); if (dirty || (live && t - t0 > .05)) { t0 = t; draw(t); } raf = requestAnimationFrame(loop); }

  /* ---------- Detailansicht ---------- */
  function detail() {
    panel.replaceChildren(); const n = sel && tree.byId.get(sel); panel.classList.toggle('open', !!n);
    if (!n) { panel.append(h('p.hint', {}, 'Tippe auf einen Knoten, um Wirkung und Kosten zu sehen.')); return; }
    const s = states.get(n.id), c = canBuy(p, n), now = totals(id, p.skills[id]), nx = nextInLane(n), br = tree.branches.find((b) => b.id === n.branch), sup = tree.support, mine = tree.nodes.filter((m) => m.branch === n.branch && states.get(m.id) === 'learned');
    const req = [...tree.adj.get(n.id)].map((l) => (l === CENTER ? { name: tree.name, ok: true } : { name: tree.byId.get(l).name, ok: states.get(l) === 'learned' }));
    panel.append(h('header', {}, h('div', {}, h('small', { style: { color: `hsl(${br.hue},85%,76%)` } }, `${br.name} · ${TIER[n.tier]}`), h('h2', {}, n.name)), btn(null, () => { sel = null; dirty = true; detail(); }, { cls: 'iconbtn', icon: 'close', aria: 'Details schließen' })),
      h('ul.fx', {}, n.desc.map((d) => h('li', {}, d))), n.cond && h('p.hint', {}, n.cond),
      s === 'learned' ? h('p.learned', {}, icon('skill'), 'Dauerhaft erlernt') : h('div.buy', {}, btn(`Für ${n.cost} ${n.cost === 1 ? 'Skillpunkt' : 'Skillpunkte'} erlernen`, () => buy(n), { cls: 'btn primary', icon: 'skill', disabled: !c.ok }), !c.ok && h('small.warn', {}, c.why)),
      h('dl', {}, mine.length > 0 && [h('dt', {}, `Bereits erlernt in ${br.name}`), h('dd', {}, mine.map((m) => m.name).join(', '))], Object.entries(n.fx).filter(([k]) => EFFECTS[k][0] !== 'f').flatMap(([k, v]) => [h('dt', {}, 'Aktuelle Wirkung'), h('dd', {}, describe(k, now[k] || 0, sup)), s !== 'learned' && h('dt', {}, 'Nach dem Kauf'), s !== 'learned' && h('dd.good', {}, formatValue(k, (now[k] || 0) + v) + ' insgesamt')]),
        nx && h('dt', {}, 'Nächste Verbesserung'), nx && h('dd', {}, `${nx.name}: ${nx.desc.join('; ')} (${nx.cost} SP)`), h('dt', {}, 'Voraussetzung'), h('dd', {}, 'Einer dieser Knoten: ', req.map((r, i) => [i ? ', ' : '', h('span', { class: r.ok ? 'good' : '' }, (r.ok ? '✓ ' : '') + r.name)]))));
  }
  function buy(n) {
    const run = () => { const r = buyNode(p, id, n.id); if (!r.ok) { toast(r.why, 'bad'); app.audio.play('error'); return; } app.save(); app.audio.play(n.tier === 'normal' ? 'skill' : 'skillbig'); refresh(); detail(); panel.querySelector('button')?.focus({ preventScroll: true }); };
    if (n.tier === 'normal' && n.cost < 8) run(); else confirmDialog(`${n.name} erlernen?`, h('div', {}, h('ul.fx', {}, n.desc.map((d) => h('li', {}, d))), h('p', {}, `Kosten: ${n.cost} Skillpunkte. Danach bleiben ${p.sp - n.cost}.`), h('p.warn', {}, 'Die Entscheidung ist dauerhaft. Skillpunkte lassen sich nicht zurückholen.')), 'Dauerhaft erlernen', run);
  }
  function select(n, move) { sel = n?.id || null; if (n && move) { cam.x = n.x * U; cam.y = n.y * U; limit(); } dirty = true; detail(); if (n) reveal(n); }
  /** Schiebt den gewählten Knoten aus dem Bereich, den die Detailansicht verdeckt. */
  function reveal(n) {
    const a = cv.getBoundingClientRect(), b = panel.getBoundingClientRect(), x = (n.x * U - cam.x) * cam.z + W / 2, y = (n.y * U - cam.y) * cam.z + H / 2, l = b.left - a.left, t = b.top - a.top; if (!b.width || x < l - 30 || y < t - 30) return;
    if (b.width > W * .7) cam.y += (y - t / 2) / cam.z; else cam.x += (x - l / 2) / cam.z; dirty = true;
  }

  /* ---------- Eingabe ---------- */
  const ptr = new Map(); let moved = 0, pinch = 0;
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.offsetX, e.offsetY]); moved = ptr.size > 1 ? 99 : 0; pinch = 0; });
  cv.addEventListener('pointermove', (e) => { const o = ptr.get(e.pointerId); if (!o) return; const dx = e.offsetX - o[0], dy = e.offsetY - o[1]; ptr.set(e.pointerId, [e.offsetX, e.offsetY]); moved += Math.abs(dx) + Math.abs(dy); if (ptr.size === 1) { if (moved > 6) { cam.x -= dx / cam.z; cam.y -= dy / cam.z; limit(); } } else { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; } });
  const up = (e) => { if (!ptr.delete(e.pointerId)) return; pinch = 0; if (e.type === 'pointerup' && moved <= 8 && !ptr.size) { const x = (e.offsetX - W / 2) / cam.z + cam.x, y = (e.offsetY - H / 2) / cam.z + cam.y; let best = null, bd = 26 / Math.min(1, cam.z); for (const n of tree.nodes) { const d = Math.hypot(n.x * U - x, n.y * U - y) - SIZE[n.tier] * .4; if (d < bd) { bd = d; best = n; } } app.audio.play('click'); select(best, best && cam.z < .5); if (best && cam.z < .5) { cam.z = .8; limit(); } } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0014), e.offsetX, e.offsetY); }, { passive: false });
  const miniGo = (e) => { if (e.buttons || e.type === 'pointerdown') { cam.x = (e.offsetX - 59) * 2 / mscale; cam.y = (e.offsetY - 59) * 2 / mscale; limit(); } }; mm.addEventListener('pointerdown', miniGo); mm.addEventListener('pointermove', miniGo);
  cv.addEventListener('keydown', (e) => {
    const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; if (e.key === '+' || e.key === '-') { zoom(e.key === '+' ? 1.25 : .8); return; } if (e.key === 'Enter' && sel) { e.preventDefault(); const n = tree.byId.get(sel); if (canBuy(p, n).ok) buy(n); else toast(canBuy(p, n).why); return; } if (!dir) return; e.preventDefault();
    const c = sel ? tree.byId.get(sel) : { x: 0, y: 0 }; let best = null, bs = 1e9; for (const n of tree.nodes) { const dx = n.x - c.x, dy = n.y - c.y, f = dx * dir[0] + dy * dir[1], q = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0]); if (f > .2 && f + q * 2 < bs) { bs = f + q * 2; best = n; } } if (best) { if (cam.z < .7) cam.z = .8; select(best, true); }
  });
  const ro = new ResizeObserver(() => { size(); limit(); }); ro.observe(cv);
  requestAnimationFrame(() => { open(start); raf = requestAnimationFrame(loop); });
  return { el: root, destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); }, debug: { get cam() { return cam; }, select, get tree() { return tree; } } };
}

// Eigene SVG-Grafiken der Türme. 15 unterscheidbare Stufen, ab Stufe 8 die weiterentwickelte Form.
import { TOWERS, evolveLevel } from '../../data/towers.js';
import { SPECS } from '../../data/support.js';

const mix = (a, b, t) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export { mix };
const poly = (pts, f, x = '') => `<polygon points="${pts}" fill="${f}" ${x}/>`;
const path = (d, f, x = '') => `<path d="${d}" fill="${f}" ${x}/>`;
const line = (d, c, w, x = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
const circ = (x, y, r, f, o = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${o}/>`;
const ell = (x, y, a, b, f, o = '') => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${o}/>`;
const both = (s) => `${s}<g transform="matrix(-1 0 0 1 100 0)">${s}</g>`;

const BODY = {
  fire: (c, e, t) => `
    ${path('M35 98 L41 64 H59 L65 98Z', 'url(#st)', 'stroke="#120c0c" stroke-width="1.5"')}
    ${line('M42 78 H58 M39 90 H61', '#0006', 1.6)}
    ${path('M46 95 C44 84 56 84 54 95Z', c.g)}
    ${e ? both(path('M35 60 C16 58 8 40 12 22 C18 34 24 36 27 32 C27 42 33 46 40 50Z', 'url(#el)', `stroke="${c.g}" stroke-width="1.2"`)) + both(path('M36 58 C25 55 19 46 18 38 C24 45 30 46 38 52Z', c.g, 'opacity=".75"')) : ''}
    ${path('M29 52 H71 L64 67 H36Z', 'url(#mt)', 'stroke="#120c0c" stroke-width="1.5"')}
    ${ell(50, 52, 21, 5.5, '#2a100a')}
    ${path(e ? 'M31 52 C26 32 42 30 42 8 C56 16 54 28 61 22 C72 34 72 46 68 52Z' : `M36 52 C31 ${40 - t * 4} 45 34 45 ${20 - t * 4} C58 28 66 40 64 52Z`, 'url(#el)')}
    ${path(e ? 'M40 52 C36 40 48 36 50 22 C60 34 62 44 58 52Z' : 'M43 52 C40 43 49 39 50 31 C58 39 59 46 56 52Z', c.g)}
    ${path('M47 52 C45 46 50 43 51 38 C55 44 55 48 53 52Z', '#fff', 'opacity=".9"')}`,
  ice: (c, e, t) => `
    ${both(poly(e ? '30,97 14,62 20,36 34,66 38,97' : `34,97 23,74 28,${62 - t * 6} 38,76 42,97`, 'url(#el)', `stroke="${c.g}" stroke-width=".8" opacity=".92"`))}
    ${both(poly(e ? '30,97 20,36 24,66 34,97' : '34,97 28,64 31,78 39,97', '#ffffff', 'opacity=".28"'))}
    ${e ? both(poly('38,80 27,50 33,24 42,56', 'url(#el)', `stroke="${c.g}" stroke-width=".8"`)) : ''}
    ${poly(e ? '36,97 38,34 50,4 62,34 64,97' : `38,97 40,50 50,${28 - t * 5} 60,50 62,97`, 'url(#el)', `stroke="${c.g}" stroke-width="1.2"`)}
    ${poly(e ? '50,4 62,34 64,97 52,97' : `50,${28 - t * 5} 60,50 62,97 52,97`, '#0a2b47', 'opacity=".32"')}
    ${poly(e ? '50,4 38,34 43,97 47,97' : `50,${28 - t * 5} 40,50 44,97 47,97`, '#fff', 'opacity=".5"')}
    ${line('M42 64 L50 58 L58 64 M42 78 L50 72 L58 78', '#ffffff99', 1.4)}`,
  lightning: (c, e, t) => `
    ${path('M39 98 L45 54 H55 L61 98Z', 'url(#st)', 'stroke="#0c0a14" stroke-width="1.5"')}
    ${[64, 73, 82].map((y, i) => `<rect x="${39 - i * 1.5}" y="${y}" width="${22 + i * 3}" height="5" rx="2.5" fill="url(#mt)" stroke="#0c0a14"/>`).join('')}
    ${e ? both(line('M44 58 C24 54 16 40 20 16', 'url(#mt)', 6) + line('M44 58 C24 54 16 40 20 16', '#0c0a14', 1, 'opacity=".5"') + circ(20, 15, 5, c.g)) + line('M22 16 L33 24 L31 17 L42 28 M78 16 L67 24 L69 17 L58 28', c.g, 1.8) : both(line('M45 57 C35 54 33 46 35 38', 'url(#mt)', 4))}
    ${circ(50, e ? 34 : 40 - t * 2, e ? 17 : 12 + t * 2, 'url(#el)', `stroke="${c.g}" stroke-width="1.2"`)}
    ${path(e ? 'M53 20 L41 37 H49 L45 50 L60 31 H52Z' : 'M52 30 L43 42 H49 L46 51 L57 38 H51Z', '#fff')}`,
  // Wuchtiger Steinkreis, der einen Felsbrocken über einer glühenden Bernsteinader hält
  earth: (c, e, t) => `
    ${path(e ? 'M26 98 L30 66 L42 58 H58 L70 66 L74 98Z' : 'M32 98 L36 72 L44 66 H56 L64 72 L68 98Z', 'url(#st)', 'stroke="#17110b" stroke-width="1.6"')}
    ${line(e ? 'M36 92 L42 78 L38 68 M64 94 L58 80 L63 68 M50 96 V84' : 'M42 94 L46 82 L43 74 M58 94 L55 84', c.g, 2.2)}
    ${both(poly(e ? '30,74 12,66 8,40 18,24 28,34 26,54 36,64' : `36,78 24,72 21,${56 - t * 4} 28,${44 - t * 4} 34,52 33,64 40,70`, 'url(#mt)', 'stroke="#17110b" stroke-width="1.5"') + poly(e ? '12,40 18,24 22,36 17,50' : `24,${57 - t * 4} 28,${44 - t * 4} 30,54 28,62`, '#fff', 'opacity=".22"'))}
    ${ell(50, e ? 62 : 68, e ? 17 : 13, e ? 5 : 4, c.g, 'opacity=".85"')}
    ${poly(e ? '50,10 68,18 74,36 64,52 44,54 28,42 30,22' : `50,${34 - t * 5} 62,${39 - t * 4} 66,51 59,62 44,63 35,54 38,${40 - t * 4}`, '#8a7f74', 'stroke="#17110b" stroke-width="1.8"')}
    ${poly(e ? '50,10 68,18 56,30 38,26' : `50,${34 - t * 5} 62,${39 - t * 4} 54,46 41,45`, '#c9bdab')}
    ${poly(e ? '68,18 74,36 64,52 56,30' : `62,${39 - t * 4} 66,51 59,62 54,46`, '#4c443d')}
    ${line(e ? 'M38 26 L46 38 L40 48 M46 38 L56 42 L60 50' : 'M41 46 L47 53 L45 61 M47 53 L56 55', c.g, e ? 2.6 : 2)}
    ${e ? both(poly('16,20 22,8 28,20 22,28', 'url(#el)', `stroke="${c.g}" stroke-width=".8"`)) + circ(50, 36, 4.2, c.g) : ''}`,
  // Stufe 1 und 2: universeller Elementarkern mit vier Splittern für die vier Grundboni
  support: (c, e, t) => `
    ${path('M38 98 L44 74 H56 L62 98Z', 'url(#st)', 'stroke="#12101c" stroke-width="1.5"')}
    ${path('M32 74 C34 66 66 66 68 74 L62 80 H38Z', 'url(#mt)', 'stroke="#12101c" stroke-width="1.4"')}
    <ellipse cx="50" cy="52" rx="25" ry="8" fill="none" stroke="${c.g}" stroke-width="1.6" opacity=".8" transform="rotate(-16 50 52)"/>
    ${circ(50, 52, 13, 'url(#el)', `stroke="${c.g}" stroke-width="1.4"`)}${circ(46, 47, 3.4, '#fff', 'opacity=".85"')}
    ${poly('50,28 54,34 50,40 46,34', '#ff7a5c')}${poly('74,46 78,52 74,58 70,52', '#35bdf2')}${poly('26,46 30,52 26,58 22,52', '#23d3a0')}${poly('50,64 54,69 50,74 46,69', '#a86bff')}`,
  kraft: (c, e, t) => `
    ${e ? both(path('M36 92 C18 84 12 58 18 28 C24 48 30 58 40 62Z', 'url(#mt)', 'stroke="#1a0b0d" stroke-width="1.2"') + path('M31 80 C21 72 18 56 20 42 C25 54 30 62 37 66Z', c.c, 'opacity=".7"')) : ''}
    ${poly(e ? '34,98 38,26 50,8 62,26 66,98' : `37,98 41,44 50,${32 - t * 4} 59,44 63,98`, 'url(#st)', 'stroke="#1a0b0d" stroke-width="1.6"')}
    ${poly(e ? '50,8 62,26 66,98 54,98' : `50,${32 - t * 4} 59,44 63,98 53,98`, '#000', 'opacity=".28"')}
    ${path(e ? 'M50 24 L58 36 L54 34 V66 L60 66 V71 H54 V80 H46 V71 H40 V66 H46 V34 L42 36Z' : 'M50 46 L56 55 L53 54 V74 H57 V78 H53 V85 H47 V78 H43 V74 H47 V54 L44 55Z', 'url(#el)', `stroke="${c.g}" stroke-width="1"`)}
    ${both(line(e ? 'M36 90 L46 86' : 'M38 92 L46 89', c.g, 1.6))}`,
  tempo: (c, e, t) => `
    ${path('M38 98 L44 70 H56 L62 98Z', 'url(#st)', 'stroke="#17120a" stroke-width="1.5"')}
    ${e ? `<g fill="none" stroke="url(#mt)" stroke-width="3.5"><ellipse cx="50" cy="42" rx="38" ry="14" transform="rotate(-24 50 42)"/><ellipse cx="50" cy="42" rx="38" ry="14" transform="rotate(24 50 42)"/></g>` : ''}
    ${circ(50, e ? 42 : 48, e ? 25 : 20 + t * 2, 'url(#mt)', 'stroke="#17120a" stroke-width="1.5"')}
    ${circ(50, e ? 42 : 48, e ? 20 : 15.5 + t * 2, '#1d1808')}
    ${circ(50, e ? 42 : 48, e ? 20 : 15.5 + t * 2, 'url(#el)', 'opacity=".55"')}
    ${Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, r = e ? 17 : 13 + t * 2, y = e ? 42 : 48; return circ((50 + Math.sin(a) * r).toFixed(1), (y - Math.cos(a) * r).toFixed(1), i % 3 ? 0.9 : 1.7, c.g); }).join('')}
    ${line(e ? 'M50 42 V28 M50 42 L60 48' : 'M50 48 V38 M50 48 L57 52', '#fff', 2.6)}${circ(50, e ? 42 : 48, 2.4, c.g)}`,
  krit: (c, e, t) => `
    ${path('M40 98 C44 84 42 76 45 64 H55 C58 76 56 84 60 98Z', 'url(#st)', 'stroke="#170b15" stroke-width="1.5"')}
    ${e ? both(poly('32,34 6,16 24,42', 'url(#mt)') + poly('30,46 4,48 28,54', 'url(#mt)') + poly('40,24 30,0 48,20', 'url(#mt)')) : ''}
    ${path(e ? 'M14 42 C28 16 72 16 86 42 C72 68 28 68 14 42Z' : `M${24 - t * 3} 48 C36 28 64 28 ${76 + t * 3} 48 C64 68 36 68 ${24 - t * 3} 48Z`, 'url(#mt)', 'stroke="#170b15" stroke-width="1.6"')}
    ${path(e ? 'M22 42 C34 24 66 24 78 42 C66 60 34 60 22 42Z' : 'M31 48 C40 35 60 35 69 48 C60 61 40 61 31 48Z', '#fff2fb')}
    ${circ(50, e ? 42 : 48, e ? 13 : 9.5, 'url(#el)')}${poly(e ? '50,31 53,42 50,53 47,42' : '50,40 52.4,48 50,56 47.6,48', '#1a0616')}${circ(46, e ? 37 : 44.5, 2.2, '#fff')}
    <circle cx="50" cy="${e ? 42 : 48}" r="${e ? 31 : 23}" fill="none" stroke="${c.g}" stroke-width="1.8" stroke-dasharray="${e ? '30 18.7' : '22 14.1'}" stroke-dashoffset="${e ? 15 : 11}"/>${line(e ? 'M50 5 V15 M50 69 V79 M13 42 H23 M77 42 H87' : 'M50 20 V29 M50 67 V76 M22 48 H31 M69 48 H78', c.g, 2.4)}`,
  reichweite: (c, e, t) => `
    ${path(e ? 'M30 98 L36 62 H64 L70 98Z' : 'M36 98 L41 66 H59 L64 98Z', 'url(#st)', 'stroke="#0a0f1a" stroke-width="1.5"')}
    ${path(e ? 'M28 64 A22 22 0 0 1 72 64Z' : 'M34 68 A16 16 0 0 1 66 68Z', 'url(#mt)', 'stroke="#0a0f1a" stroke-width="1.5"')}
    <g transform="rotate(${e ? -38 : -32} 50 54)"><rect x="${46}" y="46" width="${e ? 40 : 30 + t * 4}" height="13" rx="3" fill="url(#mt)" stroke="#0a0f1a" stroke-width="1.4"/><rect x="${e ? 82 : 72 + t * 4}" y="43" width="7" height="19" rx="2" fill="url(#mt)" stroke="#0a0f1a"/><ellipse cx="${e ? 89 : 79 + t * 4}" cy="52.5" rx="3" ry="8.5" fill="url(#el)" stroke="${c.g}"/></g>
    ${e ? `<ellipse cx="44" cy="30" rx="34" ry="11" fill="none" stroke="${c.c}" stroke-width="2.4" transform="rotate(-14 44 30)"/>` + path('M40 14 L43.5 25 L54 28 L43.5 31 L40 42 L36.5 31 L26 28 L36.5 25Z', c.g) : path('M36 34 L38 41 L45 43 L38 45 L36 52 L34 45 L27 43 L34 41Z', c.g)}
    <g fill="none" stroke="${c.g}" stroke-width="1.8">${[0, 1, ...(e ? [2] : [])].map((i) => `<path d="M${28 - i * 7} ${26 - i * 6} A${24 + i * 9} ${24 + i * 9} 0 0 1 ${72 + i * 7} ${26 - i * 6}" opacity="${1 - i * .25}"/>`).join('')}</g>`,
};

/** Liefert das SVG eines Turms auf einer bestimmten Stufe (Sichtfeld 100 × 130). */
export function towerSvg(type, lv = 1, spec = null) {
  // Supportturm: Stufe 2 hebt den Schwerpunkt farblich hervor, ab Stufe 3 bestimmt die Spezialisierung Form und Farbe.
  const sp = type === 'support' && spec ? SPECS[spec] : null, body = sp && lv >= 3 ? spec : type;
  const d = sp ? { ...TOWERS[type], color: sp.color, glow: sp.glow } : TOWERS[type], ev = evolveLevel(type), e = lv >= ev, t = Math.min(1, (lv - 1) / 6), k = (lv - 1) / 14;
  const c = { c: mix(d.color, '#ffffff', k * 0.12), g: d.glow }, dark = mix(d.color, '#0a0610', 0.55 - k * 0.2);
  const tiers = lv >= 12 ? 3 : lv >= 5 ? 2 : 1, trim = type === 'support' ? (lv >= 10 ? '#ffdc7e' : '#dcae4e') : lv >= 10 ? '#f1c65b' : lv >= 5 ? '#c08a52' : '#8a7560';
  const R = e ? lv - ev + 1 : lv - 1;
  let base = ell(50, 116, 43, 10, '#000', 'opacity=".4"');
  const w = [40, 35, 30];
  for (let i = 0; i < tiers; i++) { const y = 113 - i * 6; base += path(`M${50 - w[i]} ${y - 6} V${y} A${w[i]} ${w[i] * 0.24} 0 0 0 ${50 + w[i]} ${y} V${y - 6}Z`, 'url(#st)', 'stroke="#0b0d13" stroke-width="1.2"') + ell(50, y - 6, w[i], w[i] * 0.24, 'url(#sp)', `stroke="${trim}" stroke-width="${i === tiers - 1 ? 1.6 : 0.9}"`); }
  const up = (tiers - 1) * 6;
  let deco = '';
  for (let i = 0; i < R; i++) { const a = Math.PI * (0.5 + (i - (R - 1) / 2) * 0.13), x = 50 + Math.cos(a) * 39, y = 109.5 + Math.sin(a) * 9; deco += `<rect x="${(x - 1.7).toFixed(1)}" y="${(y - 2.6).toFixed(1)}" width="3.4" height="5.2" rx="1" fill="${c.g}"/>`; }
  if (lv >= 3) deco += both(`<path d="M16 ${104 - up * .4} V${92 - up * .4}" stroke="${trim}" stroke-width="2.4"/>` + circ(16, 89 - up * .4, 3.4 + k * 1.5, c.g));
  if (lv >= 6 && !e || lv >= 9) deco += both(path(`M27 ${100 - up} L30 ${78 - up} L35 ${100 - up}Z`, trim, 'stroke="#0b0d13" stroke-width=".8"'));
  let over = '';
  if (lv === 7 || lv >= 11) over += both(poly('10,70 14,61 18,70 14,79', 'url(#el)', `stroke="${c.g}" stroke-width=".8"`));
  if (lv >= 13) over += both(poly('4,46 7,39 10,46 7,53', 'url(#el)', `stroke="${c.g}" stroke-width=".8"`));
  const halo = lv >= 14 ? `<circle cx="50" cy="42" r="45" fill="none" stroke="${c.g}" stroke-width="1.4" stroke-dasharray="${lv >= 15 ? '14 5 3 5' : '4 7'}" opacity=".8"/>` : '';
  const crown = lv >= 15 ? path('M38 4 L42 -7 L46 1 L50 -10 L54 1 L58 -7 L62 4Z', '#ffd86b', 'stroke="#6b4a0e" stroke-width="1"') : '';
  // Schild mit eindeutigem Symbol: Spezialisierungen sind auch ohne Farbe unterscheidbar
  const pip = sp ? `<g transform="translate(50 ${113 - up * .3})"><circle r="10.5" fill="#0d111b" stroke="${lv >= 3 ? '#fff' : c.g}" stroke-width="${lv >= 3 ? 1.6 : 1}"/><g transform="scale(.68) translate(-12 -12)" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${SPEC_GLYPH[spec]}"/></g></g>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -12 100 142" width="100" height="142"><defs>
    <radialGradient id="el" cx=".42" cy=".3" r=".85"><stop offset="0" stop-color="${mix(d.glow, '#ffffff', 0.4)}"/><stop offset=".38" stop-color="${c.c}"/><stop offset="1" stop-color="${dark}"/></radialGradient>
    <radialGradient id="ha"><stop offset="0" stop-color="${d.color}" stop-opacity="${0.28 + k * 0.4}"/><stop offset="1" stop-color="${d.color}" stop-opacity="0"/></radialGradient>
    <linearGradient id="st" x1="0" x2="1"><stop offset="0" stop-color="#4b4754"/><stop offset=".35" stop-color="#7d7684"/><stop offset="1" stop-color="#231f2b"/></linearGradient>
    <linearGradient id="sp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8f8892"/><stop offset="1" stop-color="#37323f"/></linearGradient>
    <linearGradient id="mt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${mix(trim, '#ffffff', 0.35)}"/><stop offset=".5" stop-color="${trim}"/><stop offset="1" stop-color="${mix(trim, '#1a1420', 0.6)}"/></linearGradient></defs>
    <circle cx="50" cy="48" r="50" fill="url(#ha)"/>${halo}${base}${deco}<g transform="${e ? `translate(0 ${4 - up})` : `translate(-9.5 ${-14 - up}) scale(1.19)`}">${BODY[body](c, e, t)}</g>${over}${crown}${pip}</svg>`;
}
/** Symbolpfade (24 × 24): Schwert, Uhr, Zielscheibe, Radar. */
export const SPEC_GLYPH = {
  kraft: 'M20 3h1v1L10.5 16.5l-3-3zM5 12l7 7M8 16l-5 5',
  tempo: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l4 2',
  krit: 'M12 5a7 7 0 100 14 7 7 0 000-14zM12 1v6M12 17v6M1 12h6M17 12h6M12 12v.01',
  reichweite: 'M12 12v.01M8.5 15.5a5 5 0 010-7M15.5 8.5a5 5 0 010 7M5 19a10 10 0 010-14M19 5a10 10 0 010 14',
};
/** Kleines Symbol für Menüs. */
export const towerIcon = (type) => towerSvg(type, type === 'support' ? 1 : 4);

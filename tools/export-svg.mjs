// Schreibt alle Spielgrafiken als SVG-Dateien nach assets/svg (nur zur Ansicht; das Spiel erzeugt alle Grafiken zur Laufzeit aus js/rendering/art-*.js).
import { mkdirSync, writeFileSync } from 'node:fs';
import { towerSvg } from '../js/rendering/art-towers.js';
import { enemySvg, crystalSvg } from '../js/rendering/art-enemies.js';
import { TOWER_IDS } from '../data/towers.js';
import { ENEMIES } from '../data/enemies.js';
const root = new URL('../assets/svg/', import.meta.url), put = (p, s) => { const u = new URL(p, root); mkdirSync(new URL('.', u), { recursive: true }); writeFileSync(u, s.replace(/\n\s+/g, '')); };
for (const t of TOWER_IDS) for (let l = 1; l <= 15; l++) put(`towers/${t}-${String(l).padStart(2, '0')}.svg`, towerSvg(t, l));
for (let w = 1; w <= 10; w++) for (const k of Object.keys(ENEMIES)) put(`enemies/welt${w}-${k}.svg`, enemySvg(k, w));
put('crystal.svg', crystalSvg(1));
const inner = crystalSvg(1).replace('<svg ', '<svg x="106" y="46" ').replace('width="100" height="130"', 'width="300" height="410"');
put('icon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><radialGradient id="bgi" cx=".5" cy=".42"><stop offset="0" stop-color="#2b3f66"/><stop offset="1" stop-color="#0a0d15"/></radialGradient></defs><rect width="512" height="512" fill="url(#bgi)"/>${inner}</svg>`);

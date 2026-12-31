// Erzeugt CHANGELOG.md aus data/version.js: npm run changelog
import { writeFileSync } from 'node:fs';
import { RELEASES, SECTION_NAMES } from '../data/version.js';
export const changelog = () => '# Änderungen\n\nAlle Versionen von Elemental Defense. Dieselben Texte zeigt das Spiel unter „Was ist neu?“.\n' + RELEASES.map((r) => `\n## ${r.v} – ${r.date}\n\n**${r.title}**\n` + Object.entries(SECTION_NAMES).filter(([k]) => r[k]?.length).map(([k, n]) => `\n### ${n}\n\n${r[k].map((x) => '- ' + x).join('\n')}\n`).join('')).join('');
if (process.argv[1]?.endsWith('changelog.mjs')) writeFileSync(new URL('../CHANGELOG.md', import.meta.url), changelog());

// Fähigkeitssymbole der Skillkarte (24 × 24, Linien). Jeder Zweig hat ein eigenes Zeichen.
import { SPEC_GLYPH } from '../rendering/art-towers.js';
export const GLYPH = {
  tempo: 'M13 2L5 13h6l-1 9 9-12h-6z', schaden: SPEC_GLYPH.kraft, intelligenz: 'M2 12c5-8 15-8 20 0-5 8-15 8-20 0zM12 9a3 3 0 100 6 3 3 0 000-6z',
  flaeche: 'M12 2v5M12 17v5M2 12h5M17 12h5M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3', kontrolle: 'M9 12a4 4 0 11-4-4h4M15 12a4 4 0 104 4h-4M8 12h8',
  verbrennung: 'M12 2c1 5 6 7 6 13a6 6 0 01-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-3 1-6 1-10z', explosion: 'M12 1l2 6 6-3-3 6 6 2-6 2 3 6-6-3-2 6-2-6-6 3 3-6-6-2 6-2-3-6 6 3z', glutpfad: 'M2 19h20M4 15c2-4 3-2 4-6 2 2 3 3 3 6M13 15c1-3 2-3 3-7 2 3 4 4 4 7', inferno: 'M12 3a9 9 0 109 9M12 7a5 5 0 105 5M12 11v.01M17 2c0 3 3 3 3 6',
  kettenblitz: 'M3 4l5 4-3 3 6 3-2 3 7 1M18 15l3 3-3 3', ueberladung: 'M7 3h10v18H7zM10 1h4M13 7l-3 5h4l-3 5', schock: 'M12 3a5 5 0 00-5 5c0 2 1 3 1 5h8c0-2 1-3 1-5a5 5 0 00-5-5zM9 17h6M10 21h4M2 6l2 1M22 6l-2 1', blitzsturm: 'M6 11a4 4 0 010-8 5 5 0 019 0 4 4 0 013 8M8 13l-2 5h3l-1 4M16 13l-2 4h3l-1 4',
  frost: 'M12 2v20M3 7l18 10M21 7L3 17M9 4l3 3 3-3M9 20l3-3 3 3', eisgefaengnis: 'M5 3h14v18H5zM9 3v18M15 3v18M5 12h14', frostsplitter: 'M12 2l2 7-2 4-2-4zM4 9l5 4 1 5-4-4zM20 9l-5 4-1 5 4-4zM12 16v6', zerbrechlich: 'M12 2l8 6v8l-8 6-8-6V8zM12 2l-2 8 4 3-3 9M4 8l6 2M20 16l-6-3',
  felsbrecher: 'M4 6l8-4 8 4-3 6H7zM12 12v10M8 18l4 4 4-4', erschuetterung: 'M2 20h20M12 3v9M8 9l4 4 4-4M4 16l2-2M20 16l-2-2', erdspalte: 'M2 8h7l-2 5 4 2-2 6M22 8h-7l2 4-4 3 2 6', erdbeben: 'M2 12h3l2-7 4 15 3-12 2 7 2-3h4',
  kraft: SPEC_GLYPH.kraft, tempospez: SPEC_GLYPH.tempo, krit: SPEC_GLYPH.krit, reichweite: SPEC_GLYPH.reichweite,
  lebenskraft: 'M12 20C4 14 3 10 4 7c1-4 6-4 8 0 2-4 7-4 8 0 1 3 0 7-8 13z', energieschild: 'M12 3l8 3c0 8-3 13-8 15-5-2-8-7-8-15z', regeneration: 'M12 21c-6 0-8-5-8-9 5 0 8 3 8 9zM12 21c0-8 3-12 9-14 0 8-3 13-9 14zM12 10V3',
};

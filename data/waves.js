// Stellschrauben für Wellenstärke und Kampfgold (kalibriert mit tools/balance.mjs).
export const WAVES = {
  levelHp: (L) => 46 * 1.03 ** L * (1 + L * 0.012),
  waveGrowth: (L) => 1.21 + Math.min(L, 100) * 0.0002,
  endlessGrowth: 1.15,
  count: (L, w) => 6 + w * 0.9 + L * 0.05,
  bossScale: (L) => 0.55 + Math.min(L, 60) * 0.0065,
  killGold: (L, w) => 5 + w * 1.05 + L * 0.06,
  // Kurze Wege geben Türmen weniger Zeit. Dafür haben Gegner dort weniger Leben.
  routeFactor: (len) => Math.min(1.1, Math.max(0.42, len / 45)),
};

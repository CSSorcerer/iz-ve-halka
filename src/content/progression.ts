import type { ProgressionDef } from './types';

/** Tecrübe eğrisi, taş ve kritik varsayılanları (denge S14). */
export const PROGRESSION: ProgressionDef = {
  xpBase: 5,
  xpLinear: 4,
  xpQuad: 0.35,
  magnetR: 90,
  gemSpeed: 520,
  mergeR: 22,
  mergeAt: 300,
  critChance: 0.05,
  critMult: 1.5,
  cardCount: 3,
  rerolls: 1,
  banishes: 1,
  cardLockMs: 600,
  playerHp: 100,
};

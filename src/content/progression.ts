import type { ProgressionDef } from './types';

/** Tecrübe eğrisi, taş, kritik ve oyuncu canı (S14 dengesi: NOTLAR.md "S14"). */
export const PROGRESSION: ProgressionDef = {
  xpBase: 4,
  xpLinear: 3.5,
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
  cardWeights: { ownedWeapon: 1.5, newWeapon: 0.8, ring: 1.25 },
  playerHp: 120,
  regen: 0.25,
};

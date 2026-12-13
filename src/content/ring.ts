import type { RingDef } from './types';

/**
 * İz ve Halka ayarları (denge S14'te). Birimler: dünya birimi, saniye.
 * Oyuncu hızı 260 birim/sn: 2,8 sn iz ≈ 730 birim yol ≈ yarıçapı ~115 olan tam çember.
 */
export const RING: RingDef = {
  trailLife: 2.8,
  pointStep: 10,
  minArea: 2400,
  assistR: 30,
  assistRSimple: 56,
  assistMinCompact: 0.55,
  minLoopPoints: 8,
  hintR: 130,
  baseDamage: 12,
  perEnemyBonus: 0.04,
};

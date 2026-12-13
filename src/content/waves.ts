import type { WaveDef } from './types';

/**
 * 10 dakikalık akış (S14'te ölçümle dengelendi). Evreler arası hedef sayı ve karışım doğrusal geçer; son evre sonsuza dek sürer.
 * Zorluk: hedef sayı + dakikada +%22 can + sert düşman ağırlığı + formasyon sıklığı.
 */
export const WAVES: WaveDef = {
  cap: 420,
  spawnPerSec: 30,
  hpPerMin: 0.2,
  phases: [
    { from: 0, target: 18, mix: { surungen: 1 } },
    { from: 45, target: 45, mix: { surungen: 3, kosucu: 1 } },
    { from: 120, target: 90, mix: { surungen: 3, kosucu: 2, suru: 1 } },
    { from: 210, target: 150, mix: { surungen: 3, kosucu: 2, tank: 1, suru: 2 } },
    { from: 330, target: 200, mix: { surungen: 3, kosucu: 3, tank: 2, suru: 3 } },
    { from: 450, target: 240, mix: { surungen: 2, kosucu: 3, tank: 3, suru: 3 } },
    { from: 600, target: 280, mix: { surungen: 2, kosucu: 3, tank: 4, suru: 3 } },
  ],
  formations: [
    { kind: 'cluster', enemy: 'surungen', count: 10, every: 22, from: 20 },
    { kind: 'wall', enemy: 'kosucu', count: 14, every: 40, from: 75 },
    { kind: 'ring', enemy: 'suru', count: 28, every: 55, from: 130 },
    { kind: 'pincer', enemy: 'surungen', count: 24, every: 50, from: 190 },
    { kind: 'cluster', enemy: 'tank', count: 6, every: 45, from: 240 },
    { kind: 'ring', enemy: 'suru', count: 32, every: 55, from: 360 },
    { kind: 'wall', enemy: 'tank', count: 10, every: 50, from: 420 },
  ],
  merge: { at: 0.85, every: 1.5, perPass: 3, count: 6, radius: 70, minDist: 380, hpKeep: 0.8, radiusMult: 1.7, maxRadius: 28, speedMult: 0.9 },
};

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
    { from: 45, target: 45, mix: { surungen: 3, kosucu: 1, okcu: 0.4 } },
    { from: 120, target: 90, mix: { surungen: 3, kosucu: 2, suru: 1, okcu: 0.35, silgi: 0.3, sicrayan: 0.35, bolunen: 0.3, kurt: 0.4 } },
    { from: 210, target: 150, mix: { surungen: 3, kosucu: 2, tank: 1, suru: 2, okcu: 0.45, silgi: 0.35, sicrayan: 0.45, bolunen: 0.4, kalkanli: 0.35, buyucu: 0.2, kurt: 0.5 } },
    { from: 330, target: 200, mix: { surungen: 3, kosucu: 3, tank: 2, suru: 3, okcu: 0.7, silgi: 0.6, sicrayan: 0.7, bolunen: 0.6, kalkanli: 0.7, buyucu: 0.5, sifaci: 0.3, totem: 0.08, kurt: 0.6 } },
    { from: 450, target: 240, mix: { surungen: 2, kosucu: 3, tank: 3, suru: 3, okcu: 0.8, silgi: 0.7, sicrayan: 0.8, bolunen: 0.7, kalkanli: 0.9, buyucu: 0.6, sifaci: 0.35, totem: 0.1, kurt: 0.6 } },
    { from: 600, target: 280, mix: { surungen: 2, kosucu: 3, tank: 4, suru: 3, okcu: 0.9, silgi: 0.8, sicrayan: 0.9, bolunen: 0.8, kalkanli: 1, buyucu: 0.7, sifaci: 0.4, totem: 0.12, kurt: 0.6 } },
  ],
  formations: [
    { kind: 'cluster', enemy: 'surungen', count: 10, every: 22, from: 20 },
    { kind: 'wall', enemy: 'kosucu', count: 14, every: 40, from: 75 },
    { kind: 'ring', enemy: 'suru', count: 28, every: 55, from: 130 },
    { kind: 'pincer', enemy: 'surungen', count: 24, every: 50, from: 190 },
    { kind: 'cluster', enemy: 'tank', count: 6, every: 45, from: 240 },
    { kind: 'ring', enemy: 'suru', count: 32, every: 55, from: 360 },
    { kind: 'wall', enemy: 'tank', count: 10, every: 50, from: 420 },
    { kind: 'snake', enemy: 'kosucu', count: 16, every: 60, from: 150 },
    { kind: 'escort', enemy: 'tank', guard: 'surungen', count: 9, every: 75, from: 345 },
    { kind: 'snake', enemy: 'kurt', count: 12, every: 70, from: 380 },
    { kind: 'escort', enemy: 'kalkanli', guard: 'okcu', count: 7, every: 90, from: 460 },
  ],
  elite: { hpMult: 6, radiusMult: 1.5, speedMult: 0.9, xpMult: 6, chance: 0.004, from: 340, mergeChest: 0.15, maxChests: 6, chestR: 34 },
  merge: { at: 0.85, every: 1.5, perPass: 3, count: 6, radius: 70, minDist: 380, hpKeep: 0.8, radiusMult: 1.7, maxRadius: 28, speedMult: 0.9 },
};

import type { EnemyDef } from './types';

/** `weight` yalnız yük testi/debug rastgele çağrısı içindir (Sürü: 0, yalnız dalgalarda ve formasyonlarda). Dalga karışımı `waves.ts`'te.
 * Dizideki sıra = `enemies.kind` değeri (debug paneli: 0 Sürüngen, 1 Koşucu, 2 Tank, 3 Sürü). */
export const ENEMIES: readonly EnemyDef[] = [
  { id: 'surungen', name: 'Sürüngen', color: 0xff4f6d, radius: 11, hp: 6, speedMin: 65, speedMax: 100, weight: 1, xp: 1, touch: 8 },
  { id: 'kosucu', name: 'Koşucu', color: 0xffb347, radius: 11, hp: 4, speedMin: 120, speedMax: 150, weight: 1, xp: 1, touch: 6, resist: { ice: -0.25 } },
  { id: 'tank', name: 'Tank', color: 0xb36bff, radius: 16, hp: 12, speedMin: 65, speedMax: 100, weight: 1, xp: 3, touch: 14, armor: 2, resist: { fire: 0.25 } },
  { id: 'suru', name: 'Sürü', color: 0x5ee6a8, radius: 8, hp: 2, speedMin: 105, speedMax: 135, weight: 0, xp: 1, touch: 4 },
];

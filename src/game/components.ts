/**
 * Varlık arketipleri (bileşen şemaları) ve kapasiteler.
 * Her arketip bir Pool'dur. px/py: önceki tick konumu (render'da ara değer için).
 * Kapasiteler YOL_HARITASI > AŞAMA 7 sınırlarından gelir.
 */
import { Pool } from '../core/pool';

export const CAP = {
  enemies: 512,
  bullets: 768,
  particles: 1500,
  gems: 1024,
  texts: 128,
} as const;

export const ENEMY = {
  x: 'f32', y: 'f32', px: 'f32', py: 'f32',
  vx: 'f32', vy: 'f32',
  r: 'f32', hp: 'f32', speed: 'f32',
  hit: 'f32', // vurulma flaşı (sn)
  kind: 'u8',
  /** 1 = elite (birleşmiş düşman). */
  elite: 'u8',
  /** 1 = boss (BossDirector yönetir). */
  boss: 'u8',
  /** Öldüğünde düşen tecrübe. */
  xp: 'f32',
  // Durum etkileri (kalan süre sn; 0 = yok)
  burnT: 'f32', burnDps: 'f32', burnSrc: 'u8',
  slowT: 'f32', slow: 'f32',
  stunT: 'f32',
  pullT: 'f32', pullX: 'f32', pullY: 'f32', pullV: 'f32',
  weakT: 'f32', weak: 'f32',
  /** Kristal birleşimi (S18): kalan işaret süresi ve ölünce saçılan parça hasarı. */
  shardT: 'f32', shardD: 'f32',
} as const;

export const BULLET = {
  x: 'f32', y: 'f32', px: 'f32', py: 'f32',
  vx: 'f32', vy: 'f32',
  r: 'f32', life: 'f32', dmg: 'f32',
  /** Silah sırası (WEAPONS); 255 = yük testi. */
  wpn: 'u8',
  /** Kalan delme hakkı. */
  pierce: 'u8',
  /** Son vurulan düşmanın handle'ı (aynı düşmanı art arda vurmasın). */
  last: 'u32',
} as const;

export const PARTICLE = {
  x: 'f32', y: 'f32', px: 'f32', py: 'f32',
  vx: 'f32', vy: 'f32',
  life: 'f32', max: 'f32', size: 'f32',
  color: 'u32',
} as const;

/** Tecrübe taşı. mag = 1: mıknatısa yakalandı, oyuncuya uçuyor. v: uçuş hızı. */
export const GEM = {
  x: 'f32', y: 'f32', px: 'f32', py: 'f32',
  value: 'f32', mag: 'u8', v: 'f32',
} as const;

/** Uçan hasar yazısı (S08/S43'te kullanılacak). */
export const TEXT = {
  x: 'f32', y: 'f32', vy: 'f32',
  life: 'f32', value: 'f32', color: 'u32',
} as const;

export function createPools() {
  return {
    enemies: new Pool('enemies', CAP.enemies, ENEMY),
    bullets: new Pool('bullets', CAP.bullets, BULLET),
    particles: new Pool('particles', CAP.particles, PARTICLE),
    gems: new Pool('gems', CAP.gems, GEM),
    texts: new Pool('texts', CAP.texts, TEXT),
  };
}
export type Pools = ReturnType<typeof createPools>;

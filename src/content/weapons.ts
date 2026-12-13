import type { WeaponDef } from './types';

/**
 * Silahlar. Sıra 0 = yük testi yelpazesi (yalnız ?b=… / debug ile). Gerçek silah seti S19'da 12'ye çıkar.
 * rate = bekleme süresi (sn); loadtest için saniyede mermi.
 */
export const WEAPONS: readonly WeaponDef[] = [
  { id: 'yelpaze', name: 'Yelpaze (yük testi)', behavior: 'loadtest', dmgType: 'physical', rate: 500, speed: 480, life: 1.2, dmg: 1, radius: 4, maxLevel: 1 },
  { id: 'kivilcim', name: 'Kıvılcım', behavior: 'aim', dmgType: 'physical', rate: 0.6, speed: 560, life: 0.9, dmg: 4, radius: 5, maxLevel: 5,
    range: 460, count: 1, spread: 0.18, pierce: 0, critChance: 0.12, critMult: 2, dmgPerLevel: 0.25 },
  { id: 'kor', name: 'Kor Topu', behavior: 'aim', dmgType: 'fire', rate: 1.3, speed: 380, life: 1.4, dmg: 3, radius: 8, maxLevel: 5,
    range: 420, count: 1, pierce: 1, status: { kind: 'burn', chance: 1, dur: 2.5, power: 2 }, dmgPerLevel: 0.25 },
  { id: 'ayaz', name: 'Ayaz Dalgası', behavior: 'nova', dmgType: 'ice', rate: 2.4, speed: 0, life: 0.3, dmg: 2, radius: 120, maxLevel: 5,
    status: { kind: 'freeze', chance: 1, dur: 1.6, power: 0.55 }, dmgPerLevel: 0.25 },
  { id: 'simsek', name: 'Şimşek', behavior: 'chain', dmgType: 'lightning', rate: 1.7, speed: 0, life: 0.2, dmg: 5, radius: 0, maxLevel: 5,
    range: 380, chains: 4, jump: 150, critChance: 0.15, critMult: 2, status: { kind: 'stun', chance: 0.35, dur: 0.5, power: 1 }, dmgPerLevel: 0.25 },
  { id: 'bosluk', name: 'Boşluk Küresi', behavior: 'aim', dmgType: 'void', rate: 3, speed: 170, life: 2.6, dmg: 2, radius: 14, maxLevel: 5,
    range: 400, count: 1, pierce: 99, status: { kind: 'weaken', chance: 1, dur: 2.5, power: 0.3 }, dmgPerLevel: 0.25 },
];

/** Başlangıç silahları (karakter seçimi S25'te; kartlar S11'de yenisini ekler). */
export const START_WEAPONS: readonly string[] = ['kivilcim'];

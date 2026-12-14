import type { WeaponDef } from './types';

/**
 * Silahlar. Sıra 0 = yük testi yelpazesi (yalnız ?b=… / debug ile). S19: 12 gerçek silah, her biri 5 seviye.
 * rate = bekleme süresi (sn); loadtest için saniyede mermi. orbit: life = dönme süresi, range = yörünge yarıçapı,
 * speed = açısal hız (rad/sn). boomerang: speed = çıkış hızı, range = dönüş noktası uzaklığı, life = en uzun uçuş. beam: range = uzunluk, radius = yarı kalınlık.
 * meteor: life = uyarı/düşme gecikmesi, aoe = patlama. mine: life = yerde kalma, radius = tetik yarıçapı, aoe = patlama.
 * aura: radius = hale yarıçapı, rate = vuruş aralığı.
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
  // S19
  { id: 'yorunge', name: 'Yörünge Bıçakları', behavior: 'orbit', dmgType: 'physical', rate: 5.5, speed: 3.6, life: 3.5, dmg: 3, radius: 9, maxLevel: 5,
    range: 78, count: 2, countEvery: 2, critChance: 0.08, critMult: 2, dmgPerLevel: 0.2 },
  { id: 'hilal', name: 'Gölge Hilali', behavior: 'boomerang', dmgType: 'void', rate: 2.6, speed: 700, life: 2.6, dmg: 3, radius: 11, maxLevel: 5,
    range: 360, count: 1, countEvery: 3, status: { kind: 'weaken', chance: 0.5, dur: 2, power: 0.2 }, dmgPerLevel: 0.25 },
  { id: 'isin', name: 'Güneş Mızrağı', behavior: 'beam', dmgType: 'fire', rate: 2.6, speed: 0, life: 0.25, dmg: 7, radius: 12, maxLevel: 5,
    range: 520, critChance: 0.1, critMult: 2, status: { kind: 'burn', chance: 1, dur: 2, power: 2 }, dmgPerLevel: 0.25 },
  { id: 'goktasi', name: 'Göktaşı', behavior: 'meteor', dmgType: 'physical', rate: 2.8, speed: 0, life: 0.9, dmg: 9, radius: 10, maxLevel: 5,
    range: 480, aoe: 75, count: 1, countEvery: 2, status: { kind: 'stun', chance: 1, dur: 0.6, power: 1 }, dmgPerLevel: 0.25 },
  { id: 'sacma', name: 'Buz Saçması', behavior: 'aim', dmgType: 'ice', rate: 1.8, speed: 520, life: 0.42, dmg: 3, radius: 6, maxLevel: 5,
    range: 260, count: 5, spread: 0.9, countEvery: 2, status: { kind: 'freeze', chance: 0.5, dur: 1.2, power: 0.5 }, dmgPerLevel: 0.25 },
  { id: 'mayin', name: 'Yıldırım Mayını', behavior: 'mine', dmgType: 'lightning', rate: 1.4, speed: 0, life: 9, dmg: 8, radius: 34, maxLevel: 5,
    aoe: 90, count: 4, countEvery: 2, status: { kind: 'stun', chance: 1, dur: 0.9, power: 1 }, dmgPerLevel: 0.25 },
  { id: 'sis', name: 'Sis Halesi', behavior: 'aura', dmgType: 'void', rate: 0.5, speed: 0, life: 0.5, dmg: 1.2, radius: 85, maxLevel: 5,
    status: { kind: 'weaken', chance: 1, dur: 1, power: 0.15 }, dmgPerLevel: 0.3 },
];

/** Başlangıç silahları (karakter seçimi S25'te; kartlar S11'de yenisini ekler). */
export const START_WEAPONS: readonly string[] = ['kivilcim'];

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
  { id: 'kivilcim', name: 'Kıvılcım', behavior: 'aim', dmgType: 'physical', rate: 0.6, speed: 560, life: 0.9, dmg: 5, radius: 5, maxLevel: 5,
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
  { id: 'yorunge', name: 'Yörünge Bıçakları', behavior: 'orbit', dmgType: 'physical', rate: 4.5, speed: 3.6, life: 4, dmg: 5, radius: 10, maxLevel: 5,
    range: 84, count: 3, countEvery: 2, critChance: 0.08, critMult: 2, dmgPerLevel: 0.2 },
  { id: 'hilal', name: 'Gölge Hilali', behavior: 'boomerang', dmgType: 'void', rate: 2.6, speed: 700, life: 2.6, dmg: 2.7, radius: 11, maxLevel: 5,
    range: 360, count: 1, countEvery: 3, status: { kind: 'weaken', chance: 0.5, dur: 2, power: 0.2 }, dmgPerLevel: 0.25 },
  { id: 'isin', name: 'Güneş Mızrağı', behavior: 'beam', dmgType: 'fire', rate: 2.6, speed: 0, life: 0.25, dmg: 7, radius: 12, maxLevel: 5,
    range: 520, critChance: 0.1, critMult: 2, status: { kind: 'burn', chance: 1, dur: 2, power: 2 }, dmgPerLevel: 0.25 },
  { id: 'goktasi', name: 'Göktaşı', behavior: 'meteor', dmgType: 'physical', rate: 2.3, speed: 0, life: 0.9, dmg: 12, radius: 10, maxLevel: 5,
    range: 480, aoe: 85, count: 2, countEvery: 2, status: { kind: 'stun', chance: 1, dur: 0.6, power: 1 }, dmgPerLevel: 0.25 },
  { id: 'sacma', name: 'Buz Saçması', behavior: 'aim', dmgType: 'ice', rate: 1.8, speed: 520, life: 0.42, dmg: 3, radius: 6, maxLevel: 5,
    range: 260, count: 5, spread: 0.9, countEvery: 2, status: { kind: 'freeze', chance: 0.5, dur: 1.2, power: 0.5 }, dmgPerLevel: 0.25 },
  { id: 'mayin', name: 'Yıldırım Mayını', behavior: 'mine', dmgType: 'lightning', rate: 1.5, speed: 0, life: 9, dmg: 8, radius: 34, maxLevel: 5,
    aoe: 90, count: 4, countEvery: 2, status: { kind: 'stun', chance: 1, dur: 0.9, power: 1 }, dmgPerLevel: 0.25 },
  { id: 'sis', name: 'Sis Halesi', behavior: 'aura', dmgType: 'void', rate: 0.5, speed: 0, life: 0.5, dmg: 1.2, radius: 85, maxLevel: 5,
    status: { kind: 'weaken', chance: 1, dur: 1, power: 0.15 }, dmgPerLevel: 0.3 },
  // S21 evrimler (yalnız evrim kartıyla gelir; tek seviye)
  { id: 'yildizkivilcim', name: 'Yıldız Kıvılcımı', evolvedFrom: 'kivilcim', behavior: 'aim', dmgType: 'physical', rate: 0.4, speed: 660, life: 1, dmg: 8, radius: 6, maxLevel: 1,
    range: 500, count: 3, spread: 0.3, pierce: 2, critChance: 0.3, critMult: 2.5 },
  { id: 'cehennem', name: 'Cehennem Topu', evolvedFrom: 'kor', behavior: 'aim', dmgType: 'fire', rate: 1, speed: 400, life: 1.6, dmg: 7, radius: 15, maxLevel: 1,
    range: 440, count: 1, pierce: 4, status: { kind: 'burn', chance: 1, dur: 3, power: 7 } },
  { id: 'kutup', name: 'Kutup Fırtınası', evolvedFrom: 'ayaz', behavior: 'nova', dmgType: 'ice', rate: 1.6, speed: 0, life: 0.3, dmg: 5, radius: 200, maxLevel: 1,
    status: { kind: 'freeze', chance: 1, dur: 2.2, power: 0.85 } },
  { id: 'gokgurultusu', name: 'Gök Gürültüsü', evolvedFrom: 'simsek', behavior: 'chain', dmgType: 'lightning', rate: 1, speed: 0, life: 0.2, dmg: 9, radius: 0, maxLevel: 1,
    range: 420, chains: 10, jump: 180, critChance: 0.2, critMult: 2, status: { kind: 'stun', chance: 1, dur: 0.7, power: 1 } },
  { id: 'karadelik', name: 'Kara Delik', evolvedFrom: 'bosluk', behavior: 'aim', dmgType: 'void', rate: 2.4, speed: 140, life: 3.5, dmg: 4, radius: 26, maxLevel: 1,
    range: 420, count: 1, pierce: 99, status: { kind: 'pull', chance: 1, dur: 0.3, power: 260 } },
  { id: 'kasirga', name: 'Kılıç Kasırgası', evolvedFrom: 'yorunge', behavior: 'orbit', dmgType: 'physical', rate: 3, speed: 4.5, life: 3, dmg: 6, radius: 12, maxLevel: 1,
    range: 100, count: 6, critChance: 0.12, critMult: 2 },
  { id: 'tutulma', name: 'Ay Tutulması', evolvedFrom: 'hilal', behavior: 'boomerang', dmgType: 'void', rate: 2, speed: 760, life: 2.8, dmg: 6, radius: 17, maxLevel: 1,
    range: 400, count: 3, status: { kind: 'weaken', chance: 1, dur: 3, power: 0.3 } },
  { id: 'meteoryagmuru', name: 'Meteor Yağmuru', evolvedFrom: 'goktasi', behavior: 'meteor', dmgType: 'physical', rate: 2, speed: 0, life: 0.8, dmg: 13, radius: 10, maxLevel: 1,
    range: 520, aoe: 100, count: 5, status: { kind: 'stun', chance: 1, dur: 0.8, power: 1 } },
];

/** Başlangıç silahları (karakter seçimi S25'te; kartlar S11'de yenisini ekler). */
export const START_WEAPONS: readonly string[] = ['kivilcim'];

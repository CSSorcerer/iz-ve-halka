import type { AbilityDef } from './types';
import { EVOLUTIONS } from './evolutions';

/**
 * Seviye atlama kartlarında çıkan yetenekler: 12 silah + 22 yükseltme (10 pasif, 12 halka; S18: Çift Element, Simya; S20: Yankı, Yayılım, Dikenli İz).
 * Yükseltme etkisi `effect`: seviye başına `add` toplanır (çarpan yetenekleri 1'e eklenir). S14'te ölçümle dengelendi (`npm run denge`).
 * Yeni yükseltme eklemek için buraya satır eklemek yeter (kod değişmez; yeni `ModKey` gerekiyorsa sim.ts'e bağlanır).
 */
export const ABILITIES: readonly AbilityDef[] = [
  // Silahlar (kart: yeni silah ya da +1 seviye)
  { id: 'kivilcim', name: 'Kıvılcım', kind: 'weapon', maxLevel: 5, weapon: 'kivilcim', tag: 'fiziksel', desc: 'En yakın düşmana hızlı mermi atar.' },
  { id: 'kor', name: 'Kor Topu', kind: 'weapon', maxLevel: 5, weapon: 'kor', tag: 'ateş', desc: 'Delip geçen ateş topu, düşmanı yakar.' },
  { id: 'ayaz', name: 'Ayaz Dalgası', kind: 'weapon', maxLevel: 5, weapon: 'ayaz', tag: 'buz', desc: 'Çevrene buz dalgası yayar, düşmanı yavaşlatır.' },
  { id: 'simsek', name: 'Şimşek', kind: 'weapon', maxLevel: 5, weapon: 'simsek', tag: 'şimşek', desc: 'Düşmandan düşmana sıçrar, sersemletir.' },
  { id: 'bosluk', name: 'Boşluk Küresi', kind: 'weapon', maxLevel: 5, weapon: 'bosluk', tag: 'boşluk', desc: 'Yavaş küre, herkesi deler ve zayıflatır.' },
  { id: 'yorunge', name: 'Yörünge Bıçakları', kind: 'weapon', maxLevel: 5, weapon: 'yorunge', tag: 'fiziksel', desc: 'Çevrende dönen bıçaklar yakına geleni keser.' },
  { id: 'hilal', name: 'Gölge Hilali', kind: 'weapon', maxLevel: 5, weapon: 'hilal', tag: 'boşluk', desc: 'Fırlatılan hilal herkesi delip sana geri döner.' },
  { id: 'isin', name: 'Güneş Mızrağı', kind: 'weapon', maxLevel: 5, weapon: 'isin', tag: 'ateş', desc: 'Uzun ateş ışını, hattaki her düşmanı yakar.' },
  { id: 'goktasi', name: 'Göktaşı', kind: 'weapon', maxLevel: 5, weapon: 'goktasi', tag: 'fiziksel', desc: 'Kısa uyarıdan sonra kalabalığa göktaşı düşer, sersemletir.' },
  { id: 'sacma', name: 'Buz Saçması', kind: 'weapon', maxLevel: 5, weapon: 'sacma', tag: 'buz', desc: 'Yakın mesafeye buz parçaları saçar, yavaşlatır.' },
  { id: 'mayin', name: 'Yıldırım Mayını', kind: 'weapon', maxLevel: 5, weapon: 'mayin', tag: 'şimşek', desc: 'Arkana mayın bırakır; düşman yaklaşınca patlar.' },
  { id: 'sis', name: 'Sis Halesi', kind: 'weapon', maxLevel: 5, weapon: 'sis', tag: 'boşluk', desc: 'Çevrendeki düşmanlara sürekli hasar verir, zayıflatır.' },
  // Pasifler
  { id: 'guc', name: 'Güç', kind: 'passive', maxLevel: 5, tag: 'hasar', desc: 'Silah hasarı +%12.', effect: { stat: 'dmg', add: 0.12 } },
  { id: 'cevik', name: 'Çeviklik', kind: 'passive', maxLevel: 5, tag: 'hız', desc: 'Silahlar %8 daha sık ateşler.', effect: { stat: 'cooldown', mul: 0.92 } },
  { id: 'menzil', name: 'Menzil', kind: 'passive', maxLevel: 5, tag: 'alan', desc: 'Silah menzili ve alanı +%10.', effect: { stat: 'area', add: 0.1 } },
  { id: 'ayak', name: 'Hız Ayağı', kind: 'passive', maxLevel: 5, tag: 'hareket', desc: 'Hareket hızı +%6.', effect: { stat: 'move', add: 0.06 } },
  { id: 'miknatis', name: 'Mıknatıs', kind: 'passive', maxLevel: 4, tag: 'tecrübe', desc: 'Taş toplama alanı +%30.', effect: { stat: 'magnet', add: 0.3 } },
  { id: 'keskin', name: 'Keskin Göz', kind: 'passive', maxLevel: 5, tag: 'kritik', desc: 'Kritik şansı +%4.', effect: { stat: 'critChance', add: 0.04 } },
  { id: 'agir', name: 'Ağır Vuruş', kind: 'passive', maxLevel: 4, tag: 'kritik', desc: 'Kritik hasar çarpanı +0,2.', effect: { stat: 'critMult', add: 0.2 } },
  { id: 'bilgelik', name: 'Bilgelik', kind: 'passive', maxLevel: 5, tag: 'tecrübe', desc: 'Kazanılan tecrübe +%10.', effect: { stat: 'xp', add: 0.1 } },
  { id: 'can', name: 'Dayanıklılık', kind: 'passive', maxLevel: 5, tag: 'can', desc: 'Azami can +20 (kazanılan can hemen dolar).', effect: { stat: 'hp', add: 20 } },
  { id: 'cift', name: 'Çift Atış', kind: 'passive', maxLevel: 2, tag: 'hasar', desc: 'Nişanlı silahlar +1 mermi atar.', effect: { stat: 'count', add: 1 } },
  // Halka yükseltmeleri
  { id: 'halkagucu', name: 'Halka Gücü', kind: 'ring', maxLevel: 5, tag: 'halka', desc: 'Halka hasarı +%15.', effect: { stat: 'ring', add: 0.15 } },
  { id: 'uzuniz', name: 'Uzun İz', kind: 'ring', maxLevel: 4, tag: 'halka', desc: 'İz %10 daha uzun yaşar (daha büyük halka).', effect: { stat: 'trail', add: 0.1 } },
  { id: 'kenet', name: 'Kenet', kind: 'ring', maxLevel: 4, tag: 'halka', desc: 'Halkayı kapatma yardımı +8 birim.', effect: { stat: 'assist', add: 8 } },
  { id: 'zincirsure', name: 'Zincir Süresi', kind: 'ring', maxLevel: 4, tag: 'zincir', desc: 'Halka zinciri +0,5 sn daha uzun sürer.', effect: { stat: 'comboWindow', add: 0.5 } },
  { id: 'zincirguc', name: 'Zincir Gücü', kind: 'ring', maxLevel: 4, tag: 'zincir', desc: 'Zincirdeki her halka +%5 fazla hasar.', effect: { stat: 'comboStep', add: 0.05 } },
  { id: 'halkasifa', name: 'Halka Şifası', kind: 'ring', maxLevel: 4, tag: 'can', desc: 'Halkanın öldürdüğü her düşman +0,1 can verir (halka başına sınır +1).', effect: { stat: 'ringHeal', add: 0.1 } },
  { id: 'ciftelement', name: 'Çift Element', kind: 'ring', maxLevel: 3, tag: 'birleşim', desc: 'Her halka %20 şansla sıradaki elementle birleşir (birleşim efekti).', effect: { stat: 'dual', add: 0.2 } },
  { id: 'simya', name: 'Simya', kind: 'ring', maxLevel: 3, tag: 'birleşim', desc: 'Birleşim hasarı ve alanı +%20.', effect: { stat: 'fusion', add: 0.2 } },
  { id: 'yanki', name: 'Yankı', kind: 'ring', maxLevel: 3, tag: 'halka', desc: 'Halka 0,8 sn sonra aynı yerde yankılanır: %30 hasar ve element etkisi.', effect: { stat: 'echo', add: 0.3 } },
  { id: 'yayilim', name: 'Yayılım', kind: 'ring', maxLevel: 3, tag: 'alan', desc: 'Halka kapanınca dışarı şok dalgası: +45 birim, %40 hasar, iter.', effect: { stat: 'spread', add: 45 } },
  { id: 'dikenli', name: 'Dikenli İz', kind: 'ring', maxLevel: 4, tag: 'iz', desc: 'İzine değen düşmanlar saniyede 4 kez halka hasarının %6\'sını alır.', effect: { stat: 'thorns', add: 0.06 } },
  { id: 'muhurluiz', name: 'Mühürlü İz', kind: 'ring', maxLevel: 3, tag: 'iz', desc: 'Silgi düşmanı ve Silgi Kraliçe izinin %20 daha azını siler.', effect: { stat: 'ward', add: 0.2 } },
  { id: 'avci', name: 'Sürü Avcısı', kind: 'ring', maxLevel: 4, tag: 'halka', desc: 'Halkadaki her düşman için ek +%2 hasar.', effect: { stat: 'perEnemy', add: 0.02 } },
  // Evrim kartları (S21): koşul tutunca garanti çıkar
  ...EVOLUTIONS.map((e): AbilityDef => ({ id: `evo_${e.id}`, name: e.name, kind: 'evolution', maxLevel: 1, evolution: e.id, tag: 'evrim', desc: e.desc })),
];

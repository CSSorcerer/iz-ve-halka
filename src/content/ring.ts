import type { FusionDef, RingDef, RingElementDef } from './types';

/**
 * 4 temel element. Sıra: Ateş, Buz, Şimşek, Boşluk (S18 birleşimleri bu sıraya bağlanacak).
 * Her biri farklı iş görür: Ateş yakar (süreli hasar), Buz yavaşlatıp dondurur, Şimşek sersemletir ve yıldırım çakar,
 * Boşluk merkeze çeker ve zayıflatır (bir sonraki halka için kümeler).
 */
export const RING_ELEMENTS: readonly RingElementDef[] = [
  { id: 'ates', label: 'ATEŞ', color: 0xff7a2f, cbColor: 0xe69f00, shape: 'triangle', symbol: '▲', dmgType: 'fire', dmgMult: 1,
    statuses: [{ kind: 'burn', chance: 1, dur: 3.5, power: 5 }] },
  { id: 'buz', label: 'BUZ', color: 0x8fe3ff, cbColor: 0x56b4e9, shape: 'square', symbol: '■', dmgType: 'ice', dmgMult: 0.85,
    statuses: [{ kind: 'freeze', chance: 1, dur: 2.4, power: 0.97 }] },
  { id: 'simsek', label: 'ŞİMŞEK', color: 0xfff36b, cbColor: 0xf0e442, shape: 'diamond', symbol: '◆', dmgType: 'lightning', dmgMult: 1.15,
    statuses: [{ kind: 'stun', chance: 1, dur: 0.9, power: 1 }], bolts: 6 },
  { id: 'bosluk', label: 'BOŞLUK', color: 0xc08bff, cbColor: 0xcc79a7, shape: 'circle', symbol: '●', dmgType: 'void', dmgMult: 0.9,
    statuses: [{ kind: 'pull', chance: 1, dur: 0.7, power: 420 }, { kind: 'weaken', chance: 1, dur: 4, power: 0.3 }] },
];

/**
 * Element birleşimleri (S18). İki farklı elementli halka kısa sürede üst üste kapanınca (ya da Çift Element yükseltmesi
 * tetikleyince) birleşim oluşur. Hasar = tetikleyen halkanın hasarı × `dmgMult`; kaynak halka sayılır (boss halka çarpanı işler).
 */
export const FUSIONS: readonly FusionDef[] = [
  { id: 'buhar', label: 'BUHAR PATLAMASI', a: 'ates', b: 'buz', kind: 'steam', color: 0xf2f2ff, cbColor: 0xffffff, symbol: '✱',
    dmgType: 'fire', radiusMult: 1.35, dmgMult: 0.6, dur: 0, power: 520,
    statuses: [{ kind: 'stun', chance: 1, dur: 1.4, power: 1 }] },
  { id: 'plazma', label: 'PLAZMA', a: 'ates', b: 'simsek', kind: 'plasma', color: 0xff5fd2, cbColor: 0xd55e00, symbol: '✚',
    dmgType: 'fire', radiusMult: 1.0, dmgMult: 0.35, dur: 4, power: 0,
    statuses: [{ kind: 'burn', chance: 1, dur: 2, power: 6 }] },
  { id: 'karagunes', label: 'KARA GÜNEŞ', a: 'ates', b: 'bosluk', kind: 'blacksun', color: 0xff3d6e, cbColor: 0x882255, symbol: '◐',
    dmgType: 'fire', radiusMult: 1.25, dmgMult: 0.3, dur: 3, power: 260,
    statuses: [{ kind: 'burn', chance: 1, dur: 2.5, power: 5 }] },
  { id: 'kristal', label: 'KRİSTAL', a: 'buz', b: 'simsek', kind: 'crystal', color: 0xb8fff5, cbColor: 0x009e73, symbol: '❖',
    dmgType: 'ice', radiusMult: 1.15, dmgMult: 0.45, dur: 0, power: 0.4,
    statuses: [{ kind: 'freeze', chance: 1, dur: 3, power: 0.9 }] },
  { id: 'mutlaksifir', label: 'MUTLAK SIFIR', a: 'buz', b: 'bosluk', kind: 'zero', color: 0xdfe8ff, cbColor: 0x0072b2, symbol: '✳',
    dmgType: 'ice', radiusMult: 1.6, dmgMult: 0.35, dur: 0, power: 0,
    statuses: [{ kind: 'freeze', chance: 1, dur: 3.5, power: 1 }, { kind: 'weaken', chance: 1, dur: 4, power: 0.25 }] },
  { id: 'firtinagozu', label: 'FIRTINA GÖZÜ', a: 'simsek', b: 'bosluk', kind: 'storm', color: 0x9f9bff, cbColor: 0x332288, symbol: '✦',
    dmgType: 'lightning', radiusMult: 1.2, dmgMult: 0.7, dur: 3, power: 6,
    statuses: [{ kind: 'stun', chance: 1, dur: 0.35, power: 1 }] },
];

/**
 * İz ve Halka ayarları (S14'te ölçümle dengelendi). Birimler: dünya birimi, saniye.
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
  elements: RING_ELEMENTS,
  comboWindow: 3,
  comboStep: 0.15,
  comboMax: 2.5,
  perLevel: 0.05,
  healPerKill: 0.3,
  healMax: 5,
  fusions: FUSIONS,
  fusion: { overlapWindow: 2.5, overlapFactor: 0.8, maxFields: 6, fieldTick: 0.25, shardR: 70, shardPerTick: 6 },
};

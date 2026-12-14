import type { RingDef, RingElementDef } from './types';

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
};

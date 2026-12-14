import type { EvolutionDef } from './types';

/**
 * Evrimler (S21): silah 5. seviye + eşi pasif son seviye olunca bir sonraki kart seçiminde evrim kartı garanti çıkar.
 * Alınınca silah güçlü formuna dönüşür (tek seviye, `weapons.ts` `evolvedFrom`). Pasif kalır.
 */
export const EVOLUTIONS: readonly EvolutionDef[] = [
  { id: 'yildiz', name: 'Yıldız Kıvılcımı', weapon: 'kivilcim', passive: 'keskin', into: 'yildizkivilcim', desc: '3 delici kıvılcım, yüksek kritik.' },
  { id: 'cehennem', name: 'Cehennem Topu', weapon: 'kor', passive: 'guc', into: 'cehennem', desc: 'Dev ateş topu dört düşman deler, ağır yakar.' },
  { id: 'kutup', name: 'Kutup Fırtınası', weapon: 'ayaz', passive: 'menzil', into: 'kutup', desc: 'Çok geniş, sık buz dalgası; neredeyse dondurur.' },
  { id: 'gokgurultusu', name: 'Gök Gürültüsü', weapon: 'simsek', passive: 'cevik', into: 'gokgurultusu', desc: '10 düşmana sıçrar, her vuruş sersemletir.' },
  { id: 'karadelik', name: 'Kara Delik', weapon: 'bosluk', passive: 'agir', into: 'karadelik', desc: 'Yavaş dev küre geçtiği yerdeki her şeyi çeker.' },
  { id: 'kasirga', name: 'Kılıç Kasırgası', weapon: 'yorunge', passive: 'ayak', into: 'kasirga', desc: '6 bıçak hiç durmadan döner.' },
  { id: 'tutulma', name: 'Ay Tutulması', weapon: 'hilal', passive: 'miknatis', into: 'tutulma', desc: 'Üç büyük hilal, vurduğunu zayıflatır.' },
  { id: 'meteoryagmuru', name: 'Meteor Yağmuru', weapon: 'goktasi', passive: 'can', into: 'meteoryagmuru', desc: 'Her seferinde 5 büyük göktaşı.' },
];

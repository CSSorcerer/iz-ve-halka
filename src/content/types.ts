/** İçerik tanım şemaları. Denge ayarı için yalnızca bu şemaya uyan veri dosyaları değiştirilir. */

export interface EnemyDef {
  id: string;
  name: string;
  /** 0xRRGGBB */
  color: number;
  radius: number;
  hp: number;
  speedMin: number;
  speedMax: number;
  /** Rastgele çağırmada göreli ağırlık. */
  weight: number;
}

export interface WeaponDef {
  id: string;
  name: string;
  /** Saniyede mermi. */
  rate: number;
  speed: number;
  life: number;
  dmg: number;
  radius: number;
  maxLevel: number;
}

export type AbilityKind = 'weapon' | 'ring' | 'passive';

export interface AbilityDef {
  id: string;
  name: string;
  kind: AbilityKind;
  maxLevel: number;
  /** Silah yeteneğiyse WeaponDef.id. */
  weapon?: string;
}

export interface MapDef {
  id: string;
  name: string;
  background: number;
}

/** İz ve Halka mekaniği ayarları (tek kayıt). */
export interface RingDef {
  /** İz noktasının yaşam süresi (sn). */
  trailLife: number;
  /** Ardışık iz noktaları arası en az mesafe. */
  pointStep: number;
  /** Halka sayılması için en küçük alan (birim²). */
  minArea: number;
  /** Kapatma yardımı: iz ucu eski noktaya bu kadar yaklaşınca halka kapanır. */
  assistR: number;
  /** "Basit halka" modunda kapatma yardımı yarıçapı. */
  assistRSimple: number;
  /** Yardımla kapanan halkada en düşük derli topluluk (4πA/P², çember = 1). İnce şeritler sayılmaz. */
  assistMinCompact: number;
  /** Yardım/ipucu için uçtan en az bu kadar nokta geride olmalı. */
  minLoopPoints: number;
  /** İpucu çizgisi bu mesafede görünür. */
  hintR: number;
  /** Halka temel hasarı (içerideki her düşmana). */
  baseDamage: number;
  /** İçerideki düşman başına güç bonusu (0,04 = düşman başına +%4). */
  perEnemyBonus: number;
}

export interface Content {
  ring: RingDef;
  enemies: readonly EnemyDef[];
  weapons: readonly WeaponDef[];
  abilities: readonly AbilityDef[];
  maps: readonly MapDef[];
}

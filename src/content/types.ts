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

export interface Content {
  enemies: readonly EnemyDef[];
  weapons: readonly WeaponDef[];
  abilities: readonly AbilityDef[];
  maps: readonly MapDef[];
}

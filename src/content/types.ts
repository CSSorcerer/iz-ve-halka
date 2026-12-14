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
  /** Düz zırh: doğrudan vuruştan düşülür (vuruşun en az %20'si geçer). Süreli hasarı etkilemez. */
  armor?: number;
  /** Hasar tipine göre direnç (0,25 = %25 az, -0,5 = %50 fazla). */
  resist?: Partial<Record<DamageType, number>>;
  /** Öldüğünde düşen tecrübe. */
  xp?: number;
  /** Oyuncuya temas hasarı (vuruş başına; 1 sn dokunulmazlık). 0/yok = zararsız. */
  touch?: number;
  /** Davranış (S22). Yoksa düz kovalar. */
  ai?: EnemyAiDef;
  /** Ansiklopedi/kodeks için kısa açıklama (S24 metinleri). */
  desc?: string;
}

/** Düşman davranış tanımı (S22). Birden çok alan birlikte kullanılabilir. */
export interface EnemyAiDef {
  /** Bu mesafede durur (menzilli/destekçi); yoksa oyuncuya dek yürür. */
  keep?: number;
  /** Mermi atar: `rate` sn'de bir, `range` içindeyse; `count` > 1 yelpaze (spread rad). homing: Büyücü küresi yavaşça yönelir. */
  shoot?: { range: number; rate: number; speed: number; dmg: number; r: number; life: number; count?: number; spread?: number; homing?: boolean };
  /** Ölünce bu türden n tane ayrılır. */
  split?: { into: string; n: number };
  /** Çevresindeki dostları iyileştirir (can/sn) ya da hızlandırır (hız çarpanı). Kendine işlemez. */
  support?: { radius: number; heal?: number; haste?: number };
  /** `every` sn'de bir oyuncuya doğru `dist` birim sıçrar (`speed` birim/sn). */
  jump?: { every: number; dist: number; speed: number };
  /** Halka kalkanı: ilk halka vuruşunu hasarsız emer, `regen` sn sonra yenilenir. */
  shield?: { regen: number };
  /** Silgi: oyuncunun izine yönelir, değdiği yerden eskisini siler. */
  erase?: boolean;
  /** S23 Gölge Kurt: oyuncuya bu açıyla (rad) yandan yaklaşır; yaklaştıkça açı sıfıra iner (sürü kuşatır). */
  flank?: number;
  /** S23 Taş Bekçi: oyuncu `wake` birime girene dek `sleepMult` hızla süzülür, uyanınca hız × `wakeMult` (kalıcı). */
  dormant?: { wake: number; sleepMult: number; wakeMult: number };
  /** S23 Magma Böceği: ölünce `delay` sn uyarıdan sonra `r` yarıçapta oyuncuya `dmg` hasarlı patlama. */
  blast?: { r: number; dmg: number; delay: number };
  /** S23 Buz Kayıcı: hız yönü saniyede bu oranla döner (küçük = kayar, savrulur). */
  drift?: number;
}

/** Hasar tipleri. Sıra = sim içindeki sayı (0 fiziksel ... 4 boşluk). */
export const DAMAGE_TYPES = ['physical', 'fire', 'ice', 'lightning', 'void'] as const;
export type DamageType = (typeof DAMAGE_TYPES)[number];

/** Durum etkileri. burn: süreli hasar (power = hasar/sn), freeze: yavaşlatma (power = oran 0–1, ≥0,95 tam donma),
 * stun: hareketsiz, pull: vuruş noktasına çekilme (power = birim/sn), weaken: alınan hasar +power oranı. */
export const STATUS_KINDS = ['burn', 'freeze', 'stun', 'pull', 'weaken'] as const;
export type StatusKind = (typeof STATUS_KINDS)[number];

export interface StatusDef {
  kind: StatusKind;
  /** Uygulanma şansı (0–1). */
  chance: number;
  /** Süre (sn). */
  dur: number;
  power: number;
}

/**
 * Mermi davranışları:
 * - `aim`: en yakın düşmana nişanlı mermi (count adet, spread yelpazesi, pierce delme)
 * - `nova`: oyuncu çevresinde alan darbesi (radius = alan yarıçapı)
 * - `chain`: anlık zincir şimşek (chains sıçrama, jump sıçrama mesafesi)
 * - `loadtest`: yalnızca yük testi ateşi (SimConfig.bulletsPerSec)
 */
/**
 * Silah davranışları. aim: en yakına mermi; nova: çevreye anlık dalga; chain: düşmandan düşmana sıçrar;
 * S19: orbit (oyuncunun çevresinde dönen bıçaklar), boomerang (gidip dönen, herkesi deler), beam (anlık ışın çizgisi),
 * meteor (gecikmeli, uyarılı alan vuruşu), mine (yere bırakılır, düşman yaklaşınca patlar), aura (sürekli yakın hasar).
 */
export const WEAPON_BEHAVIORS = ['aim', 'nova', 'chain', 'loadtest', 'orbit', 'boomerang', 'beam', 'meteor', 'mine', 'aura'] as const;
export type WeaponBehavior = (typeof WEAPON_BEHAVIORS)[number];

export interface WeaponDef {
  id: string;
  name: string;
  behavior: WeaponBehavior;
  dmgType: DamageType;
  /** Bekleme süresi (sn). loadtest için: saniyede mermi. */
  rate: number;
  /** Mermi hızı (aim). */
  speed: number;
  /** Mermi ömrü (sn). */
  life: number;
  dmg: number;
  /** Mermi yarıçapı ya da nova alan yarıçapı. */
  radius: number;
  maxLevel: number;
  /** Hedef arama menzili (yoksa ateş etmez). */
  range?: number;
  count?: number;
  /** Yelpaze açısı (radyan, count > 1). */
  spread?: number;
  /** Kaç düşmanı delip geçer (0 = ilkinde durur). */
  pierce?: number;
  chains?: number;
  jump?: number;
  critChance?: number;
  critMult?: number;
  status?: StatusDef;
  /** Seviye başına hasar artışı (0,25 = +%25). */
  dmgPerLevel?: number;
  /** Patlama yarıçapı (meteor, mine). */
  aoe?: number;
  /** Evrimleşmiş silahsa temel silahın id'si (S21; kartlarda ayrıca çıkmaz, evrim kartıyla gelir). */
  evolvedFrom?: string;
  /** Seviye başına ek mermi/bıçak/mayın (orbit, aim, mine): her N seviyede +1 (ör. 2 = 3. ve 5. seviyede). */
  countEvery?: number;
}

export type AbilityKind = 'weapon' | 'ring' | 'passive' | 'evolution';

/** Yükseltmelerin değiştirdiği oyuncu çarpanları (Sim.mods). Çarpanlar 1'den, eklemeler 0'dan başlar. */
export const MOD_KEYS = ['dmg', 'cooldown', 'area', 'move', 'magnet', 'critChance', 'critMult', 'xp', 'ring', 'trail', 'assist', 'comboWindow', 'comboStep', 'perEnemy', 'count', 'hp', 'ringHeal', 'regen', 'dual', 'fusion', 'echo', 'spread', 'thorns', 'ward'] as const;
export type ModKey = (typeof MOD_KEYS)[number];

export interface AbilityDef {
  id: string;
  name: string;
  kind: AbilityKind;
  maxLevel: number;
  /** Silah yeteneğiyse WeaponDef.id. */
  weapon?: string;
  /** Evrim kartıysa EvolutionDef.id (S21). */
  evolution?: string;
  /** Kartta gösterilen kısa açıklama (seviye başına etki; silahlarda ilk alınışta ne yaptığı). */
  desc: string;
  /** Sinerji etiketi (S21 evrimleri kullanacak). */
  tag?: string;
  /** Yükseltme etkisi: seviye başına `add` toplanır ya da `mul` çarpılır (silah yeteneklerinde yok). */
  effect?: { stat: ModKey; add?: number; mul?: number };
}

/** Açılma koşulu (karakter ve harita): kayıt istatistiği (`stats`) en az `value`. */
export interface UnlockDef { stat: 'runs' | 'kills' | 'bestTime' | 'wins'; value: number; text: string }

export interface MapDef {
  id: string;
  name: string;
  /** Seçim ekranında kısa açıklama. */
  desc: string;
  background: number;
  /** Zemin ızgara noktası rengi. */
  grid: number;
  /** Y5 ortam ışığı (yalnız görünüm): ortam rengi (çarpma), sis/ufuk tonu, kenar parlaklığı (0–1, ışık deliğinin dışı). */
  light?: { ambient: number; fog: number; edge: number };
  /** Haritanın özel düşmanları (3–4, EnemyDef.id; kodeks ve dalga karışımı için). */
  enemies?: readonly string[];
  /** Dalga karışımına eklenen ağırlıklar (ilk evre hariç her evreye; EnemyDef.id → ağırlık). */
  extraMix?: Readonly<Record<string, number>>;
  terrain?: TerrainDef;
  /** Bu haritanın boss takvimi (BossDef.id; S29). Yoksa `mapOnly` olmayan bosslar. */
  bosses?: readonly string[];
  unlock?: UnlockDef;
}

/**
 * Arazi (S27): sonsuz dünyada hücre başına deterministik yerleşim.
 * pillars: `cell` boyutlu her hücrede `chance` olasılıkla bir sütun (yarıçap rMin–rMax); oyuncu, düşman ve düşman
 * mermisi geçemez; başlangıçta `clear` yarıçapı boş. İçinde sütun olan halka `ringBonus` × sütun (en çok 2) fazla vurur.
 */
export interface TerrainDef {
  pillars?: { cell: number; chance: number; rMin: number; rMax: number; clear: number; ringBonus: number; color: number };
  /**
   * Zemin göletleri (S28): hücre başına olasılıkla bir ana daire + bir yan lob. Engel değildir, üstünde durulur.
   * lava: oyuncu saniyede `dps` hasar alır (dokunulmazlık işlemez), burada bırakılan iz `trailMult` kat uzun yaşar,
   *   düşmanlar saniyede `enemyDps` ateş hasarı alır. ice: oyuncu hızlanması `accel` (normal 14), hız × `speedMult`.
   */
  pools?: { kind: 'lava' | 'ice'; cell: number; chance: number; rMin: number; rMax: number; clear: number; color: number;
    dps?: number; trailMult?: number; enemyDps?: number; accel?: number; speedMult?: number };
}

/** Halka elementi: içerideki düşmanlara hasar tipi + durum etkileri uygular. */
export const ELEMENT_SHAPES = ['triangle', 'square', 'diamond', 'circle'] as const;
export type ElementShape = typeof ELEMENT_SHAPES[number];

export interface RingElementDef {
  id: string;
  /** Kısa ekran etiketi (büyük harf). */
  label: string;
  /** Halka/iz rengi 0xRRGGBB. */
  color: number;
  /** Renk körlüğü modunda kullanılan renk (Okabe-Ito paleti, S17). */
  cbColor: number;
  /** Şekil kimliği (S17): renk körlüğü modunda iz/halka/gösterge üzerine çizilir; her element farklı. */
  shape: ElementShape;
  /** Metin sembolü (gösterge ve halka yazısında, her zaman). */
  symbol: string;
  dmgType: DamageType;
  /** Halka hasarına çarpan (elementler arası denge). */
  dmgMult: number;
  /** İçerideki her düşmana uygulanan durumlar (pull: halka merkezine çeker). */
  statuses: readonly StatusDef[];
  /** Şimşek: merkezden en çok bu kadar yakalanan düşmana yıldırım çizgisi (görsel). */
  bolts?: number;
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
  /** Halka elementleri (sıra = sim içindeki element sırası). */
  elements: readonly RingElementDef[];
  /** Kombo: bu süre (sn) içinde art arda kapanan halkalar zincir kurar. */
  comboWindow: number;
  /** Zincirdeki her ek halka için hasar artışı (0,15 = +%15). */
  comboStep: number;
  /** Zincir çarpanının üst sınırı (hasar çarpanı). */
  comboMax: number;
  /** Oyuncu seviyesi başına halka hasarı artışı (0,05 = seviye başına +%5; düşman canı zamanla büyür, halka geride kalmasın). */
  perLevel: number;
  /** Halka şifası (S14): halkanın öldürdüğü her düşman için iyileşme ve halka başına üst sınır (can). */
  healPerKill: number;
  healMax: number;
  /** Element birleşimleri (S18). */
  fusions: readonly FusionDef[];
  fusion: FusionRules;
}

/** Birleşim davranışları (S18). Anlık: steam, crystal, zero. Alan (süreli): plasma, blacksun, storm. */
export const FUSION_KINDS = ['steam', 'plasma', 'blacksun', 'crystal', 'zero', 'storm'] as const;
export type FusionKind = (typeof FUSION_KINDS)[number];

/** İki elementin birleşimi: iki farklı elementli halka üst üste binince ya da Çift Element yükseltmesiyle tetiklenir. */
export interface FusionDef {
  id: string;
  /** Ekran adı (büyük harf). */
  label: string;
  /** Birleşen iki element (RingElementDef.id, sırasız). */
  a: string;
  b: string;
  kind: FusionKind;
  color: number;
  /** Renk körlüğü modu rengi ve sembol (S17 kuralı). */
  cbColor: number;
  symbol: string;
  dmgType: DamageType;
  /** Etki yarıçapı = birleşen halkaların yarıçapı × bu. */
  radiusMult: number;
  /** Hasar = tetikleyen halkanın hasarı × bu (alan türlerinde saniye başına toplam). */
  dmgMult: number;
  /** Alan türlerinde süre (sn); anlık türlerde 0. */
  dur: number;
  /** İçerideki düşmanlara uygulanan durumlar (anlıkta bir kez, alanda her vuruşta). */
  statuses: readonly StatusDef[];
  /** Türe özgü sayı: steam itme hızı, crystal parça hasar oranı, storm saniyedeki yıldırım, blacksun çekim hızı. */
  power: number;
}

export interface FusionRules {
  /** Üst üste binme: önceki halka en çok bu kadar eski olabilir (sn). */
  overlapWindow: number;
  /** Merkezler arası mesafe < (r1 + r2) × bu ise üst üste sayılır. */
  overlapFactor: number;
  /** Aynı anda en çok bu kadar süreli alan (eskisi düşer). */
  maxFields: number;
  /** Alan türlerinde hasar vuruş aralığı (sn). */
  fieldTick: number;
  /** Kristal parça patlaması yarıçapı ve tick başına en çok patlama. */
  shardR: number;
  shardPerTick: number;
}

/** Tecrübe ve taş ayarları. */
export interface ProgressionDef {
  /** Kart çekme ağırlıkları (S19; 1 = normal): sahip olunan silahın seviyesi, yeni silah, halka yükseltmesi.
   *  12 silahla havuz şişince halka kartları seyrelmesin diye (halka oyunun merkezi). */
  cardWeights?: { ownedWeapon: number; newWeapon: number; ring: number };
  /** Seviye L → L+1 için gereken: base + linear·(L−1) + quad·(L−1)². */
  xpBase: number;
  xpLinear: number;
  xpQuad: number;
  /** Taş toplama (mıknatıs) yarıçapı. */
  magnetR: number;
  /** Çekilen taşın en yüksek hızı (birim/sn). */
  gemSpeed: number;
  /** Bu mesafedeki taşlar tek taşa birleşir. */
  mergeR: number;
  /** Taş sayısı bunu aşınca birleştirme her tick denenir (yoksa yarım saniyede bir). */
  mergeAt: number;
  /** Oyuncunun varsayılan kritik şansı ve çarpanı (silah kendi değerini vermezse). */
  critChance: number;
  critMult: number;
  /** Seviye atlama kartları: sunulan kart sayısı, run başına yeniden çekme ve kaldırma hakkı, yanlış dokunma kilidi (ms). */
  cardCount: number;
  rerolls: number;
  banishes: number;
  cardLockMs: number;
  /** Oyuncunun başlangıç canı (ölümlü kipte; S13). */
  playerHp: number;
  /** Saniyede can yenilenmesi (S14; yükseltmeler `regen` ekler). */
  regen: number;
}

/**
 * Formasyon türleri: cluster = tek küme, ring = oyuncuyu çevreleyen çember, wall = dik duvar, pincer = iki yandan kıskaç,
 * snake = oyuncuya uzanan tek sıra (S23 yılan sürüsü), escort = gerçek elit + çevresinde `guard` muhafızlar (S23).
 */
export const FORMATION_KINDS = ['cluster', 'ring', 'wall', 'pincer', 'snake', 'escort'] as const;
export type FormationKind = (typeof FORMATION_KINDS)[number];

/** Zamanlanmış formasyon: `from` sn'den sonra yaklaşık `every` sn'de bir `count` düşmanı birlikte çağırır. */
export interface FormationDef {
  kind: FormationKind;
  /** EnemyDef.id */
  enemy: string;
  count: number;
  every: number;
  from: number;
  /** escort: muhafız türü (EnemyDef.id); yoksa `enemy`. */
  guard?: string;
}

/** Dalga evresi: `from` sn'den itibaren geçerli. Hedef düşman sayısı ve karışım evreler arasında doğrusal geçer. */
export interface WavePhaseDef {
  from: number;
  /** Bu evrenin başındaki hedef canlı düşman sayısı (sonraki evreye doğru artar/azalır). */
  target: number;
  /** Tek tek çağrılan düşman karışımı (EnemyDef.id → ağırlık). */
  mix: Readonly<Record<string, number>>;
}

/** Elite birleşme: düşman sayısı tavana yaklaşınca yakın aynı tür düşmanlar tek güçlü düşmana dönüşür. */
export interface EliteMergeDef {
  /** Doluluk oranı (tavana göre) bu değeri geçince birleşme denenir. */
  at: number;
  /** Denemeler arası süre (sn). */
  every: number;
  /** Bir geçişte en çok kaç elite oluşur. */
  perPass: number;
  /** Birleşen düşman sayısı (elite dahil) ve toplama yarıçapı. */
  count: number;
  radius: number;
  /** Oyuncudan en az bu kadar uzaktakiler birleşir (ekranda göz önünde olmasın). */
  minDist: number;
  /** Elite: toplam canın bu oranı, yarıçap çarpanı (en çok `maxRadius`), hız çarpanı. Tecrübe toplanır. */
  hpKeep: number;
  radiusMult: number;
  maxRadius: number;
  speedMult: number;
}

/** Dalga yöneticisi ayarları (tek kayıt). */
export interface WaveDef {
  /** Canlı düşman tavanı (≤ havuz kapasitesi). */
  cap: number;
  /** Tek düşman çağırma hızı üst sınırı (düşman/sn). */
  spawnPerSec: number;
  /** Dakika başına düşman canı artışı (0,25 = her dakika +%25). */
  hpPerMin: number;
  phases: readonly WavePhaseDef[];
  formations: readonly FormationDef[];
  merge: EliteMergeDef;
  elite: EliteDef;
}

/**
 * Gerçek elit (S23, `escort` formasyonu ve rastgele elit): büyük, auralı, sandık düşürür.
 * Birleşme elitleri `mergeChest` olasılıkla sandık düşürür. Sandık açılınca bir kart seçimi kazanılır.
 */
export interface EliteDef {
  hpMult: number;
  radiusMult: number;
  speedMult: number;
  xpMult: number;
  /** Tek tek çağrılan düşmanın gerçek elit olma olasılığı (`from` sn'den sonra). */
  chance: number;
  from: number;
  /** Birleşme elitinin sandık düşürme olasılığı. */
  mergeChest: number;
  /** Sahada en çok sandık; toplama yarıçapı. */
  maxChests: number;
  chestR: number;
}

/** Boss saldırı türleri: slam = oyuncunun konumuna uyarılı çarpma (count adet), nova = boss çevresinde uyarılı halka dalgası, summon = yardımcı düşman çağırır. */
/**
 * slam/nova: dairesel bölge. summon: düşman çağırır.
 * erase (S29 Silgi Kraliçe): oyuncunun üstünde daire; vurunca içindeki izi siler (en yeni noktaya kadar) ve hasar verir.
 * mirror (S29 Ayna): oyuncunun son kapattığı halkanın şekli oyuncunun üstüne kopyalanır; vuruşta içindeyse hasar.
 */
export const BOSS_ATTACK_KINDS = ['slam', 'nova', 'summon', 'erase', 'mirror'] as const;
export type BossAttackKind = (typeof BOSS_ATTACK_KINDS)[number];

export interface BossAttackDef {
  kind: BossAttackKind;
  /** Uyarı süresi (sn): bölge görünür, bu sürede kaçılabilir. Adil olması için en az 1 sn. */
  warn: number;
  /** slam/mirror: bölge sayısı (ilki oyuncunun üstünde, kalanı çevresinde) / summon: çağrılan düşman sayısı. */
  count?: number;
  /** Bölge yarıçapı (slam, nova, erase; mirror: oyuncu henüz halka kapatmadıysa kullanılan daire). */
  radius?: number;
  /** mirror: kopyalanan halkanın ölçeği (varsayılan 1). */
  scale?: number;
  /** summon: EnemyDef.id. */
  enemy?: string;
  /** slam/nova: oyuncuya vuruş hasarı (varsayılan slam 25, nova 30). */
  dmg?: number;
}

/** Boss evresi: can oranı `hpBelow` altına inince başlar (ilk evre 1). Saldırılar sırayla döner. */
export interface BossPhaseDef {
  hpBelow: number;
  /** Hareket hızı çarpanı. */
  speedMult: number;
  /** Saldırılar arası bekleme (sn). */
  gap: number;
  /** Silgi halesi (S29): boss merkezinden bu yarıçaptaki iz noktaları sürekli silinir (0/yok = kapalı). */
  eraseR?: number;
  attacks: readonly BossAttackDef[];
}

export interface BossDef {
  id: string;
  name: string;
  color: number;
  radius: number;
  hp: number;
  speed: number;
  /** Öldüğünde düşen tecrübe. */
  xp: number;
  /** Dalga saatinde (sn) çıkış zamanı. Çıkıştan `warnLead` sn önce uyarı gösterilir. */
  at: number;
  warnLead: number;
  /** Final boss mu (ara boss değil)? Yenilince koşu kazanılmış sayılır (S13). */
  final: boolean;
  /** Halka hasarı çarpanı ve halka dışı hasar çarpanı (Mühür Bekçisi: halka ×2,5, diğer ×0,2). */
  ringMult: number;
  otherMult: number;
  /** Boss yaşarken dalga hedef sayısı çarpanı (arena boğulmasın). */
  crowd: number;
  /** Kalabalık çarpanı yalnız savaşın ilk bu kadar saniyesinde geçerli; sonra dalga tam döner (boss'tan kaçarak run uzatılamasın). */
  crowdFor?: number;
  /** Boss yenilince oyuncunun azami canının bu oranı kadar iyileşme (S14: zafer anı nefes aldırır). */
  healOnKill?: number;
  /** Boss çıkınca sıradan düşmanların kaçan (silinen) oranı 0–1 (S14: halka düellosu için arena açılır; elite kalır). */
  scatter?: number;
  /** Evre geçişinde dokunulmazlık süresi (sn). */
  shieldDur: number;
  armor?: number;
  resist?: Partial<Record<DamageType, number>>;
  /** Yalnız `MapDef.bosses` listesinde adı geçen haritada çıkar (S29: haritaya özel bosslar). */
  mapOnly?: boolean;
  /**
   * Sersemleme (S30 Sonsuz Yılan): sersem değilken tüm hasar × `guard`; boss'u içine alan halka onu `dur` sn sersemletir
   * (durur, saldırmaz, gövdesi zararsız) ve bu sürede tüm hasar × `mult`.
   */
  stun?: { dur: number; mult: number; guard: number };
  /** Baş en çok bu hızla döner (rad/sn; evre hız çarpanıyla ölçeklenir). Yoksa doğrudan oyuncuya yönelir. */
  turn?: number;
  /** Gövde: başın yolunu `gap` arayla izleyen `n` halka (yarıçap `r`); değen oyuncu `dmg` hasar alır. */
  body?: { n: number; gap: number; r: number; dmg: number };
  phases: readonly BossPhaseDef[];
}

/** Evrim (S21): silah son seviye + eşi pasif son seviye olunca evrim kartı çıkar; alınınca silah `into`ya dönüşür. */
export interface EvolutionDef {
  id: string;
  name: string;
  /** Temel silah (WeaponDef.id) ve gereken pasif (AbilityDef.id, son seviyede). */
  weapon: string;
  passive: string;
  /** Dönüşülen silah (WeaponDef.id, `evolvedFrom` = weapon). */
  into: string;
  desc: string;
}

/** Karakter (S25). Bkz. content/characters.ts. */
export interface CharacterDef {
  id: string;
  name: string;
  /** Seçim ekranındaki kısa rol etiketi. */
  title: string;
  color: number;
  desc: string;
  startWeapon: string;
  /** Başlangıçta seçili halka elementi (RingElementDef.id; otomatik döngü bu elementten başlar). */
  startElem?: string;
  passive: { name: string; desc: string };
  mul?: Partial<Record<ModKey, number>>;
  add?: Partial<Record<ModKey, number>>;
  /** Ek yeniden çekme hakkı. */
  rerolls?: number;
  /** Kor Rahibe: izine değen düşman yanar (saniyede halka temel hasarı × dpsMult, `dur` sn). */
  trailBurn?: { dpsMult: number; dur: number };
  /** Mühürcü (S26): kapanan halkalar kalıcı tuzak olur (en çok `max`); `every` sn'de bir halka temeli × dmgMult hasar + `slow` yavaşlatma. */
  seals?: { max: number; dmgMult: number; every: number; slow: number };
  /** Çift Gölge (S26): ayna gölge; en az `split` ayrılıp `meetR` içinde buluşunca iki iz halka olur. Ayna ekseni oyuncuya `drift`/sn ile kayar.
   *  `split` yoksa meetR × 1.6. `cd`: iki gölge halkası arasında en az bu kadar sn (S48). */
  shadow?: { meetR: number; drift: number; split?: number; cd?: number };
  /** Açılma koşulu: kayıt istatistiği (`stats`) en az `value`. Yoksa baştan açık. */
  unlock?: UnlockDef;
}

/** Kodeks kayıt türleri (S24). */
export const CODEX_KINDS = ['enemy', 'boss', 'weapon', 'evolution', 'element', 'fusion'] as const;
export type CodexKind = (typeof CODEX_KINDS)[number];

/** Kodeks kaydı: `id` ilgili tanımın id'si (evrimde EvolutionDef.id). */
export interface CodexEntry {
  kind: CodexKind;
  id: string;
  lore: string;
  tip: string;
}

/**
 * Başarım (S34): tek seferlik ruh ödülü. Koşul run sonunda denetlenir: `run.*` o run'ın değeri, `total.*` kayıttaki toplam.
 * `map` verilirse yalnız o haritadaki run sayılır. `seal` için değer: kazanılan run'ın mühür seviyesi.
 */
export const ACH_STATS = ['run.time', 'run.kills', 'run.bestRing', 'run.bestCombo', 'run.level', 'run.evolutions', 'run.fusions',
  'run.midBosses', 'run.finals', 'run.won', 'run.sealWon', 'run.daily', 'total.runs', 'total.kills', 'total.wins', 'total.codex', 'total.nodes'] as const;
export type AchStat = (typeof ACH_STATS)[number];

export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  /** Ödül ruhu (10–50). */
  souls: number;
  stat: AchStat;
  value: number;
  map?: string;
}

export interface Content {
  characters: readonly CharacterDef[];
  codex: readonly CodexEntry[];
  evolutions: readonly EvolutionDef[];
  bosses: readonly BossDef[];
  ring: RingDef;
  waves: WaveDef;
  progression: ProgressionDef;
  enemies: readonly EnemyDef[];
  weapons: readonly WeaponDef[];
  abilities: readonly AbilityDef[];
  maps: readonly MapDef[];
  /** Ruh Ağacı (S31/S32). */
  soulTree: readonly SoulNodeDef[];
  /** Mühür seviyeleri 1–10 ve run kuralı kartları (S33). */
  seals: readonly SealDef[];
  runRules: readonly RunRuleDef[];
  /** Başarımlar (S34). */
  achievements: readonly AchievementDef[];
}

/**
 * Ruh Ağacı düğümü (S31 tasarımı, S32 kodu). Dört dal, dört kademe. Etki: kalıcı küçük stat (`add`, yükseltmelerle aynı
 * birim: `ring: 0.04` = halka hasarı +%4), bir ayrıcalık (`perk`) ya da içerik açma (`unlock`: silah ya da yetenek kimliği
 * kart havuzuna girer). `req` içindeki düğümlerin hepsi alınmış olmalı.
 */
export const SOUL_BRANCHES = ['halka', 'beden', 'hasat', 'kesif'] as const;
export type SoulBranch = (typeof SOUL_BRANCHES)[number];
export const SOUL_PERKS = ['reroll', 'banish', 'choice', 'soul', 'revive', 'elemChoice', 'chestChoice', 'startPick', 'evoHint', 'guard'] as const;
export type SoulPerk = (typeof SOUL_PERKS)[number];
export interface SoulNodeDef {
  id: string;
  name: string;
  branch: SoulBranch;
  tier: 1 | 2 | 3 | 4;
  cost: number;
  req?: readonly string[];
  desc: string;
  add?: Partial<Record<ModKey, number>>;
  perk?: { kind: SoulPerk; amount: number };
  unlock?: string;
}

/**
 * Run değiştiricileri (S33): Mühür seviyeleri ve run kuralı kartları aynı alanları kullanır. Çarpanlar birleşince
 * çarpılır, `bossWarn` ve `soul` toplanır, bayraklar "ya da"lanır. `mul`: oyuncu çarpanları (ModKey; `dmg` = silah
 * hasarı, `ring` = halka hasarı), `hpMult`: azami can. Düşman tarafı: can, hız, sayı, elit olasılığı; boss canı ve
 * boss'a giden hasar; boss uyarısı (sn, en az 1 sn kalır). `heal`: tüm iyileşme, `assist`: kapatma yardımı yarıçapı,
 * `gems`: taş değeri. `noRerolls`: run kart yenilemesiz başlar, `noElites`: elit ve sandık yok, `singleElem`: halka yalnız
 * başlangıç elementinde kalır. `soul`: run sonu ruh bonusu (+0,1 = %10).
 */
export interface RunModDef {
  mul?: Partial<Record<ModKey, number>>;
  hpMult?: number;
  enemyHp?: number; enemySpeed?: number; enemyCount?: number; eliteChance?: number;
  bossHp?: number; bossDmg?: number; bossWarn?: number;
  heal?: number; assist?: number; gems?: number;
  noRerolls?: boolean; noElites?: boolean; singleElem?: boolean;
  soul?: number;
}
export interface SealDef { level: number; rule: string; mods: RunModDef }
export interface RunRuleDef { id: string; name: string; plus: string; minus: string; mods: RunModDef }

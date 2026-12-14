/**
 * Oyun simülasyonu: Pixi'den bağımsız, deterministik (aynı tohum + aynı girdi = aynı durum).
 * Bir tick = sabit adım (1/60 sn). Sistem sırası `step` içinde sabittir.
 */
import { Rng } from '../core/rng';
import { SpatialGrid } from '../core/grid';
import { CAP, createPools, type Pools } from './components';
import { CONTENT, DAMAGE_TYPES, STATUS_KINDS, MOD_KEYS, WEAPON_BEHAVIORS, type ModKey, type Content, type WeaponDef, type StatusDef, type CharacterDef, type MapDef, type SoulPerk, SOUL_PERKS, runModsFor, quickContent } from '../content';
import { WaveDirector } from './waves';
import { BossDirector } from './boss';
import { Trail, TRAIL_CAP, pointInPoly, type CloseKind } from './trail';
import { FusionSystem } from './fusion';
import { EnemyAi } from './enemyAi';
import { CharMech } from './charMech';
import { Terrain } from './terrain';
import { Ghost, type GhostDef } from './ghost';

export const PLAYER_SPEED = 260; // birim/sn

/** Varsayılan çarpanlar: çarpan olanlar 1, ekleme olanlar 0 (bkz. ModKey). */
function newMods(): Record<ModKey, number> {
  const m = {} as Record<ModKey, number>;
  for (const k of MOD_KEYS) m[k] = 0;
  m.dmg = m.cooldown = m.area = m.move = m.magnet = m.xp = m.ring = m.trail = 1;
  return m;
}
/** Silinmeye direnç üst sınırı (S51): silgi izin en az %40'ını yine siler. */
export const ERASE_RESIST_MAX = 0.6;
export const PLAYER_R = 16;
/** Oyuncunun hasar alan gövdesi (görünen yarıçaptan küçük: halka çizerken düşmanın yanından sıyırmak affedilir, S14). */
export const PLAYER_HURT_R = 10;
/** Hasar olayı halkası boyutu (2'nin kuvveti) ve bayrakları (S43). */
export const DMG_FX = 512, DMG_CRIT = 1, DMG_RING = 2, DMG_BOSS = 4;
const ENEMY_R_MAX = 28; // boss hariç (boss ayrıca denetlenir) // elite dahil en büyük düşman yarıçapı (content: merge.maxRadius ≤ 28)
const SEP_R = 26; // düşmanlar arası ayrılma yarıçapı
const SPAWN_R0 = 700, SPAWN_R1 = 820; // görüş dışı halka
const DESPAWN_R = 1150;
/** Element dışı (yedek) iz rengi. Gerçek renk `sim.trailColor` (seçili elemente göre). */
export const TRAIL_COLOR = 0xff6b35;
/** Görsel için saklanan son halka sayısı. */
export const RING_FX_SLOTS = 8;
/** Hasar tipi renkleri (DAMAGE_TYPES sırası): fiziksel, ateş, buz, şimşek, boşluk. */
export const DMG_COLOR = [0xfff1c9, 0xff7a2f, 0x8fe3ff, 0xfff36b, 0xc08bff] as const;
/** Mermi `wpn` değeri: yük testi. */
export const WPN_LOADTEST = 255;
/** Anlık efekt kaydı (şimşek çizgisi, nova dalgası) halka tamponu boyutu. */
export const FX_SLOTS = 64;
export const FX_LINE = 1, FX_NOVA = 2, FX_BEAM = 3;
/** Silah davranış kodları (WEAPON_BEHAVIORS sırası). */
export const WB = Object.fromEntries(WEAPON_BEHAVIORS.map((b, i) => [b, i])) as Record<(typeof WEAPON_BEHAVIORS)[number], number>;
/** Yörünge bıçağı aynı anda vuruş aralığı (tick). */
const ORBIT_HIT_TICKS = 8;
/** Yankı (S20): gecikme (tick) ve aynı anda bekleyen en çok yankı. */
export const ECHO_DELAY = 48;
export const ECHO_SLOTS = 4;
/** Dikenli iz: vuruş aralığı (tick), iz noktasından yakalama yarıçapı, kaç noktada bir sınanır. */
const THORN_TICKS = 15, THORN_R = 16, THORN_EVERY = 3;
/** Lavda düşman sınama aralığı (tick). */
const LAVA_EVERY = 10;
/** Mayın kurulma süresi (sn). */
const MINE_ARM = 0.4;
const GEM_ACCEL = 1800;
/** Boss'a uygulanan durum etkisi süre çarpanı (çekilme hiç işlemez). */
const BOSS_STATUS = 0.35;
/** Oyuncu vurulunca kısa dokunulmazlık (sn). */
export const PLAYER_IFRAMES = 1;
/** Diriliş (S32): dönülen can oranı ve dokunulmazlık (sn). */
export const REVIVE_HP = 0.4, REVIVE_IFRAMES = 2;
/** Boss gibi büyük hedeflerde halka: merkez ve merkezden yarıçapın bu oranı kadar uzak 4 nokta sınanır. */
const BOSS_RING_PROBE = 0.6;

/** Sim'in düşman tablosu girdisi (içerik düşmanları + bosslar). */
export interface EnemyLike { color: number; radius: number; hp: number; speedMin: number; speedMax: number; xp?: number }
const ST_BURN = 0, ST_FREEZE = 1, ST_STUN = 2, ST_PULL = 3, ST_WEAKEN = 4;

/** Sahip olunan silahın durumu. */
export interface WeaponSlot {
  /** content.weapons içindeki sıra. */
  idx: number;
  level: number;
  /** Kalan bekleme (sn). */
  cd: number;
}

/** Kapanan bir halkanın kaydı (görünüm efekti + istatistik). */
export interface RingEvent {
  tick: number;
  n: number;
  xs: Float32Array;
  ys: Float32Array;
  cx: number;
  cy: number;
  /** İçeride yakalanan düşman sayısı. */
  caught: number;
  kills: number;
  dmg: number;
  kind: CloseKind;
  /** Element sırası (content.ring.elements), rengi ve zincir (kombo) bilgisi. */
  elem: number;
  color: number;
  /** Zincirdeki sıra (1 = ilk halka) ve uygulanan zincir hasar çarpanı. */
  combo: number;
  comboMult: number;
  /** Alan eşdeğeri yarıçap (√(alan/π)) ve birleşime katıldı mı (S18). */
  r: number;
  fused: boolean;
  /** İçine aldığı sütun sayısı (en çok 2, S27). */
  pillars: number;
}

export interface SimConfig {
  seed: number | string;
  /** Hedef düşman sayısı (yük testi). */
  enemies: number;
  /** Yük testi ateşi: saniyede mermi (0 = kapalı). */
  bulletsPerSec: number;
  /** Mermi izi partikülü (yük testi). */
  trails: boolean;
  /** İçerik tanımları (varsayılan: src/content). Testler kendi verisini verebilir. */
  content: Content;
  /** "Basit halka" modu: kapatma yardımı daha geniş (erişilebilirlik, S17'de ayara bağlanır). */
  simpleRing: boolean;
  /** Başlangıç silahları (WeaponDef.id). İçerikte olmayan id sessizce atlanır. Verilmezse karakterin başlangıç silahı. */
  weapons?: readonly string[];
  /** Karakter (CharacterDef.id, S25). Bilinmeyen id → ilk karakter. */
  character: string;
  /** Harita (MapDef.id, S27). Bilinmeyen id → ilk harita. */
  map: string;
  /** Dalga yöneticisi: açıkken düşmanlar `content.waves`'e göre çağrılır (`enemies` hedefi yok sayılır). */
  waves: boolean;
  /** Seviye atlama kartları: açıkken seçim bekleyen kart varsa `step` durur (arayüz `pickCard` çağırır). Kapalıyken `pendingLevelUps` birikir. */
  cards: boolean;
  /** Ölümlü kip (S13): temas/boss hasarı canı düşürür, can bitince ya da final boss yenilince run biter (`ended`). Kapalıyken hasar yalnız `hits` sayar. */
  mortal: boolean;
  /** Alınmış Ruh Ağacı düğümleri (S32, SoulNodeDef.id). Yoksa boş. */
  tree?: readonly string[];
  /** Kart havuzunda olmayan silah/yetenek kimlikleri (S32; karakterin başlangıç silahı hariç). Yoksa hepsi açık (testler, bot). */
  locked?: readonly string[];
  /** Başlangıç halka elementi (S32 Element Ustası; RingElementDef.id). Yoksa karakterinki. */
  elem?: string;
  /** Mühür seviyesi 0–10 (S33; kurallar birikir) ve run kuralı kartı (RunRuleDef.id). */
  seal?: number;
  rule?: string;
  /** Günlük mücadele anahtarı (S34, `YYYY-AA-GG`); yoksa normal run. */
  daily?: string;
  /** Hızlı kip (S52): içerik `quickContent` ile sıkışır (final boss 4:30). Günlükte hiç açılmaz. */
  quick?: boolean;
  /** Yankı (S35): önceki run'ın hayaleti müttefik olarak gelir. Yoksa yok. */
  ghost?: GhostDef | null;
}

export const DEFAULT_SIM: SimConfig = { seed: 1, enemies: 400, bulletsPerSec: 0, trails: true, content: CONTENT, simpleRing: false, character: 'gezgin', map: 'gece-bozkiri', waves: false, cards: false, mortal: false };

export class Sim {
  readonly cfg: SimConfig;
  readonly rng: Rng;
  /** Görsel efektler ayrı akıştan beslenir; oyun akışını bozmaz. */
  readonly fx: Rng;
  readonly p: Pools;
  readonly grid = new SpatialGrid(48, CAP.enemies);
  tick = 0;
  kills = 0;
  /** Debug: ölümsüzlük (oyuncu hasarı S10/S13'te gelince okunacak). */
  god = false;
  /** Seviye ve tecrübe. Tecrübe taşlardan gelir; dolunca seviye atlanır. */
  level = 1;
  xp = 0;
  xpNeed = 0;
  /** Bekleyen seviye atlama kartı seçimi sayısı. */
  pendingLevelUps = 0;
  /** Bekleyen kart seçimlerinden kaçı sandıktan (S23; kart başlığı "SANDIK" olur). */
  chestCards = 0;
  /** Yükseltmelerden gelen çarpanlar ve eklemeler (`recomputeMods` yeniden hesaplar). */
  readonly mods: Record<ModKey, number> = newMods();
  /** Yükseltme seviyeleri (silahlar hariç: onlar `weapons` içinde). */
  readonly upLv = new Map<string, number>();
  /** Açık kart seçimi (yetenek id'leri) ya da null. Doluyken `cfg.cards` açıksa sim durur. */
  offer: string[] | null = null;
  rerollsLeft = 0;
  banishesLeft = 0;
  /** Ruh Ağacı ayrıcalık toplamları (S32) ve kalan diriliş, bekleyen başlangıç kartı. */
  readonly perks: Record<SoulPerk, number> = Object.fromEntries(SOUL_PERKS.map((k) => [k, 0])) as Record<SoulPerk, number>;
  revivesLeft = 0;
  revived = 0;
  reviveTick = -1e9;
  startCards = 0;
  private readonly lockedSet: Set<string>;
  /** Mühür + run kuralı birleşik değiştiricileri (S33). */
  readonly run: ReturnType<typeof runModsFor>;
  private readonly treeAdd: Partial<Record<ModKey, number>> = {};
  /** Bu run'da kaldırılan (bir daha çıkmayacak) yetenekler. */
  readonly banished = new Set<string>();
  /** Alınan kart sayısı. */
  picks = 0;
  /** Evrim sayısı, son evrimin tick'i ve adı (S21, duyuru). */
  evolutions = 0;
  /** Kodeks (S34): bu run'da görülen düşman/boss türleri (tablo sırası) ve alınan silah/evrim id'leri. Simülasyonu etkilemez. */
  seenKinds!: Uint8Array;
  readonly seenIds = new Set<string>();
  evolvedTick = -1e9;
  evolvedName = '';
  private readonly cardRng: Rng;
  /** Toplanan taş (birleşmiş taş tek sayılır) ve kritik vuruş sayısı. */
  gemsCollected = 0;
  crits = 0;
  /** Dalga yöneticisi (cfg.waves kapalıyken de vardır, çalışmaz). */
  readonly wave: WaveDirector;
  /** Element birleşimleri (S18). */
  readonly fusion: FusionSystem;
  /** Harita ve arazisi (S27). */
  readonly map: MapDef;
  readonly terrain: Terrain;
  /** Sütunlu halka sayısı (istatistik). */
  pillarRings = 0;
  /** Oyuncu bu tick bir göletin (lav/buz) üstünde mi (S28). */
  onPool = false;
  /** Lavda geçen süre ve lavdan alınan hasar. */
  lavaTime = 0;
  lavaDmg = 0;
  /** Arazinin düşmana verdiği hasarın kaynağı (dmgBy sırası; raporda "Arazi"). */
  readonly envSrc: number;
  /** Yankı hayaletinin hasar kaynağı (raporda "Yankı", S35). */
  readonly ghostSrc: number;
  /** Yankı hayaleti (S35) ya da null. */
  ghost: Ghost | null = null;
  private readonly pilX = new Float32Array(32);
  private readonly pilY = new Float32Array(32);
  private readonly pilR = new Float32Array(32);
  /** Seçili karakter (S25). */
  readonly char: CharacterDef;
  /** Karaktere özgü halka mekanikleri (S26: Mühürcü mühürleri, Çift Gölge). */
  readonly mech: CharMech;
  /** Kor Rahibe yanan izi: durum tanımı (güç her darbede halka temeline göre yazılır). */
  private trailBurn: StatusDef | null = null;
  /** Yanan izin tutuşturduğu düşman sayısı. */
  trailBurns = 0;
  /** Düşman davranışları ve düşman mermileri (S22). */
  readonly ai: EnemyAi;
  /** Boss yöneticisi (takvim yalnız dalga modunda işler; debug ile elle de çıkarılır). */
  readonly boss: BossDirector;
  /** Düşman türü tablosu: içerik düşmanları, ardından bosslar (kind = enemies.length + boss sırası). */
  readonly table: readonly EnemyLike[];
  /** Oyuncunun aldığı vuruş sayısı, son vuruş tick'i ve kalan dokunulmazlık (sn). Can ve ölüm S13'te bu kancaya bağlanır. */
  hits = 0;
  hitTick = -1e9;
  iframes = 0;
  /** Oyuncu canı (ölümlü kipte düşer), alınan toplam hasar ve run sonu: null = sürüyor. */
  hp = 0;
  hpMax = 0;
  dmgTaken = 0;
  /** Toplam iyileşme (can yenilenmesi, halka şifası). */
  healed = 0;
  ended: 'dead' | 'won' | null = null;
  endTick = -1;
  /** Tür başına temas hasarı. */
  private readonly touch: Float32Array;
  /** Sahip olunan silahlar. */
  readonly weapons: WeaponSlot[] = [];
  /** Kaynağa göre toplam hasar: [0..silah sayısı-1] silahlar, son eleman halka (run sonu ekranı S13). */
  readonly dmgBy: Float64Array;
  /** dmgBy içinde halka kaynağının sırası. */
  readonly ringSrc: number;
  /** Anlık efektler (halka tampon: fxCount % FX_SLOTS). */
  fxCount = 0;
  readonly fxKind = new Uint8Array(FX_SLOTS);
  readonly fxTick = new Int32Array(FX_SLOTS).fill(-1e9);
  readonly fxX0 = new Float32Array(FX_SLOTS);
  readonly fxY0 = new Float32Array(FX_SLOTS);
  readonly fxX1 = new Float32Array(FX_SLOTS);
  readonly fxY1 = new Float32Array(FX_SLOTS);
  readonly fxColor = new Uint32Array(FX_SLOTS);
  player = { x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0 };
  /** Oyuncunun izi ve halka tespiti. */
  readonly trail: Trail;
  /** Halka gücü çarpanı (yükseltmeler S11/S20'de değiştirir). */
  ringMult = 1;
  /** Toplam halka ve tek halkada en çok yakalanan. */
  rings = 0;
  bestRing = 0;
  /** Seçili halka elementi (sıradaki halka bununla kapanır). `ringAuto` açıksa her halkadan sonra sıradaki sahip olunan elemente geçer. */
  ringElem = 0;
  ringAuto = true;
  /** Sahip olunan elementler (content.ring.elements sırası). Yükseltmeler S11/S18'de ekler; şimdilik hepsi açık. */
  readonly ringElems: boolean[];
  /** Zincir (kombo): art arda halka sayısı, kalan süre (sn), en yüksek zincir. */
  combo = 0;
  comboT = 0;
  bestCombo = 0;
  /** Elemente göre kapanan halka sayısı. */
  readonly ringsByElem: Int32Array;
  /** Son halkalar (halka tampon: rings % RING_FX_SLOTS). Görünüm `rings` sayacının değişimini izler. */
  readonly ringFx: RingEvent[] = [];
  /** Hasar sayıları için olay halkası (S43; yalnız görsel, sim'i etkilemez). `dmgN` toplam yazılan olay. */
  readonly dmgFx = { x: new Float32Array(DMG_FX), y: new Float32Array(DMG_FX), v: new Float32Array(DMG_FX), key: new Int32Array(DMG_FX), flags: new Uint8Array(DMG_FX) };
  dmgN = 0;
  private ringPending = false;
  private readonly ringBuf = new Int32Array(CAP.enemies);
  private readonly weights: Float64Array;
  private fireAcc = 0;
  private fireAngle = 0;
  private readonly loadTestIdx: number;
  /** Düşman türü × hasar tipi → direnç; türe göre zırh ve tecrübe (tanımlardan önceden hesaplanır). */
  private readonly resist: Float32Array;
  private readonly armor: Float32Array;
  /** Tür başına halka / diğer hasar çarpanı (boss'lar için; diğerleri 1). */
  private readonly kRing: Float32Array;
  private readonly kOther: Float32Array;
  /** Silah sırası → hasar tipi / durum etkisi sırası (-1 yok). */
  private readonly wType: Uint8Array;
  private readonly wStatus: Int8Array;
  /** Halka elementi sırası → hasar tipi ve durum sıraları. */
  readonly eType: Uint8Array;
  private readonly eStat: Int8Array[];
  private readonly gemGrid = new SpatialGrid(48, CAP.gems, 10);
  private readonly gemBuf = new Int32Array(CAP.gems);
  private readonly chainHit = new Int32Array(16);
  /** Silah sırası → davranış kodu (WB). */
  readonly wBeh: Uint8Array;
  /** Işın için vuruş damgası (aynı düşmanı bir ışında iki kez vurmasın). */
  private readonly stamp = new Uint32Array(CAP.enemies);
  private stampN = 0;
  /** Yankı kayıtları (S20): `due` tick'inde aynı poligonda yeniden vurur; `fired` görünüm için (-1 = henüz değil). */
  readonly echoes: { due: number; fired: number; n: number; xs: Float32Array; ys: Float32Array; elem: number; dmg: number; color: number }[] = [];
  /** Yayılım dalgası sayısı ve dikenli iz vuruşu (istatistik/test). */
  spreads = 0;
  thornHits = 0;
  /** Sis Halesi gibi hale silahlarının şu anki yarıçapı (görünüm; 0 = yok). */
  auraR = 0;
  auraColor = 0;
  readonly near = new Int32Array(32);
  private readonly dir = new Float32Array(2);
  private readonly moving: ReadonlyArray<Pools['enemies'] | Pools['bullets'] | Pools['particles'] | Pools['gems']>;

  constructor(cfg: Partial<SimConfig> = {}) {
    this.cfg = { ...DEFAULT_SIM, ...cfg };
    if (this.cfg.quick) this.cfg.content = quickContent(this.cfg.content);
    this.rng = new Rng(this.cfg.seed);
    this.fx = this.rng.fork('fx');
    this.cardRng = this.rng.fork('cards');
    this.p = createPools();
    this.map = this.cfg.content.maps.find((m) => m.id === this.cfg.map) ?? this.cfg.content.maps[0];
    this.run = runModsFor(this.cfg.content.seals, this.cfg.content.runRules, Math.max(0, Math.min(10, this.cfg.seal ?? 0)), this.cfg.rule);
    this.terrain = new Terrain(this.map.terrain, this.cfg.seed);
    this.wave = new WaveDirector(this);
    this.boss = new BossDirector(this);
    this.fusion = new FusionSystem(this);
    this.weights = Float64Array.from(this.cfg.content.enemies, (d) => d.weight);
    this.moving = [this.p.enemies, this.p.bullets, this.p.particles, this.p.gems];
    const ct = this.cfg.content, nt = DAMAGE_TYPES.length;
    const defs = [...ct.enemies, ...ct.bosses.map((b) => ({ ...b, speedMin: b.speed, speedMax: b.speed }))];
    this.table = defs;
    this.seenKinds = new Uint8Array(defs.length);
    this.ai = new EnemyAi(this);
    this.resist = new Float32Array(defs.length * nt);
    this.armor = Float32Array.from(defs, (d) => ('armor' in d ? d.armor : 0) ?? 0);
    this.kRing = Float32Array.from(defs, (_, k) => (k >= ct.enemies.length ? ct.bosses[k - ct.enemies.length].ringMult : 1));
    this.kOther = Float32Array.from(defs, (_, k) => (k >= ct.enemies.length ? ct.bosses[k - ct.enemies.length].otherMult : 1));
    defs.forEach((d, k) => DAMAGE_TYPES.forEach((t, ti) => { this.resist[k * nt + ti] = ('resist' in d ? d.resist?.[t] : 0) ?? 0; }));
    this.wType = Uint8Array.from(ct.weapons, (w) => DAMAGE_TYPES.indexOf(w.dmgType));
    this.wStatus = Int8Array.from(ct.weapons, (w) => (w.status ? STATUS_KINDS.indexOf(w.status.kind) : -1));
    this.wBeh = Uint8Array.from(ct.weapons, (w) => WEAPON_BEHAVIORS.indexOf(w.behavior));
    this.eType = Uint8Array.from(ct.ring.elements, (d) => DAMAGE_TYPES.indexOf(d.dmgType));
    this.eStat = ct.ring.elements.map((d) => Int8Array.from(d.statuses, (st) => STATUS_KINDS.indexOf(st.kind)));
    this.ringElems = ct.ring.elements.map(() => true);
    this.ringsByElem = new Int32Array(ct.ring.elements.length);
    this.loadTestIdx = ct.weapons.findIndex((w) => w.behavior === 'loadtest');
    this.dmgBy = new Float64Array(ct.weapons.length + 3);
    this.envSrc = ct.weapons.length + 1;
    this.ghostSrc = ct.weapons.length + 2;
    this.hp = this.hpMax = ct.progression.playerHp;
    this.touch = Float32Array.from(defs, (d) => ('touch' in d ? d.touch : 0) ?? 0);
    this.ringSrc = ct.weapons.length;
    this.xpNeed = this.xpFor(1);
    this.char = ct.characters.find((c) => c.id === this.cfg.character) ?? ct.characters[0];
    // Ruh Ağacı (S32): stat eklemeleri, ayrıcalıklar, kilitli içerik
    const owned = new Set(this.cfg.tree ?? []);
    for (const n of ct.soulTree) {
      if (!owned.has(n.id)) continue;
      for (const [k, v] of Object.entries(n.add ?? {})) this.treeAdd[k as ModKey] = (this.treeAdd[k as ModKey] ?? 0) + v!;
      if (n.perk) this.perks[n.perk.kind] += n.perk.amount;
    }
    this.lockedSet = new Set((this.cfg.locked ?? []).filter((id) => id !== this.char.startWeapon));
    this.rerollsLeft = this.cfg.content.progression.rerolls + (this.char.rerolls ?? 0) + this.perks.reroll;
    this.banishesLeft = this.cfg.content.progression.banishes + this.perks.banish;
    this.revivesLeft = this.perks.revive;
    if (this.run.noRerolls) this.rerollsLeft = 0;
    if (this.perks.startPick > 0 && this.cfg.cards) { this.startCards = 1; this.pendingLevelUps++; }
    for (const id of this.cfg.weapons ?? [this.char.startWeapon]) this.addWeapon(id);
    const elem = this.cfg.elem ?? this.char.startElem;
    if (elem) this.ringElem = Math.max(0, ct.ring.elements.findIndex((e) => e.id === elem));
    if (this.run.singleElem) { this.ringElems = this.ringElems.map((_, k) => k === this.ringElem); this.ringAuto = false; } // Tek Element (S33)
    if (this.char.trailBurn) this.trailBurn = { kind: 'burn', chance: 1, dur: this.char.trailBurn.dur, power: 0 };
    const r = this.cfg.content.ring;
    this.trail = new Trail({
      life: r.trailLife, pointStep: r.pointStep, minArea: r.minArea,
      assistR: this.cfg.simpleRing ? r.assistRSimple : r.assistR,
      assistMinCompact: r.assistMinCompact, minLoopPoints: r.minLoopPoints, hintR: r.hintR,
    });
    this.recomputeMods();
    this.mech = new CharMech(this);
    if (this.cfg.ghost) this.ghost = new Ghost(this, this.cfg.ghost);
    for (let k = 0; k < ECHO_SLOTS; k++) this.echoes.push({ due: -1, fired: -1e9, n: 0, xs: new Float32Array(TRAIL_CAP + 2), ys: new Float32Array(TRAIL_CAP + 2), elem: 0, dmg: 0, color: 0 });
    for (let k = 0; k < RING_FX_SLOTS; k++) {
      this.ringFx.push({ tick: -1e9, n: 0, xs: new Float32Array(TRAIL_CAP + 2), ys: new Float32Array(TRAIL_CAP + 2), cx: 0, cy: 0, caught: 0, kills: 0, dmg: 0, kind: 0 as CloseKind, elem: 0, color: 0, combo: 0, comboMult: 1, r: 0, fused: false, pillars: 0 });
    }
  }

  /** Basit halka modunu açar/kapatır (kapatma yardımı yarıçapı). */
  setSimpleRing(on: boolean) {
    this.cfg.simpleRing = on;
    this.applyTrailMods();
  }

  /** İz ömrü ve kapatma yardımı: içerik değeri × yükseltmeler. */
  private applyTrailMods() {
    const r = this.cfg.content.ring;
    this.trail.prm.life = r.trailLife * this.mods.trail;
    this.trail.eraseResist = Math.min(ERASE_RESIST_MAX, this.mods.ward);
    this.trail.prm.assistR = ((this.cfg.simpleRing ? r.assistRSimple : r.assistR) + this.mods.assist) * this.run.assist;
  }

  /** Görünüm için element renk tablosu (S17 renk körlüğü modu); null = içerikteki renkler. Mantığı etkilemez. */
  elemColors: readonly number[] | null = null;
  /** Elementin ekranda kullanılan rengi. */
  elemColor(ei: number): number { return this.elemColors?.[ei] ?? this.cfg.content.ring.elements[ei]?.color ?? TRAIL_COLOR; }
  /** Birleşimin ekranda kullanılan rengi (renk körlüğü modunda `cbColor`). */
  fusionColor(fi: number): number { const f = this.cfg.content.ring.fusions[fi]; return f ? (this.elemColors ? f.cbColor : f.color) : TRAIL_COLOR; }
  /** İz ve halka rengi: seçili elementin rengi. */
  get trailColor(): number { return this.elemColor(this.ringElem); }

  /** Elementi sabitler (otomatik döngü kapanır). Sahip olunmayan/bilinmeyen için false. */
  setRingElement(k: number): boolean {
    if (!(k >= 0 && k < this.ringElems.length) || !this.ringElems[k]) return false;
    this.ringElem = k; this.ringAuto = false;
    return true;
  }

  /** Otomatik döngüyü açar: her halkadan sonra sıradaki sahip olunan elemente geçilir. */
  setRingAuto() { this.ringAuto = true; }

  /** Seçim sırası: otomatik → Ateş → Buz → Şimşek → Boşluk → otomatik (telefonda tek dokunuşla). */
  cycleRingSelection() {
    const n = this.ringElems.length;
    if (this.ringAuto) { for (let k = 0; k < n; k++) if (this.ringElems[k]) { this.ringElem = k; this.ringAuto = false; return; } return; }
    for (let k = this.ringElem + 1; k < n; k++) if (this.ringElems[k]) { this.ringElem = k; return; }
    this.ringAuto = true;
  }

  /** Sahip olunan bir sonraki element (yoksa aynısı). */
  /** Sıradaki sahip olunan element (Çift Element birleşimi için; yalnız biri varsa kendisi). */
  nextOwnedElem(from: number): number { return this.nextElem(from); }

  private nextElem(from: number): number {
    const n = this.ringElems.length;
    for (let d = 1; d <= n; d++) { const k = (from + d) % n; if (this.ringElems[k]) return k; }
    return from;
  }

  /** Halkanın düşman sayısı/element/zincirden önceki hasarı: temel × seviye büyümesi × yükseltmeler. */
  ringBase(): number {
    const r = this.cfg.content.ring;
    return r.baseDamage * (1 + r.perLevel * (this.level - 1)) * this.ringMult;
  }

  /** Zincir hasar çarpanı (zincir sırası n ≥ 1). */
  comboMultFor(n: number): number {
    const r = this.cfg.content.ring;
    return Math.min(r.comboMax, 1 + (r.comboStep + this.mods.comboStep) * Math.max(0, n - 1));
  }

  /** Sim saati (sn). */
  get time() { return this.tick / 60; }

  step(dt: number, ix: number, iy: number) {
    if (this.ended) return;
    if (this.cfg.cards && this.cardsBlocking()) return;
    this.tick++;
    if (this.iframes > 0) this.iframes = Math.max(0, this.iframes - dt);
    const rg = this.cfg.content.progression.regen + this.mods.regen;
    if (rg > 0 && this.cfg.mortal && this.hp < this.hpMax) this.heal(rg * dt);
    this.savePrev();
    this.movePlayer(dt, ix, iy);
    if (this.terrain.pools) this.updateLava(dt);
    this.updateTrail();
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
    this.spawnEnemies();
    const e = this.p.enemies;
    this.grid.build(e.c.x, e.c.y, e.count);
    if (this.cfg.waves) this.wave.merge(dt);
    this.mech.update(dt);
    if (this.ringPending) this.resolveRing();
    this.updateEchoes();
    if ((this.mods.thorns > 0 || this.trailBurn) && this.tick % THORN_TICKS === 0) this.thornPulse();
    if (this.trailBurn && this.tick % 4 === 0) { // yanan iz: iz boyunca kor (yalnız görsel, fx akışı)
      const tr = this.trail, n = tr.end - tr.start;
      if (n > 2) { const q = tr.start + Math.floor(this.fx.next() * n); this.burst(tr.x[q], tr.y[q], 1, this.fx.next() < 0.5 ? 0xffd27a : 0xff6b35, 50, 0.6); }
    }
    this.boss.update(dt);
    this.fusion.update(dt);
    if (this.cfg.mortal && this.boss.finalKilled && !this.ended) this.finish('won');
    this.ai.update(dt);
    this.moveEnemies(dt);
    this.ai.moveShots(dt);
    this.fire(dt);
    this.fireWeapons(dt);
    this.ghost?.update(dt);
    this.moveBullets(dt);
    this.updateGems(dt);
    if (this.wave.chestN) this.wave.updateChests(dt);
    this.moveParticles(dt);
    this.p.enemies.flush();
    this.p.bullets.flush();
    this.p.gems.flush();
    this.p.particles.flush();
  }

  // ---- silahlar ve tecrübe (S11 kartları bunları çağıracak) ----

  /** Silah ekler (varsa seviyesini artırır). Bilinmeyen/yük testi id'si için false. */
  addWeapon(id: string): boolean {
    const idx = this.cfg.content.weapons.findIndex((w) => w.id === id);
    if (idx < 0 || idx === this.loadTestIdx) return false;
    const have = this.weapons.find((s) => s.idx === idx);
    if (have) { have.level = Math.min(have.level + 1, this.cfg.content.weapons[idx].maxLevel); return true; }
    this.weapons.push({ idx, level: 1, cd: 0.3 });
    this.seenIds.add(`weapon:${id}`);
    return true;
  }

  removeWeapon(id: string) {
    const k = this.weapons.findIndex((s) => this.cfg.content.weapons[s.idx].id === id);
    if (k >= 0) this.weapons.splice(k, 1);
    if (!this.weapons.some((w) => this.wBeh[w.idx] === WB.aura)) this.auraR = 0;
  }

  hasWeapon(id: string) { return this.weapons.some((s) => this.cfg.content.weapons[s.idx].id === id); }

  /** Seviye L'den L+1'e gereken tecrübe. */
  xpFor(level: number): number {
    const p = this.cfg.content.progression, k = level - 1;
    return Math.round(p.xpBase + p.xpLinear * k + p.xpQuad * k * k);
  }

  addXp(v: number) {
    this.xp += v;
    while (this.xp >= this.xpNeed) {
      this.xp -= this.xpNeed;
      this.level++;
      this.pendingLevelUps++;
      this.xpNeed = this.xpFor(this.level);
    }
  }

  // ---- yükseltmeler ve seviye atlama kartları ----

  private critC(base: number) { return Math.min(1, base + this.mods.critChance); }
  private critM(base: number) { return base + this.mods.critMult; }

  /** Çarpanları sahip olunan yükseltmelerden baştan hesaplar (idempotent). */
  recomputeMods() {
    const m = this.mods;
    Object.assign(m, newMods());
    const ch = this.char;
    for (const [k, v] of Object.entries(ch.mul ?? {})) m[k as ModKey] *= v!;
    for (const [k, v] of Object.entries(ch.add ?? {})) m[k as ModKey] += v!;
    for (const [k, v] of Object.entries(this.treeAdd)) m[k as ModKey] += v!; // Ruh Ağacı (S32)
    for (const a of this.cfg.content.abilities) {
      const lv = this.upLv.get(a.id) ?? 0;
      const ef = a.effect;
      if (lv <= 0 || !ef) continue;
      if (ef.add !== undefined) m[ef.stat] += ef.add * lv;
      if (ef.mul !== undefined) m[ef.stat] *= Math.pow(ef.mul, lv);
    }
    for (const [k, v] of Object.entries(this.run.mul)) m[k as ModKey] *= v!; // Mühür/kural (S33)
    this.ringMult = m.ring;
    // Azami can: içerik + yükseltme (× kural); artış mevcut cana da eklenir
    const hpMax = Math.round((this.cfg.content.progression.playerHp + m.hp) * this.run.hpMult);
    if (hpMax !== this.hpMax) { const d = hpMax - this.hpMax; this.hpMax = hpMax; this.hp = Math.max(1, Math.min(hpMax, this.hp + Math.max(0, d))); }
    if (this.trail) this.applyTrailMods();
  }

  /** Temel silahı evrimleşmiş mi (evrim silahı elde)? */
  isEvolved(baseWeaponId: string): boolean {
    const W = this.cfg.content.weapons;
    return this.weapons.some((s) => W[s.idx].evolvedFrom === baseWeaponId);
  }

  /** Evrim koşulu tuttu mu: temel silah son seviyede, eş pasif son seviyede, henüz evrimleşmedi. */
  evolutionReady(evoId: string): boolean {
    const ct = this.cfg.content, ev = ct.evolutions.find((e) => e.id === evoId);
    if (!ev || this.isEvolved(ev.weapon)) return false;
    const slot = this.weapons.find((s) => ct.weapons[s.idx].id === ev.weapon);
    const pas = ct.abilities.find((a) => a.id === ev.passive);
    return !!slot && slot.level >= ct.weapons[slot.idx].maxLevel && !!pas && (this.upLv.get(pas.id) ?? 0) >= pas.maxLevel;
  }

  /** Evrimi uygular: temel silah yuvası evrim silahına döner (görsel duyuru `evolvedTick/evolvedName`). */
  evolve(evoId: string): boolean {
    if (!this.evolutionReady(evoId)) return false;
    const ct = this.cfg.content, ev = ct.evolutions.find((e) => e.id === evoId)!;
    const slot = this.weapons.find((s) => ct.weapons[s.idx].id === ev.weapon)!;
    slot.idx = ct.weapons.findIndex((w) => w.id === ev.into);
    slot.level = 1; slot.cd = 0.3;
    this.evolutions++;
    this.seenIds.add(`evolution:${evoId}`);
    this.evolvedTick = this.tick; this.evolvedName = ev.name;
    this.burst(this.player.x, this.player.y, 40, 0xffd34d, 420, 0.9);
    return true;
  }

  /** Bir yeteneğin mevcut seviyesi (silah ya da yükseltme; yoksa 0). */
  abilityLevel(id: string): number {
    const a = this.cfg.content.abilities.find((x) => x.id === id);
    if (!a) return 0;
    if (a.kind === 'evolution') { const ev = this.cfg.content.evolutions.find((e) => e.id === a.evolution); return ev && this.isEvolved(ev.weapon) ? 1 : 0; }
    if (a.kind === 'weapon') return this.weapons.find((s) => this.cfg.content.weapons[s.idx].id === a.weapon)?.level ?? 0;
    return this.upLv.get(id) ?? 0;
  }

  /** Kart olarak sunulabilecek yetenekler: kaldırılmamış ve son seviyede olmayanlar. */
  eligibleCards(): string[] {
    const out: string[] = [];
    for (const a of this.cfg.content.abilities) {
      if (a.kind === 'evolution') { if (this.evolutionReady(a.evolution!)) out.push(a.id); continue; } // kaldırılamaz
      if (this.banished.has(a.id) || this.abilityLevel(a.id) >= a.maxLevel) continue;
      if (this.lockedSet.has(a.id) || (a.kind === 'weapon' && this.lockedSet.has(a.weapon!) && this.abilityLevel(a.id) === 0)) continue; // Ruh Ağacı kilidi
      if (this.startCards > 0 && (a.kind === 'weapon' || this.abilityLevel(a.id) > 0)) continue; // başlangıç seçimi: yalnız yeni pasif/halka
      if (a.kind === 'weapon' && this.isEvolved(a.weapon!)) continue; // evrimleşmiş silahın temel kartı çıkmaz
      out.push(a.id);
    }
    return out;
  }

  /** Seçenek havuzundan (açık kartlar hariç) ağırlıklı n kart çeker. Sahip olunan silahın seviye kartı biraz daha sık çıkar. */
  private drawCards(n: number, exclude: readonly string[]): string[] {
    const pool = this.eligibleCards().filter((id) => !exclude.includes(id));
    const abs = this.cfg.content.abilities;
    const out: string[] = [];
    // Hazır evrim varsa ilk kart garanti evrimdir (S21)
    const evo = pool.findIndex((id) => abs.find((x) => x.id === id)?.kind === 'evolution');
    if (evo >= 0 && n > 0) { out.push(pool[evo]); pool.splice(evo, 1); }
    while (out.length < n && pool.length) {
      const cw = this.cfg.content.progression.cardWeights ?? { ownedWeapon: 1.5, newWeapon: 1, ring: 1 };
      const w = pool.map((id) => {
        const a = abs.find((x) => x.id === id)!;
        return a.kind === 'weapon' ? (this.abilityLevel(id) > 0 ? cw.ownedWeapon : cw.newWeapon) : a.kind === 'ring' ? cw.ring : 1;
      });
      const k = this.cardRng.weighted(w);
      out.push(pool[k]);
      pool.splice(k, 1);
    }
    return out;
  }

  /** Bekleyen seviye varsa kart seçimini açar. Sunulacak kart yoksa bekleyen seviyeler boşa düşer. Açık seçim varsa true. */
  openCards(): boolean {
    if (this.offer) return true;
    while (this.pendingLevelUps > 0) {
      const cards = this.drawCards(this.cardCount, []);
      if (cards.length) { this.offer = cards; return true; }
      this.pendingLevelUps--;
    }
    return false;
  }

  /** Sunulan kart sayısı: içerik + Dördüncü Kart; sandıkta + Sandık Avcısı (S32). */
  get cardCount(): number {
    return this.cfg.content.progression.cardCount + this.perks.choice + (this.chestCards > 0 ? this.perks.chestChoice : 0);
  }

  /** `step` durmalı mı (kart seçimi bekleniyor)? */
  cardsBlocking(): boolean { return this.openCards(); }

  /** Açık kartlardan birini alır. Geçersiz seçimde false. */
  pickCard(id: string): boolean {
    if (!this.offer || !this.offer.includes(id)) return false;
    const a = this.cfg.content.abilities.find((x) => x.id === id)!;
    if (a.kind === 'weapon') this.addWeapon(a.weapon!);
    else if (a.kind === 'evolution') this.evolve(a.evolution!);
    else { this.upLv.set(id, Math.min(a.maxLevel, (this.upLv.get(id) ?? 0) + 1)); this.recomputeMods(); }
    this.offer = null;
    this.pendingLevelUps = Math.max(0, this.pendingLevelUps - 1);
    if (this.startCards > 0) this.startCards--;
    else if (this.chestCards > 0) this.chestCards--;
    this.picks++;
    return true;
  }

  /** Açık üç kartı yeniden çeker (run başına sınırlı). Eski kartlar mümkünse tekrar gelmez. */
  rerollCards(): boolean {
    if (!this.offer || this.rerollsLeft <= 0) return false;
    const n = this.cardCount;
    let next = this.drawCards(n, this.offer);
    if (next.length < n) next = [...next, ...this.drawCards(n - next.length, next)]; // yeterli yeni kart yoksa eskilerden doldur
    if (!next.length) return false;
    this.rerollsLeft--;
    this.offer = next;
    return true;
  }

  /** Açık kartlardan birini bu run boyunca havuzdan kaldırır; yerine yeni kart gelir (yoksa kart eksilir). */
  banishCard(id: string): boolean {
    if (!this.offer || !this.offer.includes(id) || this.banishesLeft <= 0) return false;
    if (this.cfg.content.abilities.find((x) => x.id === id)?.kind === 'evolution') return false; // evrim kaldırılamaz
    this.banishesLeft--;
    this.banished.add(id);
    const rest = this.offer.filter((x) => x !== id);
    const add = this.drawCards(1, this.offer);
    this.offer = [...rest, ...add];
    if (!this.offer.length) { this.offer = null; this.pendingLevelUps = Math.max(0, this.pendingLevelUps - 1); }
    return true;
  }

  // ---- debug kancaları (debug panelinden çağrılır) ----

  /** n düşmanı oyuncunun çevresindeki halkada hemen çağırır; gerçekten eklenen sayıyı döndürür. */
  debugSpawn(n: number, kind = -1): number {
    const e = this.p.enemies, c = e.c, rng = this.rng;
    let added = 0;
    for (; added < n; added++) {
      const i = e.spawn();
      if (i < 0) break;
      this.ringPos(this.tmp);
      c.x[i] = c.px[i] = this.tmp.x;
      c.y[i] = c.py[i] = this.tmp.y;
      this.initEnemy(i, kind >= 0 && kind < this.cfg.content.enemies.length ? kind : rng.weighted(this.weights));
    }
    return added;
  }

  /** Düşman alanlarını içerik tanımından doldurur. */
  private initEnemy(i: number, kind: number, hpMult = 1) {
    const c = this.p.enemies.c, d = this.table[kind];
    c.kind[i] = kind;
    this.seenKinds[kind] = 1;
    c.elite[i] = 0;
    c.boss[i] = 0;
    c.xp[i] = d.xp ?? 1;
    c.r[i] = d.radius;
    const plain = kind < this.cfg.content.enemies.length; // bosslar hariç (S33 mühür)
    c.hp[i] = c.hpMax[i] = d.hp * hpMult * (plain ? this.run.enemyHp : 1);
    c.speed[i] = this.rng.range(d.speedMin, d.speedMax) * (plain ? this.run.enemySpeed : 1);
    c.hit[i] = 0;
    c.burnT[i] = c.slowT[i] = c.stunT[i] = c.pullT[i] = c.weakT[i] = c.shardT[i] = 0;
    this.ai.onSpawn(i, kind);
  }

  /** Debug: boss çağırır (içerik sırası). */
  debugSpawnBoss(k: number): boolean { return this.boss.spawn(k); }

  /** Tüm düşmanları siler (hedef sayı 0 değilse yeniden dolar). */
  debugClearEnemies() {
    const e = this.p.enemies;
    for (let i = 0; i < e.count; i++) e.kill(i);
    e.flush();
  }

  /** Seviye atlatır: seviyeyi artırır, kart seçimi sırasına ekler. */
  debugLevelUp() {
    this.level++;
    this.pendingLevelUps++;
    this.xp = 0;
    this.xpNeed = this.xpFor(this.level);
  }

  // ---- sistemler ----

  private savePrev() {
    const pl = this.player;
    pl.px = pl.x; pl.py = pl.y;
    for (let k = 0; k < this.moving.length; k++) {
      const pool = this.moving[k];
      const { x, y, px, py } = pool.c;
      for (let i = 0; i < pool.count; i++) { px[i] = x[i]; py[i] = y[i]; }
    }
  }

  private movePlayer(dt: number, ix: number, iy: number) {
    const pl = this.player;
    const po = this.terrain.pools;
    this.onPool = po ? this.terrain.inPool(pl.x, pl.y) : false;
    const ice = this.onPool && po!.kind === 'ice';
    const k = 1 - Math.exp(-(ice ? po!.accel ?? 14 : 14) * dt); // hızlanma: hedef hıza yumuşak yaklaş (buzda kayar)
    const sp = PLAYER_SPEED * this.mods.move * (ice ? po!.speedMult ?? 1 : 1);
    pl.vx += (ix * sp - pl.vx) * k;
    pl.vy += (iy * sp - pl.vy) * k;
    pl.x += pl.vx * dt; pl.y += pl.vy * dt;
    if (this.terrain.any && this.terrain.pushOut(pl.x, pl.y, PLAYER_R * 0.75, this.tmp)) { pl.x = this.tmp.x; pl.y = this.tmp.y; }
  }

  /** Görüş dışındaki halkada (oyuncu yönüne ağırlıklı) konum seçer. */
  /** Belirli konumda düşman çağırır (dalga yöneticisi). Havuz doluysa false. */
  spawnEnemy(kind: number, x: number, y: number, hpMult = 1): boolean {
    const e = this.p.enemies, i = e.spawn();
    if (i < 0) return false;
    const c = e.c;
    c.x[i] = c.px[i] = x; c.y[i] = c.py[i] = y;
    this.initEnemy(i, kind, hpMult);
    return true;
  }

  /** Boss çağırır (içerik sırası `bi`). Havuz doluysa false. Normalde BossDirector.spawn kullanılır. */
  spawnBoss(bi: number, x: number, y: number): boolean {
    const b = this.cfg.content.bosses[bi];
    if (!b) return false;
    const e = this.p.enemies, i = e.spawn();
    if (i < 0) return false;
    const c = e.c;
    c.x[i] = c.px[i] = x; c.y[i] = c.py[i] = y;
    this.initEnemy(i, this.cfg.content.enemies.length + bi);
    c.hp[i] = c.hpMax[i] = b.hp * this.run.bossHp;
    c.boss[i] = 1;
    return true;
  }

  /** Oyuncuya vuruş: dokunulmazlık ve ölümsüzlük (debug) yoksa sayılır. Kanca: can/ölüm S13'te. Vurduysa true. */
  hurtPlayer(dmg = 10): boolean {
    if (this.ended || this.iframes > 0 || this.god) return false;
    this.hits++;
    this.hitTick = this.tick;
    this.iframes = PLAYER_IFRAMES + this.perks.guard;
    if (this.cfg.mortal) {
      this.dmgTaken += Math.min(dmg, this.hp);
      this.hp = Math.max(0, this.hp - dmg);
      if (this.hp <= 0) this.die();
    }
    return true;
  }

  /** Canı artırır (en çok hpMax). Gerçekten eklenen miktarı döndürür. */
  heal(v: number): number {
    if (this.ended || v <= 0) return 0;
    v *= this.run.heal;
    const add = Math.min(v, this.hpMax - this.hp);
    if (add <= 0) return 0;
    this.hp += add;
    this.healed += add;
    return add;
  }

  /** Can bitti: Diriliş varsa (S32) bir kez %40 canla, 2 sn dokunulmaz döner; yoksa run biter. */
  private die() {
    if (this.revivesLeft > 0) {
      this.revivesLeft--; this.revived++; this.reviveTick = this.tick;
      this.hp = this.hpMax * REVIVE_HP; this.iframes = REVIVE_IFRAMES;
      this.burst(this.player.x, this.player.y, 40, 0xfff3b0, 420, 0.9);
    } else this.finish('dead');
  }

  /** Run'ı bitirir (sim durur). */
  private finish(how: 'dead' | 'won') {
    this.ended = how;
    this.endTick = this.tick;
  }

  /** Run sonu hasar dağılımı: kaynak adı, toplam hasar ve pay; çoktan aza, sıfırlar çıkar. */
  damageReport(): { name: string; dmg: number; frac: number }[] {
    // Birleşim hasarı halka kaynağında sayılır (boss çarpanı için); raporda ayrı satır
    const names = [...this.cfg.content.weapons.map((w) => w.name), 'Halka', 'Arazi', 'Yankı', 'Birleşim'];
    const vals = [...this.dmgBy, this.fusion.dmg];
    vals[this.ringSrc] = Math.max(0, vals[this.ringSrc] - this.fusion.dmg);
    let sum = 0;
    for (const v of vals) sum += v;
    return names.map((name, k) => ({ name, dmg: vals[k], frac: sum > 0 ? vals[k] / sum : 0 }))
      .filter((r) => r.dmg > 0).sort((a, b) => b.dmg - a.dmg);
  }

  /** Görüş dışındaki halkada (oyuncu yönüne ağırlıklı) konum seçer. */
  ringPos(out: { x: number; y: number }) {
    const pl = this.player, rng = this.rng;
    let a = rng.angle();
    const sp = Math.hypot(pl.vx, pl.vy);
    if (sp > 40 && rng.chance(0.5)) a = Math.atan2(pl.vy, pl.vx) + rng.range(-1.1, 1.1);
    const d = rng.range(SPAWN_R0, SPAWN_R1);
    out.x = pl.x + Math.cos(a) * d;
    out.y = pl.y + Math.sin(a) * d;
  }
  readonly tmp = { x: 0, y: 0 };

  private spawnEnemies() {
    if (this.cfg.waves) { this.wave.update(1 / 60); return; }
    const e = this.p.enemies, c = e.c, rng = this.rng;
    let budget = 40; // tick başına en fazla (ani sıçrama olmasın)
    while (e.count < this.cfg.enemies && budget-- > 0) {
      const i = e.spawn();
      if (i < 0) break;
      this.ringPos(this.tmp);
      c.x[i] = c.px[i] = this.tmp.x;
      c.y[i] = c.py[i] = this.tmp.y;
      this.initEnemy(i, rng.weighted(this.weights));
    }
  }

  /** Bu tick kapanmayı bekleyen halka var mı (gölge halkası çakışmasın). */
  ringBusy(): boolean { return this.ringPending; }
  /** `trail.polyX/polyY/polyN`e yazılmış halkayı bu tick çözer (Çift Gölge). */
  queueRing() { this.ringPending = true; }

  /** Lav (S28): oyuncuya sürekli hasar (dokunulmazlık işlemez), izi uzatır; düşmanları yakar. */
  private updateLava(dt: number) {
    const po = this.terrain.pools!, lava = po.kind === 'lava';
    this.trail.lifeBonus = lava && this.onPool ? this.trail.prm.life * ((po.trailMult ?? 1) - 1) : 0;
    if (!lava) return;
    if (this.onPool) {
      this.lavaTime += dt;
      if (this.cfg.mortal && !this.god && !this.ended) {
        const d = Math.min(this.hp, (po.dps ?? 0) * dt);
        this.hp -= d; this.dmgTaken += d; this.lavaDmg += d;
        if (this.hp <= 0) { this.hp = 0; this.die(); }
      }
      if (this.tick % 5 === 0) this.burst(this.player.x, this.player.y, 1, 0xff7a2a, 120, 0.4);
    }
    const ed = po.enemyDps ?? 0;
    if (ed <= 0) return;
    const e = this.p.enemies, c = e.c, fire = DAMAGE_TYPES.indexOf('fire');
    for (let i = this.tick % LAVA_EVERY; i < e.count; i += LAVA_EVERY) { // her düşman 10 tick'te bir sınanır
      if (c.hp[i] <= 0 || c.boss[i] || !this.terrain.inPool(c.x[i], c.y[i])) continue;
      this.hurt(i, ed * LAVA_EVERY / 60, fire, this.envSrc, 0, 1, false);
      if ((i + this.tick) % 3 === 0) this.burst(c.x[i], c.y[i], 1, 0xff7a2a, 90, 0.35);
    }
  }

  private updateTrail() {
    const pl = this.player, tr = this.trail;
    if (tr.update(pl.x, pl.y, this.time)) this.ringPending = true;
    tr.updateHint(pl.x, pl.y);
  }

  /**
   * Halka gücü = temel × (1 + düşman başı bonus × yakalanan) × çarpan (yükseltmeler).
   * İçeridekiler: poligonun sınır kutusunu kapsayan çemberle ızgara sorgusu + nokta-poligon testi.
   */
  private resolveRing() {
    this.ringPending = false;
    const tr = this.trail, n = tr.polyN, xs = tr.polyX, ys = tr.polyY;
    const ev = this.ringFx[this.rings % RING_FX_SLOTS];
    this.rings++;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, sx = 0, sy = 0;
    for (let k = 0; k < n; k++) {
      const x = xs[k], y = ys[k];
      ev.xs[k] = x; ev.ys[k] = y; sx += x; sy += y;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    ev.n = n; ev.tick = this.tick; ev.kind = tr.closeKind;
    ev.cx = sx / n; ev.cy = sy / n; ev.fused = false;
    let area2 = 0;
    for (let k = 0, l = n - 1; k < n; l = k++) area2 += (xs[l] + xs[k]) * (ys[l] - ys[k]);
    ev.r = Math.sqrt(Math.abs(area2) / 2 / Math.PI);
    this.ai.clearShotsIn(xs, ys, n);
    const e = this.p.enemies, c = e.c, buf = this.ringBuf;
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, rad = Math.hypot(x1 - x0, y1 - y0) / 2 + 1;
    const m = this.grid.query(mx, my, rad, buf);
    let caught = 0;
    for (let k = 0; k < m; k++) {
      const j = buf[k];
      if (c.hp[j] > 0 && pointInPoly(c.x[j], c.y[j], xs, ys, n)) buf[caught++] = j; // yerinde süz
    }
    // Büyük hedef (boss): merkezi dışarıda olsa da gövdesinin yeterli kısmı içerideyse yakalanır
    const bi = this.boss.index;
    if (bi >= 0 && c.hp[bi] > 0) {
      let have = false;
      for (let k = 0; k < caught; k++) if (buf[k] === bi) { have = true; break; }
      if (!have) {
        const bx = c.x[bi], by = c.y[bi], pr = c.r[bi] * BOSS_RING_PROBE;
        if (pointInPoly(bx + pr, by, xs, ys, n) || pointInPoly(bx - pr, by, xs, ys, n) || pointInPoly(bx, by + pr, xs, ys, n) || pointInPoly(bx, by - pr, xs, ys, n)) buf[caught++] = bi;
      }
    }
    const r = this.cfg.content.ring;
    const ei = this.ringElem, el = r.elements[ei];
    // Zincir: pencere içinde art arda halkalar çarpanı artırır
    this.combo = this.comboT > 0 ? this.combo + 1 : 1;
    this.comboT = r.comboWindow + this.mods.comboWindow;
    if (this.combo > this.bestCombo) this.bestCombo = this.combo;
    const cm = this.comboMultFor(this.combo);
    let pil = 0;
    if (this.terrain.pillars) { // Sütunlar Tapınağı: sütunu içine alan halka daha sert vurur
      const q = this.terrain.pillarsInRect(x0, y0, x1, y1, this.pilX, this.pilY, this.pilR);
      for (let k = 0; k < q; k++) if (pointInPoly(this.pilX[k], this.pilY[k], xs, ys, n)) pil++;
      if (pil > 0) this.pillarRings++;
    }
    ev.pillars = Math.min(2, pil);
    const pm = 1 + (this.terrain.pillars?.ringBonus ?? 0) * ev.pillars;
    const dmg = this.ringBase() * (1 + (r.perEnemyBonus + this.mods.perEnemy) * caught) * el.dmgMult * cm * pm;
    const ecx = ev.cx, ecy = ev.cy, bolts = el.bolts ?? 0, ecol = this.elemColor(ei);
    let kills = 0, boltN = 0;
    for (let k = 0; k < caught; k++) {
      const j = buf[k];
      // Halka zırhı yok sayar (ana mekanik), kritik yok. Direnç elemente göre işler.
      const shielded = c.shield[j] === 1; // Kalkan Taşıyıcı: vuruşu ve durumları emer
      this.hurt(j, dmg, this.eType[ei], this.ringSrc, 0, 1, false);
      c.hit[j] = 0.12;
      if (c.hp[j] > 0 && !shielded) {
        const sts = el.statuses, ks = this.eStat[ei];
        for (let q = 0; q < sts.length; q++) this.applyStatusDef(j, sts[q], ks[q], this.ringSrc, ecx, ecy);
      }
      if (boltN < bolts) { this.pushFx(FX_LINE, ecx, ecy, c.x[j], c.y[j], ecol); boltN++; }
      if (c.hp[j] <= 0) { kills++; this.burst(c.x[j], c.y[j], 6, ecol, 200, 0.5); }
    }
    ev.caught = caught; ev.kills = kills; ev.dmg = dmg;
    // Halka şifası: halkanın öldürdüğü her düşman biraz can verir (halka başına sınırlı)
    const hk = r.healPerKill + this.mods.ringHeal;
    if (kills > 0 && hk > 0) this.heal(Math.min(r.healMax + this.mods.ringHeal * 10, kills * hk));
    ev.elem = ei; ev.color = ecol; ev.combo = this.combo; ev.comboMult = cm;
    this.ringsByElem[ei]++;
    if (caught > this.bestRing) this.bestRing = caught;
    this.ringEdgeFx(ei, ecol, xs, ys, n, ecx, ecy);
    this.fusion.onRing(ev, this.ringFx);
    if (this.mods.echo > 0) this.queueEcho(ev, dmg * this.mods.echo, ei, ecol);
    if (this.mods.spread > 0) this.spreadWave(ev, dmg * 0.4, ei, ecol);
    this.mech.onRing(xs, ys, n, ev.cx, ev.cy, ev.r, ei, ecol, dmg);
    if (this.ringAuto) this.ringElem = this.nextElem(ei);
  }

  /** Yankı: halka poligonunu kopyalar, ECHO_DELAY sonra aynı yerde vurur (zincir/birleşim yok). */
  private queueEcho(ev: RingEvent, dmg: number, ei: number, color: number) {
    let slot = this.echoes.find((e) => e.due < 0);
    if (!slot) return; // hepsi dolu: bu halka yankılanmaz
    slot.n = ev.n; slot.xs.set(ev.xs.subarray(0, ev.n)); slot.ys.set(ev.ys.subarray(0, ev.n));
    slot.due = this.tick + ECHO_DELAY; slot.elem = ei; slot.dmg = dmg; slot.color = color;
  }

  private updateEchoes() {
    for (const ec of this.echoes) {
      if (ec.due < 0 || ec.due > this.tick) continue;
      ec.due = -1; ec.fired = this.tick;
      const n = ec.n, xs = ec.xs, ys = ec.ys, c = this.p.enemies.c, buf = this.ringBuf;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let k = 0; k < n; k++) { const x = xs[k], y = ys[k]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      const m = this.grid.query(mx, my, Math.hypot(x1 - x0, y1 - y0) / 2 + 1, buf);
      const el = this.cfg.content.ring.elements[ec.elem], sts = el.statuses, ks = this.eStat[ec.elem];
      for (let k = 0; k < m; k++) {
        const j = buf[k];
        if (c.hp[j] <= 0 || !pointInPoly(c.x[j], c.y[j], xs, ys, n)) continue;
        this.hurt(j, ec.dmg, this.eType[ec.elem], this.ringSrc, 0, 1, false);
        if (c.hp[j] > 0) for (let q = 0; q < sts.length; q++) this.applyStatusDef(j, sts[q], ks[q], this.ringSrc, mx, my);
      }
      for (let k = 0; k < n; k += Math.max(1, Math.floor(n / 16))) this.burst(xs[k], ys[k], 1, ec.color, 120, 0.4);
    }
  }

  /** Yayılım: halkanın dışında, kenardan `mods.spread` uzağa kadar düşmanlara hasar + dışarı itme. */
  private spreadWave(ev: RingEvent, dmg: number, ei: number, color: number) {
    const c = this.p.enemies.c, buf = this.ringBuf, R = ev.r + this.mods.spread;
    const m = this.grid.query(ev.cx, ev.cy, R, buf);
    this.spreads++;
    for (let k = 0; k < m; k++) {
      const j = buf[k];
      if (c.hp[j] <= 0 || pointInPoly(c.x[j], c.y[j], ev.xs, ev.ys, ev.n)) continue;
      this.hurt(j, dmg, this.eType[ei], this.ringSrc, 0, 1, false);
      if (c.hp[j] > 0 && !c.boss[j]) {
        const dx = c.x[j] - ev.cx, dy = c.y[j] - ev.cy, d = Math.hypot(dx, dy) || 1;
        c.pullT[j] = 0.25; c.pullX[j] = ev.cx + (dx / d) * (R + 300); c.pullY[j] = ev.cy + (dy / d) * (R + 300); c.pullV[j] = 360;
      }
    }
    this.pushFx(FX_NOVA, ev.cx, ev.cy, R, 0, color);
  }

  /** Dikenli iz: iz noktalarına değen düşmanlara düzenli hasar (vuruş başına düşman bir kez). */
  private thornPulse() {
    const tr = this.trail, c = this.p.enemies.c, buf = this.ringBuf, st = ++this.stampN;
    if (tr.end - tr.start < 2) return;
    const dmg = this.ringBase() * this.mods.thorns, col = this.trailColor, tb = this.trailBurn;
    if (tb && this.char.trailBurn) tb.power = this.ringBase() * this.char.trailBurn.dpsMult;
    for (let i = tr.start; i < tr.end; i += THORN_EVERY) {
      const m = this.grid.query(tr.x[i], tr.y[i], THORN_R + ENEMY_R_MAX, buf);
      for (let k = 0; k < m; k++) {
        const j = buf[k];
        if (c.hp[j] <= 0 || this.stamp[j] === st) continue;
        const dx = c.x[j] - tr.x[i], dy = c.y[j] - tr.y[i], rr = THORN_R + c.r[j];
        if (dx * dx + dy * dy > rr * rr) continue;
        this.stamp[j] = st;
        if (tb && c.burnT[j] < tb.dur * 0.5) { this.applyStatusDef(j, tb, ST_BURN, this.ringSrc, 0, 0); this.trailBurns++; }
        if (dmg <= 0) continue;
        this.hurt(j, dmg, 0, this.ringSrc, 0, 1, false);
        this.thornHits++;
        if ((st + j) % 3 === 0) this.burst(c.x[j], c.y[j], 1, col, 90, 0.25);
      }
    }
  }

  /** Halka kenarı boyunca elemente özgü parçacıklar: ateş kor, buz kristal, şimşek kıvılcım, boşluk içe çekilir. */
  private ringEdgeFx(ei: number, color: number, xs: Float32Array, ys: Float32Array, n: number, cx: number, cy: number) {
    const every = Math.max(1, Math.floor(n / 24));
    for (let k = 0; k < n; k += every) {
      const x = xs[k], y = ys[k];
      switch (this.cfg.content.ring.elements[ei].dmgType) {
        case 'fire': this.burst(x, y, 2, k % 2 ? 0xffd27a : color, 150, 0.7); break;
        case 'ice': this.burst(x, y, 2, k % 2 ? 0xffffff : color, 240, 0.35); break;
        case 'lightning': this.burst(x, y, 1, 0xffffff, 340, 0.22); this.burst(x, y, 1, color, 200, 0.3); break;
        case 'void': this.burstTo(x, y, cx, cy, color, 0.55); break;
        default: this.burst(x, y, 1, 0xffd1b0, 90, 0.45);
      }
    }
  }

  private moveEnemies(dt: number) {
    const e = this.p.enemies, c = e.c, pl = this.player, near = this.near, ai = this.ai;
    for (let i = 0; i < e.count; i++) {
      if (c.hp[i] <= 0) continue; // bu tick öldü (flush bekliyor)
      let dx = pl.x - c.x[i], dy = pl.y - c.y[i];
      const d = Math.hypot(dx, dy);
      let td = d;
      if (d > DESPAWN_R) { // çok geride kaldı: öne taşı
        this.ringPos(this.tmp);
        c.x[i] = c.px[i] = this.tmp.x; c.y[i] = c.py[i] = this.tmp.y;
        continue;
      }
      // Durum etkileri
      let sp = c.speed[i];
      if (c.burnT[i] > 0) {
        const bt = Math.min(dt, c.burnT[i]);
        c.burnT[i] -= dt;
        this.hurt(i, c.burnDps[i] * bt, 1, c.burnSrc[i], 0, 1, false);
        if ((this.tick + i) % 10 === 0) this.burst(c.x[i], c.y[i], 1, DMG_COLOR[1], 60, 0.35);
        if (c.hp[i] <= 0) continue;
      }
      if (c.boss[i]) {
        sp *= this.boss.moveMult;
        if (this.boss.turning && sp > 0) { this.boss.steer(dx, dy, dt, this.dir); dx = this.dir[0]; dy = this.dir[1]; td = 1; } // Sonsuz Yılan: dönüş sınırlı
      }
      else if (ai.has[c.kind[i]]) {
        const keep = ai.keep[c.kind[i]];
        if (keep > 0 && d < keep) sp = d < keep * 0.8 ? -sp * 0.6 : 0; // menzilli: mesafeyi koru
        if (c.hasTarget[i]) { dx = c.tx[i] - c.x[i]; dy = c.ty[i] - c.y[i]; td = Math.hypot(dx, dy); } // Silgi: ize yönel
        else if (ai.flank[c.kind[i]] > 0 || ai.wake[c.kind[i]] > 0) { // Kurt dolanır, Bekçi uyur/uyanır
          sp *= ai.steer(i, dx, dy, d, this.dir); dx = this.dir[0]; dy = this.dir[1]; td = 1;
        }
      }
      if (c.haste[i]) sp *= 1 + c.haste[i] / 100;
      if (c.slowT[i] > 0) { c.slowT[i] -= dt; sp *= 1 - c.slow[i]; }
      if (c.stunT[i] > 0) { c.stunT[i] -= dt; sp = 0; }
      if (c.weakT[i] > 0) c.weakT[i] -= dt;
      if (c.shardT[i] > 0) c.shardT[i] -= dt;
      const inv = td > 0.001 ? 1 / td : 0;
      let vx = dx * inv * sp, vy = dy * inv * sp;
      const dr = ai.drift[c.kind[i]];
      if (dr > 0 && !c.boss[i]) { const q = 1 - Math.exp(-dr * dt); vx = c.vx[i] + (vx - c.vx[i]) * q; vy = c.vy[i] + (vy - c.vy[i]) * q; } // Buz Kayıcı savrulur
      if (c.pullT[i] > 0) {
        c.pullT[i] -= dt;
        const qx = c.pullX[i] - c.x[i], qy = c.pullY[i] - c.y[i], qd = Math.hypot(qx, qy);
        if (qd > 4) { const f = Math.min(c.pullV[i], qd / dt) / qd; vx = qx * f; vy = qy * f; }
      }
      // Ayrılma: komşulardan it (uzamsal ızgara)
      const n = this.grid.query(c.x[i], c.y[i], SEP_R, near);
      let sx = 0, sy = 0;
      for (let k = 0; k < n; k++) {
        const j = near[k];
        if (j === i) continue;
        const ox = c.x[i] - c.x[j], oy = c.y[i] - c.y[j];
        const od = Math.hypot(ox, oy);
        const want = c.r[i] + c.r[j];
        if (od < want) {
          if (od < 0.001) { sx += (i < j ? 0.5 : -0.5); continue; }
          const over = want - od; // örtüşme (birim)
          sx += (ox / od) * over; sy += (oy / od) * over;
        }
      }
      c.vx[i] = vx; c.vy[i] = vy;
      // Konum düzeltmeli ayrılma: örtüşmenin bir kısmını hemen çöz (kalabalıkta sıkışmayı önler)
      const sl = Math.hypot(sx, sy), maxPush = 6;
      const f = sl > maxPush / 0.4 ? maxPush / sl : 0.4;
      c.x[i] += vx * dt + sx * f; c.y[i] += vy * dt + sy * f;
      if (this.terrain.any && this.terrain.pushOut(c.x[i], c.y[i], c.r[i], this.tmp)) { c.x[i] = this.tmp.x; c.y[i] = this.tmp.y; }
      // Oyuncunun içine girme
      dx = c.x[i] - pl.x; dy = c.y[i] - pl.y;
      const pd = Math.hypot(dx, dy), minD = c.r[i] + PLAYER_HURT_R;
      if (pd < minD && pd > 0.001) { c.x[i] = pl.x + (dx / pd) * minD; c.y[i] = pl.y + (dy / pd) * minD; }
      if (this.cfg.mortal && pd < minD + 2 && c.stunT[i] <= 0) {
        const t = this.touch[c.kind[i]];
        if (t > 0) this.hurtPlayer(c.elite[i] ? t * 1.5 : t);
      }
      if (c.hit[i] > 0) c.hit[i] = Math.max(0, c.hit[i] - dt);
    }
  }

  /** Yük testi ateşi: oyuncudan dönen yelpaze. Gerçek silahlar S08'de. */
  private fire(dt: number) {
    if (this.cfg.bulletsPerSec <= 0 || this.loadTestIdx < 0) return;
    const b = this.p.bullets, c = b.c, pl = this.player, w = this.cfg.content.weapons[this.loadTestIdx];
    this.fireAcc += dt * this.cfg.bulletsPerSec;
    while (this.fireAcc >= 1) {
      this.fireAcc -= 1;
      this.fireAngle += 2.399963; // altın açı: eşit dağılım
      const i = b.spawn();
      if (i < 0) continue;
      const a = this.fireAngle, sp = w.speed;
      c.x[i] = c.px[i] = pl.x; c.y[i] = c.py[i] = pl.y;
      c.vx[i] = Math.cos(a) * sp + pl.vx; c.vy[i] = Math.sin(a) * sp + pl.vy;
      c.r[i] = w.radius; c.life[i] = w.life; c.dmg[i] = w.dmg;
      c.wpn[i] = WPN_LOADTEST; c.pierce[i] = 0; c.last[i] = 0;
    }
  }

  private moveBullets(dt: number) {
    const b = this.p.bullets, c = b.c, en = this.p.enemies, e = en.c, near = this.near, W = this.cfg.content.weapons;
    const trailEvery = this.cfg.trails ? 4 : 0, bi = this.boss.index;
    const pl = this.player, area = this.mods.area;
    for (let i = 0; i < b.count; i++) {
      const wi = c.wpn[i], lt = wi === WPN_LOADTEST, beh = lt ? -1 : this.wBeh[wi];
      c.life[i] -= dt;
      if (beh === WB.meteor) { // düşme: süre bitince patlar
        if (c.life[i] <= 0) { this.explode(c.x[i], c.y[i], (W[wi].aoe ?? 60) * area, c.dmg[i], wi); b.kill(i); }
        continue;
      }
      if (c.life[i] <= 0) { b.kill(i); continue; }
      if (beh === WB.mine) { // kurulduktan sonra 3 tick'te bir yakın düşmana bakar
        if (W[wi].life - c.life[i] >= MINE_ARM && (this.tick + i) % 3 === 0 && this.grid.nearest(c.x[i], c.y[i], W[wi].radius) >= 0) {
          this.explode(c.x[i], c.y[i], (W[wi].aoe ?? 60) * area, c.dmg[i], wi); b.kill(i);
        }
        continue;
      }
      if (beh === WB.orbit) {
        c.vx[i] += c.vy[i] * dt;
        const R = (W[wi].range ?? 80) * area;
        c.x[i] = pl.x + Math.cos(c.vx[i]) * R; c.y[i] = pl.y + Math.sin(c.vx[i]) * R;
        if (c.pierce[i] > 0) { c.pierce[i]--; continue; } // vuruş beklemesi
      } else if (beh === WB.boomerang) {
        const w = W[wi], acc = (w.speed * w.speed) / (2 * (w.range ?? 300) * area); // en uzak nokta ≈ menzil
        const qx = pl.x - c.x[i], qy = pl.y - c.y[i], qd = Math.hypot(qx, qy) || 1;
        c.vx[i] += (qx / qd) * acc * dt; c.vy[i] += (qy / qd) * acc * dt;
        const sp = Math.hypot(c.vx[i], c.vy[i]), max = w.speed * 1.25;
        if (sp > max) { c.vx[i] *= max / sp; c.vy[i] *= max / sp; }
        c.x[i] += c.vx[i] * dt; c.y[i] += c.vy[i] * dt;
        if (w.life - c.life[i] > w.life * 0.4 && qd < 28) { b.kill(i); continue; } // geri döndü
      } else { c.x[i] += c.vx[i] * dt; c.y[i] += c.vy[i] * dt; }
      if (lt && trailEvery && (this.tick + i) % trailEvery === 0) this.burst(c.x[i], c.y[i], 1, 0xffd27a, 30, 0.35);
      // Çarpışma: ızgaradaki adaylar (ızgara tick başında kuruldu, düşmanlar biraz kaymış olabilir)
      let n = this.grid.query(c.x[i], c.y[i], c.r[i] + ENEMY_R_MAX + 6, near);
      if (bi >= 0 && n < near.length) { // boss büyük: merkezi uzak olsa da kenarına çarpabilir
        let has = false;
        for (let k = 0; k < n; k++) if (near[k] === bi) { has = true; break; }
        if (!has) near[n++] = bi;
      }
      for (let k = 0; k < n; k++) {
        const j = near[k];
        if (e.hp[j] <= 0 || (beh !== WB.orbit && en.handle[j] === c.last[i])) continue;
        const dx = e.x[j] - c.x[i], dy = e.y[j] - c.y[i], rr = e.r[j] + c.r[i];
        if (dx * dx + dy * dy > rr * rr) continue;
        if (lt) {
          this.hurt(j, c.dmg[i], 0, this.loadTestIdx, 0, 1, true);
        } else {
          const w = W[wi];
          this.hurt(j, c.dmg[i], this.wType[wi], wi, this.critC(w.critChance ?? this.cfg.content.progression.critChance), this.critM(w.critMult ?? this.cfg.content.progression.critMult), true);
          if (w.status) this.applyStatus(j, w, wi, c.x[i], c.y[i]);
        }
        this.burst(c.x[i], c.y[i], lt ? 3 : 4, lt ? 0xfff1c9 : DMG_COLOR[this.wType[wi]], 140, 0.25);
        if (beh === WB.orbit) { c.pierce[i] = ORBIT_HIT_TICKS; c.last[i] = en.handle[j]; break; } // tek vuruş, sonra bekle
        if (beh === WB.boomerang) { c.last[i] = en.handle[j]; continue; } // herkesi deler
        if (c.pierce[i] > 0) { c.pierce[i]--; c.last[i] = en.handle[j]; continue; }
        b.kill(i);
        break;
      }
    }
  }

  /** Silahları bekleme süresine göre ateşler (otomatik hedef). */
  private fireWeapons(dt: number) {
    const W = this.cfg.content.weapons;
    for (let k = 0; k < this.weapons.length; k++) {
      const s = this.weapons[k];
      s.cd -= dt;
      if (s.cd > 0) continue;
      const w = W[s.idx];
      const dmg = w.dmg * (1 + (w.dmgPerLevel ?? 0) * (s.level - 1)) * this.mods.dmg;
      const n = this.shotCount(w, s.level);
      let fired = false;
      switch (w.behavior) {
        case 'aim': fired = this.fireAim(w, s.idx, dmg, n); break;
        case 'nova': fired = this.fireNova(w, s.idx, dmg); break;
        case 'chain': fired = this.fireChain(w, s.idx, dmg); break;
        case 'orbit': fired = this.fireOrbit(w, s.idx, dmg, n); break;
        case 'boomerang': fired = this.fireBoomerang(w, s.idx, dmg, n); break;
        case 'beam': fired = this.fireBeam(w, s.idx, dmg); break;
        case 'meteor': fired = this.fireMeteor(w, s.idx, dmg, n); break;
        case 'mine': fired = this.fireMine(w, s.idx, dmg, n); break;
        case 'aura': fired = this.fireAura(w, s.idx, dmg); break;
      }
      s.cd = fired ? w.rate * this.mods.cooldown : 0.1; // hedef yoksa kısa aralıkla yeniden dene
    }
  }

  /** Mermi/bıçak/mayın sayısı: temel + her `countEvery` seviyede +1; Çift Atış nişanlı ve fırlatılan silahlara +1. */
  shotCount(w: WeaponDef, level: number): number {
    let n = (w.count ?? 1) + (w.countEvery ? Math.floor((level - 1) / w.countEvery) : 0);
    if (w.behavior === 'aim' || w.behavior === 'boomerang') n += this.mods.count;
    return n;
  }

  private fireAim(w: WeaponDef, wi: number, dmg: number, n: number): boolean {
    const pl = this.player, e = this.p.enemies.c;
    const t = this.grid.nearest(pl.x, pl.y, (w.range ?? 400) * this.mods.area);
    if (t < 0) return false;
    const b = this.p.bullets, c = b.c;
    const base = Math.atan2(e.y[t] - pl.y, e.x[t] - pl.x);
    const spread = w.spread ?? (n > 1 ? 0.2 : 0);
    for (let q = 0; q < n; q++) {
      const i = b.spawn();
      if (i < 0) break;
      const a = n > 1 ? base + spread * (q / (n - 1) - 0.5) : base;
      c.x[i] = c.px[i] = pl.x; c.y[i] = c.py[i] = pl.y;
      c.vx[i] = Math.cos(a) * w.speed; c.vy[i] = Math.sin(a) * w.speed;
      c.r[i] = w.radius * (1 + (this.mods.area - 1) * 0.5); c.life[i] = w.life; c.dmg[i] = dmg;
      c.wpn[i] = wi; c.pierce[i] = Math.min(255, w.pierce ?? 0); c.last[i] = 0;
    }
    return true;
  }

  /** Yeni mermi (ortak alanlar). */
  private shot(wi: number, x: number, y: number, vx: number, vy: number, r: number, life: number, dmg: number, pierce: number): number {
    const b = this.p.bullets, c = b.c, i = b.spawn();
    if (i < 0) return -1;
    c.x[i] = c.px[i] = x; c.y[i] = c.py[i] = y; c.vx[i] = vx; c.vy[i] = vy;
    c.r[i] = r; c.life[i] = life; c.dmg[i] = dmg; c.wpn[i] = wi; c.pierce[i] = pierce; c.last[i] = 0;
    return i;
  }

  /** Bu silahın sahadaki mermi sayısı. */
  private liveShots(wi: number): number {
    const b = this.p.bullets, c = b.c;
    let n = 0;
    for (let i = 0; i < b.count; i++) if (c.wpn[i] === wi && c.life[i] > 0) n++;
    return n;
  }

  /** Yörünge: n bıçak oyuncunun çevresinde `life` sn döner (vx = açı, vy = açısal hız; pierce = vuruş bekleme sayacı). */
  private fireOrbit(w: WeaponDef, wi: number, dmg: number, n: number): boolean {
    const pl = this.player, R = (w.range ?? 80) * this.mods.area, r = w.radius * (1 + (this.mods.area - 1) * 0.5);
    const a0 = this.tick * 0.05;
    for (let q = 0; q < n; q++) {
      const a = a0 + (q / n) * Math.PI * 2;
      this.shot(wi, pl.x + Math.cos(a) * R, pl.y + Math.sin(a) * R, a, w.speed, r, w.life, dmg, 0);
    }
    return true;
  }

  /** Hilal: en yakına (n > 1 ise yelpaze) fırlatılır, oyuncuya doğru ivmelenip geri döner; herkesi deler. */
  private fireBoomerang(w: WeaponDef, wi: number, dmg: number, n: number): boolean {
    const pl = this.player, e = this.p.enemies.c;
    const t = this.grid.nearest(pl.x, pl.y, (w.range ?? 400) * this.mods.area);
    if (t < 0) return false;
    const base = Math.atan2(e.y[t] - pl.y, e.x[t] - pl.x), r = w.radius * (1 + (this.mods.area - 1) * 0.5);
    for (let q = 0; q < n; q++) {
      const a = n > 1 ? base + 0.5 * (q / (n - 1) - 0.5) : base;
      this.shot(wi, pl.x, pl.y, Math.cos(a) * w.speed, Math.sin(a) * w.speed, r, w.life, dmg, 0);
    }
    return true;
  }

  /** Işın: en yakın düşman yönünde `range` uzunluğunda anlık çizgi; hattaki her düşmana bir kez vurur. */
  private fireBeam(w: WeaponDef, wi: number, dmg: number): boolean {
    const pl = this.player, e = this.p.enemies.c, buf = this.ringBuf;
    const L = (w.range ?? 400) * this.mods.area;
    const t = this.grid.nearest(pl.x, pl.y, L);
    if (t < 0) return false;
    let ux = e.x[t] - pl.x, uy = e.y[t] - pl.y;
    const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
    const hw = w.radius * (1 + (this.mods.area - 1) * 0.5), step = 48;
    const st = ++this.stampN;
    for (let d = 0; d <= L; d += step) {
      const px = pl.x + ux * d, py = pl.y + uy * d;
      const m = this.grid.query(px, py, step * 0.75 + hw + ENEMY_R_MAX, buf);
      for (let k = 0; k < m; k++) {
        const j = buf[k];
        if (e.hp[j] <= 0 || this.stamp[j] === st) continue;
        const rx = e.x[j] - pl.x, ry = e.y[j] - pl.y, along = rx * ux + ry * uy;
        if (along < 0 || along > L) continue;
        const perp = Math.abs(rx * uy - ry * ux);
        if (perp > hw + e.r[j]) continue;
        this.stamp[j] = st;
        this.hurt(j, dmg, this.wType[wi], wi, this.critC(w.critChance ?? 0), this.critM(w.critMult ?? 1), true);
        if (w.status) this.applyStatus(j, w, wi, e.x[j], e.y[j]);
      }
    }
    this.pushFx(FX_BEAM, pl.x, pl.y, pl.x + ux * L, pl.y + uy * L, DMG_COLOR[this.wType[wi]]);
    return true;
  }

  /** Göktaşı: menzildeki rastgele n düşmanın konumuna uyarı; `life` sn sonra `aoe` yarıçapında patlar (mermi r = 0, çarpışmaz). */
  private fireMeteor(w: WeaponDef, wi: number, dmg: number, n: number): boolean {
    const pl = this.player, e = this.p.enemies.c, buf = this.ringBuf;
    const m = this.grid.query(pl.x, pl.y, (w.range ?? 400) * this.mods.area, buf);
    let live = 0;
    for (let k = 0; k < m; k++) if (e.hp[buf[k]] > 0) buf[live++] = buf[k];
    if (live === 0) return false;
    for (let q = 0; q < n; q++) {
      const j = buf[this.rng.int(0, live - 1)];
      this.shot(wi, e.x[j], e.y[j], 0, 0, 0, w.life, dmg, 0);
    }
    return true;
  }

  /** Mayın: oyuncunun konumuna bırakılır (en çok n tane sahada); kurulunca yaklaşan düşmanda patlar. */
  private fireMine(w: WeaponDef, wi: number, dmg: number, n: number): boolean {
    if (this.liveShots(wi) >= n) return true; // dolu: bir sonraki bekleme
    const pl = this.player;
    this.shot(wi, pl.x, pl.y, 0, 0, 6, w.life, dmg, 0);
    return true;
  }

  /** Hale: oyuncunun çevresindeki her düşmana düzenli hasar (görünüm `auraR` ile çizer). */
  private fireAura(w: WeaponDef, wi: number, dmg: number): boolean {
    const pl = this.player, e = this.p.enemies.c, buf = this.ringBuf;
    const R = w.radius * this.mods.area;
    this.auraR = R; this.auraColor = DMG_COLOR[this.wType[wi]];
    const m = this.grid.query(pl.x, pl.y, R, buf);
    for (let k = 0; k < m; k++) {
      const j = buf[k];
      if (e.hp[j] <= 0) continue;
      this.hurt(j, dmg, this.wType[wi], wi, 0, 1, false);
      if (w.status) this.applyStatus(j, w, wi, pl.x, pl.y);
    }
    return true;
  }

  /** Alan patlaması (göktaşı, mayın). */
  private explode(x: number, y: number, R: number, dmg: number, wi: number) {
    const w = this.cfg.content.weapons[wi], e = this.p.enemies.c, buf = this.ringBuf;
    const m = this.grid.query(x, y, R, buf);
    for (let k = 0; k < m; k++) {
      const j = buf[k];
      if (e.hp[j] <= 0) continue;
      this.hurt(j, dmg, this.wType[wi], wi, this.critC(w.critChance ?? 0), this.critM(w.critMult ?? 1), true);
      if (w.status) this.applyStatus(j, w, wi, x, y);
    }
    const col = DMG_COLOR[this.wType[wi]];
    this.pushFx(FX_NOVA, x, y, R, 0, col);
    this.burst(x, y, 12, col, 260, 0.45);
  }

  private fireNova(w: WeaponDef, wi: number, dmg: number): boolean {
    const pl = this.player, buf = this.ringBuf, e = this.p.enemies.c;
    const nr = w.radius * this.mods.area, m = this.grid.query(pl.x, pl.y, nr, buf);
    let any = false;
    for (let k = 0; k < m; k++) {
      const j = buf[k];
      if (e.hp[j] <= 0) continue;
      any = true;
      this.hurt(j, dmg, this.wType[wi], wi, this.critC(w.critChance ?? 0), this.critM(w.critMult ?? 1), true);
      if (w.status) this.applyStatus(j, w, wi, pl.x, pl.y);
    }
    if (!any) return false;
    this.pushFx(FX_NOVA, pl.x, pl.y, nr, 0, DMG_COLOR[this.wType[wi]]);
    return true;
  }

  private fireChain(w: WeaponDef, wi: number, dmg: number): boolean {
    const pl = this.player, e = this.p.enemies.c, hit = this.chainHit, near = this.ringBuf;
    let t = this.grid.nearest(pl.x, pl.y, (w.range ?? 400) * this.mods.area);
    if (t < 0) return false;
    const color = DMG_COLOR[this.wType[wi]];
    let fx = pl.x, fy = pl.y, nh = 0;
    const jumps = Math.min(hit.length - 1, w.chains ?? 0), jr = (w.jump ?? 120) * this.mods.area;
    while (t >= 0) {
      this.pushFx(FX_LINE, fx, fy, e.x[t], e.y[t], color);
      hit[nh++] = t;
      fx = e.x[t]; fy = e.y[t];
      this.hurt(t, dmg, this.wType[wi], wi, this.critC(w.critChance ?? 0), this.critM(w.critMult ?? 1), true);
      if (w.status) this.applyStatus(t, w, wi, fx, fy);
      if (nh > jumps) break;
      // Sonraki: sıçrama mesafesindeki en yakın, daha önce vurulmamış canlı düşman
      const m = this.grid.query(fx, fy, jr, near);
      let best = -1, bd = Infinity;
      for (let k = 0; k < m; k++) {
        const j = near[k];
        if (e.hp[j] <= 0) continue;
        let seen = false;
        for (let q = 0; q < nh; q++) if (hit[q] === j) { seen = true; break; }
        if (seen) continue;
        const d = (e.x[j] - fx) ** 2 + (e.y[j] - fy) ** 2;
        if (d < bd) { bd = d; best = j; }
      }
      t = best;
    }
    return true;
  }

  /**
   * Hasar uygular. Sıra: kritik → zayıflama → direnç → zırh (yalnız doğrudan vuruş; vuruşun en az %20'si geçer).
   * Ölürse düşmanı siler, taş düşürür. Uygulanan hasarı döndürür.
   */
  /** @internal (birleşim sistemi de kullanır) */
  hurt(j: number, base: number, type: number, src: number, critC: number, critM: number, direct: boolean): number {
    const e = this.p.enemies, c = e.c;
    if (c.hp[j] <= 0) return 0;
    if (c.boss[j] && this.boss.shield > 0) return 0; // evre geçişinde dokunulmaz
    if (src === this.ringSrc && c.shield[j] && this.ai.absorbRing(j)) return 0; // Kalkan Taşıyıcı
    let d = base;
    const crit = critC > 0 && this.rng.chance(critC);
    if (crit) { d *= critM; this.crits++; }
    if (c.weakT[j] > 0) d *= 1 + c.weak[j];
    const kind = c.kind[j];
    d *= 1 - this.resist[kind * DAMAGE_TYPES.length + type];
    if (direct) { const a = this.armor[kind]; if (a > 0) d = Math.max(d * 0.2, d - a); }
    d *= src === this.ringSrc ? this.kRing[kind] : this.kOther[kind];
    if (c.boss[j]) { d *= this.boss.dmgMult() * this.run.bossDmg; if (src === this.ringSrc) this.boss.onRingHit(); } // Sonsuz Yılan: halka sersemletir
    c.hp[j] -= d;
    if (direct) c.hit[j] = Math.max(c.hit[j], 0.08);
    this.dmgBy[src] += d;
    if (d > 0) {
      const f = this.dmgFx, k = this.dmgN++ & (DMG_FX - 1);
      f.x[k] = c.x[j]; f.y[k] = c.y[j]; f.v[k] = d; f.key[k] = e.handle[j];
      f.flags[k] = (crit ? DMG_CRIT : 0) | (src === this.ringSrc ? DMG_RING : 0) | (c.boss[j] ? DMG_BOSS : 0);
    }
    if (crit) this.burst(c.x[j], c.y[j], 6, 0xffe14d, 260, 0.35);
    if (c.hp[j] <= 0) {
      e.kill(j);
      this.kills++;
      if (c.shardT[j] > 0) this.fusion.queueShard(c.x[j], c.y[j], c.shardD[j]);
      if (this.ai.hasDeath(kind)) this.ai.onDeath(j);
      if (c.elite[j] && !c.boss[j]) this.wave.onEliteDeath(j);
      this.dropGem(c.x[j], c.y[j], c.xp[j] > 0 ? c.xp[j] : (this.table[kind].xp ?? 1));
      if (c.boss[j]) {
        this.burst(c.x[j], c.y[j], 60, this.table[kind].color, 480, 0.9);
        this.burst(c.x[j], c.y[j], 30, 0xffffff, 300, 0.7);
        this.boss.onDeath();
      } else this.burst(c.x[j], c.y[j], 10, this.table[kind].color, 220, 0.55);
    }
    return d;
  }

  private applyStatus(j: number, w: WeaponDef, wi: number, x: number, y: number) {
    this.applyStatusDef(j, w.status!, this.wStatus[wi], wi, x, y);
  }

  /** Durum etkisi uygular. `kind` = STATUS_KINDS sırası, `src` = hasar kaynağı sırası (silah ya da halka). */
  /** @internal */
  applyStatusDef(j: number, st: StatusDef, kind: number, src: number, x: number, y: number) {
    const c = this.p.enemies.c;
    if (c.hp[j] <= 0) return;
    if (st.chance < 1 && !this.rng.chance(st.chance)) return;
    const boss = c.boss[j] === 1;
    if (boss && kind === ST_PULL) return; // boss çekilmez
    const dur = boss ? st.dur * BOSS_STATUS : st.dur; // boss'ta durumlar kısa sürer
    switch (kind) {
      case ST_BURN:
        c.burnT[j] = Math.max(c.burnT[j], dur);
        if (st.power >= c.burnDps[j] || c.burnT[j] <= dur) { c.burnDps[j] = st.power; c.burnSrc[j] = src; }
        break;
      case ST_FREEZE:
        c.slow[j] = Math.min(boss ? 0.5 : 1, Math.max(c.slowT[j] > 0 ? c.slow[j] : 0, st.power));
        c.slowT[j] = Math.max(c.slowT[j], dur);
        break;
      case ST_STUN: c.stunT[j] = Math.max(c.stunT[j], dur); break;
      case ST_PULL: c.pullT[j] = st.dur; c.pullX[j] = x; c.pullY[j] = y; c.pullV[j] = st.power; break;
      case ST_WEAKEN:
        c.weak[j] = Math.max(c.weakT[j] > 0 ? c.weak[j] : 0, st.power);
        c.weakT[j] = Math.max(c.weakT[j], dur);
        break;
    }
  }

  /** Yıldırım çizgisi efekti (birleşim alanı kullanır). */
  strike(x0: number, y0: number, x1: number, y1: number, color: number) { this.pushFx(FX_LINE, x0, y0, x1, y1, color); }

  private pushFx(kind: number, x0: number, y0: number, x1: number, y1: number, color: number) {
    const k = this.fxCount++ % FX_SLOTS;
    this.fxKind[k] = kind; this.fxTick[k] = this.tick;
    this.fxX0[k] = x0; this.fxY0[k] = y0; this.fxX1[k] = x1; this.fxY1[k] = y1; this.fxColor[k] = color;
  }

  // ---- tecrübe taşları ----

  private dropGem(x: number, y: number, v: number) {
    v *= this.run.gems;
    if (v <= 0) return;
    const g = this.p.gems, c = g.c;
    const i = g.spawn();
    if (i < 0) { if (g.count > 0) c.value[0] += v; return; } // havuz dolu: değeri ilk taşa ekle (kaybolmasın)
    c.x[i] = c.px[i] = x; c.y[i] = c.py[i] = y;
    c.value[i] = v; c.mag[i] = 0; c.v[i] = 0;
  }

  /** Mıknatıs, toplama ve birleştirme. */
  private updateGems(dt: number) {
    const g = this.p.gems, c = g.c, pl = this.player, pg = this.cfg.content.progression;
    const mr = pg.magnetR * this.mods.magnet, mr2 = mr * mr, pick = PLAYER_R + 6;
    for (let i = 0; i < g.count; i++) {
      if (c.value[i] <= 0) continue;
      const dx = pl.x - c.x[i], dy = pl.y - c.y[i], d2 = dx * dx + dy * dy;
      if (!c.mag[i]) {
        if (d2 > mr2) continue;
        c.mag[i] = 1; c.v[i] = -120; // önce hafif geri sekip sonra oyuncuya atılır
      }
      const d = Math.sqrt(d2);
      if (d < pick) {
        this.addXp(c.value[i] * this.mods.xp); this.gemsCollected++;
        c.value[i] = 0; g.kill(i);
        continue;
      }
      c.v[i] = Math.min(pg.gemSpeed + Math.hypot(pl.vx, pl.vy), c.v[i] + GEM_ACCEL * dt);
      const step = Math.min(d, c.v[i] * dt) / d;
      c.x[i] += dx * step; c.y[i] += dy * step;
    }
    if (g.count > pg.mergeAt || this.tick % 30 === 0) this.mergeGems();
  }

  /** Yakın taşları tek taşta toplar (değerler toplanır). Çekilmekte olan taşlara dokunmaz. */
  private mergeGems() {
    const g = this.p.gems, c = g.c, buf = this.gemBuf, r = this.cfg.content.progression.mergeR;
    if (r <= 0 || g.count < 2) return;
    this.gemGrid.build(c.x, c.y, g.count);
    for (let i = 0; i < g.count; i++) {
      if (c.value[i] <= 0 || c.mag[i]) continue;
      const m = this.gemGrid.query(c.x[i], c.y[i], r, buf);
      for (let k = 0; k < m; k++) {
        const j = buf[k];
        if (j <= i || c.value[j] <= 0 || c.mag[j]) continue;
        c.value[i] += c.value[j];
        c.value[j] = 0;
        g.kill(j);
      }
    }
  }

  burst(x: number, y: number, n: number, color: number, speed: number, life: number) {
    const p = this.p.particles, c = p.c, fx = this.fx;
    for (let k = 0; k < n; k++) {
      const i = p.spawn();
      if (i < 0) return; // tavan dolu: sessizce atla
      const a = fx.angle(), s = speed * fx.range(0.3, 1);
      c.x[i] = c.px[i] = x; c.y[i] = c.py[i] = y;
      c.vx[i] = Math.cos(a) * s; c.vy[i] = Math.sin(a) * s;
      c.life[i] = c.max[i] = life * fx.range(0.6, 1);
      c.size[i] = fx.range(0.6, 1.2);
      c.color[i] = color;
    }
  }

  /** (x,y)'den (tx,ty)'ye doğru kayan tek parçacık (boşluk halkasının içe çekilmesi). */
  private burstTo(x: number, y: number, tx: number, ty: number, color: number, life: number) {
    const p = this.p.particles, c = p.c;
    const i = p.spawn();
    if (i < 0) return;
    c.x[i] = c.px[i] = x; c.y[i] = c.py[i] = y;
    // sürtünme exp(-5t): toplam yol = v0/5, merkeze yaklaşmak için v0 = 5 × mesafe × 0,8
    c.vx[i] = (tx - x) * 4; c.vy[i] = (ty - y) * 4;
    c.life[i] = c.max[i] = life;
    c.size[i] = this.fx.range(0.8, 1.3);
    c.color[i] = color;
  }

  private moveParticles(dt: number) {
    const p = this.p.particles, c = p.c;
    const drag = Math.exp(-5 * dt);
    for (let i = 0; i < p.count; i++) {
      c.life[i] -= dt;
      if (c.life[i] <= 0) { p.kill(i); continue; }
      c.vx[i] *= drag; c.vy[i] *= drag;
      c.x[i] += c.vx[i] * dt; c.y[i] += c.vy[i] * dt;
    }
  }

  /** Durumun özeti (determinizm testi ve hata raporu için). */
  checksum(): number {
    let h = 0x811c9dc5;
    const mix = (v: number) => { h = Math.imul(h ^ (Math.round(v * 100) | 0), 0x01000193); };
    mix(this.player.x); mix(this.player.y); mix(this.kills); mix(this.rings);
    mix(this.xp); mix(this.level); mix(this.combo); mix(this.hits); mix(this.boss.phase); mix(this.ringElem); mix(this.p.gems.count); mix(this.crits);
    const e = this.p.enemies;
    mix(e.count);
    for (let i = 0; i < e.count; i++) { mix(e.c.x[i]); mix(e.c.y[i]); mix(e.c.hp[i]); }
    mix(this.p.bullets.count);
    return h >>> 0;
  }
}

/**
 * Hafif ECS çekirdeği: arketip havuzu.
 *
 * - Varlık = havuzdaki yoğun (dense) indeks. Bileşenler = SoA typed array sütunları.
 * - Sistem = havuz üzerinde `for (i < pool.count)` döngüsü yapan düz fonksiyon.
 * - Kapasite baştan ayrılır; oyun sırasında bellek ayırma yok (object pool).
 * - Silme ertelenir (`kill` → `flush`): döngü içinde güvenli. Swap-remove ile sıkışık kalır.
 * - Kalıcı referans gerekiyorsa (hedef takip eden mermi vb.) `handle` kullanılır:
 *   düşük 16 bit yuva, üst 16 bit nesil. Varlık ölünce nesil artar, eski handle geçersizleşir.
 */
const CTORS = {
  f32: Float32Array,
  f64: Float64Array,
  i32: Int32Array,
  u32: Uint32Array,
  u16: Uint16Array,
  u8: Uint8Array,
} as const;
export type ColType = keyof typeof CTORS;
export type Schema = Record<string, ColType>;
type ColOf<T extends ColType> = InstanceType<(typeof CTORS)[T]>;
export type Columns<S extends Schema> = { readonly [K in keyof S]: ColOf<S[K]> };
type AnyArr = ColOf<ColType>;

/** "Yok" handle'ı. Geçerli handle'lar hiçbir zaman 0 olmaz (nesil 1'den başlar). */
export const NO_HANDLE = 0;

export class Pool<S extends Schema> {
  readonly cap: number;
  /** Canlı varlık sayısı. Geçerli indeksler: 0..count-1 */
  count = 0;
  /** Sütunlar: `pool.c.x[i]` */
  readonly c: Columns<S>;
  /** dense indeks → handle */
  readonly handle: Uint32Array;
  /** İstatistik: kapasite dolu olduğu için reddedilen spawn sayısı. */
  rejected = 0;
  /** İstatistik: en yüksek eş zamanlı sayı. */
  peak = 0;

  private readonly cols: AnyArr[];
  private readonly slotDense: Int32Array; // yuva → dense (-1 = boş)
  private readonly slotGen: Uint16Array;
  private readonly denseSlot: Uint16Array;
  private readonly free: Uint16Array;
  private freeTop: number;
  private readonly killList: Uint32Array;
  private killCount = 0;

  constructor(readonly name: string, cap: number, schema: S) {
    if (cap < 1 || cap > 65536) throw new Error(`Pool ${name}: kapasite 1..65536`);
    this.cap = cap;
    const c: Record<string, AnyArr> = {};
    this.cols = [];
    for (const key of Object.keys(schema)) {
      const arr = new CTORS[schema[key]](cap);
      c[key] = arr;
      this.cols.push(arr);
    }
    this.c = c as Columns<S>;
    this.handle = new Uint32Array(cap);
    this.slotDense = new Int32Array(cap).fill(-1);
    this.slotGen = new Uint16Array(cap).fill(1);
    this.denseSlot = new Uint16Array(cap);
    this.free = new Uint16Array(cap);
    for (let i = 0; i < cap; i++) this.free[i] = cap - 1 - i; // 0. yuva ilk çıksın
    this.freeTop = cap;
    this.killList = new Uint32Array(cap);
  }

  /** Yeni varlık. Sütunlar sıfırlanmış gelir. Doluysa -1. */
  spawn(): number {
    if (this.freeTop === 0) { this.rejected++; return -1; }
    const slot = this.free[--this.freeTop];
    const i = this.count++;
    this.slotDense[slot] = i;
    this.denseSlot[i] = slot;
    this.handle[i] = (this.slotGen[slot] << 16) | slot;
    const cols = this.cols;
    for (let k = 0; k < cols.length; k++) cols[k][i] = 0;
    if (this.count > this.peak) this.peak = this.count;
    return i;
  }

  /** Ertelenmiş silme. Aynı tick içinde iki kez çağrılması sorun değil. */
  kill(i: number) {
    if (i < 0 || i >= this.count) return;
    this.killList[this.killCount++] = this.handle[i];
  }

  /** Bekleyen silmeleri uygular (tick sonunda bir kez). Silinen sayıyı döndürür. */
  flush(): number {
    let removed = 0;
    for (let k = 0; k < this.killCount; k++) {
      const i = this.indexOf(this.killList[k]);
      if (i < 0) continue; // zaten silinmiş
      this.removeAt(i);
      removed++;
    }
    this.killCount = 0;
    return removed;
  }

  /** Handle hâlâ canlı mı? */
  isAlive(h: number): boolean { return this.indexOf(h) >= 0; }

  /** Handle → güncel dense indeks (ölü ise -1). */
  indexOf(h: number): number {
    const slot = h & 0xffff;
    if (h === NO_HANDLE || slot >= this.cap || this.slotGen[slot] !== h >>> 16) return -1;
    return this.slotDense[slot];
  }

  /** Hepsini sil (run sonu vb.). */
  clear() {
    while (this.count > 0) this.removeAt(this.count - 1);
    this.killCount = 0;
  }

  private removeAt(i: number) {
    const slot = this.denseSlot[i];
    const last = --this.count;
    if (i !== last) {
      const cols = this.cols;
      for (let k = 0; k < cols.length; k++) cols[k][i] = cols[k][last];
      const lastSlot = this.denseSlot[last];
      this.denseSlot[i] = lastSlot;
      this.handle[i] = this.handle[last];
      this.slotDense[lastSlot] = i;
    }
    this.slotDense[slot] = -1;
    // Nesil 1..65535 arasında döner (0 asla kullanılmaz → NO_HANDLE güvenli)
    this.slotGen[slot] = this.slotGen[slot] === 0xffff ? 1 : this.slotGen[slot] + 1;
    this.free[this.freeTop++] = slot;
  }
}

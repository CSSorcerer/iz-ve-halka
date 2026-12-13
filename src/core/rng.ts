/**
 * Tohumlu rastgele sayı üreteci (sfc32, 128 bit durum).
 * Aynı tohum → aynı dizi: hata tekrarı, günlük mücadele, run kaydı için.
 * Oyun mantığı SADECE bunu kullanır; Math.random yalnızca görsel süs için serbest.
 */
export type RngState = [number, number, number, number];

/** Metni 32 bit sayıya çevirir (FNV-1a). "2026-12-13" gibi tohumlar için. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export class Rng {
  private a = 0;
  private b = 0;
  private c = 0;
  private d = 0;
  /** Oluşturulduğu tohum (raporlama ve tekrar için). */
  seedValue = 0;

  constructor(seed: number | string = (Date.now() ^ (Math.random() * 0x100000000)) >>> 0) {
    this.seed(seed);
  }

  seed(seed: number | string) {
    let s = typeof seed === 'string' ? hashString(seed) : seed >>> 0;
    this.seedValue = s;
    // splitmix32 ile 4 durum kelimesi üret
    const sm = () => {
      s = (s + 0x9e3779b9) | 0;
      let z = s;
      z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
      z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
      return (z ^ (z >>> 16)) >>> 0;
    };
    this.a = sm(); this.b = sm(); this.c = sm(); this.d = sm();
    for (let i = 0; i < 12; i++) this.u32(); // ısınma
  }

  /** 0 ile 2^32-1 arası tam sayı. */
  u32(): number {
    let { a, b, c, d } = this;
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    this.a = a; this.b = b; this.c = c; this.d = d;
    return t >>> 0;
  }

  /** [0, 1) */
  next(): number { return this.u32() / 4294967296; }
  /** [min, max) */
  range(min: number, max: number): number { return min + (max - min) * this.next(); }
  /** [min, max] tam sayı */
  int(min: number, max: number): number { return min + Math.floor(this.next() * (max - min + 1)); }
  chance(p: number): boolean { return this.next() < p; }
  /** [0, 2π) */
  angle(): number { return this.next() * Math.PI * 2; }
  pick<T>(arr: readonly T[]): T { return arr[Math.floor(this.next() * arr.length)]; }
  /** Ağırlıklı seçim: ağırlık dizisinden indeks döndürür. */
  weighted(weights: ArrayLike<number>): number {
    let sum = 0;
    for (let i = 0; i < weights.length; i++) sum += weights[i];
    let r = this.next() * sum;
    for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r < 0) return i; }
    return weights.length - 1;
  }

  /** Bağımsız alt akış: ör. dalga ve ganimet ayrı dizilerden beslensin. */
  fork(label: string): Rng {
    return new Rng((this.u32() ^ hashString(label)) >>> 0);
  }

  getState(): RngState { return [this.a, this.b, this.c, this.d]; }
  setState(s: RngState) { [this.a, this.b, this.c, this.d] = s; }
}

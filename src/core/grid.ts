/**
 * Uzamsal ızgara (hash'li, sonsuz dünya için).
 *
 * Her tick `build` ile baştan kurulur (sayma sıralaması, bellek ayırma yok).
 * Hücre (cx, cy) → sabit boyutlu tabloya hash'lenir. Çakışmalar sadece fazladan aday
 * üretir; sorgular mesafeyle süzdüğü için sonuç kesindir. Aynı kova iki kez
 * ziyaret edilirse damga (stamp) ile tekrar engellenir.
 */
export class SpatialGrid {
  readonly cell: number;
  private readonly inv: number;
  private readonly mask: number;
  private readonly start: Int32Array;
  private readonly fill: Int32Array;
  private readonly items: Int32Array;
  private readonly bucketOf: Int32Array;
  private readonly stamp: Uint32Array;
  private stampId = 0;
  private xs: ArrayLike<number> = [];
  private ys: ArrayLike<number> = [];
  /** Izgaradaki öğe sayısı. */
  n = 0;

  constructor(cellSize: number, readonly maxItems: number, tableBits = 12) {
    this.cell = cellSize;
    this.inv = 1 / cellSize;
    const size = 1 << tableBits;
    this.mask = size - 1;
    this.start = new Int32Array(size + 1);
    this.fill = new Int32Array(size);
    this.items = new Int32Array(maxItems);
    this.bucketOf = new Int32Array(maxItems);
    this.stamp = new Uint32Array(maxItems);
  }

  private bucket(cx: number, cy: number): number {
    return (Math.imul(cx, 0x8da6b343) ^ Math.imul(cy, 0xd8163841)) & this.mask;
  }

  /** 0..n-1 indeksli öğeleri (xs[i], ys[i]) konumlarıyla yerleştirir. */
  build(xs: ArrayLike<number>, ys: ArrayLike<number>, n: number) {
    if (n > this.maxItems) n = this.maxItems;
    this.xs = xs; this.ys = ys; this.n = n;
    const start = this.start, fill = this.fill, bOf = this.bucketOf;
    start.fill(0);
    for (let i = 0; i < n; i++) {
      const b = this.bucket(Math.floor(xs[i] * this.inv), Math.floor(ys[i] * this.inv));
      bOf[i] = b;
      start[b + 1]++;
    }
    for (let b = 0; b < this.mask + 1; b++) { start[b + 1] += start[b]; fill[b] = start[b]; }
    for (let i = 0; i < n; i++) this.items[fill[bOf[i]]++] = i;
  }

  /**
   * Merkezi (x, y)'ye `r` veya daha yakın öğeleri `out`'a yazar, sayısını döndürür.
   * `out` dolarsa erken durur.
   */
  query(x: number, y: number, r: number, out: Int32Array): number {
    const id = this.nextStamp();
    const inv = this.inv, xs = this.xs, ys = this.ys, r2 = r * r;
    const x0 = Math.floor((x - r) * inv), x1 = Math.floor((x + r) * inv);
    const y0 = Math.floor((y - r) * inv), y1 = Math.floor((y + r) * inv);
    let k = 0;
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const b = this.bucket(cx, cy);
        for (let p = this.start[b], e = this.start[b + 1]; p < e; p++) {
          const i = this.items[p];
          if (this.stamp[i] === id) continue;
          this.stamp[i] = id;
          const dx = xs[i] - x, dy = ys[i] - y;
          if (dx * dx + dy * dy <= r2) {
            if (k >= out.length) return k;
            out[k++] = i;
          }
        }
      }
    }
    return k;
  }

  /** En yakın öğe (maxR içinde), yoksa -1. Halka halka genişler, erken biter. `skip` hariç tutulur. */
  nearest(x: number, y: number, maxR: number, skip = -1): number {
    const id = this.nextStamp();
    const inv = this.inv, xs = this.xs, ys = this.ys;
    const ccx = Math.floor(x * inv), ccy = Math.floor(y * inv);
    const rings = Math.ceil(maxR * inv);
    let best = -1, bestD2 = maxR * maxR;
    for (let ring = 0; ring <= rings; ring++) {
      for (let cy = ccy - ring; cy <= ccy + ring; cy++) {
        const edge = cy === ccy - ring || cy === ccy + ring;
        const step = edge ? 1 : ring * 2 || 1;
        for (let cx = ccx - ring; cx <= ccx + ring; cx += step) {
          const b = this.bucket(cx, cy);
          for (let p = this.start[b], e = this.start[b + 1]; p < e; p++) {
            const i = this.items[p];
            if (this.stamp[i] === id) continue;
            this.stamp[i] = id;
            if (i === skip) continue;
            const dx = xs[i] - x, dy = ys[i] - y;
            const d2 = dx * dx + dy * dy;
            if (d2 <= bestD2) { bestD2 = d2; best = i; }
          }
        }
      }
      // Sonraki halkadaki hücreler en az ring*cell uzakta
      if (best >= 0 && bestD2 <= ring * ring * this.cell * this.cell) break;
    }
    return best;
  }

  private nextStamp(): number {
    if (++this.stampId === 0xffffffff) { this.stamp.fill(0); this.stampId = 1; }
    return this.stampId;
  }
}

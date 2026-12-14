/**
 * Kare içi ölçüm (S44): çizim aşamalarının süresi (ms, üstel ortalama) ve kare aralığı istatistiği.
 * Ayırma yok: bölümler sabit dizide, kare aralıkları sabit halkada. Debug yazısında ve `?debug=1` ile `window.__perf`'te görünür.
 */
export const FRAME_RING = 120;

export class Perf {
  readonly names: string[] = [];
  readonly ms: number[] = [];
  private t = 0;
  private readonly frames = new Float32Array(FRAME_RING);
  private fn = 0;
  private last = 0;

  constructor(private readonly now: () => number = () => performance.now()) {}

  /** Kare başı: aralığı kaydeder, saati başlatır. */
  begin() {
    const t = this.now();
    if (this.last) this.frames[this.fn++ % FRAME_RING] = t - this.last;
    this.last = t; this.t = t;
  }

  /** Önceki işaretten bu yana geçen süreyi `name` bölümüne yazar. */
  lap(name: string) {
    const t = this.now(), d = t - this.t;
    this.t = t;
    let i = this.names.indexOf(name);
    if (i < 0) { i = this.names.length; this.names.push(name); this.ms.push(d); }
    else this.ms[i] += (d - this.ms[i]) * 0.05;
  }

  /** Dışarıda ölçülmüş bir süreyi yazar (ör. simülasyon adımları). */
  record(name: string, d: number) {
    let i = this.names.indexOf(name);
    if (i < 0) { this.names.push(name); this.ms.push(d); } else this.ms[i] += (d - this.ms[i]) * 0.05;
  }

  /** Son kare aralıkları: ortalama, %95'lik ve takılma (> 2 kare süresi) sayısı. */
  frameStats(target = 1000 / 60): { avg: number; p95: number; hitches: number } {
    const n = Math.min(this.fn, FRAME_RING);
    if (n === 0) return { avg: 0, p95: 0, hitches: 0 };
    const a = Array.from(this.frames.subarray(0, n)).sort((x, y) => x - y);
    let sum = 0, hitches = 0;
    for (const v of a) { sum += v; if (v > target * 2) hitches++; }
    return { avg: sum / n, p95: a[Math.min(n - 1, Math.floor(n * 0.95))], hitches };
  }

  /** En pahalı `k` bölüm, kısa yazı. */
  top(k = 4): string {
    return this.names.map((n, i) => [n, this.ms[i]] as const).sort((a, b) => b[1] - a[1]).slice(0, k)
      .map(([n, v]) => `${n} ${v.toFixed(2)}`).join(' · ');
  }
}

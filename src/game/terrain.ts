/**
 * Arazi (S27): sonsuz dünyada hücre başına deterministik engeller. Bellek tutmaz; her sorgu hücre karmasından üretilir.
 * Sütun: hücre içinde rastgele konum + yarıçap; `clear` yarıçapında (başlangıç) sütun yok.
 */
import type { TerrainDef } from '../content';

/** 32 bit karma (tohum + hücre). */
function hash3(a: number, b: number, c: number): number {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function seedNum(seed: number | string): number {
  if (typeof seed === 'number') return seed | 0;
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return h | 0;
}

export class Terrain {
  readonly pillars: TerrainDef['pillars'] | undefined;
  private readonly s: number;
  /** Son `pillarIn` çağrısının sonucu (bellek ayırmasın diye alanlarda). */
  px = 0; py = 0; pr = 0;

  constructor(def: TerrainDef | undefined, seed: number | string) {
    this.pillars = def?.pillars;
    this.s = seedNum(seed) ^ 0x5bd1e995;
  }

  get any() { return !!this.pillars; }

  /** Hücrede sütun varsa `px/py/pr`ye yazar. */
  pillarIn(cx: number, cy: number): boolean {
    const p = this.pillars;
    if (!p) return false;
    if (hash3(cx, cy, this.s) >= p.chance) return false;
    const m = p.rMax + 8, span = p.cell - 2 * m;
    this.px = cx * p.cell + m + hash3(cx, cy, this.s + 1) * span;
    this.py = cy * p.cell + m + hash3(cx, cy, this.s + 2) * span;
    this.pr = p.rMin + hash3(cx, cy, this.s + 3) * (p.rMax - p.rMin);
    return this.px * this.px + this.py * this.py >= p.clear * p.clear;
  }

  /**
   * `r` yarıçaplı daireyi sütunlardan dışarı iter. Sonuç `out`a (değişmediyse girdi). Çarptıysa true.
   */
  pushOut(x: number, y: number, r: number, out: { x: number; y: number }): boolean {
    out.x = x; out.y = y;
    const p = this.pillars;
    if (!p) return false;
    const c = p.cell, x0 = Math.floor((x - r - p.rMax) / c), x1 = Math.floor((x + r + p.rMax) / c);
    const y0 = Math.floor((y - r - p.rMax) / c), y1 = Math.floor((y + r + p.rMax) / c);
    let hit = false;
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
      if (!this.pillarIn(cx, cy)) continue;
      const dx = out.x - this.px, dy = out.y - this.py, d = Math.hypot(dx, dy), min = this.pr + r;
      if (d >= min) continue;
      hit = true;
      if (d < 0.001) { out.x = this.px + min; continue; }
      out.x = this.px + (dx / d) * min; out.y = this.py + (dy / d) * min;
    }
    return hit;
  }

  /** Nokta bir sütunun içinde mi? */
  blocked(x: number, y: number): boolean {
    const p = this.pillars;
    if (!p) return false;
    const c = p.cell, cx0 = Math.floor(x / c);
    const cy0 = Math.floor(y / c);
    for (let cx = cx0 - 1; cx <= cx0 + 1; cx++) for (let cy = cy0 - 1; cy <= cy0 + 1; cy++) {
      if (this.pillarIn(cx, cy) && (x - this.px) ** 2 + (y - this.py) ** 2 < this.pr * this.pr) return true;
    }
    return false;
  }

  /** Dikdörtgendeki sütunları `xs/ys/rs`e yazar (en çok cap); sayıyı döndürür. */
  pillarsInRect(x0: number, y0: number, x1: number, y1: number, xs: Float32Array, ys: Float32Array, rs: Float32Array): number {
    const p = this.pillars;
    if (!p) return 0;
    const c = p.cell;
    let n = 0;
    for (let cx = Math.floor(x0 / c); cx <= Math.floor(x1 / c); cx++) for (let cy = Math.floor(y0 / c); cy <= Math.floor(y1 / c); cy++) {
      if (n >= xs.length) return n;
      if (!this.pillarIn(cx, cy)) continue;
      xs[n] = this.px; ys[n] = this.py; rs[n++] = this.pr;
    }
    return n;
  }
}

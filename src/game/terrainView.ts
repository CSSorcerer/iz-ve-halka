/** Arazi çizimi (S27): görünen alandaki sütunlar. Sim'i yalnız okur. */
import { Graphics } from 'pixi.js';
import type { Terrain } from './terrain';

const MAXP = 64;

export class TerrainView {
  readonly g = new Graphics();
  private readonly xs = new Float32Array(MAXP);
  private readonly ys = new Float32Array(MAXP);
  private readonly rs = new Float32Array(MAXP);
  private key = '';

  /** Görünen dikdörtgen değiştikçe (hücre ölçeğinde) yeniden çizer. */
  sync(t: Terrain, x0: number, y0: number, x1: number, y1: number) {
    const p = t.pillars;
    if (!p) { if (this.key) { this.g.clear(); this.key = ''; } return; }
    const c = p.cell, k = `${Math.floor(x0 / c)},${Math.floor(y0 / c)},${Math.floor(x1 / c)},${Math.floor(y1 / c)}`;
    if (k === this.key) return;
    this.key = k;
    const g = this.g, n = t.pillarsInRect(x0 - p.rMax, y0 - p.rMax, x1 + p.rMax, y1 + p.rMax, this.xs, this.ys, this.rs);
    g.clear();
    for (let i = 0; i < n; i++) {
      const x = this.xs[i], y = this.ys[i], r = this.rs[i];
      g.circle(x + 5, y + 7, r + 2).fill({ color: 0x000000, alpha: 0.35 })           // gölge
        .circle(x, y, r).fill({ color: p.color }).stroke({ width: 3, color: 0x3a3428 })
        .circle(x, y, r * 0.72).stroke({ width: 2, color: 0xb8ad94, alpha: 0.5 })     // sütun başlığı
        .circle(x - r * 0.28, y - r * 0.3, r * 0.22).fill({ color: 0xffffff, alpha: 0.12 });
    }
  }
}

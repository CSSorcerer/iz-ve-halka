/** Arazi çizimi (S27): görünen alandaki sütunlar. Sim'i yalnız okur. */
import { Graphics } from 'pixi.js';
import type { Terrain } from './terrain';

const MAXP = 64;

export class TerrainView {
  readonly g = new Graphics();
  private readonly xs = new Float32Array(MAXP);
  private readonly ys = new Float32Array(MAXP);
  private readonly rs = new Float32Array(MAXP);
  private readonly pool = new Float32Array(6 * 48);
  private key = '';

  /** Görünen dikdörtgen değiştikçe (hücre ölçeğinde) yeniden çizer. */
  sync(t: Terrain, x0: number, y0: number, x1: number, y1: number) {
    const p = t.pillars, po = t.pools;
    if (!p && !po) { if (this.key) { this.g.clear(); this.key = ''; } return; }
    const c = (p ?? po)!.cell, k = `${Math.floor(x0 / c)},${Math.floor(y0 / c)},${Math.floor(x1 / c)},${Math.floor(y1 / c)}`;
    if (k === this.key) return;
    this.key = k;
    const g = this.g;
    g.clear();
    if (po) { // göletler: lav parlak kenarlı, buz soluk ve çatlaklı
      const m = t.poolsInRect(x0, y0, x1, y1, this.pool), b = this.pool, lava = po.kind === 'lava';
      for (let i = 0; i < m; i++) {
        const [ox, oy, or, lx, ly, lr] = b.subarray(i * 6, i * 6 + 6);
        g.circle(ox, oy, or + 6).circle(lx, ly, lr + 6).fill({ color: po.color, alpha: lava ? 0.25 : 0.08 });
        g.circle(ox, oy, or).circle(lx, ly, lr).fill({ color: lava ? 0x9a2a10 : po.color, alpha: lava ? 0.85 : 0.16 });
        g.circle(ox, oy, or * 0.7).fill({ color: lava ? 0xff7a2a : 0xffffff, alpha: lava ? 0.55 : 0.06 });
        if (!lava) g.moveTo(ox - or * 0.5, oy - or * 0.2).lineTo(ox, oy + or * 0.1).lineTo(ox + or * 0.4, oy - or * 0.3).stroke({ width: 2, color: 0xffffff, alpha: 0.25 });
        else g.circle(ox + or * 0.2, oy - or * 0.25, or * 0.18).fill({ color: 0xffd27a, alpha: 0.5 });
      }
    }
    if (!p) return;
    const n = t.pillarsInRect(x0 - p.rMax, y0 - p.rMax, x1 + p.rMax, y1 + p.rMax, this.xs, this.ys, this.rs);
    for (let i = 0; i < n; i++) {
      const x = this.xs[i], y = this.ys[i], r = this.rs[i];
      g.circle(x + 5, y + 7, r + 2).fill({ color: 0x000000, alpha: 0.35 })           // gölge
        .circle(x, y, r).fill({ color: p.color }).stroke({ width: 3, color: 0x3a3428 })
        .circle(x, y, r * 0.72).stroke({ width: 2, color: 0xb8ad94, alpha: 0.5 })     // sütun başlığı
        .circle(x - r * 0.28, y - r * 0.3, r * 0.22).fill({ color: 0xffffff, alpha: 0.12 });
    }
  }
}

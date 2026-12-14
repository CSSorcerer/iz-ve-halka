/** Arazi çizimi (S27; Y2 yeni malzeme): göletler ve sütunların zemin izi (sütun gövdesi dik katta, `decorArt`). Sim'i yalnız okur. */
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
    if (po) { // Y2: göletler yeni malzemeyle: lav = kabuklu kenar + kızgın içi + parlak damar; buz = parlak levha, üst kenar ışığı
      const m = t.poolsInRect(x0, y0, x1, y1, this.pool), b = this.pool, lava = po.kind === 'lava';
      for (let i = 0; i < m; i++) {
        const [ox, oy, or, lx, ly, lr] = b.subarray(i * 6, i * 6 + 6);
        const blob = (dr: number, color: number, alpha: number, k = 1) => g.circle(ox, oy, or * k + dr).circle(lx, ly, lr * k + dr).fill({ color, alpha });
        if (lava) {
          blob(10, 0x000000, 0.35);          // yanık toprak halesi
          blob(4, 0x2a1210, 1);               // soğumuş kabuk kenarı
          blob(0, 0x8a2410, 1);               // koyu erimiş
          blob(0, 0xd2481a, 0.9, 0.8);        // kızgın
          blob(0, 0xff8a3a, 0.75, 0.55);      // en sıcak iç
          g.circle(ox + or * 0.15, oy - or * 0.3, or * 0.2).fill({ color: 0xffd27a, alpha: 0.55 }); // parlama
          for (let q = 0; q < 3; q++) { // kabuk adacıkları
            const a = q * 2.1 + ox * 0.01, rr = or * (0.35 + 0.15 * q);
            g.circle(ox + Math.cos(a) * rr, oy + Math.sin(a) * rr, or * 0.08).fill({ color: 0x3a1410, alpha: 0.8 });
          }
        } else {
          blob(6, 0x000000, 0.25);            // kenar gölgesi
          blob(3, 0x6fb8d8, 0.22);            // kar/buz kenarı
          blob(0, po.color, 0.13);            // levha
          blob(0, 0xffffff, 0.06, 0.75);
          g.circle(ox, oy - or * 0.08, or * 0.97).stroke({ width: 3, color: 0xffffff, alpha: 0.16 }); // üst kenar ışığı
          g.moveTo(ox - or * 0.5, oy - or * 0.2).lineTo(ox, oy + or * 0.1).lineTo(ox + or * 0.4, oy - or * 0.3)
            .moveTo(ox, oy + or * 0.1).lineTo(ox + or * 0.1, oy + or * 0.55).stroke({ width: 2, color: 0xffffff, alpha: 0.22 }); // çatlak
          g.ellipse(ox - or * 0.3, oy - or * 0.35, or * 0.3, or * 0.08).fill({ color: 0xffffff, alpha: 0.14 }); // yansıma
        }
      }
    }
    if (!p) return;
    // Y2: sütunun kendisi dik katta (decorArt + view, y-sıralı); burada yalnız zemine oturduğu iz
    const n = t.pillarsInRect(x0 - p.rMax, y0 - p.rMax, x1 + p.rMax, y1 + p.rMax, this.xs, this.ys, this.rs);
    for (let i = 0; i < n; i++) g.circle(this.xs[i], this.ys[i], this.rs[i] + 8).fill({ color: 0x000000, alpha: 0.3 });
  }
}

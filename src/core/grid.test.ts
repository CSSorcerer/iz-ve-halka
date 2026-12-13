import { describe, it, expect } from 'vitest';
import { SpatialGrid } from './grid';
import { Rng } from './rng';

function scatter(n: number, spread: number, seed = 1) {
  const r = new Rng(seed), xs = new Float32Array(n), ys = new Float32Array(n);
  for (let i = 0; i < n; i++) { xs[i] = r.range(-spread, spread); ys[i] = r.range(-spread, spread); }
  return { xs, ys };
}

describe('grid', () => {
  it('query kaba kuvvetle aynı sonucu verir (negatif koordinat ve uzak noktalar dahil)', () => {
    const n = 600, { xs, ys } = scatter(n, 3000);
    const g = new SpatialGrid(48, n, 8); // küçük tablo: hash çakışması zorlanır
    g.build(xs, ys, n);
    const out = new Int32Array(n), r = new Rng(9);
    for (let t = 0; t < 200; t++) {
      const x = r.range(-3000, 3000), y = r.range(-3000, 3000), rad = r.range(5, 400);
      const k = g.query(x, y, rad, out);
      const got = Array.from(out.slice(0, k)).sort((a, b) => a - b);
      const want: number[] = [];
      for (let i = 0; i < n; i++) if ((xs[i] - x) ** 2 + (ys[i] - y) ** 2 <= rad * rad) want.push(i);
      expect(got).toEqual(want);
    }
  });
  it('nearest kaba kuvvetle aynı', () => {
    const n = 400, { xs, ys } = scatter(n, 1500, 4);
    const g = new SpatialGrid(48, n, 6);
    g.build(xs, ys, n);
    const r = new Rng(2);
    for (let t = 0; t < 300; t++) {
      const x = r.range(-1600, 1600), y = r.range(-1600, 1600), maxR = r.range(10, 600);
      const got = g.nearest(x, y, maxR);
      let best = -1, bd = maxR * maxR;
      for (let i = 0; i < n; i++) { const d = (xs[i] - x) ** 2 + (ys[i] - y) ** 2; if (d <= bd) { bd = d; best = i; } }
      if (best < 0) expect(got).toBe(-1);
      else expect((xs[got] - x) ** 2 + (ys[got] - y) ** 2).toBeCloseTo(bd, 3);
    }
  });
  it('nearest skip ile kendini hariç tutar', () => {
    const xs = [0, 10], ys = [0, 0];
    const g = new SpatialGrid(48, 2);
    g.build(xs, ys, 2);
    expect(g.nearest(0, 0, 100, 0)).toBe(1);
  });
  it('out dolunca taşmaz', () => {
    const xs = new Float32Array(50), ys = new Float32Array(50);
    const g = new SpatialGrid(48, 50);
    g.build(xs, ys, 50);
    const out = new Int32Array(8);
    expect(g.query(0, 0, 10, out)).toBe(8);
  });
});

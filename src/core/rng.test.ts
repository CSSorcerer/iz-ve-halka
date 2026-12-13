import { describe, it, expect } from 'vitest';
import { Rng, hashString } from './rng';

describe('rng', () => {
  it('aynı tohum aynı dizi', () => {
    const a = new Rng(42), b = new Rng(42);
    for (let i = 0; i < 1000; i++) expect(a.u32()).toBe(b.u32());
  });
  it('farklı tohum farklı dizi', () => {
    const a = new Rng(1), b = new Rng(2);
    let same = 0;
    for (let i = 0; i < 100; i++) if (a.u32() === b.u32()) same++;
    expect(same).toBeLessThan(3);
  });
  it('metin tohum', () => {
    expect(new Rng('2026-12-13').next()).toBe(new Rng(hashString('2026-12-13')).next());
  });
  it('next [0,1), int sınırlar dahil, ortalama makul', () => {
    const r = new Rng(7);
    let sum = 0, min = 9, max = -1;
    const hits = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 60000; i++) {
      const v = r.next(); sum += v;
      expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1);
      const k = r.int(0, 5); hits[k]++; min = Math.min(min, k); max = Math.max(max, k);
    }
    expect(sum / 60000).toBeCloseTo(0.5, 1);
    expect(min).toBe(0); expect(max).toBe(5);
    for (const h of hits) expect(h).toBeGreaterThan(9000);
  });
  it('durum kaydet / geri yükle', () => {
    const r = new Rng(99);
    r.next();
    const s = r.getState();
    const seq = [r.u32(), r.u32(), r.u32()];
    r.setState(s);
    expect([r.u32(), r.u32(), r.u32()]).toEqual(seq);
  });
  it('fork deterministik ve ayrı', () => {
    const a = new Rng(5).fork('fx'), b = new Rng(5).fork('fx'), c = new Rng(5).fork('loot');
    const x = a.u32();
    expect(b.u32()).toBe(x);
    expect(c.u32()).not.toBe(x);
  });
  it('weighted sıfır ağırlığı seçmez', () => {
    const r = new Rng(3);
    for (let i = 0; i < 1000; i++) expect(r.weighted([1, 0, 2])).not.toBe(1);
  });
});

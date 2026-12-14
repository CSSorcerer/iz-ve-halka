import { describe, it, expect } from 'vitest';
import { Perf, FRAME_RING } from './perf';

describe('S44 kare ölçümü', () => {
  it('bölüm süreleri işaretler arasından ölçülür, sıralı özet verir', () => {
    let t = 0;
    const p = new Perf(() => t);
    p.begin(); t += 2; p.lap('a'); t += 5; p.lap('b'); p.record('sim', 1);
    expect(p.names).toEqual(['a', 'b', 'sim']);
    expect(p.ms).toEqual([2, 5, 1]);
    expect(p.top(2)).toBe('b 5.00 · a 2.00');
    for (let k = 0; k < 200; k++) { p.begin(); t += 1; p.lap('a'); t += 1; p.lap('b'); }
    expect(p.ms[0]).toBeCloseTo(1, 2); // üstel ortalama yeni değere yaklaşır
  });
  it('kare istatistiği: ortalama, %95 ve takılma; halka taşınca eskiler düşer', () => {
    let t = 0;
    const p = new Perf(() => t);
    expect(p.frameStats().avg).toBe(0);
    for (let k = 0; k < 100; k++) { t += 16; p.begin(); }
    t += 100; p.begin();
    const s = p.frameStats();
    expect(s.hitches).toBe(1);
    expect(s.p95).toBe(16);
    expect(s.avg).toBeGreaterThan(16);
    for (let k = 0; k < FRAME_RING; k++) { t += 16; p.begin(); }
    expect(p.frameStats().hitches).toBe(0);
  });
});

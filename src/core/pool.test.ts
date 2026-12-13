import { describe, it, expect } from 'vitest';
import { Pool, NO_HANDLE } from './pool';

const S = { x: 'f32', hp: 'i32' } as const;

describe('pool', () => {
  it('spawn sütunları sıfırlar, kapasite dolunca -1', () => {
    const p = new Pool('t', 3, S);
    for (let k = 0; k < 3; k++) { const i = p.spawn(); p.c.x[i] = 5; }
    expect(p.spawn()).toBe(-1);
    expect(p.rejected).toBe(1);
    p.kill(0); p.flush();
    const i = p.spawn();
    expect(p.c.x[i]).toBe(0);
  });
  it('kill ertelenir, flush swap-remove ile sıkıştırır', () => {
    const p = new Pool('t', 8, S);
    for (let k = 0; k < 5; k++) p.c.hp[p.spawn()] = k;
    p.kill(1); p.kill(3); p.kill(1); // çift kill zararsız
    expect(p.count).toBe(5);
    expect(p.flush()).toBe(2);
    expect(p.count).toBe(3);
    const hp = Array.from(p.c.hp.slice(0, 3)).sort();
    expect(hp).toEqual([0, 2, 4]);
  });
  it('handle silinene kadar geçerli, sonra geçersiz; taşınan varlığı izler', () => {
    const p = new Pool('t', 8, S);
    const a = p.spawn(), b = p.spawn(), c = p.spawn();
    p.c.hp[c] = 77;
    const ha = p.handle[a], hc = p.handle[c];
    expect(ha).not.toBe(NO_HANDLE);
    p.kill(a); p.flush(); // c, a'nın yerine taşınır
    expect(p.isAlive(ha)).toBe(false);
    expect(p.c.hp[p.indexOf(hc)]).toBe(77);
    // Yuva yeniden kullanılınca eski handle canlanmaz
    p.spawn();
    expect(p.indexOf(ha)).toBe(-1);
    expect(b).toBe(1);
  });
  it('NO_HANDLE asla canlı değil', () => {
    const p = new Pool('t', 2, S);
    p.spawn();
    expect(p.isAlive(NO_HANDLE)).toBe(false);
  });
  it('rastgele işlem dizisinde tutarlı (referans modele karşı)', () => {
    const p = new Pool('t', 64, S);
    const live = new Map<number, number>(); // handle → değer
    let seed = 1;
    const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    for (let step = 0; step < 5000; step++) {
      if (rnd() < 0.55) {
        const i = p.spawn();
        if (i >= 0) { p.c.hp[i] = step; live.set(p.handle[i], step); }
      } else if (p.count) {
        const i = Math.floor(rnd() * p.count);
        p.kill(i); live.delete(p.handle[i]);
      }
      if (rnd() < 0.3) p.flush();
      if (step % 50 === 0) {
        p.flush();
        expect(p.count).toBe(live.size);
        for (const [h, v] of live) expect(p.c.hp[p.indexOf(h)]).toBe(v);
      }
    }
  });
});

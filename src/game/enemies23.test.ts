import { describe, it, expect } from 'vitest';
import { Sim } from './sim';
import { STEP } from '../core/loop';
import { CONTENT, validateContent, PLANNED_MAP_ENEMIES } from '../content';

const K = (id: string) => CONTENT.enemies.findIndex((e) => e.id === id);
const mk = (o: Partial<ConstructorParameters<typeof Sim>[0]> = {}) => new Sim({ seed: 9, enemies: 0, bulletsPerSec: 0, weapons: [], ...o });
const run = (s: Sim, n: number, ix = 0, iy = 0) => { for (let t = 0; t < n; t++) s.step(STEP, ix, iy); };
const at = (s: Sim, id: string, x: number, y: number) => { s.spawnEnemy(K(id), x, y); return s.p.enemies.handle[s.p.enemies.count - 1]; };
const ix = (s: Sim, h: number) => s.p.enemies.indexOf(h);

describe('S23 harita düşmanları ve elitler', () => {
  it('16 adlı düşman (Parça hariç), her harita 3–4 özel düşman, içerik geçerli', () => {
    expect(validateContent()).toEqual([]);
    expect(CONTENT.enemies.filter((e) => e.id !== 'parca').length).toBe(16);
    const pools = [...CONTENT.maps.map((m) => m.enemies!), ...Object.values(PLANNED_MAP_ENEMIES)];
    expect(pools.length).toBe(4);
    const ids = new Set(CONTENT.enemies.map((e) => e.id));
    for (const p of pools) {
      expect(p.length).toBeGreaterThanOrEqual(3);
      expect(p.length).toBeLessThanOrEqual(4);
      for (const id of p) expect(ids.has(id), id).toBe(true);
    }
    // her imza düşmanı bir havuzda
    for (const id of ['kurt', 'bekci', 'magma', 'kayici']) expect(pools.some((p) => p.includes(id)), id).toBe(true);
  });

  it('Gölge Kurt yandan dolanır (düz çizgiden sapar)', () => {
    const s = mk();
    const h = at(s, 'kurt', 500, 0);
    run(s, 30);
    const c = s.p.enemies.c, i = ix(s, h);
    expect(Math.abs(c.y[i])).toBeGreaterThan(20); // düz gelseydi y ≈ 0
  });

  it('Taş Bekçi uzakta yavaş, yaklaşınca uyanıp hızlanır', () => {
    const s = mk();
    const h = at(s, 'bekci', 600, 0);
    run(s, 60);
    const c = s.p.enemies.c;
    const x1 = c.x[ix(s, h)];
    expect(600 - x1).toBeLessThan(20); // uykuda ~12/sn
    expect(c.awake[ix(s, h)]).toBe(0);
    c.x[ix(s, h)] = c.px[ix(s, h)] = 200;
    run(s, 2);
    expect(c.awake[ix(s, h)]).toBe(1);
    expect(s.ai.woke).toBe(1);
    const x2 = c.x[ix(s, h)];
    run(s, 30);
    expect(x2 - c.x[ix(s, h)]).toBeGreaterThan(50);
  });

  it('Magma Böceği ölünce gecikmeli patlar ve yakındaki oyuncuyu yakar', () => {
    const s = mk({ mortal: true });
    const h = at(s, 'magma', 40, 0);
    s.step(STEP, 0, 0);
    s.iframes = 0;
    const hits = s.hits;
    s.hurt(ix(s, h), 1e4, 0, 0, 0, 1, true);
    expect(s.ai.blastN).toBe(1);
    s.iframes = 0;
    run(s, 20);
    expect(s.ai.blasts).toBe(0); // henüz uyarı
    run(s, 40);
    expect(s.ai.blasts).toBe(1);
    expect(s.hits).toBeGreaterThan(hits);
  });

  it('Buz Kayıcı savrulur: yön değiştirmesi yavaş (koşucu anında döner)', () => {
    const side = (id: string) => {
      const s = mk();
      const h = at(s, id, 0, 300);
      const c = s.p.enemies.c;
      c.vx[ix(s, h)] = 170; // sağa kayarken oyuncu aşağıda
      run(s, 15);
      return c.vx[ix(s, h)];
    };
    expect(side('kayici')).toBeGreaterThan(60);
    expect(Math.abs(side('kosucu'))).toBeLessThan(5);
  });

  it('gerçek elit: büyük, auralı (elite=2), ölünce sandık; sandık açılınca kart seçimi', () => {
    const s = mk();
    const h = at(s, 'tank', 200, 0);
    const c = s.p.enemies.c, i = ix(s, h), r0 = c.r[i], hp0 = c.hp[i];
    s.wave.makeElite(i);
    expect(c.elite[i]).toBe(2);
    expect(c.r[i]).toBeGreaterThan(r0);
    expect(c.hp[i]).toBeCloseTo(hp0 * CONTENT.waves.elite.hpMult, 3);
    s.step(STEP, 0, 0);
    s.hurt(ix(s, h), 1e6, 0, 0, 0, 1, true);
    expect(s.wave.chestN).toBe(1);
    const p0 = s.pendingLevelUps;
    // sandığa yürü
    for (let t = 0; t < 120 && s.wave.chestN; t++) s.step(STEP, 1, 0);
    expect(s.wave.chestN).toBe(0);
    expect(s.wave.chestsOpened).toBe(1);
    expect(s.pendingLevelUps).toBe(p0 + 1);
    expect(s.chestCards).toBe(1);
  });

  it('kartlar açıkken sandık kartı seçilince sayaç düşer', () => {
    const s = mk({ cards: true });
    s.chestCards = 1; s.pendingLevelUps = 1;
    expect(s.openCards()).toBe(true);
    s.pickCard(s.offer![0]);
    expect(s.chestCards).toBe(0);
  });

  it('yılan ve muhafızlı elit formasyonları dalgada çıkar, deterministik', () => {
    const go = () => {
      const s = new Sim({ seed: 21, enemies: 0, waves: true, mortal: true, weapons: [], content: { ...CONTENT, bosses: [] } });
      s.god = true;
      s.wave.t = 340;
      let maxElite = 0;
      for (let t = 0; t < 60 * 70; t++) {
        const a = t * 0.02; s.step(STEP, Math.cos(a), Math.sin(a));
        if (t % 60 === 0) { let n = 0; for (let i = 0; i < s.p.enemies.count; i++) if (s.p.enemies.c.elite[i] === 2) n++; maxElite = Math.max(maxElite, n); }
      }
      return { f: s.wave.formations, te: s.wave.trueElites, maxElite, k: s.kills, h: s.hits };
    };
    const a = go();
    expect(a.te).toBeGreaterThan(0);
    expect(a.maxElite).toBeGreaterThan(0);
    expect(go()).toEqual(a);
  }, 30000);
});

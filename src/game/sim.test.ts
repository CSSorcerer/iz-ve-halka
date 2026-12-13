import { describe, it, expect } from 'vitest';
import { Sim } from './sim';
import { STEP } from '../core/loop';

function run(seed: number, ticks: number, cfg = {}) {
  const s = new Sim({ seed, ...cfg });
  for (let t = 0; t < ticks; t++) {
    const a = t * 0.01; // sabit, senaryolu girdi
    s.step(STEP, Math.cos(a) * 0.8, Math.sin(a * 1.3) * 0.8);
  }
  return s;
}

describe('sim', () => {
  it('deterministik: aynı tohum + girdi = aynı durum', () => {
    expect(run(123, 600).checksum()).toBe(run(123, 600).checksum());
  });
  it('farklı tohum farklı durum', () => {
    expect(run(1, 300).checksum()).not.toBe(run(2, 300).checksum());
  });
  it('düşman hedefine ulaşır, havuz tavanı aşılmaz', () => {
    const s = run(5, 120, { enemies: 400 });
    expect(s.p.enemies.count).toBeGreaterThan(380);
    expect(s.p.bullets.count).toBeLessThanOrEqual(s.p.bullets.cap);
    expect(s.p.particles.count).toBeLessThanOrEqual(s.p.particles.cap);
    expect(s.kills).toBeGreaterThan(0);
  });
  it('düşmanlar oyuncuya yaklaşır ve üst üste yığılmaz', () => {
    const s = new Sim({ seed: 8, enemies: 200, bulletsPerSec: 0 });
    for (let t = 0; t < 900; t++) s.step(STEP, 0, 0);
    const c = s.p.enemies.c, n = s.p.enemies.count;
    let near = 0, overlaps = 0;
    for (let i = 0; i < n; i++) {
      if (Math.hypot(c.x[i], c.y[i]) < 300) near++;
      for (let j = i + 1; j < n; j++) {
        if (Math.hypot(c.x[i] - c.x[j], c.y[i] - c.y[j]) < (c.r[i] + c.r[j]) * 0.4) overlaps++;
      }
    }
    expect(near).toBeGreaterThan(100);
    expect(overlaps).toBeLessThan(n * 0.05);
  });
  it('yük testi: 400 düşman + mermi + partikül, tick süresi', () => {
    const s = new Sim({ seed: 1, enemies: 400, bulletsPerSec: 500, trails: true });
    for (let t = 0; t < 120; t++) s.step(STEP, 0.5, 0); // ısınma
    const N = 600, t0 = performance.now();
    for (let t = 0; t < N; t++) s.step(STEP, Math.cos(t / 60), Math.sin(t / 60));
    const ms = (performance.now() - t0) / N;
    console.log(`[yük] ${ms.toFixed(3)} ms/tick · düşman ${s.p.enemies.count} mermi ${s.p.bullets.count} partikül ${s.p.particles.count} (tepe ${s.p.particles.peak}) öldürme ${s.kills}`);
    expect(s.p.enemies.count).toBeGreaterThan(380);
    expect(ms).toBeLessThan(8); // CI için geniş sınır; masaüstünde ~1 ms beklenir
  });
});

describe('debug kancaları', () => {
  it('debugSpawn düşman ekler, tavanda durur', () => {
    const s = new Sim({ seed: 1, enemies: 0, bulletsPerSec: 0 });
    expect(s.debugSpawn(50)).toBe(50);
    expect(s.p.enemies.count).toBe(50);
    expect(s.debugSpawn(100000)).toBe(s.p.enemies.cap - 50);
  });
  it('debugClearEnemies hepsini siler', () => {
    const s = new Sim({ seed: 1, enemies: 0, bulletsPerSec: 0 });
    s.debugSpawn(30);
    s.debugClearEnemies();
    expect(s.p.enemies.count).toBe(0);
  });
  it('debugLevelUp seviye ve bekleyen sayacı artırır', () => {
    const s = new Sim({ seed: 1, enemies: 0, bulletsPerSec: 0 });
    s.debugLevelUp(); s.debugLevelUp();
    expect(s.level).toBe(3);
    expect(s.pendingLevelUps).toBe(2);
  });
});

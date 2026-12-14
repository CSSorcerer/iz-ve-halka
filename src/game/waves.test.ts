import { describe, it, expect } from 'vitest';
import { Sim } from './sim';
import { STEP } from '../core/loop';
import { CONTENT, validateContent, type Content } from '../content';
import { runBot } from '../bot/bot';

const mk = (cfg = {}) => new Sim({ seed: 11, waves: true, bulletsPerSec: 0, weapons: [], trails: false, ...cfg });
const run = (s: Sim, sec: number) => { for (let t = 0; t < sec * 60; t++) s.step(STEP, 0, 0); };

describe('dalga yöneticisi', () => {
  it('içerik geçerli, 17 düşman tipi var', () => {
    expect(validateContent()).toEqual([]);
    expect(CONTENT.enemies.length).toBe(17);
  });
  it('geçersiz dalga verisi yakalanır', () => {
    const bad: Content = { ...CONTENT, waves: { ...CONTENT.waves, phases: [{ from: 5, target: 1, mix: { yok: 1 } }] } };
    const errs = validateContent(bad).join('|');
    expect(errs).toContain('ilk evre');
    expect(errs).toContain('bilinmeyen düşman');
  });
  it('hedef sayı zamanla artar, tavan aşılmaz', () => {
    const s = mk({ content: { ...CONTENT, bosses: [] } }); // boss savaşı kalabalığı azaltır (S14), burada yalnız dalga
    run(s, 20);
    const early = s.p.enemies.count;
    expect(early).toBeGreaterThan(5);
    expect(early).toBeLessThanOrEqual(Math.round(s.wave.targetNow()) + CONTENT.waves.formations[0].count);
    s.wave.t = 330;
    run(s, 15);
    expect(s.p.enemies.count).toBeGreaterThan(early * 3);
    s.wave.t = 900;
    run(s, 30);
    expect(s.p.enemies.count).toBeLessThanOrEqual(CONTENT.waves.cap);
  });
  it('düşman canı dakikayla artar', () => {
    const s = mk();
    expect(s.wave.hpMult()).toBe(1);
    s.wave.t = 600;
    expect(s.wave.hpMult()).toBeCloseTo(1 + CONTENT.waves.hpPerMin * 10);
  });
  it('formasyonlar görüş dışında doğar ve türleri doğru', () => {
    const s = mk();
    // sadece formasyon: tek tek çağrıyı kapat
    const cfg = CONTENT.waves;
    const c2: Content = { ...CONTENT, waves: { ...cfg, spawnPerSec: 0.001, phases: [{ from: 0, target: 0, mix: { surungen: 1 } }], formations: [{ kind: 'ring', enemy: 'suru', count: 20, every: 1000, from: 0 }] } };
    const t = mk({ content: c2 });
    for (let k = 0; k < 600 && t.wave.formations === 0; k++) t.step(STEP, 0, 0);
    expect(t.wave.formations).toBe(1);
    const e = t.p.enemies;
    expect(e.count).toBe(20);
    for (let i = 0; i < e.count; i++) expect(e.c.kind[i]).toBe(3);
    expect(s.wave.formations).toBe(0);
  });
  it('her formasyon türü çalışır', () => {
    for (const kind of ['cluster', 'ring', 'wall', 'pincer'] as const) {
      const cfg = CONTENT.waves;
      const c2: Content = { ...CONTENT, waves: { ...cfg, spawnPerSec: 0.001, phases: [{ from: 0, target: 0, mix: { surungen: 1 } }], formations: [{ kind, enemy: 'tank', count: 12, every: 1000, from: 0 }] } };
      const t = mk({ content: c2 });
      for (let k = 0; k < 600 && t.wave.formations === 0; k++) t.step(STEP, 0, 0);
      expect(t.p.enemies.count).toBe(12);
      const e = t.p.enemies.c;
      for (let i = 0; i < 12; i++) expect(Math.hypot(e.x[i] - t.player.x, e.y[i] - t.player.y)).toBeGreaterThan(650);
    }
  });
  it('elite birleşme: tavana yaklaşınca sayı azalır, can ve tecrübe korunur', () => {
    const cfg = CONTENT.waves;
    const c2: Content = { ...CONTENT, waves: { ...cfg, cap: 60, spawnPerSec: 0.001, phases: [{ from: 0, target: 0, mix: { surungen: 1 } }], formations: [], merge: { ...cfg.merge, at: 0.5, every: 0.1, minDist: 0 } } };
    const s = mk({ content: c2 });
    // sıkı bir küme: 40 sürüngen aynı noktaya yakın
    for (let k = 0; k < 40; k++) s.spawnEnemy(0, 900 + (k % 6) * 5, 900 + Math.floor(k / 6) * 5, 1);
    s.player.x = s.player.px = 0; s.player.y = s.player.py = 0;
    const e = s.p.enemies, c = e.c;
    const xpBefore = Array.from({ length: e.count }, (_, i) => c.xp[i]).reduce((a, b) => a + b, 0);
    s.step(STEP, 0, 0);
    s.step(STEP, 0, 0);
    expect(s.wave.elites).toBeGreaterThan(0);
    expect(e.count).toBeLessThan(40);
    let elites = 0, xpAfter = 0;
    for (let i = 0; i < e.count; i++) {
      xpAfter += c.xp[i];
      if (c.elite[i]) { elites++; expect(c.r[i]).toBeGreaterThan(CONTENT.enemies[0].radius); expect(c.r[i]).toBeLessThanOrEqual(28); expect(c.hp[i]).toBeGreaterThan(CONTENT.enemies[0].hp); }
    }
    expect(elites).toBe(s.wave.elites);
    expect(xpAfter).toBeCloseTo(xpBefore, 3);
  });
  it('dalgalı 10 dk bot: hatasız, deterministik, tavan içinde', () => {
    const a = runBot(120, { waves: true, bulletsPerSec: 0, seed: 5 }), b = runBot(120, { waves: true, bulletsPerSec: 0, seed: 5 });
    expect(a.errors).toEqual([]);
    expect(a.checksum).toBe(b.checksum);
    expect(a.peak.enemies).toBeLessThanOrEqual(CONTENT.waves.cap);
    expect(a.rejected.enemies).toBe(0);
    expect(a.wave!.formations).toBeGreaterThan(2);
  });
});

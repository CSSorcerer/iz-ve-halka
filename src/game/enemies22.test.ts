import { describe, it, expect } from 'vitest';
import { Sim } from './sim';
import { STEP } from '../core/loop';
import { CONTENT, validateContent } from '../content';

const K = (id: string) => CONTENT.enemies.findIndex((e) => e.id === id);
const mk = (o: Partial<ConstructorParameters<typeof Sim>[0]> = {}) => new Sim({ seed: 7, enemies: 0, bulletsPerSec: 0, weapons: [], ...o });
const run = (s: Sim, n: number, ix = 0, iy = 0) => { for (let t = 0; t < n; t++) s.step(STEP, ix, iy); };
const at = (s: Sim, id: string, x: number, y: number) => { s.spawnEnemy(K(id), x, y); return s.p.enemies.handle[s.p.enemies.count - 1]; };
const ix = (s: Sim, h: number) => s.p.enemies.indexOf(h);
function oneRing(s: Sim, R = 95) {
  const w = 260 / R, start = s.rings;
  for (let t = 0; t < 400 && s.rings === start; t++) { const a = w * t * STEP; s.step(STEP, Math.cos(a), Math.sin(a)); }
}

describe('S22 düşmanlar', () => {
  it('S22 türleri, içerik geçerli, her yeni türün açıklaması var ve dalgalarda çıkıyor', () => {
    expect(validateContent()).toEqual([]);
    const S22 = ['silgi', 'okcu', 'buyucu', 'bolunen', 'kalkanli', 'sicrayan', 'sifaci', 'totem'];
    const ai = CONTENT.enemies.filter((e) => S22.includes(e.id));
    expect(ai.length).toBe(8);
    for (const e of ai) {
      expect(e.desc, e.id).toBeTruthy();
      expect(CONTENT.waves.phases.some((p) => e.id in p.mix), e.id).toBe(true);
    }
  });

  it('Okçu mesafe korur ve ok atar; ok oyuncuya hasar verir', () => {
    const s = mk({ mortal: true });
    const h = at(s, 'okcu', 400, 0);
    run(s, 60 * 6);
    const i = ix(s, h), c = s.p.enemies.c;
    const d = Math.hypot(c.x[i] - s.player.x, c.y[i] - s.player.y);
    expect(d).toBeGreaterThan(200);
    expect(d).toBeLessThan(340);
    expect(s.ai.shotsFired).toBeGreaterThan(0);
    expect(s.hits).toBeGreaterThan(0);
    expect(s.hp).toBeLessThan(s.hpMax);
  });

  it('Büyücü küresi oyuncuya yönelir (hareket eden oyuncuyu da vurur)', () => {
    const s = mk({ mortal: true });
    at(s, 'buyucu', 340, 0);
    run(s, 60 * 3);
    // yan tarafa kaç: yönelen küre yine de yetişir
    const h0 = s.hits;
    for (let t = 0; t < 60 * 6; t++) s.step(STEP, 0, t % 240 < 120 ? 0.35 : -0.35);
    expect(s.hits).toBeGreaterThan(h0);
  });

  it('halka içinde kalan düşman mermileri silinir', () => {
    const s = mk();
    s.step(STEP, 0, 0);
    const sh = s.p.shots, c = sh.c;
    for (let k = 0; k < 5; k++) { const j = sh.spawn(); c.x[j] = c.px[j] = 50 + k * 3; c.y[j] = c.py[j] = 90; c.vx[j] = c.vy[j] = 0; c.r[j] = 5; c.life[j] = 99; c.dmg[j] = 1; c.kind[j] = K('okcu'); }
    expect(sh.count).toBe(5);
    oneRing(s);
    expect(s.rings).toBe(1);
    expect(sh.count).toBe(0);
  });

  it('Silgi izi siler', () => {
    const s = mk();
    run(s, 60, 1, 0); // düz iz bırak
    const tr = s.trail, before = tr.end - tr.start;
    expect(before).toBeGreaterThan(5);
    at(s, 'silgi', 20, 60);
    run(s, 60 * 2, 0, 0);
    expect(s.ai.erased).toBeGreaterThan(0);
  });

  it('Kalkan Taşıyıcı ilk halka vuruşunu emer, kalkan süreyle geri gelir', () => {
    const s = mk();
    const h = at(s, 'kalkanli', 0, 95);
    const c = s.p.enemies.c;
    c.speed[ix(s, h)] = 0;
    expect(c.shield[ix(s, h)]).toBe(1);
    const hp0 = c.hp[ix(s, h)];
    oneRing(s);
    expect(s.ai.blocked).toBe(1);
    expect(c.shield[ix(s, h)]).toBe(0);
    expect(c.hp[ix(s, h)]).toBe(hp0);
    run(s, 60 * 7);
    expect(c.shield[ix(s, h)]).toBe(1);
  });

  it('Bölünen ölünce 3 parçaya ayrılır', () => {
    const s = mk();
    const h = at(s, 'bolunen', 200, 0);
    s.step(STEP, 0, 0);
    const n0 = s.p.enemies.count;
    s.hurt(ix(s, h), 1e4, 0, 0, 0, 1, true);
    s.step(STEP, 0, 0);
    expect(s.ai.splits).toBe(1);
    expect(s.p.enemies.count).toBe(n0 - 1 + 3);
    let parts = 0;
    for (let i = 0; i < s.p.enemies.count; i++) if (s.p.enemies.c.kind[i] === K('parca')) parts++;
    expect(parts).toBe(3);
  });

  it('Sıçrayan aralıklarla hızla yaklaşır', () => {
    const s = mk();
    const h = at(s, 'sicrayan', 600, 0);
    let maxV = 0;
    for (let t = 0; t < 60 * 5; t++) {
      s.step(STEP, 0, 0);
      const i = ix(s, h), c = s.p.enemies.c;
      if (i >= 0) maxV = Math.max(maxV, Math.hypot(c.vx[i], c.vy[i]));
    }
    expect(maxV).toBeGreaterThan(400);
  });

  it('Şifacı iyileştirir, Totem hızlandırır', () => {
    const s = mk();
    const a = at(s, 'tank', 300, 0), hl = at(s, 'sifaci', 320, 40);
    const c = s.p.enemies.c;
    c.hp[ix(s, a)] = 2;
    run(s, 60);
    expect(c.hp[ix(s, a)]).toBeGreaterThan(2);
    expect(s.ai.healedEnemies).toBeGreaterThan(0);
    expect(ix(s, hl)).toBeGreaterThanOrEqual(0);
    const t = mk();
    const r = at(t, 'surungen', 300, 0);
    at(t, 'totem', 310, 10);
    t.step(STEP, 0, 0);
    expect(t.p.enemies.c.haste[ix(t, r)]).toBe(40);
  });

  it('deterministik: yeni düşmanlarla dalgalı run aynı tohumda aynı', () => {
    const go = () => {
      const s = new Sim({ seed: 11, enemies: 0, waves: true, mortal: true });
      s.god = true;
      s.wave.t = 100;
      for (let t = 0; t < 60 * 40; t++) { const a = t * 0.03; s.step(STEP, Math.cos(a), Math.sin(a)); }
      let sum = s.kills * 7 + s.hits + s.ai.shotsFired * 3 + s.ai.erased + s.p.shots.count;
      for (let i = 0; i < s.p.enemies.count; i++) sum += s.p.enemies.c.x[i] * 0.001 + s.p.enemies.c.kind[i];
      return sum;
    };
    expect(go()).toBe(go());
  });
});

describe('S51 Mühürlü İz', () => {
  const erasedWith = (lv: number) => {
    const s = mk();
    if (lv) { s.upLv.set('muhurluiz', lv); s.recomputeMods(); }
    run(s, 60, 1, 0);
    const before = s.trail.end - s.trail.start;
    const n = s.trail.eraseUpTo(s.trail.end - 1);
    return { before, n, left: s.trail.end - s.trail.start };
  };
  it('kart silinen izin bir kısmını korur, üst sınır var, kartsız tam siler', () => {
    const a = erasedWith(0), b = erasedWith(1), c = erasedWith(3);
    expect(a.left).toBe(0);
    expect(b.left).toBeGreaterThan(0);
    expect(c.left).toBeGreaterThan(b.left);
    expect(c.n).toBeGreaterThanOrEqual(Math.floor(c.before * 0.4) - 1);
  });
  it('Silgi yine de izi siler ve kartın açıklaması var', () => {
    const s = mk();
    s.upLv.set('muhurluiz', 3); s.recomputeMods();
    run(s, 60, 1, 0);
    at(s, 'silgi', 20, 60);
    run(s, 120, 0, 0);
    expect(s.ai.erased).toBeGreaterThan(0);
    expect(CONTENT.abilities.find((x) => x.id === 'muhurluiz')?.desc).toBeTruthy();
  });
});

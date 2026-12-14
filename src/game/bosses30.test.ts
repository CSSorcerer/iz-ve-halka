import { describe, it, expect } from 'vitest';
import { Sim } from './sim';
import { STEP } from '../core/loop';
import { CONTENT, validateContent, type Content } from '../content';

const bossK = (id: string) => CONTENT.bosses.findIndex((b) => b.id === id);
const mk = (cfg = {}) => new Sim({ seed: 30, waves: false, enemies: 0, bulletsPerSec: 0, weapons: [], map: 'lav-ovasi', ...cfg });
type Hurt = { hurt: (j: number, b: number, t: number, src: number, a: number, b2: number, d: boolean) => number };

/** Boss'un çevresinde `R` yarıçaplı daire (ölümsüz oyuncu); ölünce ya da `sec` dolunca biter. Süreyi döndürür. */
function duel(s: Sim, sec: number, R: number): number {
  for (let t = 0; t < sec * 60; t++) {
    const i = s.boss.index;
    if (i < 0) return t / 60;
    const c = s.p.enemies.c, pl = s.player, dx = pl.x - c.x[i], dy = pl.y - c.y[i], d = Math.hypot(dx, dy) || 1, k = (R - d) / 30;
    const ix = -dy / d + (dx / d) * k, iy = dx / d + (dy / d) * k, m = Math.hypot(ix, iy) || 1;
    s.step(STEP, ix / m, iy / m);
  }
  return Infinity;
}

describe('S30 bosslar: içerik ve takvim', () => {
  it('her haritada bir ara (dk 5) ve bir final (dk 9) boss; her boss bir haritada', () => {
    expect(validateContent()).toEqual([]);
    const used = new Set<string>();
    for (const m of CONTENT.maps) {
      const plan = mk({ map: m.id }).boss.plan.map((k) => CONTENT.bosses[k]);
      expect(plan.length).toBe(2);
      expect(plan[0].at).toBe(300); expect(plan[0].final).toBe(false);
      expect(plan[1].at).toBe(540); expect(plan[1].final).toBe(true);
      plan.forEach((b) => used.add(b.id));
    }
    expect([...used].sort()).toEqual(CONTENT.bosses.map((b) => b.id).sort());
    expect(mk().boss.plan.map((k) => CONTENT.bosses[k].id)).toEqual(['magma_ana', 'sonsuz_yilan']);
    for (const b of CONTENT.bosses) expect(b.phases.length).toBeGreaterThanOrEqual(2);
  });
  it('geçersiz sersemleme/gövde/dönüş yakalanır', () => {
    const y = CONTENT.bosses[bossK('sonsuz_yilan')];
    const bad: Content = { ...CONTENT, bosses: CONTENT.bosses.map((b) => (b === y ? { ...y, stun: { dur: 0, mult: 1, guard: 1 }, turn: -1, body: { n: 99, gap: 20, r: 10, dmg: 5 } } : b)) };
    const e = validateContent(bad).join('|');
    expect(e).toContain('sersemleme');
    expect(e).toContain('dönüş');
    expect(e).toContain('gövde');
  });
});

describe('Sonsuz Yılan', () => {
  it('sersem değilken hasar azalır; halka sersemletir, sersemken hasar artar', () => {
    const s = mk(), k = bossK('sonsuz_yilan'), y = CONTENT.bosses[k];
    s.boss.spawn(k);
    const i = s.boss.index, c = s.p.enemies.c, h = s as unknown as Hurt;
    const hp0 = c.hp[i];
    h.hurt(i, 100, 0, 0, 0, 1, false); // silah (kaynak 0)
    expect(hp0 - c.hp[i]).toBeCloseTo(100 * y.otherMult * y.stun!.guard, 3);
    expect(s.boss.stunT).toBe(0);
    const hp1 = c.hp[i];
    h.hurt(i, 10, 0, s.ringSrc, 0, 1, false); // halka: önce korunur, sonra sersemler
    expect(hp1 - c.hp[i]).toBeCloseTo(10 * y.ringMult * y.stun!.guard, 3);
    expect(s.boss.stunT).toBe(y.stun!.dur);
    expect(s.boss.stuns).toBe(1);
    expect(s.boss.alertText).toBe('SERSEMLEDİ');
    const hp2 = c.hp[i];
    h.hurt(i, 100, 0, 0, 0, 1, false);
    expect(hp2 - c.hp[i]).toBeCloseTo(100 * y.otherMult * y.stun!.mult, 3);
    h.hurt(i, 10, 0, s.ringSrc, 0, 1, false); // sersemken halka süreyi yenilemez
    expect(s.boss.stuns).toBe(1);
  });
  it('sersemken durur, saldırmaz, bekleyen bölgeler iptal; süre bitince döner', () => {
    const s = mk(), k = bossK('sonsuz_yilan'), y = CONTENT.bosses[k];
    s.boss.spawn(k);
    const i = s.boss.index, c = s.p.enemies.c;
    c.x[i] = s.player.x + 300; c.y[i] = s.player.y;
    for (let t = 0; t < 60 * 3.2 && !s.boss.casting; t++) s.step(STEP, 0, 0); // ilk saldırı hazırlığı
    expect(s.boss.zones.some((z) => z.kind && !z.fired)).toBe(true);
    (s as unknown as Hurt).hurt(s.boss.index, 1, 0, s.ringSrc, 0, 1, false);
    expect(s.boss.zones.every((z) => !z.kind || z.fired)).toBe(true);
    const j = s.boss.index, x0 = c.x[j], y0 = c.y[j];
    for (let t = 0; t < 60; t++) s.step(STEP, 0, 0);
    expect(Math.hypot(c.x[s.boss.index] - x0, c.y[s.boss.index] - y0)).toBeLessThan(2);
    expect(s.boss.casting).toBe(false);
    for (let t = 0; t < 60 * y.stun!.dur; t++) s.step(STEP, 0, 0);
    expect(s.boss.stunT).toBe(0);
    for (let t = 0; t < 30; t++) s.step(STEP, 1, 0); // oyuncu uzaklaşır: baş yine kovalar
    expect(Math.hypot(c.x[s.boss.index] - x0, c.y[s.boss.index] - y0)).toBeGreaterThan(10);
  });
  it('baş dönüşü sınırlı: tick başına en çok dönüş × evre hızı × dt', () => {
    const s = mk(), k = bossK('sonsuz_yilan'), y = CONTENT.bosses[k];
    s.boss.spawn(k);
    const i = s.boss.index, c = s.p.enemies.c;
    for (let t = 0; t < 60 * 2.5; t++) { // oyuncu başın arkasına zıplar: baş yavaşça döner
      const h0 = s.boss.heading;
      if (t % 30 === 0) { s.player.x = c.x[s.boss.index] - Math.cos(h0) * 200; s.player.y = c.y[s.boss.index] - Math.sin(h0) * 200; }
      s.step(STEP, 0, 0);
      let da = s.boss.heading - h0;
      da -= Math.round(da / (Math.PI * 2)) * Math.PI * 2;
      expect(Math.abs(da)).toBeLessThanOrEqual(y.turn! * STEP + 1e-6);
    }
    expect(i).toBeGreaterThanOrEqual(0);
  });
  it('gövde başın yolunu izler; değen oyuncu vurulur, sersemken zararsız', () => {
    const s = mk({ mortal: true }), k = bossK('sonsuz_yilan'), y = CONTENT.bosses[k];
    s.boss.spawn(k);
    expect(s.boss.bodyN).toBe(y.body!.n);
    for (let t = 0; t < 60; t++) s.step(STEP, 0, 0);
    const bd = s.boss, c = s.p.enemies.c, i = bd.index;
    expect(Math.hypot(bd.bodyX[0] - c.x[i], bd.bodyY[0] - c.y[i])).toBeCloseTo(y.body!.gap, -1);
    for (let m = 1; m < bd.bodyN; m++) expect(Math.hypot(bd.bodyX[m] - bd.bodyX[m - 1], bd.bodyY[m] - bd.bodyY[m - 1])).toBeLessThanOrEqual(y.body!.gap + 0.5);
    // Oyuncuyu bir gövde parçasının üstüne koy
    const hits0 = s.hits;
    s.iframes = 0;
    s.player.x = bd.bodyX[8]; s.player.y = bd.bodyY[8];
    s.step(STEP, 0, 0);
    expect(s.hits).toBeGreaterThan(hits0);
    expect(bd.bodyHits).toBe(1);
    // Sersem: aynı temas zarar vermez
    (s as unknown as Hurt).hurt(bd.index, 1, 0, s.ringSrc, 0, 1, false);
    s.iframes = 0;
    const hits1 = s.hits;
    s.player.x = bd.bodyX[8]; s.player.y = bd.bodyY[8];
    s.step(STEP, 0, 0);
    expect(s.hits).toBe(hits1);
  });
  it('yenilebilir: başı dar halkaya alan ölümsüz oyuncu 2 dk içinde yener; silahla tek başına yenemez', () => {
    const s = mk({ seed: 3, weapons: undefined });
    s.boss.spawn(bossK('sonsuz_yilan'));
    const T = duel(s, 150, 66);
    expect(T).toBeLessThan(150);
    expect(s.boss.finalKilled).toBe(true);
    expect(s.boss.stuns).toBeGreaterThan(0);
    // Halkasız: oyuncu uzakta kaçar, yalnız silah
    const s2 = mk({ seed: 3, weapons: undefined });
    s2.boss.spawn(bossK('sonsuz_yilan'));
    const hp0 = s2.p.enemies.c.hp[s2.boss.index];
    for (let t = 0; t < 60 * 30; t++) s2.step(STEP, 1, 0);
    expect(s2.boss.stuns).toBe(0);
    expect(s2.p.enemies.c.hp[s2.boss.index]).toBeGreaterThan(hp0 * 0.9);
  }, 30000);
  it('determinizm: aynı tohum, aynı Yılan savaşı', () => {
    const f = () => { const s = mk({ seed: 8 }); s.boss.spawn(bossK('sonsuz_yilan')); duel(s, 30, 70); return s.checksum(); };
    expect(f()).toBe(f());
  });
});

describe('ara bosslar', () => {
  for (const [id, map] of [['tas_muhafiz', 'sutunlar-tapinagi'], ['magma_ana', 'lav-ovasi'], ['kiragi_devi', 'buz-golu']] as const) {
    it(`${id} yenilebilir (ölümsüz halka düellosu 90 sn içinde)`, () => {
      const s = mk({ map, seed: 4, weapons: undefined });
      s.boss.spawn(bossK(id));
      const T = duel(s, 90, Math.min(100, CONTENT.bosses[bossK(id)].radius + 38));
      expect(T).toBeLessThan(90);
      expect(s.boss.killed).toBe(1);
      expect(s.boss.finalKilled).toBe(false);
    }, 30000);
  }
});

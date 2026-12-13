import { describe, it, expect } from 'vitest';
import { Trail, CloseKind, polyArea, pointInPoly, segCross, type TrailParams } from './trail';
import { Sim } from './sim';
import { STEP } from '../core/loop';
import { RING } from '../content/ring';

const PRM: TrailParams = {
  life: RING.trailLife, pointStep: RING.pointStep, minArea: RING.minArea, assistR: RING.assistR,
  assistMinCompact: RING.assistMinCompact, minLoopPoints: RING.minLoopPoints, hintR: RING.hintR,
};
const SPEED = 260 / 60; // birim/tick

/** Bir yolu tick tick izden geçirir; ilk halkada durur. */
function drive(tr: Trail, path: (t: number) => [number, number], ticks: number) {
  for (let t = 0; t < ticks; t++) {
    const [x, y] = path(t);
    if (tr.update(x, y, t * STEP)) return t;
  }
  return -1;
}
/** Yarıçapı r(t) olan, (0, r0) merkezli, sabit hızla dönen yol. */
const circle = (r: number) => (t: number): [number, number] => {
  const a = (t * SPEED) / r;
  return [r * Math.sin(a), r * (1 - Math.cos(a))];
};

describe('geometri', () => {
  it('alan, nokta-poligon, segment kesişimi', () => {
    const xs = [0, 10, 10, 0], ys = [0, 0, 10, 10];
    expect(Math.abs(polyArea(xs, ys, 4))).toBe(100);
    expect(pointInPoly(5, 5, xs, ys, 4)).toBe(true);
    expect(pointInPoly(15, 5, xs, ys, 4)).toBe(false);
    expect(pointInPoly(-1, -1, xs, ys, 4)).toBe(false);
    const o = { x: 0, y: 0 };
    expect(segCross(0, 0, 10, 10, 0, 10, 10, 0, o)).toBe(true);
    expect(o).toEqual({ x: 5, y: 5 });
    expect(segCross(0, 0, 10, 0, 0, 1, 10, 1, o)).toBe(false); // paralel
    expect(segCross(0, 0, 1, 1, 5, 0, 6, -1, o)).toBe(false);
  });
  it('içbükey (U) poligonda boşluk dışarıda sayılır', () => {
    const xs = [0, 30, 30, 20, 20, 10, 10, 0], ys = [0, 0, 30, 30, 10, 10, 30, 30];
    expect(pointInPoly(15, 20, xs, ys, 8)).toBe(false);
    expect(pointInPoly(5, 20, xs, ys, 8)).toBe(true);
  });
});

describe('iz ve halka tespiti', () => {
  it('tam çember kesişimle halka olur, alan ~πr²', () => {
    const tr = new Trail({ ...PRM, assistR: 0 });
    const t = drive(tr, circle(90), 400);
    expect(t).toBeGreaterThan(0);
    expect(tr.closeKind).toBe(CloseKind.Cross);
    expect(tr.polyArea).toBeGreaterThan(Math.PI * 90 * 90 * 0.9);
    expect(tr.polyArea).toBeLessThan(Math.PI * 90 * 90 * 1.05);
    expect(tr.length).toBe(1); // iz sıfırlandı
  });
  it('kapatma yardımı: uç başlangıca 20 birim kala kesişmeden kapanır', () => {
    // İçe doğru sarmal: tur sonunda başlangıçtan ~20 birim içeride, hiç kesişmez
    const path = (t: number): [number, number] => {
      const s = t * SPEED, r = 100 - (20 * s) / (2 * Math.PI * 100);
      const a = s / 100;
      return [r * Math.sin(a), 100 - r * Math.cos(a)];
    };
    const off = new Trail({ ...PRM, assistR: 0 });
    expect(drive(off, path, 160)).toBe(-1);
    const on = new Trail(PRM);
    expect(drive(on, path, 160)).toBeGreaterThan(0);
    expect(on.closeKind).toBe(CloseKind.Assist);
    expect(on.polyArea).toBeGreaterThan(20000);
  });
  it('basit halka modu daha uzaktan kapatır', () => {
    const path = (t: number): [number, number] => {
      const s = t * SPEED, r = 100 - (45 * s) / (2 * Math.PI * 100);
      const a = s / 100;
      return [r * Math.sin(a), 100 - r * Math.cos(a)];
    };
    expect(drive(new Trail(PRM), path, 160)).toBe(-1);
    expect(drive(new Trail({ ...PRM, assistR: RING.assistRSimple }), path, 160)).toBeGreaterThan(0);
  });
  it('düz yürüyüş ve ince U dönüşü halka sayılmaz', () => {
    expect(drive(new Trail(PRM), (t) => [t * SPEED, 0], 600)).toBe(-1);
    // 220 birim git, 24 birim yana kay, geri dön (ince şerit: kompaktlık düşük)
    const u = (t: number): [number, number] => {
      const s = t * SPEED;
      if (s < 220) return [s, 0];
      if (s < 244) return [220, s - 220];
      return [220 - (s - 244), 24];
    };
    expect(drive(new Trail(PRM), u, 110)).toBe(-1);
  });
  it('küçük kıvrım (alan eşiği altı) halka olmaz, izden kesilir ve iz kendini kesmez', () => {
    const tr = new Trail(PRM);
    // r=12 ile küçük bir tur at, sonra düz devam et
    const small = circle(12);
    const per = Math.ceil((2 * Math.PI * 12) / SPEED) + 2;
    const path = (t: number): [number, number] => {
      if (t < per) return small(t);
      const [x, y] = small(per);
      return [x + (t - per) * SPEED, y];
    };
    expect(drive(tr, path, per + 60)).toBe(-1);
    // iz basit: segmentler birbirini kesmemeli
    for (let i = tr.start; i < tr.end - 1; i++) {
      for (let j = i + 2; j < tr.end - 1; j++) {
        expect(segCross(tr.x[i], tr.y[i], tr.x[i + 1], tr.y[i + 1], tr.x[j], tr.y[j], tr.x[j + 1], tr.y[j + 1])).toBe(false);
      }
    }
  });
  it('iz noktaları süre dolunca silinir', () => {
    const tr = new Trail(PRM);
    for (let t = 0; t < 60; t++) tr.update(t * SPEED, 0, t * STEP);
    expect(tr.length).toBeGreaterThan(15);
    tr.expire(60 * STEP + PRM.life + 0.01);
    expect(tr.length).toBe(0);
  });
  it('uzun iz yolunda dizi sıkıştırma tutarlı kalır', () => {
    const tr = new Trail({ ...PRM, life: 1 });
    for (let t = 0; t < 20000; t++) tr.update(t * SPEED, Math.sin(t * 0.01) * 30, t * STEP);
    expect(tr.length).toBeLessThan(40);
    for (let i = tr.start + 1; i < tr.end; i++) expect(tr.t[i]).toBeGreaterThanOrEqual(tr.t[i - 1]);
  });
  it('ipucu: başlangıca yaklaşınca görünür, uzakta görünmez', () => {
    const tr = new Trail({ ...PRM, assistR: 0 });
    const path = circle(90);
    const full = Math.round((2 * Math.PI * 90) / SPEED);
    let t = 0;
    for (; t < full * 0.5; t++) { const [x, y] = path(t); tr.update(x, y, t * STEP); }
    tr.updateHint(...path(t));
    expect(tr.hint).toBe(-1);
    for (; t < full * 0.92; t++) { const [x, y] = path(t); tr.update(x, y, t * STEP); }
    tr.updateHint(...path(t));
    expect(tr.hint).toBeGreaterThanOrEqual(tr.start);
    expect(tr.hint - tr.start).toBeLessThan(6); // en eski noktalardan biri
  });
});

describe('halka simde', () => {
  /** Sabit duran düşman koyar. */
  function put(s: Sim, x: number, y: number, hp: number) {
    const e = s.p.enemies, i = e.spawn();
    e.c.x[i] = e.c.px[i] = x; e.c.y[i] = e.c.py[i] = y;
    e.c.r[i] = 10; e.c.hp[i] = hp; e.c.speed[i] = 0; e.c.kind[i] = 0;
    return e.handle[i];
  }
  /** Oyuncuyu R yarıçaplı çemberde sürer (merkez ~ (0, R)). */
  function circleRun(s: Sim, R: number, ticks: number) {
    const w = 260 / R;
    for (let t = 0; t < ticks; t++) { const a = w * t * STEP; s.step(STEP, Math.cos(a), Math.sin(a)); }
  }

  it('içerideki düşmanlar hasar alır, dışarıdakiler almaz; güç yakalanan sayıyla artar', () => {
    const s = new Sim({ seed: 1, enemies: 0, bulletsPerSec: 0, weapons: [] });
    const R = 95;
    const inside = [put(s, 0, R, 1000), put(s, 30, R + 10, 1000), put(s, -25, R - 20, 1000)];
    const outside = [put(s, 0, -150, 1000), put(s, 400, 400, 1000)];
    circleRun(s, R, 200);
    expect(s.rings).toBeGreaterThanOrEqual(1);
    const ev = s.ringFx[0];
    expect(ev.caught).toBe(3);
    const r = s.cfg.content.ring;
    expect(ev.dmg).toBeCloseTo(r.baseDamage * (1 + r.perEnemyBonus * 3), 4);
    const e = s.p.enemies;
    for (const h of inside) expect(e.c.hp[e.indexOf(h)]).toBeLessThan(1000);
    for (const h of outside) expect(e.c.hp[e.indexOf(h)]).toBe(1000);
  });
  it('halka öldürür ve sayaçlar artar; deterministik', () => {
    const run = () => {
      const s = new Sim({ seed: 9, enemies: 0, bulletsPerSec: 0, weapons: [] });
      for (let k = 0; k < 12; k++) put(s, Math.cos(k) * 40, 95 + Math.sin(k) * 40, 1);
      circleRun(s, 95, 200);
      return s;
    };
    const a = run(), b = run();
    expect(a.kills).toBe(12);
    expect(a.bestRing).toBe(12);
    expect(a.p.enemies.count).toBe(0);
    expect(a.checksum()).toBe(b.checksum());
  });
  it('ringMult halka gücünü çarpar', () => {
    const s = new Sim({ seed: 1, enemies: 0, bulletsPerSec: 0, weapons: [] });
    s.ringMult = 2.5;
    put(s, 0, 95, 1000);
    circleRun(s, 95, 200);
    expect(s.ringFx[0].dmg).toBeCloseTo(s.cfg.content.ring.baseDamage * (1 + s.cfg.content.ring.perEnemyBonus) * 2.5, 4);
  });
});

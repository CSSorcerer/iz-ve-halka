import { describe, it, expect } from 'vitest';
import { Sim } from './sim';
import { STEP } from '../core/loop';
import { CONTENT, validateContent, FUSIONS } from '../content';

function put(s: Sim, x: number, y: number, hp: number) {
  const e = s.p.enemies, i = e.spawn();
  e.c.x[i] = e.c.px[i] = x; e.c.y[i] = e.c.py[i] = y;
  e.c.r[i] = 10; e.c.hp[i] = hp; e.c.speed[i] = 0; e.c.kind[i] = 0;
  return e.handle[i];
}
const idx = (s: Sim, h: number) => s.p.enemies.indexOf(h);
/** Oyuncuyu R yarıçaplı çemberde sürer; bir halka kapanınca durur. */
function oneRing(s: Sim, R = 95) {
  const w = 260 / R, start = s.rings;
  for (let t = 0; t < 400 && s.rings === start; t++) { const a = w * t * STEP; s.step(STEP, Math.cos(a), Math.sin(a)); }
}
const mk = () => new Sim({ seed: 5, enemies: 0, bulletsPerSec: 0, weapons: [] });
const fi = (id: string) => FUSIONS.findIndex((f) => f.id === id);
/** Grid'i kurmak için bir adım at, sonra birleşimi elle tetikle. */
function fire(s: Sim, id: string, base = 50, r = 100) { s.step(STEP, 0, 0); s.fusion.trigger(fi(id), 0, 0, r, base); }

describe('S18 element birleşimleri', () => {
  it('6 birleşim, her element çifti tam bir kez, içerik geçerli', () => {
    expect(validateContent()).toEqual([]);
    expect(FUSIONS.length).toBe(6);
    const els = CONTENT.ring.elements;
    const s = mk();
    for (let a = 0; a < els.length; a++) for (let b = 0; b < els.length; b++) {
      if (a === b) expect(s.fusion.pairOf(a, b)).toBe(-1);
      else expect(s.fusion.pairOf(a, b)).toBe(s.fusion.pairOf(b, a));
    }
    expect(new Set(FUSIONS.map((f) => f.kind)).size).toBe(6);
  });

  it('iki farklı elementli halka üst üste kapanınca birleşim tetiklenir', () => {
    const s = mk();
    s.setRingElement(0); // Ateş
    oneRing(s);
    s.setRingElement(1); // Buz
    oneRing(s);
    expect(s.fusion.count).toBe(1);
    expect(s.fusion.byFusion[fi('buhar')]).toBe(1);
    expect(s.ringFx[0].fused && s.ringFx[1].fused).toBe(true);
  });

  it('aynı element ya da uzak halka birleşmez; bir halka iki kez birleşmez', () => {
    const s = mk();
    s.setRingElement(0); oneRing(s); oneRing(s);
    expect(s.fusion.count).toBe(0);
    const t = mk();
    t.setRingElement(0); oneRing(t);
    for (let k = 0; k < 120; k++) t.step(STEP, 1, 0); // 2 sn sağa yürü (~520 birim)
    t.setRingElement(2); oneRing(t);
    expect(t.fusion.count).toBe(0);
  });

  it('Buhar: sersemletir ve dışarı iter', () => {
    const s = mk();
    const h = put(s, 50, 0, 1e5);
    fire(s, 'buhar');
    const c = s.p.enemies.c, i = idx(s, h);
    expect(c.stunT[i]).toBeGreaterThan(1);
    for (let k = 0; k < 15; k++) s.step(STEP, 0, 0);
    expect(c.x[idx(s, h)]).toBeGreaterThan(80);
  });

  it('Plazma: süreli alan zamanla hasar verir ve yakar, sonra söner', () => {
    const s = mk();
    const h = put(s, 30, 0, 1e5);
    fire(s, 'plazma');
    expect(s.fusion.activeFields).toBe(1);
    const c = s.p.enemies.c;
    for (let k = 0; k < 120; k++) s.step(STEP, 0, 0);
    expect(c.hp[idx(s, h)]).toBeLessThan(1e5 - 40);
    expect(c.burnT[idx(s, h)]).toBeGreaterThan(0);
    for (let k = 0; k < 200; k++) s.step(STEP, 0, 0);
    expect(s.fusion.activeFields).toBe(0);
  });

  it('Kara güneş: içeridekileri merkeze çeker ve yakar', () => {
    const s = mk();
    const h = put(s, 110, 0, 1e5);
    fire(s, 'karagunes');
    for (let k = 0; k < 60; k++) s.step(STEP, 0, 0);
    const c = s.p.enemies.c, i = idx(s, h);
    expect(c.x[i]).toBeLessThan(60);
    expect(c.burnT[i]).toBeGreaterThan(0);
  });

  it('Kristal: dondurur; işaretli düşman ölünce parçalar komşuya hasar verir', () => {
    const s = mk();
    const a = put(s, 0, 0, 1e5), b = put(s, 40, 0, 1e5);
    fire(s, 'kristal', 50);
    const c = s.p.enemies.c;
    expect(c.slowT[idx(s, a)]).toBeGreaterThan(2);
    expect(c.shardT[idx(s, a)]).toBeGreaterThan(0);
    const hb = c.hp[idx(s, b)];
    c.hp[idx(s, a)] = 1; // bir sonraki vuruşta ölsün
    s.fusion.trigger(fi('kristal'), 0, 0, 10, 50); // yalnız a'yı kapsar
    s.step(STEP, 0, 0);
    expect(c.hp[idx(s, b)]).toBeLessThan(hb);
  });

  it('Mutlak sıfır: geniş alanı tamamen dondurur ve zayıflatır', () => {
    const s = mk();
    const h = put(s, 150, 0, 1e5); // r 100 × 1,6 = 160 içinde
    fire(s, 'mutlaksifir');
    const c = s.p.enemies.c, i = idx(s, h);
    expect(c.slow[i]).toBe(1);
    expect(c.slowT[i]).toBeGreaterThan(3);
    expect(c.weakT[i]).toBeGreaterThan(3);
  });

  it('Fırtına gözü: 3 sn boyunca yıldırım çarpar ve sersemletir', () => {
    const s = mk();
    const hs = [put(s, 30, 0, 1e5), put(s, -30, 20, 1e5)];
    fire(s, 'firtinagozu');
    for (let k = 0; k < 90; k++) s.step(STEP, 0, 0);
    expect(s.fusion.strikeCount).toBeGreaterThan(5);
    const c = s.p.enemies.c;
    expect(hs.some((h) => c.hp[idx(s, h)] < 1e5)).toBe(true);
  });

  it('Çift Element: yükseltmeyle tek halka da birleşir; hasar raporunda Birleşim satırı', () => {
    const s = mk();
    s.upLv.set('ciftelement', 5); // seviye başı +0,2 → %100 şans (test)
    s.recomputeMods();
    put(s, 0, 95, 1e5);
    s.setRingElement(1); // Buz → sıradaki Şimşek: Kristal
    oneRing(s);
    expect(s.fusion.count).toBe(1);
    expect(s.fusion.byFusion[fi('kristal')]).toBe(1);
    expect(s.damageReport().some((r) => r.name === 'Birleşim')).toBe(true);
  });

  it('birleşimli run deterministik', () => {
    const run = () => {
      const s = new Sim({ seed: 9, waves: true });
      s.upLv.set('ciftelement', 3); s.recomputeMods();
      for (let t = 0; t < 1800; t++) { const a = t * 0.045; s.step(STEP, Math.cos(a), Math.sin(a)); }
      return [s.checksum(), s.fusion.count];
    };
    const a = run(), b = run();
    expect(a).toEqual(b);
    expect(a[1]).toBeGreaterThan(0);
  });
});

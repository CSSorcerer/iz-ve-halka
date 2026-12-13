import { describe, it, expect } from 'vitest';
import { Sim, FX_LINE } from './sim';
import { STEP } from '../core/loop';
import { CONTENT, validateContent } from '../content';

function put(s: Sim, x: number, y: number, hp: number, kind = 0) {
  const e = s.p.enemies, i = e.spawn();
  e.c.x[i] = e.c.px[i] = x; e.c.y[i] = e.c.py[i] = y;
  e.c.r[i] = 10; e.c.hp[i] = hp; e.c.speed[i] = 0; e.c.kind[i] = kind;
  return e.handle[i];
}
const idx = (s: Sim, h: number) => s.p.enemies.indexOf(h);
/** Oyuncuyu R yarıçaplı çemberde sürer; ilk halka kapanınca durur. */
function oneRing(s: Sim, R = 95) {
  const w = 260 / R, start = s.rings;
  for (let t = 0; t < 400 && s.rings === start; t++) { const a = w * t * STEP; s.step(STEP, Math.cos(a), Math.sin(a)); }
}
function mk(elem: number, extra = {}) {
  const s = new Sim({ seed: 3, enemies: 0, bulletsPerSec: 0, weapons: [], ...extra });
  s.setRingElement(elem);
  return s;
}

describe('halka elementleri', () => {
  it('içerik geçerli ve 4 element var (Ateş, Buz, Şimşek, Boşluk)', () => {
    expect(validateContent()).toEqual([]);
    expect(CONTENT.ring.elements.map((e) => e.id)).toEqual(['ates', 'buz', 'simsek', 'bosluk']);
  });

  it('Ateş: yakar (süreli hasar halka kaynağına yazılır)', () => {
    const s = mk(0);
    const h = put(s, 0, 95, 1000);
    oneRing(s);
    const c = s.p.enemies.c, i = idx(s, h);
    expect(c.burnT[i]).toBeGreaterThan(2);
    const before = c.hp[i];
    for (let t = 0; t < 60; t++) s.step(STEP, 0, 0);
    expect(c.hp[i]).toBeLessThan(before - 3);
    expect(s.ringFx[0].elem).toBe(0);
  });

  it('Buz: neredeyse tam dondurur ve dondurulan düşman yerinden oynamaz', () => {
    const s = mk(1);
    const h = put(s, 0, 95, 1000);
    s.p.enemies.c.speed[idx(s, h)] = 100; // normalde yürürdü
    oneRing(s);
    const c = s.p.enemies.c, i = idx(s, h);
    expect(c.slowT[i]).toBeGreaterThan(1.5);
    expect(c.slow[i]).toBeGreaterThanOrEqual(0.95);
    const x0 = c.x[i], y0 = c.y[i];
    for (let t = 0; t < 30; t++) s.step(STEP, 0, 0);
    expect(Math.hypot(c.x[i] - x0, c.y[i] - y0)).toBeLessThan(6);
  });

  it('Şimşek: sersemletir ve yıldırım çizgisi çizer', () => {
    const s = mk(2);
    const hs = [put(s, 0, 95, 1000), put(s, 20, 105, 1000), put(s, -20, 85, 1000)];
    oneRing(s);
    const c = s.p.enemies.c;
    for (const h of hs) expect(c.stunT[idx(s, h)]).toBeGreaterThan(0.3);
    let lines = 0;
    for (let k = 0; k < s.fxCount; k++) if (s.fxKind[k % 64] === FX_LINE && s.fxColor[k % 64] === CONTENT.ring.elements[2].color) lines++;
    expect(lines).toBe(3);
  });

  it('Boşluk: merkeze çeker ve zayıflatır (ek hasar alır)', () => {
    const s = mk(3);
    const h = put(s, 40, 120, 1000);
    oneRing(s);
    const c = s.p.enemies.c, i = idx(s, h);
    expect(c.pullT[i]).toBeGreaterThan(0.3);
    expect(c.weakT[i]).toBeGreaterThan(2);
    const d0 = Math.hypot(c.x[i] - s.ringFx[0].cx, c.y[i] - s.ringFx[0].cy);
    for (let t = 0; t < 30; t++) s.step(STEP, 0, 0);
    const d1 = Math.hypot(c.x[i] - s.ringFx[0].cx, c.y[i] - s.ringFx[0].cy);
    expect(d1).toBeLessThan(d0 - 20);
  });

  it('direnç elemente göre işler: Tank ateşe %25 dirençli, Koşucu buza %25 zayıf', () => {
    const dmg = (elem: number, kind: number) => {
      const s = mk(elem);
      const h = put(s, 0, 95, 1000, kind);
      oneRing(s);
      return 1000 - s.p.enemies.c.hp[idx(s, h)];
    };
    // ateş: Sürüngen (0) vs Tank (2); buz: Sürüngen vs Koşucu (1)
    expect(dmg(0, 2)).toBeLessThan(dmg(0, 0));
    expect(dmg(1, 1)).toBeGreaterThan(dmg(1, 0));
  });

  it('otomatik mod: her halkadan sonra sıradaki elemente geçer; sabitleyince kalır', () => {
    const s = new Sim({ seed: 3, enemies: 0, bulletsPerSec: 0, weapons: [] });
    expect(s.ringAuto).toBe(true);
    const seen: number[] = [];
    for (let k = 0; k < 5; k++) { seen.push(s.ringElem); oneRing(s); }
    expect(seen).toEqual([0, 1, 2, 3, 0]);
    s.setRingElement(2);
    oneRing(s); oneRing(s);
    expect(s.ringElem).toBe(2);
    expect(Array.from(s.ringsByElem)).toEqual([2, 1, 3, 1]);
    s.cycleRingSelection(); // Şimşek → Boşluk
    expect(s.ringElem).toBe(3);
    s.cycleRingSelection(); // Boşluk → otomatik
    expect(s.ringAuto).toBe(true);
  });

  it('sahip olunmayan element seçilemez ve otomatik döngüde atlanır', () => {
    const s = new Sim({ seed: 3, enemies: 0, bulletsPerSec: 0, weapons: [] });
    s.ringElems[1] = false; s.ringElems[3] = false;
    expect(s.setRingElement(1)).toBe(false);
    const seen: number[] = [];
    for (let k = 0; k < 4; k++) { seen.push(s.ringElem); oneRing(s); }
    expect(seen).toEqual([0, 2, 0, 2]);
  });
});

describe('halka zinciri (kombo)', () => {
  it('pencere içinde art arda halkalar zinciri ve hasarı büyütür', () => {
    const s = mk(0);
    const r = CONTENT.ring;
    put(s, 0, 95, 1e6);
    oneRing(s);
    expect(s.combo).toBe(1);
    expect(s.ringFx[0].comboMult).toBe(1);
    // aynı çemberde devam: ikinci halka 3 sn içinde kapanır
    oneRing(s);
    expect(s.combo).toBe(2);
    expect(s.ringFx[1].comboMult).toBeCloseTo(1 + r.comboStep, 5);
    expect(s.ringFx[1].dmg).toBeGreaterThan(s.ringFx[0].dmg);
    expect(s.bestCombo).toBe(2);
  });

  it('pencere dolunca zincir kopar, yeni halka tekrar 1\'den başlar', () => {
    const s = mk(0);
    oneRing(s); oneRing(s);
    expect(s.combo).toBe(2);
    for (let t = 0; t < Math.ceil((CONTENT.ring.comboWindow + 0.2) / STEP); t++) s.step(STEP, 0, 0);
    expect(s.combo).toBe(0);
    oneRing(s);
    expect(s.combo).toBe(1);
    expect(s.bestCombo).toBe(2);
  });

  it('çarpan üst sınırda kalır', () => {
    const s = mk(0);
    const r = CONTENT.ring;
    expect(s.comboMultFor(1)).toBe(1);
    expect(s.comboMultFor(100)).toBe(r.comboMax);
  });

  it('deterministik: aynı tohum aynı özet', () => {
    const run = () => {
      const s = new Sim({ seed: 11, enemies: 60, bulletsPerSec: 0, weapons: ['kivilcim'] });
      for (let t = 0; t < 1200; t++) { const a = t * 0.045; s.step(STEP, Math.cos(a), Math.sin(a)); }
      return s;
    };
    const a = run(), b = run();
    expect(a.rings).toBeGreaterThan(3);
    expect(a.checksum()).toBe(b.checksum());
    expect(a.bestCombo).toBeGreaterThanOrEqual(2);
  });
});

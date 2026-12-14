import { describe, it, expect } from 'vitest';
import { Sim, ECHO_DELAY } from './sim';
import { STEP } from '../core/loop';
import { CONTENT } from '../content';

function put(s: Sim, x: number, y: number, hp = 1e5) {
  const e = s.p.enemies, i = e.spawn();
  e.c.x[i] = e.c.px[i] = x; e.c.y[i] = e.c.py[i] = y;
  e.c.r[i] = 10; e.c.hp[i] = hp; e.c.speed[i] = 0; e.c.kind[i] = 0;
  return e.handle[i];
}
const hp = (s: Sim, h: number) => s.p.enemies.c.hp[s.p.enemies.indexOf(h)];
function oneRing(s: Sim, R = 95) {
  const w = 260 / R, start = s.rings;
  for (let t = 0; t < 400 && s.rings === start; t++) { const a = w * t * STEP; s.step(STEP, Math.cos(a), Math.sin(a)); }
}
const mk = (ups: Record<string, number> = {}) => {
  const s = new Sim({ seed: 2, enemies: 0, bulletsPerSec: 0, weapons: [] });
  for (const [k, v] of Object.entries(ups)) s.upLv.set(k, v);
  s.recomputeMods();
  s.setRingElement(0);
  return s;
};

describe('S20: 12 halka yükseltmesi + 10 pasif', () => {
  it('sayılar: 12 halka, 10 pasif; hepsi kartlarda çıkabilir', () => {
    const ring = CONTENT.abilities.filter((a) => a.kind === 'ring'), pas = CONTENT.abilities.filter((a) => a.kind === 'passive');
    expect(ring.length).toBe(12);
    expect(pas.length).toBe(10);
    const s = mk();
    const el = new Set(s.eligibleCards());
    for (const a of [...ring, ...pas]) expect(el.has(a.id), a.id).toBe(true);
    // Çok sayıda kart çekişinde her yükseltme en az bir kez görünür
    const seen = new Set<string>();
    s.pendingLevelUps = 400;
    for (let k = 0; k < 400; k++) { if (s.openCards()) { s.offer!.forEach((id) => seen.add(id)); s.offer = null; } }
    for (const a of [...ring, ...pas]) expect(seen.has(a.id), a.id).toBe(true);
  });

  it('Yankı: halka gecikmeyle aynı yerde tekrar vurur', () => {
    const s = mk({ yanki: 1 });
    const h = put(s, 0, 95);
    oneRing(s);
    const after = hp(s, h);
    for (let t = 0; t < ECHO_DELAY + 2; t++) s.step(STEP, 0, 0);
    expect(hp(s, h)).toBeLessThan(after - 1); // ateşin yanması da var; yankı ayrıca vurur
    const t2 = mk();
    const h2 = put(t2, 0, 95);
    oneRing(t2);
    for (let t = 0; t < ECHO_DELAY + 2; t++) t2.step(STEP, 0, 0);
    expect(hp(s, h)).toBeLessThan(hp(t2, h2));
  });

  it('Yayılım: halka dışındaki yakın düşmana hasar verir ve iter; uzaktakine dokunmaz', () => {
    const s = mk({ yayilim: 1 });
    const ins = put(s, 0, 95), near = put(s, 0, 215), far = put(s, 0, 600);
    oneRing(s);
    expect(s.spreads).toBe(1);
    expect(hp(s, near)).toBeLessThan(1e5);
    expect(hp(s, far)).toBe(1e5);
    expect(hp(s, ins)).toBeLessThan(1e5);
  });

  it('Dikenli İz: ize değen düşman hasar alır', () => {
    const s = mk({ dikenli: 2 });
    for (let t = 0; t < 30; t++) s.step(STEP, 1, 0); // sağa iz bırak
    const h = put(s, 60, 0);
    for (let t = 0; t < 31; t++) s.step(STEP, 0, 0);
    expect(s.thornHits).toBeGreaterThan(0);
    expect(hp(s, h)).toBeLessThan(1e5);
    const n = mk();
    for (let t = 0; t < 30; t++) n.step(STEP, 1, 0);
    put(n, 60, 0);
    for (let t = 0; t < 31; t++) n.step(STEP, 0, 0);
    expect(n.thornHits).toBe(0);
  });

  it('yeni yükseltmelerle run deterministik', () => {
    const go = () => {
      const s = new Sim({ seed: 13, waves: true });
      for (const id of ['yanki', 'yayilim', 'dikenli']) s.upLv.set(id, 2);
      s.recomputeMods();
      for (let t = 0; t < 1800; t++) { const a = t * 0.045; s.step(STEP, Math.cos(a), Math.sin(a)); }
      return s.checksum();
    };
    expect(go()).toBe(go());
  });
});

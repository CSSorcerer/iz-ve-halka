import { describe, expect, it } from 'vitest';
import { CONTENT } from '../content';
import { bloomOn } from './bloom';
import { bulletLightStep, LIGHT } from './lights';
import { SpellFx, spellParts, spellSize, SPELL } from './spellFx';
import { particleShare } from './view';
import type { Sim } from './sim';

/** Yalnız SpellFx'in okuduğu alanlarla sahte sim. */
function fakeSim(elem: number, caught: number, ageTicks: number): Sim {
  const n = 24, xs = new Float32Array(n), ys = new Float32Array(n);
  for (let q = 0; q < n; q++) { xs[q] = Math.cos(q / n * 6.283) * 80; ys[q] = Math.sin(q / n * 6.283) * 80; }
  const ev = { tick: 1000 - ageTicks, n, xs, ys, cx: 0, cy: 0, r: 80, caught, elem, color: CONTENT.ring.elements[elem].color };
  const empty = { tick: -1e9, n: 0, xs, ys, cx: 0, cy: 0, r: 0, caught: 0, elem: 0, color: 0 };
  return { tick: 1000, cfg: { content: CONTENT }, ringFx: [ev, empty, empty, empty, empty, empty, empty, empty] } as unknown as Sim;
}
const count = (fx: SpellFx) => fx.ground.context.instructions.length + (fx.upright.children[0] as unknown as { context: { instructions: unknown[] } }).context.instructions.length;

describe('Y4 gösteriş efektleri', () => {
  it('bloom yalnız en üst kalite basamağında ve tam ışımada', () => {
    expect(bloomOn(2, 0)).toBe(true);
    expect(bloomOn(2, 1)).toBe(false);
    expect(bloomOn(1, 0)).toBe(false);
    expect(bloomOn(0, 3)).toBe(false);
  });
  it('kıvılcım payı: tam %100, orta %75, düşük %50', () => {
    expect(particleShare(1)).toBe(1);
    expect(particleShare(0.65)).toBe(0.75);
    expect(particleShare(0.3)).toBe(0.5);
  });
  it('mermi ışığı kademeye bağlı; düşükte yok', () => {
    expect(bulletLightStep(2)).toBe(1);
    expect(bulletLightStep(1)).toBe(3);
    expect(bulletLightStep(0)).toBe(0);
    expect(LIGHT.player.a).toBeLessThan(0.3); // zemin ışığı yumuşak: okunabilirliği bozmaz
  });
  it('büyü büyüklüğü yakalanan düşmanla artar, parça sayısı kademeyle', () => {
    expect(spellSize(0)).toBe(0); expect(spellSize(6)).toBeCloseTo(0.5); expect(spellSize(40)).toBe(1);
    expect(spellParts(0)).toBe(0); expect(spellParts(1)).toBe(0.5); expect(spellParts(2)).toBe(1);
  });
  it('her element kapanışı çizer; ayrıntı kademesi arttıkça daha çok çizim; ömrü dolunca hiç', () => {
    CONTENT.ring.elements.forEach((_, k) => {
      const per = [0, 1, 2].map((d) => { const fx = new SpellFx(); fx.detail = d; fx.sync(fakeSim(k, 12, 12), 0); return count(fx); });
      expect(per[0], `elem ${k}`).toBeGreaterThan(3);
      expect(per[1], `elem ${k}`).toBeGreaterThan(per[0]);
      expect(per[2], `elem ${k}`).toBeGreaterThanOrEqual(per[1]);
      const done = new SpellFx(); done.sync(fakeSim(k, 12, Math.round(SPELL.life * 60) + 5), 0);
      expect(count(done)).toBe(0);
    });
  });
  it('deterministik: aynı olay aynı çizim (titreme yok)', () => {
    const a = new SpellFx(), b = new SpellFx();
    a.sync(fakeSim(2, 8, 10), 0); b.sync(fakeSim(2, 8, 10), 0);
    expect(count(a)).toBe(count(b));
    expect(JSON.stringify(a.ground.context.instructions.map((i) => i.action))).toBe(JSON.stringify(b.ground.context.instructions.map((i) => i.action)));
  });
});

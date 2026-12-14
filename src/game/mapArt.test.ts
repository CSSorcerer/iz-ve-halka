import { describe, it, expect } from 'vitest';
import { Graphics } from 'pixi.js';
import { AMBIENT, decorPalette, drawDecor, DECOR_TILE } from './mapArt';
import { contrast } from '../ui/theme';
import { CONTENT } from '../content';

describe('S39 harita dekorları', () => {
  it('her haritanın ortam parçacığı var; sayılar sınırlı', () => {
    for (const m of CONTENT.maps) {
      const a = AMBIENT[m.id];
      expect(a, m.id).toBeTruthy();
      expect(a.n).toBeLessThanOrEqual(40);
    }
  });
  it('dekor renkleri zeminden ayrılır ama düşük kontrastlı (oyuncu ve tehlike önde)', () => {
    for (const m of CONTENT.maps) {
      const p = decorPalette(m);
      for (const c of [p.line, p.soft]) { const k = contrast(c, m.background); expect(k, m.id).toBeGreaterThan(1.15); expect(k, m.id).toBeLessThan(2.6); }
      expect(contrast(p.bright, m.background), m.id).toBeLessThan(4);
    }
  });
  it('dekor döşemesi çizilir, deterministik ve lav dışında parlayan katman yok', () => {
    for (const m of CONTENT.maps) {
      const a = new Graphics(), b = new Graphics(), gl = new Graphics();
      drawDecor(a, m); drawDecor(b, m); drawDecor(gl, m, true);
      expect(a.context.instructions.length, m.id).toBeGreaterThan(5);
      expect(JSON.stringify(a.context.instructions.map((i) => i.action))).toBe(JSON.stringify(b.context.instructions.map((i) => i.action)));
      const glowN = gl.context.instructions.length;
      if (m.id === 'lav-ovasi') expect(glowN).toBeGreaterThan(2); else expect(glowN).toBeLessThanOrEqual(1);
      const bd = a.bounds;
      expect(bd.minX).toBeGreaterThanOrEqual(-DECOR_TILE - 200); expect(bd.maxX).toBeLessThanOrEqual(2 * DECOR_TILE + 200);
    }
  });
});

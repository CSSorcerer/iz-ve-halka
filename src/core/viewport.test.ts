import { describe, expect, it } from 'vitest';
import { fixedJoyPos, isLandscape, worldScale } from './viewport';

const z = { top: 0, right: 0, bottom: 0, left: 0 };
describe('yatay mod (S55)', () => {
  it('yön algısı', () => { expect(isLandscape(844, 390)).toBe(true); expect(isLandscape(390, 844)).toBe(false); });
  it('dünya ölçeği döndürmede aynı kalır', () => { expect(worldScale(390, 844, 600)).toBe(worldScale(844, 390, 600)); });
  it('sabit joystick iki yönde ekran içinde, el tarafında', () => {
    for (const [w, h] of [[390, 844], [844, 390]] as const) {
      const r = fixedJoyPos(w, h, z, false), l = fixedJoyPos(w, h, z, true);
      expect(r.x).toBeGreaterThan(w / 2); expect(l.x).toBeLessThan(w / 2);
      for (const p of [r, l]) { expect(p.x).toBeGreaterThan(0); expect(p.x).toBeLessThan(w); expect(p.y).toBeGreaterThan(0); expect(p.y).toBeLessThan(h); }
    }
  });
  it('çentik payı yatayda uygulanır', () => {
    const p = fixedJoyPos(844, 390, { top: 0, right: 47, bottom: 21, left: 47 }, false);
    expect(p.x).toBe(844 - 47 - 90); expect(p.y).toBe(390 - 21 - 110);
  });
  it('çok kısa ekranda joystick üstten taşmaz', () => { expect(fixedJoyPos(700, 200, z, false).y).toBeGreaterThanOrEqual(90); });
});

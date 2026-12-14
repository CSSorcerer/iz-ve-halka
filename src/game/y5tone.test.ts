import { describe, expect, it } from 'vitest';
import { CONTENT } from '../content';
import { PAL, UI, contrast, luminance } from '../ui/theme';
import { HOLE, holeFactor, horizonFactor, lit, mapLight } from './ambientLight';
import { groundPalette, groundTile } from './ground';

const ctr = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

describe('Y5 karanlık fantastik ton', () => {
  it('her haritanın ortam ışığı tanımlı; sis zeminden koyu ya da yakın; kenar ışığı 0,5–1', () => {
    for (const m of CONTENT.maps) {
      expect(m.light, m.id).toBeTruthy();
      const l = mapLight(m);
      expect(l.edge).toBeGreaterThanOrEqual(0.5); expect(l.edge).toBeLessThanOrEqual(1);
      expect(luminance(l.fog), m.id).toBeLessThanOrEqual(luminance(m.background) * 1.5 + 0.002);
    }
  });
  it('ufuk: yukarısı (uzak) aşağısından koyu, merkez etkilenmez, sınırlı', () => {
    expect(horizonFactor(0)).toBe(1);
    expect(horizonFactor(-1.2)).toBeLessThan(horizonFactor(1.2));
    for (let d = -2; d <= 2; d += 0.1) { expect(horizonFactor(d)).toBeGreaterThanOrEqual(0.6); expect(horizonFactor(d)).toBeLessThanOrEqual(1); }
  });
  it('ışık deliği: içte tam, dışta kenar tonu, arada azalan', () => {
    expect(holeFactor(0, 0.8)).toBe(1);
    expect(holeFactor(HOLE.inner, 0.8)).toBe(1);
    expect(holeFactor(HOLE.outer + 1, 0.8)).toBe(0.8);
    let prev = 1;
    for (let d = HOLE.inner; d <= HOLE.outer; d += 0.05) { const v = holeFactor(d, 0.8); expect(v).toBeLessThanOrEqual(prev + 1e-9); prev = v; }
  });
  it('okunabilirlik: karanlık yalnız zemine iner; en karanlık kenarda düşman/element/mermi kontrastı ≥ 3:1 ve aydınlık merkezden düşük değil', () => {
    for (const m of CONTENT.maps) {
      const { ambient: amb, edge: k } = mapLight(m), px = groundTile(m.id, groundPalette(m));
      let Lg = 0, L0 = 0; // kararmış / kararmamış zeminin en parlak pikseli (kanal başına çarpma)
      for (let i = 0; i < px.length; i += 4) { const c = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2]; Lg = Math.max(Lg, luminance(lit(c, amb, k))); L0 = Math.max(L0, luminance(c)); }
      for (const e of [...CONTENT.enemies.map((x) => x.color), ...CONTENT.ring.elements.map((x) => x.color), PAL.shot]) {
        const edge = ctr(luminance(e), Lg), centre = ctr(luminance(e), L0);
        expect(edge, `${m.id}/${e.toString(16)}`).toBeGreaterThanOrEqual(3);
        expect(edge, `${m.id}/${e.toString(16)}`).toBeGreaterThanOrEqual(centre);
      }
    }
  });
  it('HUD: yazılar çubuk ve çip zemininde ≥ 4,5; çerçeve zeminden seçilir', () => {
    for (const bg of [PAL.track, PAL.chipBg, PAL.outline]) for (const fg of [UI.text, UI.textSoft, UI.textDim]) expect(contrast(fg, bg), `${fg}/${bg.toString(16)}`).toBeGreaterThanOrEqual(4.5);
    expect(contrast(PAL.info, PAL.track)).toBeGreaterThanOrEqual(4.5); // tecrübe çubuğu
    for (const c of [PAL.hpHigh, PAL.hpMid, PAL.hpLow]) expect(contrast(c, PAL.track)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(PAL.hudEdge, PAL.track)).toBeGreaterThanOrEqual(2);
  });
  it('arayüz zemini karanlık fantastik: eskisinden koyu, yazı sıcak (kırmızı ≥ mavi)', () => {
    expect(luminance(UI.bg)).toBeLessThan(luminance('#0e0c1a'));
    const t = parseInt(UI.text.slice(1), 16);
    expect((t >> 16) & 255).toBeGreaterThanOrEqual(t & 255);
  });
});

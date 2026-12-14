import { describe, expect, it } from 'vitest';
import { CONTENT } from '../content';
import { PAL, contrast, luminance } from '../ui/theme';
import { GROUND_TILE, fbm, groundPalette, groundTile, macroTile, maxPixelLuminance, valueNoise } from './ground';
import { DECOR_BASE, DECOR_KINDS, DECOR_MAX, DecorField, MAP_DECOR, PILLAR_TINT, decorAt, drawDecorObj, drawPillar, PILLAR_CELL } from './decorArt';
import type { Pen } from './charArt';

const ctr = (fgL: number, bgL: number) => (Math.max(fgL, bgL) + 0.05) / (Math.min(fgL, bgL) + 0.05);

describe('Y2 dokulu zemin', () => {
  it('gürültü periyodik: döşeme kenarları sarar (dikiş yok)', () => {
    for (const y of [0, 37, 300]) {
      expect(valueNoise(0, y, GROUND_TILE, 8, 3)).toBeCloseTo(valueNoise(GROUND_TILE, y, GROUND_TILE, 8, 3), 9);
      expect(fbm(y, 0, GROUND_TILE, 4, 4, 7)).toBeCloseTo(fbm(y, GROUND_TILE, GROUND_TILE, 4, 4, 7), 9);
    }
  });

  const tiles = new Map(CONTENT.maps.map((m) => [m.id, groundTile(m.id, groundPalette(m))]));

  it('döşeme kenarında komşu pikseller arası fark içerideki farktan büyük değil', () => {
    for (const [id, px] of tiles) {
      const S = GROUND_TILE, at = (x: number, y: number) => (y * S + x) * 4;
      let edge = 0, inner = 0;
      for (let y = 0; y < S; y++) {
        edge += Math.abs(px[at(S - 1, y)] - px[at(0, y)]) + Math.abs(px[at(y, S - 1) + 1] - px[at(y, 0) + 1]);
        inner += Math.abs(px[at(S / 2, y)] - px[at(S / 2 + 1, y)]) + Math.abs(px[at(y, S / 2) + 1] - px[at(y, S / 2 + 1) + 1]);
      }
      expect(edge, id).toBeLessThanOrEqual(inner * 1.6 + S);
    }
  });

  it('deterministik ve haritalar farklı', () => {
    const m = CONTENT.maps[0];
    expect(groundTile(m.id, groundPalette(m))).toEqual(tiles.get(m.id));
    const sums = [...tiles.values()].map((p) => p.reduce((a, b) => a + b, 0));
    expect(new Set(sums).size).toBe(CONTENT.maps.length);
  });

  it('okunabilirlik: en parlak zemin pikseline karşı her düşman ≥ 3:1, element ≥ 3:1; düşman mermisi taban tonda ≥ 4,5:1', () => {
    for (const m of CONTENT.maps) {
      const L = maxPixelLuminance(tiles.get(m.id)!), pal = groundPalette(m);
      for (const e of CONTENT.enemies) expect(ctr(luminance(e.color), L), `${m.id}/${e.id}`).toBeGreaterThanOrEqual(3);
      for (const el of CONTENT.ring.elements) expect(ctr(luminance(el.color), L), `${m.id}/${el.id}`).toBeGreaterThanOrEqual(3);
      for (const c of [PAL.shot, PAL.shotHoming, PAL.danger]) expect(contrast(c, pal.base), m.id).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('zemin eski düz zeminden açık (gölge seçilsin) ama koyu kalır', () => {
    for (const m of CONTENT.maps) {
      const b = luminance(groundPalette(m).base);
      expect(b, m.id).toBeGreaterThan(luminance(m.background));
      expect(b, m.id).toBeLessThan(0.02);
    }
  });

  it('büyük leke dokusu yalnız koyulaştırır (siyah + saydamlık)', () => {
    const px = macroTile('buz-golu');
    for (let i = 0; i < px.length; i += 4) { expect(px[i] + px[i + 1] + px[i + 2]).toBe(0); expect(px[i + 3]).toBeLessThanOrEqual(150); }
  });
});

describe('Y2 dekor objeleri', () => {
  const box = () => {
    const b = { minX: 1e9, maxX: -1e9, minY: 1e9, maxY: -1e9, n: 0 };
    const add = (x: number, y: number, r = 0) => { b.n++; b.minX = Math.min(b.minX, x - r); b.maxX = Math.max(b.maxX, x + r); b.minY = Math.min(b.minY, y - r); b.maxY = Math.max(b.maxY, y + r); };
    const pen: Pen = { circle: (x, y, r) => add(x, y, r), ring: (x, y, r, w) => add(x, y, r + w / 2), poly: (p) => { for (let k = 0; k < p.length; k += 2) add(p[k], p[k + 1]); }, line: (p, w) => { for (let k = 0; k < p.length; k += 2) add(p[k], p[k + 1], w / 2); } };
    return { b, pen };
  };
  it('her tür 64\'lük hücreye sığar, tabanı taban çizgisinde', () => {
    for (const k of DECOR_KINDS) {
      const { b, pen } = box();
      drawDecorObj(pen, k);
      expect(b.n, k).toBeGreaterThan(3);
      expect(b.minX, k).toBeGreaterThanOrEqual(-32); expect(b.maxX, k).toBeLessThanOrEqual(32);
      expect(b.minY, k).toBeGreaterThanOrEqual(-32); expect(b.maxY, k).toBeLessThanOrEqual(DECOR_BASE + 4);
      expect(b.maxY, k).toBeGreaterThanOrEqual(DECOR_BASE - 4);
    }
    const { b, pen } = box();
    drawPillar(pen);
    expect(b.maxX - b.minX).toBeLessThanOrEqual(PILLAR_CELL); expect(b.minY).toBeGreaterThanOrEqual(-PILLAR_CELL / 2); expect(b.maxY).toBeLessThanOrEqual(PILLAR_CELL / 2);
  });

  it('yerleşim deterministik, yoğunluk harita ayarına yakın', () => {
    for (const m of CONTENT.maps) {
      let n = 0;
      for (let y = -20; y < 20; y++) for (let x = -20; x < 20; x++) { const d = decorAt(m.id, x, y); if (d) { n++; expect(decorAt(m.id, x, y)).toEqual(d); } }
      expect(n / 1600, m.id).toBeGreaterThan(MAP_DECOR[m.id].density - 0.06);
      expect(n / 1600, m.id).toBeLessThan(MAP_DECOR[m.id].density + 0.06);
    }
  });

  it('dekor sönük: tonu en koyu düşmandan belirgin koyu (düşman öne çıksın)', () => {
    const minE = Math.min(...CONTENT.enemies.map((e) => luminance(e.color)));
    for (const [id, spec] of Object.entries(MAP_DECOR)) for (const c of Object.values(spec.tint)) expect(luminance(c!), id).toBeLessThan(minE * 0.6);
    expect(luminance(PILLAR_TINT)).toBeLessThan(minE);
  });

  it('görünür alan: gölet ve sütun üstüne dekor düşmez, sütunlar listede, sınır aşılmaz', () => {
    const terrain = {
      pillars: {}, inPool: (x: number) => x < 0, blocked: () => false,
      pillarsInRect: (_a: number, _b: number, _c: number, _d: number, xs: Float32Array, ys: Float32Array, rs: Float32Array) => { xs[0] = 100; ys[0] = 50; rs[0] = 30; return 1; },
    };
    const f = new DecorField('gece-bozkiri');
    f.update(-2000, -2000, 2000, 2000, terrain);
    expect(f.n).toBeLessThanOrEqual(DECOR_MAX);
    expect(f.kind[0]).toBe(-1);
    for (let i = 1; i < f.n; i++) expect(f.x[i]).toBeGreaterThanOrEqual(0);
  });
});

import { describe, it, expect } from 'vitest';
import { drawEnemy, ENEMY_ART, ART_R, NO_ROTATE, SHADE } from './enemyArt';
import type { Pen } from './charArt';
import { CONTENT } from '../content';

const rec = () => {
  const pts: [number, number][] = [], ops: string[] = [];
  const pen: Pen = {
    circle: (x, y, r) => { ops.push(`c${r.toFixed(1)}`); pts.push([Math.hypot(x, y) + r, 0]); },
    ring: (x, y, r, w) => { ops.push(`r${r.toFixed(1)}`); pts.push([Math.hypot(x, y) + r + w / 2, 0]); },
    poly: (p) => { ops.push(`p${p.length}:${p.map((v) => v.toFixed(1)).join(' ')}`); for (let k = 0; k < p.length; k += 2) pts.push([Math.hypot(p[k], p[k + 1]), 0]); },
    line: (p, w) => { ops.push(`l${p.length}:${p.map((v) => v.toFixed(1)).join(' ')}`); for (let k = 0; k < p.length; k += 2) pts.push([Math.hypot(p[k], p[k + 1]) + w / 2, 0]); },
  };
  return { pts, ops, pen };
};

describe('S38 düşman ve boss siluetleri', () => {
  const ids = [...CONTENT.enemies.map((e) => e.id), ...CONTENT.bosses.map((b) => b.id)];
  it('her düşman ve boss türünün kendi çizimi var', () => {
    for (const id of ids) expect(ENEMY_ART[id], id).toBeTypeOf('function');
    for (const id of Object.keys(ENEMY_ART)) expect(ids, id).toContain(id);
  });
  it('siluetler birbirinden farklı (siluet testi)', () => {
    const sigs = ids.map((id) => { const r = rec(); drawEnemy(r.pen, id); return r.ops.join('|'); });
    expect(new Set(sigs).size).toBe(ids.length);
  });
  it('her çizim atlas hücresine sığar ve çarpışma yarıçapını doldurur', () => {
    for (const id of ids) {
      const r = rec(); drawEnemy(r.pen, id);
      const max = Math.max(...r.pts.map((p) => p[0]));
      expect(max, id).toBeLessThanOrEqual(32); // 64 px hücre
      expect(max, id).toBeGreaterThanOrEqual(ART_R * 0.85);
      for (const p of r.pts) expect(Number.isFinite(p[0])).toBe(true);
    }
  });
  it('bilinmeyen tür daire; döndürülmeyenler tanımlı', () => {
    const r = rec(); drawEnemy(r.pen, 'yok');
    expect(r.ops[0]).toBe(`c${ART_R.toFixed(1)}`);
    for (const id of NO_ROTATE) expect(ids, id).toContain(id);
  });
});

describe('Y3 dolgun gövde ve boss evreleri', () => {
  const ids = [...CONTENT.enemies.map((e) => e.id), ...CONTENT.bosses.map((b) => b.id)];
  const fills = (id: string, ph = 0) => { const f: number[] = []; const pen: Pen = { circle: (_x, _y, _r, c) => { f.push(c); }, ring: () => {}, poly: (_p, c) => { f.push(c); }, line: () => {} }; drawEnemy(pen, id, ART_R, ph); return f; };
  it('üstten ışık: alt kenar < gövde < üst ton (parlaklık sırası)', () => {
    const l = (c: number) => ((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255);
    expect(l(SHADE.low)).toBeLessThan(l(SHADE.mid));
    expect(l(SHADE.mid)).toBeLessThan(l(SHADE.high));
  });
  it('her gövde dolgun: üç gölge tonunun hepsini kullanır (koyu iç dolgu değil)', () => {
    for (const id of ids) {
      const f = fills(id);
      for (const t of [SHADE.low, SHADE.mid, SHADE.high]) expect(f, id).toContain(t);
    }
  });
  it('boss gövdesi evreyle değişir ve hücreye sığar', () => {
    for (const b of CONTENT.bosses) {
      const s0 = JSON.stringify(fills(b.id, 0)), s1 = JSON.stringify(fills(b.id, 1)), s2 = JSON.stringify(fills(b.id, 2));
      expect(new Set([s0, s1, s2]).size, b.id).toBe(3);
      const r = rec(); drawEnemy(r.pen, b.id, ART_R, 2);
      expect(Math.max(...r.pts.map((p) => p[0])), b.id).toBeLessThanOrEqual(32);
    }
  });
});

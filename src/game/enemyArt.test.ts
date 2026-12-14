import { describe, it, expect } from 'vitest';
import { drawEnemy, ENEMY_ART, ART_R, NO_ROTATE } from './enemyArt';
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

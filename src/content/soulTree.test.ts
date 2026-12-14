import { describe, it, expect } from 'vitest';
import { CONTENT } from './index';
import { LOCKED_AT_START, SOUL_CAPS, SOUL_TREE, soulTotals, soulsForRun, validateSoulTree } from './soulTree';
import { SOUL_BRANCHES } from './types';

describe('S31 Ruh Ağacı tasarımı', () => {
  it('geçerli: 40 düğüm, dal başına 10, her dalda bir 4. kademe kapanış', () => {
    expect(validateSoulTree(CONTENT)).toEqual([]);
    expect(SOUL_TREE.length).toBe(40);
    for (const b of SOUL_BRANCHES) {
      const ns = SOUL_TREE.filter((n) => n.branch === b);
      expect(ns.length).toBe(10);
      expect(ns.filter((n) => n.tier === 4).length).toBe(1);
      expect(ns.filter((n) => n.tier === 1).length).toBeGreaterThanOrEqual(2);
    }
  });
  it('kalıcı güç tavanlı: silah hasarı yok, güç statları en çok %12,5', () => {
    const t = soulTotals(SOUL_TREE.map((n) => n.id));
    expect(t.dmg ?? 0).toBe(0);
    for (const k of ['ring', 'xp', 'move', 'trail'] as const) expect(t[k] ?? 0).toBeLessThanOrEqual(0.125);
    expect((t.hp ?? 0) / CONTENT.progression.playerHp).toBeLessThanOrEqual(0.125);
    for (const [k, v] of Object.entries(t)) expect(v).toBeLessThanOrEqual(SOUL_CAPS[k as keyof typeof SOUL_CAPS]! + 1e-9);
  });
  it('seçenek ağırlıklı: düğümlerin yarısından fazlası içerik/ayrıcalık ya da halka/kart ile ilgili', () => {
    const option = SOUL_TREE.filter((n) => n.unlock || n.perk).length;
    expect(option).toBeGreaterThanOrEqual(18);
    expect(SOUL_TREE.filter((n) => n.unlock).length).toBe(9);
  });
  it('maliyet eğrisi: ilk run bir düğüm alır, tam ağaç ~30–45 iyi run', () => {
    const total = SOUL_TREE.reduce((s, n) => s + n.cost, 0);
    expect(total).toBeGreaterThanOrEqual(3000);
    expect(total).toBeLessThanOrEqual(4000);
    const weak = soulsForRun({ time: 180, kills: 650, midBosses: 0, finals: 0 });
    const good = soulsForRun({ time: 513, kills: 1900, midBosses: 1, finals: 0 });
    const win = soulsForRun({ time: 640, kills: 3000, midBosses: 1, finals: 1 });
    expect(weak).toBeGreaterThanOrEqual(Math.min(...SOUL_TREE.filter((n) => n.tier === 1).map((n) => n.cost)));
    expect(good).toBeGreaterThan(80); expect(good).toBeLessThan(130);
    expect(win).toBeGreaterThan(good * 1.5);
    expect(total / good).toBeGreaterThan(25); expect(total / good).toBeLessThan(45);
    // Kademe maliyetleri artan
    const avg = (t: number) => { const a = SOUL_TREE.filter((n) => n.tier === t); return a.reduce((s, n) => s + n.cost, 0) / a.length; };
    expect(avg(1)).toBeLessThan(avg(2)); expect(avg(2)).toBeLessThan(avg(3)); expect(avg(3)).toBeLessThan(avg(4));
    expect(soulsForRun({ time: 513, kills: 1900, midBosses: 1, finals: 0, seal: 5, bonus: 0.2 })).toBe(Math.floor(Math.floor(51 + 38 + 15) * 1.5 * 1.2));
  });
  it('kilitli başlangıç: havuzda yeterli silah kalır, kilitliler temel silah ya da yetenek', () => {
    const base = CONTENT.weapons.filter((w) => !w.evolvedFrom && w.behavior !== 'loadtest');
    const open = base.filter((w) => !LOCKED_AT_START.includes(w.id));
    expect(open.length).toBeGreaterThanOrEqual(7);
    for (const id of LOCKED_AT_START) expect(base.some((w) => w.id === id) || CONTENT.abilities.some((a) => a.id === id)).toBe(true);
    // Çift Element (birleşimlerin kapısı) baştan açık
    expect(LOCKED_AT_START).not.toContain('ciftelement');
  });
  it('bozuk ağaç yakalanır', () => {
    const bad = [...SOUL_TREE, { ...SOUL_TREE[2], id: 'x', req: ['yok'] }, { ...SOUL_TREE[0], id: 'y', add: { dmg: 0.5 } }, { ...SOUL_TREE[30], id: 'z', unlock: 'hic' }];
    const e = validateSoulTree(CONTENT, bad).join('|');
    expect(e).toContain('bilinmeyen önkoşul');
    expect(e).toContain('dmg tavanı');
    expect(e).toContain('açılan içerik yok');
  });
});

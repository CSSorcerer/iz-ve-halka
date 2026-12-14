import { describe, it, expect } from 'vitest';
import { CONTENT, CODEX, CODEX_KINDS, codexTargets, validateCodex, validateContent } from '.';

describe('S24 metinler ve kodeks', () => {
  it('kodeks her düşmanı, bossu, silahı, evrimi, elementi ve birleşimi kapsar', () => {
    expect(validateCodex()).toEqual([]);
    expect(validateContent()).toEqual([]);
    const t = codexTargets();
    const total = CODEX_KINDS.reduce((n, k) => n + t[k].length, 0);
    expect(CODEX.length).toBe(total);
    expect(t.enemy.length).toBe(17);
    expect(t.weapon.length).toBe(12);
  });

  it('eksik ya da fazla kayıt yakalanır', () => {
    const errs = validateCodex({ ...CONTENT, codex: [...CODEX.slice(1), { kind: 'enemy', id: 'yok', lore: 'x'.repeat(50) + '.', tip: 'y'.repeat(30) + '.' }] });
    expect(errs.some((e) => e.includes('eksik'))).toBe(true);
    expect(errs.some((e) => e.includes('tanımı yok'))).toBe(true);
  });

  it('tüm oyuncuya görünen metinler dolu, Türkçe noktalamalı ve tekil adlı', () => {
    for (const e of CONTENT.enemies) expect(e.desc, e.id).toMatch(/^\S.{9,}[.!]$/);
    for (const a of CONTENT.abilities) expect(a.desc, a.id).toMatch(/^\S.{9,}[.!)]$/);
    const names = [...CONTENT.enemies.map((e) => e.name), ...CONTENT.bosses.map((b) => b.name), ...CONTENT.abilities.map((a) => a.name)];
    // evrim kartının adı evrim silahıyla aynıdır; onun dışında ad çakışması olmasın
    const uniq = new Set(names);
    expect(names.length - uniq.size).toBe(0);
    for (const n of names) expect(n.trim()).toBe(n);
  });
});

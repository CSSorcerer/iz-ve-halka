import { describe, it, expect } from 'vitest';
import { CONTENT, validateContent, type Content } from '.';
import { Sim } from '../game/sim';
import { STEP } from '../core/loop';

describe('içerik', () => {
  it('varsayılan içerik geçerli', () => {
    expect(validateContent()).toEqual([]);
  });
  it('hatalı tanımı yakalar', () => {
    const bad: Content = { ...CONTENT, enemies: [{ ...CONTENT.enemies[0], hp: 0 }, { ...CONTENT.enemies[0] }] };
    const errs = validateContent(bad);
    expect(errs.some((e) => e.includes('hp'))).toBe(true);
    expect(errs.some((e) => e.includes('tekrarlayan'))).toBe(true);
  });
  it('tanımı değiştirmek oyunu değiştirir (kod değişmeden)', () => {
    const big: Content = { ...CONTENT, enemies: [{ ...CONTENT.enemies[0], id: 'dev', radius: 16, hp: 99, speedMin: 50, speedMax: 50, weight: 1 }] };
    const s = new Sim({ seed: 3, enemies: 50, bulletsPerSec: 0, content: big });
    for (let t = 0; t < 30; t++) s.step(STEP, 0, 0);
    const e = s.p.enemies;
    expect(e.count).toBe(50);
    for (let i = 0; i < e.count; i++) { expect(e.c.hp[i]).toBe(99); expect(e.c.r[i]).toBe(16); expect(e.c.kind[i]).toBe(0); }
  });
  it('silah tanımı mermi hasarını belirler', () => {
    const w = { ...CONTENT.weapons[0], dmg: 7, radius: 5, life: 2 };
    const s = new Sim({ seed: 3, enemies: 0, bulletsPerSec: 60, content: { ...CONTENT, weapons: [w] } });
    for (let t = 0; t < 10; t++) s.step(STEP, 0, 0);
    expect(s.p.bullets.count).toBeGreaterThan(0);
    expect(s.p.bullets.c.dmg[0]).toBe(7);
    expect(s.p.bullets.c.r[0]).toBe(5);
  });
});

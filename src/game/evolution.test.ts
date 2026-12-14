import { describe, it, expect } from 'vitest';
import { Sim } from './sim';
import { STEP } from '../core/loop';
import { CONTENT, EVOLUTIONS, validateContent } from '../content';
import { takeSnapshot, restoreSnapshot } from './snapshot';

const mk = (weapons: string[] = ['kivilcim']) => new Sim({ seed: 6, enemies: 0, bulletsPerSec: 0, weapons, cards: true });
function maxOut(s: Sim, weapon: string, passive: string) {
  for (let k = 0; k < 5; k++) s.addWeapon(weapon);
  const p = CONTENT.abilities.find((a) => a.id === passive)!;
  s.upLv.set(passive, p.maxLevel); s.recomputeMods();
}

describe('S21: evrimler', () => {
  it('en az 8 evrim, içerik geçerli, her evrimin kartı ve hedef silahı var', () => {
    expect(EVOLUTIONS.length).toBeGreaterThanOrEqual(8);
    expect(validateContent()).toEqual([]);
    for (const e of EVOLUTIONS) {
      expect(CONTENT.weapons.find((w) => w.id === e.into)?.evolvedFrom).toBe(e.weapon);
      expect(CONTENT.abilities.some((a) => a.evolution === e.id)).toBe(true);
    }
  });

  it('koşul tutmadan evrim kartı çıkmaz; silah 5 + pasif son seviye olunca garanti ilk kart', () => {
    const s = mk();
    for (let k = 0; k < 5; k++) s.addWeapon('kivilcim');
    expect(s.evolutionReady('yildiz')).toBe(false);
    expect(s.eligibleCards()).not.toContain('evo_yildiz');
    s.upLv.set('keskin', 4); s.recomputeMods();
    expect(s.evolutionReady('yildiz')).toBe(false); // pasif henüz son seviye değil
    s.upLv.set('keskin', 5); s.recomputeMods();
    expect(s.evolutionReady('yildiz')).toBe(true);
    s.pendingLevelUps = 1;
    s.step(STEP, 0, 0);
    expect(s.offer?.[0]).toBe('evo_yildiz');
  });

  it('evrim kartı silahı dönüştürür; temel silah kartı bir daha çıkmaz, evrim kaldırılamaz', () => {
    const s = mk();
    maxOut(s, 'kivilcim', 'keskin');
    s.pendingLevelUps = 1; s.step(STEP, 0, 0);
    expect(s.banishCard('evo_yildiz')).toBe(false);
    expect(s.pickCard('evo_yildiz')).toBe(true);
    expect(s.hasWeapon('yildizkivilcim')).toBe(true);
    expect(s.hasWeapon('kivilcim')).toBe(false);
    expect(s.isEvolved('kivilcim')).toBe(true);
    expect(s.evolutions).toBe(1);
    expect(s.eligibleCards()).not.toContain('kivilcim');
    expect(s.eligibleCards()).not.toContain('evo_yildiz');
    expect(s.abilityLevel('evo_yildiz')).toBe(1);
  });

  it('her evrim tek tek uygulanabilir ve evrim silahı hasar verir', () => {
    for (const e of EVOLUTIONS) {
      const s = new Sim({ seed: 6, enemies: 0, bulletsPerSec: 0, weapons: [e.weapon] });
      maxOut(s, e.weapon, e.passive);
      expect(s.evolve(e.id), e.id).toBe(true);
      const en = s.p.enemies, i = en.spawn();
      en.c.x[i] = en.c.px[i] = e.into === 'kasirga' ? 100 : 60; en.c.y[i] = en.c.py[i] = 0; en.c.r[i] = 10; en.c.hp[i] = 1e5; en.c.speed[i] = 0;
      const h = en.handle[i];
      for (let t = 0; t < 240; t++) s.step(STEP, 0, 0);
      expect(en.c.hp[en.indexOf(h)], e.id).toBeLessThan(1e5);
    }
  });

  it('evrim kayıttan devamda korunur', () => {
    const s = mk();
    maxOut(s, 'kivilcim', 'keskin');
    s.evolve('yildiz');
    const r = restoreSnapshot(JSON.parse(JSON.stringify(takeSnapshot(s))), { cards: true })!;
    expect(r.hasWeapon('yildizkivilcim')).toBe(true);
    expect(r.isEvolved('kivilcim')).toBe(true);
    expect(r.eligibleCards()).not.toContain('kivilcim');
  });

  it('sinerji etiketleri: her evrim çiftinin pasifi ve silah kartı etiketli', () => {
    for (const e of EVOLUTIONS) {
      expect(CONTENT.abilities.find((a) => a.weapon === e.weapon)?.tag).toBeTruthy();
      expect(CONTENT.abilities.find((a) => a.id === e.passive)?.tag).toBeTruthy();
    }
  });
});

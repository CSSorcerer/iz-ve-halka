import { describe, it, expect } from 'vitest';
import { Sim } from './sim';
import { CONTENT, validateContent, type Content } from '../content';
import { STEP } from '../core/loop';

const mk = (cfg: Partial<ConstructorParameters<typeof Sim>[0]> = {}) => new Sim({ seed: 5, enemies: 0, bulletsPerSec: 0, cards: true, ...cfg });
const levelUp = (s: Sim, n = 1) => { for (let k = 0; k < n; k++) s.debugLevelUp(); };

describe('yükseltme içeriği', () => {
  it('22 yükseltme + 12 silah, hepsi geçerli', () => {
    const ups = CONTENT.abilities.filter((a) => a.kind !== 'weapon' && a.kind !== 'evolution');
    expect(ups.length).toBe(22);
    expect(CONTENT.abilities.filter((a) => a.kind === 'weapon').length).toBe(12);
    expect(validateContent()).toEqual([]);
  });
  it('etkisiz yükseltme tanımını yakalar', () => {
    const bad: Content = { ...CONTENT, abilities: [...CONTENT.abilities, { id: 'x', name: 'X', kind: 'passive', maxLevel: 1, desc: 'd' }] };
    expect(validateContent(bad).some((e) => e.includes('etki'))).toBe(true);
  });
});

describe('seviye atlama kartları', () => {
  it('seviye atlayınca 3 farklı kart açılır ve sim durur', () => {
    const s = mk();
    levelUp(s);
    const t = s.tick;
    s.step(STEP, 0, 0);
    expect(s.offer).toHaveLength(3);
    expect(new Set(s.offer).size).toBe(3);
    s.step(STEP, 0, 0);
    expect(s.tick).toBe(t); // seçim beklerken ilerlemez
    s.pickCard(s.offer![0]);
    s.step(STEP, 0, 0);
    expect(s.tick).toBe(t + 1);
  });
  it('kartlar kapalıyken sim durmaz, seviyeler birikir', () => {
    const s = mk({ cards: false });
    levelUp(s, 2);
    s.step(STEP, 0, 0);
    expect(s.offer).toBeNull();
    expect(s.pendingLevelUps).toBe(2);
  });
  it('art arda seviyelerde kartlar sırayla açılır', () => {
    const s = mk();
    levelUp(s, 2);
    s.step(STEP, 0, 0);
    s.pickCard(s.offer![0]);
    expect(s.pendingLevelUps).toBe(1);
    s.step(STEP, 0, 0);
    expect(s.offer).not.toBeNull();
    s.pickCard(s.offer![0]);
    expect(s.pendingLevelUps).toBe(0);
    s.step(STEP, 0, 0);
    expect(s.offer).toBeNull();
  });
  it('geçersiz seçim reddedilir', () => {
    const s = mk();
    levelUp(s); s.step(STEP, 0, 0);
    expect(s.pickCard('yok')).toBe(false);
    const other = s.eligibleCards().find((id) => !s.offer!.includes(id))!;
    expect(s.pickCard(other)).toBe(false);
    expect(s.pendingLevelUps).toBe(1);
  });
  it('yeniden çekme: bir hak, farklı kartlar', () => {
    const s = mk();
    expect(s.rerollsLeft).toBe(CONTENT.progression.rerolls + 1); // Gezgin: +1 hak
    s.rerollsLeft = 1;
    levelUp(s); s.step(STEP, 0, 0);
    const first = [...s.offer!];
    expect(s.rerollCards()).toBe(true);
    expect(s.offer!.some((id) => first.includes(id))).toBe(false);
    expect(s.rerollsLeft).toBe(0);
    expect(s.rerollCards()).toBe(false);
  });
  it('kaldırma: kart havuzdan kalıcı silinir, yerine yenisi gelir, hak biter', () => {
    const s = mk();
    levelUp(s, 3); s.step(STEP, 0, 0);
    const gone = s.offer![0];
    expect(s.banishCard(gone)).toBe(true);
    expect(s.offer).toHaveLength(3);
    expect(s.offer).not.toContain(gone);
    expect(s.banishesLeft).toBe(0);
    expect(s.banishCard(s.offer![0])).toBe(false);
    for (let k = 0; k < 2; k++) { s.pickCard(s.offer![0]); s.step(STEP, 0, 0); expect(s.offer ?? []).not.toContain(gone); }
  });
  it('son seviyedeki ve sahip olunan yetenekler yeniden sunulmaz', () => {
    const s = mk();
    expect(s.eligibleCards()).toContain('kor');
    s.addWeapon('kor');
    for (let k = 0; k < 4; k++) s.addWeapon('kor');
    expect(s.abilityLevel('kor')).toBe(5);
    expect(s.eligibleCards()).not.toContain('kor');
  });
  it('tüm yetenekler dolunca kart çıkmaz, bekleyen seviye düşer', () => {
    const s = mk();
    for (const a of CONTENT.abilities) { if (a.kind === 'weapon') for (let k = 0; k < 5; k++) s.addWeapon(a.weapon!); else if (a.kind !== 'evolution') s.upLv.set(a.id, a.maxLevel); }
    s.recomputeMods();
    for (const e of CONTENT.evolutions) s.evolve(e.id); // hazır evrimler de alınmış olsun
    levelUp(s);
    s.step(STEP, 0, 0);
    expect(s.offer).toBeNull();
    expect(s.pendingLevelUps).toBe(0);
  });
  it('yeni silah kartı silahı ekler, sahip olunan silah kartı seviye artırır', () => {
    const s = mk();
    expect(s.hasWeapon('ayaz')).toBe(false);
    levelUp(s); s.step(STEP, 0, 0);
    s.offer = ['ayaz', 'kivilcim', 'guc'];
    s.pickCard('ayaz');
    expect(s.hasWeapon('ayaz')).toBe(true);
    levelUp(s); s.step(STEP, 0, 0);
    s.offer = ['kivilcim', 'guc', 'cevik'];
    s.pickCard('kivilcim');
    expect(s.abilityLevel('kivilcim')).toBe(2);
  });
  it('aynı tohum + aynı seçimler = aynı kartlar', () => {
    const run = () => { const s = mk(); const seen: string[] = []; for (let k = 0; k < 6; k++) { levelUp(s); s.step(STEP, 0, 0); seen.push(...s.offer!); s.pickCard(s.offer![1]); } return seen; };
    expect(run()).toEqual(run());
  });
});

describe('yükseltme etkileri', () => {
  const give = (s: Sim, id: string, n = 1) => { s.upLv.set(id, n); s.recomputeMods(); };
  it('Güç: silah hasarını artırır (kitle: ölüm sayısı değil, dmgBy)', () => {
    const run = (lv: number) => {
      const s = mk({ enemies: 0, weapons: ['kivilcim'] });
      if (lv) give(s, 'guc', lv);
      s.debugSpawn(40);
      for (let t = 0; t < 600; t++) s.step(STEP, 0, 0);
      return s.dmgBy[s.cfg.content.weapons.findIndex((w) => w.id === 'kivilcim')];
    };
    expect(run(5)).toBeGreaterThan(run(0));
  });
  it('mods: çarpan ve eklemeler doğru birikir', () => {
    const s = mk();
    give(s, 'guc', 2); give(s, 'cevik', 2); give(s, 'keskin', 3); give(s, 'cift', 1); give(s, 'halkagucu', 2); give(s, 'zincirsure', 1); give(s, 'kenet', 2); give(s, 'uzuniz', 2);
    expect(s.mods.dmg).toBeCloseTo(1.24); expect(s.mods.cooldown).toBeCloseTo(0.92 ** 2);
    expect(s.mods.critChance).toBeCloseTo(0.12); expect(s.mods.count).toBe(1);
    expect(s.ringMult).toBeCloseTo(1.3);
    expect(s.trail.prm.life).toBeCloseTo(s.cfg.content.ring.trailLife * 1.2);
    expect(s.trail.prm.assistR).toBeCloseTo(s.cfg.content.ring.assistR + 16);
    expect(s.comboMultFor(3)).toBeGreaterThan(1 + s.cfg.content.ring.comboStep * 2 - 1e-9);
  });
  it('basit halka modu yükseltmeyle birlikte çalışır', () => {
    const s = mk();
    give(s, 'kenet', 1);
    s.setSimpleRing(true);
    expect(s.trail.prm.assistR).toBeCloseTo(s.cfg.content.ring.assistRSimple + 8);
  });
  it('Hız Ayağı hareketi, Mıknatıs toplama alanını, Bilgelik tecrübeyi artırır', () => {
    const dist = (lv: number) => { const s = mk(); if (lv) give(s, 'ayak', lv); for (let t = 0; t < 60; t++) s.step(STEP, 1, 0); return s.player.x; };
    expect(dist(5)).toBeGreaterThan(dist(0) * 1.2);
    const s = mk(); give(s, 'bilgelik', 5);
    const g = s.p.gems, i = g.spawn();
    g.c.x[i] = g.c.px[i] = s.player.x + 5; g.c.y[i] = g.c.py[i] = s.player.y; g.c.value[i] = 2; g.c.mag[i] = 0; g.c.v[i] = 0;
    for (let t = 0; t < 10; t++) s.step(STEP, 0, 0);
    expect(s.xp).toBeCloseTo(3);
  });
  it('Çift Atış: nişanlı silah +1 mermi atar', () => {
    const shots = (lv: number) => { const s = mk({ weapons: ['kivilcim'] }); if (lv) give(s, 'cift', lv); s.debugSpawn(1); const e = s.p.enemies.c; e.x[0] = e.px[0] = 100; e.y[0] = e.py[0] = 0; e.speed[0] = 0; for (let t = 0; t < 20; t++) s.step(STEP, 0, 0); return s.p.bullets.count; };
    expect(shots(1)).toBeGreaterThanOrEqual(shots(0) + 1);
  });
  it('kritik: Keskin Göz kritik sayısını artırır', () => {
    const crits = (lv: number) => { const s = mk({ weapons: ['kivilcim'] }); if (lv) give(s, 'keskin', lv); s.debugSpawn(60); for (let t = 0; t < 900; t++) s.step(STEP, 0, 0); return s.crits; };
    expect(crits(5)).toBeGreaterThan(crits(0));
  });
});

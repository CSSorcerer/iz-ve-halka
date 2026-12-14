import { describe, it, expect } from 'vitest';
import { Sim } from './sim';
import { STEP } from '../core/loop';
import { CONTENT, CHARACTERS, validateContent } from '../content';
import { defaultSave, upgrade } from '../core/save';
import { isCharacterUnlocked, recordUnlocks, selectedCharacter, unlockProgress } from './unlocks';
import { takeSnapshot, restoreSnapshot } from './snapshot';

const mk = (character: string, o: Partial<ConstructorParameters<typeof Sim>[0]> = {}) => new Sim({ seed: 3, enemies: 0, bulletsPerSec: 0, character, ...o });

describe('S25 karakterler', () => {
  it('3 karakter, içerik geçerli, ilki açık', () => {
    expect(validateContent()).toEqual([]);
    expect(CHARACTERS.map((c) => c.id).slice(0, 3)).toEqual(['gezgin', 'korrahibe', 'buzcizeri']);
    expect(CHARACTERS[0].unlock).toBeUndefined();
  });

  it('başlangıç silahı ve elementi karaktere göre', () => {
    const wid = (s: Sim) => s.weapons.map((w) => CONTENT.weapons[w.idx].id);
    expect(wid(mk('gezgin'))).toEqual(['kivilcim']);
    expect(wid(mk('korrahibe'))).toEqual(['kor']);
    const b = mk('buzcizeri');
    expect(wid(b)).toEqual(['ayaz']);
    expect(CONTENT.ring.elements[b.ringElem].id).toBe('buz');
    expect(wid(mk('yok'))).toEqual(['kivilcim']); // bilinmeyen → Gezgin
    expect(wid(mk('korrahibe', { weapons: ['simsek'] }))).toEqual(['simsek']); // açık liste önceliklidir
  });

  it('pasifler: Gezgin +1 yeniden çekme, Rahibe halka −%20, Buz Çizeri uzun iz ve yavaş', () => {
    const g = mk('gezgin'), k = mk('korrahibe'), b = mk('buzcizeri');
    expect(g.rerollsLeft).toBe(CONTENT.progression.rerolls + 1);
    expect(k.ringBase()).toBeCloseTo(g.ringBase() * 0.8, 5);
    expect(b.mods.trail).toBeCloseTo(1.5, 5);
    expect(b.mods.move).toBeCloseTo(0.92, 5);
    expect(b.trail.prm.life).toBeCloseTo(CONTENT.ring.trailLife * 1.5, 5);
    // yükseltmeler karakterin üstüne eklenir
    b.upLv.set('uzuniz', 1); b.recomputeMods();
    expect(b.mods.trail).toBeGreaterThan(1.5);
  });

  it('Kor Rahibe: izine değen düşman yanar', () => {
    const s = mk('korrahibe', { weapons: [] });
    for (let t = 0; t < 40; t++) s.step(STEP, 1, 0); // düz iz
    const e = s.p.enemies, i = e.spawn();
    e.c.x[i] = e.c.px[i] = s.trail.x[s.trail.start + 2]; e.c.y[i] = e.c.py[i] = s.trail.y[s.trail.start + 2];
    e.c.r[i] = 10; e.c.hp[i] = 1000; e.c.speed[i] = 0; e.c.kind[i] = 0;
    for (let t = 0; t < 20; t++) s.step(STEP, 0, 0);
    expect(s.trailBurns).toBeGreaterThan(0);
    expect(e.c.hp[e.indexOf(e.handle[i])]).toBeLessThan(1000);
    const g = mk('gezgin', { weapons: [] });
    for (let t = 0; t < 60; t++) g.step(STEP, 1, 0);
    expect(g.trailBurns).toBe(0);
  });

  it('açılma: istatistik eşiği, seçim doğrulaması, kalıcı kayıt', () => {
    const d = defaultSave();
    const kor = CHARACTERS[1], buz = CHARACTERS[2];
    expect(isCharacterUnlocked(kor, d)).toBe(false);
    d.character = 'korrahibe';
    expect(selectedCharacter(CHARACTERS, d).id).toBe('gezgin'); // kilitli seçim geçersiz
    d.stats.kills = 250;
    expect(unlockProgress(kor, d)).toEqual([250, 500]);
    d.stats.kills = 600; d.stats.bestTime = 301;
    expect(recordUnlocks(CHARACTERS, d).map((c) => c.id)).toEqual(['korrahibe', 'buzcizeri']);
    expect(selectedCharacter(CHARACTERS, d).id).toBe('korrahibe');
    d.stats.kills = 0; // kayıtla açılan kalıcı
    expect(isCharacterUnlocked(kor, d)).toBe(true);
    expect(isCharacterUnlocked(buz, d)).toBe(true);
    expect(recordUnlocks(CHARACTERS, d)).toEqual([]);
  });

  it('kayıt: karakter alanı eski kayıtta Gezgin, run anlık görüntüsü karakteri korur', () => {
    const old = upgrade({ version: 1, stats: { runs: 1 } })!;
    expect(old.character).toBe('gezgin');
    const s = mk('buzcizeri', { mortal: true, waves: true });
    for (let t = 0; t < 120; t++) s.step(STEP, 1, 0);
    const r = restoreSnapshot(JSON.parse(JSON.stringify(takeSnapshot(s))), { mortal: true, waves: true, enemies: 0 })!;
    expect(r.char.id).toBe('buzcizeri');
    expect(r.mods.move).toBeCloseTo(0.92, 5);
  });
});

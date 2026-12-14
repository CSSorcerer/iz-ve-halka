import { describe, it, expect } from 'vitest';
import { Sim } from './sim';
import { STEP } from '../core/loop';
import { CONTENT } from '../content';
import { takeSnapshot, restoreSnapshot } from './snapshot';
import { ghostFromRun, ghostLife, sanitizeGhost, GHOST, type GhostDef } from './ghost';
import { upgrade, SAVE_VERSION, defaultSave } from '../core/save';

const G: GhostDef = { char: 'korrahibe', weapon: 'kor', level: 4, elem: 'buz', time: 300 };
const mk = (cfg = {}) => new Sim({ seed: 35, waves: false, enemies: 0, bulletsPerSec: 0, cards: false, ...cfg });
const run = (s: Sim, sec: number, ix = 0, iy = 0) => { for (let i = 0; i < sec * 60; i++) s.step(STEP, ix, iy); };

describe('S35 yankı tanımı', () => {
  it('önceki run: en çok hasar veren silah, en çok halka kapatılan element, süre', () => {
    const s = mk({ weapons: ['kivilcim', 'kor'] });
    const ki = CONTENT.weapons.findIndex((w) => w.id === 'kor');
    s.dmgBy[ki] = 500; s.ringsByElem[2] = 4; s.tick = 6000;
    s.weapons.find((w) => w.idx === ki)!.level = 3;
    expect(ghostFromRun(s)).toEqual({ char: s.char.id, weapon: 'kor', level: 3, elem: CONTENT.ring.elements[2].id, time: 100 });
    expect(ghostFromRun(mk({ weapons: [] }))).toBeNull();
  });
  it('ömür önceki süreden, sınırlı; bozuk kayıt temizlenir', () => {
    expect(ghostLife(10)).toBe(GHOST.lifeMin);
    expect(ghostLife(300)).toBeCloseTo(180, 6);
    expect(ghostLife(9999)).toBe(GHOST.lifeMax);
    expect(sanitizeGhost({ weapon: 'kor', level: -3, time: 'x' })).toEqual({ char: '', weapon: 'kor', level: 1, elem: '', time: 0 });
    expect(sanitizeGhost({ level: 2 })).toBeNull();
    expect(sanitizeGhost(5)).toBeNull();
  });
});

describe('S35 yankı koşuda', () => {
  it('varsayılan yok; verilince oyuncuyu izler, düşmana ok atar ve halka kapatır', () => {
    expect(mk().ghost).toBeNull();
    const s = mk({ ghost: G, weapons: [] });
    s.debugSpawn(40, 0);
    run(s, 8, 1, 0);
    const gh = s.ghost!;
    expect(Math.hypot(gh.x - s.player.x, gh.y - s.player.y)).toBeLessThan(GHOST.orbit + 40);
    expect(gh.bolts).toBeGreaterThan(3);
    expect(gh.ringsClosed).toBe(1);
    expect(s.dmgBy[s.ghostSrc]).toBeGreaterThan(0);
    expect(s.damageReport().some((r) => r.name === 'Yankı')).toBe(true);
  });
  it('ömrü bitince söner ve saldırmaz', () => {
    const s = mk({ ghost: { ...G, time: 1 }, weapons: [] });
    run(s, GHOST.lifeMin + 0.5);
    expect(s.ghost!.alive).toBe(false);
    const d = s.dmgBy[s.ghostSrc];
    s.debugSpawn(30, 0);
    run(s, 3);
    expect(s.dmgBy[s.ghostSrc]).toBe(d);
  });
  it('yankı halkası Sonsuz Yılan\'ı sersemletmez', () => {
    const s = mk({ ghost: G, weapons: [] });
    const bi = CONTENT.bosses.findIndex((b) => b.id === 'sonsuz_yilan');
    s.spawnBoss(bi, s.player.x + 60, s.player.y);
    s.god = true;
    run(s, 7);
    expect(s.boss.stuns).toBe(0);
  });
  it('deterministik ve anlık görüntüde ömrüyle korunur', () => {
    const a = mk({ ghost: G, waves: true }), b = mk({ ghost: G, waves: true });
    run(a, 20, 1, 0.3); run(b, 20, 1, 0.3);
    expect(a.checksum()).toBe(b.checksum());
    expect(a.dmgBy[a.ghostSrc]).toBe(b.dmgBy[b.ghostSrc]);
    const r = restoreSnapshot(JSON.parse(JSON.stringify(takeSnapshot(a))), { waves: false, enemies: 0, bulletsPerSec: 0 })!;
    expect(r.ghost!.def).toEqual(G);
    expect(r.ghost!.life).toBeCloseTo(a.ghost!.life, 3);
    const n = restoreSnapshot(JSON.parse(JSON.stringify(takeSnapshot(mk()))), {})!;
    expect(n.ghost).toBeNull();
  });
});

describe('S35 kayıt', () => {
  it('yankı ve ayarı; eski kayıtta varsayılan', () => {
    expect(defaultSave().ghost).toBeNull();
    expect(defaultSave().settings.ghost).toBe(true);
    const d = upgrade({ version: SAVE_VERSION, ghost: G, settings: { ghost: false } })!;
    expect(d.ghost).toEqual(G);
    expect(d.settings.ghost).toBe(false);
    expect(upgrade({ version: SAVE_VERSION, ghost: 'bozuk' })!.ghost).toBeNull();
  });
});

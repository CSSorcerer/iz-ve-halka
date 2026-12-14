import { describe, expect, it } from 'vitest';
import { CONTENT, QUICK_SCALE, QUICK_XP, quickContent, validateContent } from '../content';
import { Sim } from './sim';
import { takeSnapshot, restoreSnapshot } from './snapshot';
import { ghostFromRun, ghostLife, Ghost } from './ghost';
import { defaultSave, upgrade } from '../core/save';

const base = { seed: 7, enemies: 0, waves: true, cards: false, mortal: true, trails: false };

describe('S52 hızlı kip', () => {
  it('içerik sıkışır: final boss 4:30, ara boss 2:30, evreler ve elitler yarı sürede', () => {
    const q = quickContent(CONTENT);
    expect(QUICK_SCALE).toBe(0.5);
    expect(validateContent(q)).toEqual([]);
    const finals = q.bosses.filter((b) => b.final), mids = q.bosses.filter((b) => !b.final);
    for (const b of finals) expect(b.at).toBe(270);
    for (const b of mids) expect(b.at).toBe(150);
    q.waves.phases.forEach((ph, k) => expect(ph.from).toBe(CONTENT.waves.phases[k].from * 0.5));
    expect(q.waves.elite.from).toBe(CONTENT.waves.elite.from * 0.5);
    expect(q.waves.elite.chance).toBeCloseTo(CONTENT.waves.elite.chance * 2);
    // aynı temel için tek nesne; sıkışmış içerik bir daha sıkışmaz; temel içerik değişmez
    expect(quickContent(CONTENT)).toBe(q);
    expect(quickContent(q)).toBe(q);
    expect(CONTENT.bosses.find((b) => b.final)!.at).toBe(540);
  });

  it('sim: aynı evrede aynı düşman canı, tecrübe eğrisi QUICK_XP ile', () => {
    const n = new Sim(base), q = new Sim({ ...base, quick: true });
    expect(n.cfg.content).toBe(CONTENT);
    n.wave.t = 540; q.wave.t = 270;
    expect(q.wave.hpMult()).toBeCloseTo(n.wave.hpMult());
    expect(q.wave.phase).toBe(n.wave.phase);
    for (const L of [1, 5, 10, 20, 30]) expect(Math.abs(q.xpFor(L) - n.xpFor(L) * QUICK_XP)).toBeLessThanOrEqual(1);
  });

  it('ara boss 2:30 civarında çıkar', () => {
    const s = new Sim({ ...base, quick: true });
    s.god = true;
    let at = -1;
    for (let k = 0; k < 160 * 60 && at < 0; k++) { s.step(1 / 60, 0, 0); if (s.boss.spawned > 0) at = s.wave.t; }
    expect(at).toBeGreaterThanOrEqual(150);
    expect(at).toBeLessThan(151);
  });

  it('kayıttan dönüşte kip korunur, içerik iki kez sıkışmaz; eski kayıt normal', () => {
    const s = new Sim({ ...base, quick: true });
    for (let k = 0; k < 120; k++) s.step(1 / 60, 1, 0);
    const snap = JSON.parse(JSON.stringify(takeSnapshot(s)));
    expect(snap.quick).toBe(true);
    const r = restoreSnapshot(snap, { ...base })!;
    expect(r.cfg.quick).toBe(true);
    expect(r.cfg.content.bosses.find((b) => b.final)!.at).toBe(270);
    const r2 = restoreSnapshot(snap, { ...r.cfg })!;
    expect(r2.cfg.content.bosses.find((b) => b.final)!.at).toBe(270);
    delete snap.quick;
    expect(restoreSnapshot(snap, { ...base })!.cfg.quick).toBe(false);
  });

  it('Yankı: hızlı run normal eşdeğeri süre kaydeder, hızlı run\'da ömür yarı', () => {
    const s = new Sim({ ...base, quick: true });
    for (let k = 0; k < 60 * 60; k++) s.step(1 / 60, 1, 0);
    const g = ghostFromRun(s)!;
    expect(g.time).toBe(120);
    const inQuick = new Ghost(new Sim({ ...base, quick: true }), g), inNormal = new Ghost(new Sim(base), g);
    expect(inNormal.lifeMax).toBe(ghostLife(120));
    expect(inQuick.lifeMax).toBeCloseTo(ghostLife(120) / 2);
  });

  it('kayıt: kip ve hızlı istatistikler; eski kayıtta normal ve 0', () => {
    const d = defaultSave();
    expect(d.mode).toBe('normal');
    expect(d.stats.quickBest).toBe(0);
    const old = JSON.parse(JSON.stringify(d));
    delete old.mode; delete old.stats.quickBest; delete old.stats.quickWins;
    const u = upgrade(old)!;
    expect(u.mode).toBe('normal');
    expect(u.stats.quickBest).toBe(0);
    expect(upgrade({ ...d, mode: 'quick' })!.mode).toBe('quick');
    expect(upgrade({ ...d, mode: 'tuhaf' })!.mode).toBe('normal');
  });
});

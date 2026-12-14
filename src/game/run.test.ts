import { describe, it, expect } from 'vitest';
import { Sim, PLAYER_R } from './sim';
import { takeSnapshot, restoreSnapshot, RESUME_IFRAMES } from './snapshot';
import { SaveManager, SAVE_KEY, defaultSave, type KeyValueStore } from '../core/save';
import { STEP } from '../core/loop';
import { botInput } from '../bot/bot';

const mk = (cfg = {}) => new Sim({ seed: 7, waves: false, enemies: 0, bulletsPerSec: 0, weapons: [], trails: false, mortal: true, ...cfg });
const run = (s: Sim, sec: number, ix = 0, iy = 0) => { for (let t = 0; t < sec * 60 && !s.ended; t++) s.step(STEP, ix, iy); };
type Hurt = { hurt: (j: number, b: number, t: number, src: number, a: number, b2: number, d: boolean) => number };

describe('oyuncu canı ve ölüm', () => {
  it('can içerikten gelir, başta dolu ve run sürüyor', () => {
    const s = mk();
    expect(s.hp).toBe(s.cfg.content.progression.playerHp + (s.char.add?.hp ?? 0)); // Gezgin +20 (S48)
    expect(s.hpMax).toBe(s.hp);
    expect(s.ended).toBeNull();
  });
  it('vuruş canı düşürür, dokunulmazlık ikinci vuruşu engeller', () => {
    const s = mk();
    expect(s.hurtPlayer(10)).toBe(true);
    expect(s.hp).toBe(s.hpMax - 10);
    expect(s.hurtPlayer(10)).toBe(false);
    expect(s.dmgTaken).toBe(10);
    run(s, 1.1);
    expect(s.hurtPlayer(10)).toBe(true);
    expect(s.hp).toBeCloseTo(s.hpMax - 20 + s.healed, 5); // arada can yenilenmesi (S14)
  });
  it('ölümlü değilken can düşmez (bot/yük testi etkilenmez)', () => {
    const s = mk({ mortal: false });
    expect(s.hurtPlayer(50)).toBe(true);
    expect(s.hp).toBe(s.hpMax);
    expect(s.ended).toBeNull();
  });
  it('god kipinde hasar yok', () => {
    const s = mk(); s.god = true;
    expect(s.hurtPlayer(50)).toBe(false);
    expect(s.hp).toBe(s.hpMax);
  });
  it('can bitince run biter, sim durur, can eksiye düşmez', () => {
    const s = mk();
    s.hurtPlayer(1000);
    expect(s.hp).toBe(0);
    expect(s.ended).toBe('dead');
    const t = s.tick, cs = s.checksum();
    s.step(STEP, 1, 0);
    expect(s.tick).toBe(t);
    expect(s.checksum()).toBe(cs);
    expect(s.hurtPlayer(5)).toBe(false);
    expect(s.dmgTaken).toBe(s.hpMax);
  });
  it('düşman teması can düşürür; durmadan kalan oyuncu ölür', () => {
    const s = mk();
    expect(s.spawnEnemy(0, 30, 0, 1)).toBe(true);
    run(s, 0.5);
    expect(s.hp).toBeLessThan(s.hpMax);
    run(s, 90);
    expect(s.ended).toBe('dead');
  });
  it('uzaktaki düşman zarar vermez', () => {
    const s = mk();
    s.spawnEnemy(2, 600, 0, 1);
    s.debugClearEnemies();
    run(s, 2);
    expect(s.hp).toBe(s.hpMax);
    expect(PLAYER_R).toBeGreaterThan(0);
  });
  it('sersemlemiş düşman temas hasarı vermez', () => {
    const s = mk();
    s.spawnEnemy(0, 30, 0, 1);
    s.p.enemies.c.stunT[0] = 5;
    run(s, 1);
    expect(s.hp).toBe(s.hpMax);
  });
  it('boss bölgesi hasarı içerikten (slam 25, nova 30)', () => {
    const s = mk({ waves: true });
    s.boss.spawn(0);
    run(s, 60);
    expect(s.hits).toBeGreaterThan(0);
    expect(s.dmgTaken).toBeGreaterThanOrEqual(25);
  });
});

describe('kazanma', () => {
  it('final boss ölünce run kazanılır; ara boss kazandırmaz', () => {
    const a = mk();
    a.boss.spawn(0);
    (a as unknown as Hurt).hurt(a.boss.index, 1e6, 0, a.ringSrc, 0, 1, false);
    a.p.enemies.flush();
    run(a, 0.1);
    expect(a.ended).toBeNull();
    const b = mk();
    b.boss.spawn(1);
    (b as unknown as Hurt).hurt(b.boss.index, 1e6, 0, b.ringSrc, 0, 1, false);
    b.p.enemies.flush();
    run(b, 0.1);
    expect(b.ended).toBe('won');
    const t = b.tick; b.step(STEP, 0, 0);
    expect(b.tick).toBe(t);
  });
  it('ölümlü değilken final boss run bitirmez (bot testleri)', () => {
    const s = mk({ mortal: false });
    s.boss.spawn(1);
    (s as unknown as Hurt).hurt(s.boss.index, 1e6, 0, s.ringSrc, 0, 1, false);
    s.p.enemies.flush();
    run(s, 0.1);
    expect(s.ended).toBeNull();
  });
});

describe('hasar dağılımı', () => {
  it('çoktan aza sıralı, paylar toplamı 1, sıfırlar yok', () => {
    const s = mk({ weapons: ['kivilcim', 'kor'] });
    const W = s.cfg.content.weapons, iv = W.findIndex((w) => w.id === 'kivilcim'), ik = W.findIndex((w) => w.id === 'kor');
    s.dmgBy[iv] = 30; s.dmgBy[ik] = 90; s.dmgBy[s.ringSrc] = 80;
    const r = s.damageReport();
    expect(r.map((x) => x.name)).toEqual(['Kor Topu', 'Halka', 'Kıvılcım']);
    expect(r.reduce((a, x) => a + x.frac, 0)).toBeCloseTo(1, 6);
    expect(mk().damageReport()).toEqual([]);
  });
});

describe('run kaydı (kaydet ve devam et)', () => {
  const play = (seed: number) => {
    const s = mk({ seed, waves: true, cards: true, weapons: ['kivilcim', 'kor'] });
    s.god = true; // bot kaçmıyor: ölmeden ilerlesin
    for (let t = 0; t < 60 * 70 && !s.ended; t++) {
      if (s.offer) s.pickCard(s.offer[0]);
      const [ix, iy] = botInput(s, t);
      s.step(STEP, ix, iy);
    }
    s.god = false; s.iframes = 0; s.hurtPlayer(20);
    return s;
  };
  it('anlık görüntü JSON\'dan geçer ve geri yüklenince durum korunur', () => {
    const s = play(3);
    const snap = JSON.parse(JSON.stringify(takeSnapshot(s)));
    const r = restoreSnapshot(snap, { waves: true, cards: true, mortal: true, enemies: 0, trails: false })!;
    expect(r).not.toBeNull();
    expect(r.level).toBe(s.level);
    expect(r.xp).toBe(s.xp);
    expect(r.kills).toBe(s.kills);
    expect(r.rings).toBe(s.rings);
    expect(r.hp).toBe(s.hp);
    expect(r.weapons.map((w) => [w.idx, w.level])).toEqual(s.weapons.map((w) => [w.idx, w.level]));
    expect([...r.upLv]).toEqual([...s.upLv]);
    expect(r.mods).toEqual(s.mods);
    expect(r.wave.t).toBeCloseTo(s.wave.t, 5);
    expect(r.player.x).toBeCloseTo(s.player.x, 3);
    expect(r.rerollsLeft).toBe(s.rerollsLeft);
    expect(Array.from(r.dmgBy)).toEqual(Array.from(s.dmgBy));
    expect(r.iframes).toBe(RESUME_IFRAMES);
    expect(r.p.enemies.count).toBe(0);
  });
  it('geri yüklenen run aynı tohumla deterministik ilerler ve çalışmaya devam eder', () => {
    const snap = JSON.parse(JSON.stringify(takeSnapshot(play(4))));
    const go = () => {
      const r = restoreSnapshot(snap, { waves: true, cards: true, mortal: true, enemies: 0, trails: false })!;
      for (let t = 0; t < 60 * 20 && !r.ended; t++) { if (r.offer) r.pickCard(r.offer[0]); r.step(STEP, Math.cos(t * 0.04), Math.sin(t * 0.04)); }
      expect(r.p.enemies.count).toBeGreaterThan(0);
      return r.checksum();
    };
    expect(go()).toBe(go());
  });
  it('boss savaşı ortasında kaydedilirse boss yeniden çıkar', () => {
    const s = mk({ waves: true });
    s.wave.t = 300;
    run(s, 2);
    expect(s.boss.active).toBe(0);
    const r = restoreSnapshot(JSON.parse(JSON.stringify(takeSnapshot(s))), { waves: true, mortal: true, enemies: 0, trails: false })!;
    expect(r.boss.active).toBe(-1);
    run(r, 6);
    expect(r.boss.active).toBe(0);
    expect(r.boss.spawned).toBeGreaterThanOrEqual(1);
  });
  it('bozuk / eski sürüm kayıt null döner, çökmez', () => {
    expect(restoreSnapshot(null)).toBeNull();
    expect(restoreSnapshot({ v: 99 })).toBeNull();
    expect(restoreSnapshot({ v: 1, rng: [1] })).toBeNull();
    expect(restoreSnapshot('x')).toBeNull();
  });
});

describe('kayıt dosyası', () => {
  const store = (init?: string): KeyValueStore & { m: Map<string, string> } => {
    const m = new Map<string, string>(); if (init) m.set(SAVE_KEY, init);
    return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: (k) => { m.delete(k); } };
  };
  it('run alanı kaydedilir ve okunur; eski kayıtta yoksa null', () => {
    const st = store(), a = new SaveManager(st);
    a.load();
    expect(a.data.run).toBeNull();
    a.data.run = { v: 1, x: 5 }; a.save();
    const b = new SaveManager(st); b.load();
    expect(b.data.run).toEqual({ v: 1, x: 5 });
    const old = defaultSave() as unknown as Record<string, unknown>;
    delete old.run; (old.stats as Record<string, unknown>) = { runs: 2, kills: 9, bestTime: 30 };
    const c = new SaveManager(store(JSON.stringify(old))); c.load();
    expect(c.data.run).toBeNull();
    expect(c.data.stats.wins).toBe(0);
    expect(c.data.stats.runs).toBe(2);
  });
});

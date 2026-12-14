import { describe, it, expect } from 'vitest';
import { Sim } from './sim';
import { STEP } from '../core/loop';
import { CONTENT, ACHIEVEMENTS, validateAchievements } from '../content';
import { takeSnapshot, restoreSnapshot } from './snapshot';
import { runSouls, awardSouls } from './soulTree';
import { upgrade, SAVE_VERSION, defaultSave } from '../core/save';
import { codexSeen, recordSeen, isSeen, dailyKey, dailySetup, claimDailyMult, recordDaily, checkAchievements, achProgress, DAILY_SOUL_MULT } from './meta34';

const mk = (cfg = {}) => new Sim({ seed: 34, waves: false, enemies: 0, bulletsPerSec: 0, ...cfg });

describe('S34 kodeks', () => {
  it('başlangıç silahı ve çağrılan düşman türleri görülür; kayda bir kez yazılır', () => {
    const s = mk();
    s.debugSpawn(30, 0);
    const seen = codexSeen(s);
    expect(seen).toContain(`weapon:${s.char.startWeapon}`);
    expect(seen.some((k) => k.startsWith('enemy:'))).toBe(true);
    const d = defaultSave();
    const n = recordSeen(d, seen);
    expect(n).toBe(seen.length);
    expect(recordSeen(d, seen)).toBe(0);
    expect(isSeen(d, 'weapon', s.char.startWeapon)).toBe(true);
  });
  it('boss, evrim, element ve birleşim girdileri; yalnız kodeksi olanlar', () => {
    const s = mk();
    s.spawnBoss(0, 100, 0);
    s.ringsByElem[0] = 1;
    s.fusion.byFusion[0] = 1;
    s.seenIds.add('weapon:yok_boyle');
    const seen = codexSeen(s);
    expect(seen).toContain(`boss:${CONTENT.bosses[0].id}`);
    expect(seen).toContain(`element:${CONTENT.ring.elements[0].id}`);
    expect(seen).toContain(`fusion:${CONTENT.ring.fusions[0].id}`);
    expect(seen).not.toContain('weapon:yok_boyle');
  });
  it('anlık görüntü karşılaşmaları ve günlük anahtarı korur', () => {
    const s = mk({ daily: '2026-12-14' });
    s.debugSpawn(10, 0);
    s.spawnBoss(1, 100, 0);
    const r = restoreSnapshot(JSON.parse(JSON.stringify(takeSnapshot(s))), { waves: false, enemies: 0, bulletsPerSec: 0 })!;
    expect(r.cfg.daily).toBe('2026-12-14');
    expect(codexSeen(r).sort()).toEqual(codexSeen(s).sort());
  });
});

describe('S34 günlük mücadele', () => {
  it('anahtar yerel tarihten; kurulum aynı gün aynı, günler arasında değişir', () => {
    expect(dailyKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    const a = dailySetup(CONTENT, '2026-12-14'), b = dailySetup(CONTENT, '2026-12-14');
    expect(a).toEqual(b);
    expect(CONTENT.characters.some((c) => c.id === a.character)).toBe(true);
    expect(CONTENT.maps.some((m) => m.id === a.map)).toBe(true);
    expect(CONTENT.runRules.some((r) => r.id === a.rule)).toBe(true);
    const keys = Array.from({ length: 20 }, (_, i) => dailySetup(CONTENT, `2026-12-${String(i + 1).padStart(2, '0')}`));
    expect(new Set(keys.map((k) => k.seed)).size).toBe(20);
    expect(new Set(keys.map((k) => `${k.character}|${k.map}|${k.rule}`)).size).toBeGreaterThan(5);
  });
  it('aynı günlük kurulum aynı oyunu verir (determinizm)', () => {
    const ds = dailySetup(CONTENT, '2026-12-14');
    const run = () => { const s = new Sim({ seed: ds.seed, character: ds.character, map: ds.map, rule: ds.rule, daily: ds.key, cards: false });
      for (let i = 0; i < 600; i++) s.step(STEP, 1, 0); return [s.kills, s.player.x, s.p.enemies.count]; };
    expect(run()).toEqual(run());
  });
  it('ruh ×1,5 günde bir kez; rekor güncellenir; başka gün ya da normal run bonussuz', () => {
    const d = defaultSave(), s = mk({ daily: '2026-12-14' });
    s.tick = 6000;
    expect(claimDailyMult(mk(), d, '2026-12-14')).toBe(1);
    expect(claimDailyMult(s, d, '2026-12-15')).toBe(1);
    expect(claimDailyMult(s, d, '2026-12-14')).toBe(DAILY_SOUL_MULT);
    expect(claimDailyMult(s, d, '2026-12-14')).toBe(1);
    expect(recordDaily(s, d, '2026-12-14')).toBe(true);
    expect(recordDaily(s, d, '2026-12-14')).toBe(false);
    expect(d.daily).toEqual({ key: '2026-12-14', best: 100, bonus: true, runs: 2 });
    s.tick = 36000; s.kills = 500;
    const base = runSouls(s);
    expect(awardSouls(s, defaultSave(), 1.5)).toBe(Math.round(base * 1.5));
    // ertesi gün sıfırlanır
    expect(claimDailyMult(mk({ daily: '2026-12-15' }), d, '2026-12-15')).toBe(1.5);
    expect(d.daily.best).toBe(0);
  });
});

describe('S34 başarımlar', () => {
  it('içerik geçerli; ruhlar 10–50; bozuk değerler yakalanır', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(20);
    expect(validateAchievements(CONTENT)).toEqual([]);
    const bad = validateAchievements({ ...CONTENT, achievements: [{ ...ACHIEVEMENTS[0], souls: 5, map: 'yok' }, { ...ACHIEVEMENTS[0], stat: 'x' as never }] }).join('|');
    expect(bad).toContain('10–50');
    expect(bad).toContain('bilinmeyen harita');
    expect(bad).toContain('tekrar');
    expect(bad).toContain('bilinmeyen koşul');
  });
  it('run ve toplam koşulları; bir kez verilir, ruhu ekler', () => {
    const d = defaultSave(), s = mk();
    d.stats.runs = 1;
    s.tick = 19200; s.bestRing = 22;
    const got = checkAchievements(CONTENT, s, d).map((a) => a.id);
    expect(got).toEqual(expect.arrayContaining(['ilk_iz', 'bes_dakika', 'kalabalik_halka']));
    expect(got).not.toContain('dev_halka');
    const sum = ACHIEVEMENTS.filter((a) => got.includes(a.id)).reduce((t, a) => t + a.souls, 0);
    expect(d.meta.souls).toBe(sum);
    expect(checkAchievements(CONTENT, s, d)).toEqual([]);
  });
  it('harita ve mühür koşulları; ilerleme gösterimi', () => {
    const d = defaultSave(), s = mk({ map: 'lav-ovasi', seal: 5 });
    s.ended = 'won';
    const got = checkAchievements(CONTENT, s, d).map((a) => a.id);
    expect(got).toEqual(expect.arrayContaining(['sabah', 'lav', 'muhur_5']));
    expect(got).not.toContain('tapinak');
    const d2 = defaultSave(); d2.stats.runs = 10;
    expect(achProgress(ACHIEVEMENTS.find((a) => a.id === 'on_run')!, d2)).toEqual([10, 25]);
    expect(achProgress(ACHIEVEMENTS.find((a) => a.id === 'sabah')!, d)).toEqual([1, 1]);
  });
});

describe('S34 kayıt', () => {
  it('eski kayıt yükselir; bozuk alanlar düzelir', () => {
    const d = upgrade({ version: SAVE_VERSION, meta: { souls: 5 } })!;
    expect(d.meta.seen).toEqual([]); expect(d.meta.ach).toEqual([]);
    expect(d.daily).toEqual({ key: '', best: 0, bonus: false, runs: 0 });
    const b = upgrade({ version: SAVE_VERSION, meta: { seen: ['a', 1, 'a'], ach: 'x' }, daily: { key: 3 } })!;
    expect(b.meta.seen).toEqual(['a']); expect(b.meta.ach).toEqual([]);
    expect(b.daily.key).toBe('');
  });
});

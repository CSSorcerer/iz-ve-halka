import { describe, it, expect } from 'vitest';
import { CONTENT } from '../content';
import { winJobs, baseWeapons, winRow, outliers, winReport, type WinResult } from './winrates';
import type { BalanceRun } from './balance';

const fake = (endT: number, won = false, bosses = 2): BalanceRun => ({ style: 'halkaci', seed: 1, result: won ? 'won' : 'dead', endT, levelAt: [], xpAt: [], hpAt: [], aliveAt: [],
  levelT: {}, boss: Array.from({ length: bosses }, () => ({ spawnT: 0, killT: -1 })), bossHpEnd: 0, kills: 0, rings: 0, ringShare: 0.5, dmgTaken: 0, healed: 0, hits: 0, level: 20, picks: [] });

describe('S47 kazanma oranı ölçümü', () => {
  it('iş listesi: her karakter × harita, her taban silah, zayıf oyuncu; deterministik', () => {
    const j = winJobs(CONTENT, 3);
    expect(j.filter((x) => x.group === 'karakter').length).toBe(CONTENT.characters.length * CONTENT.maps.length * 3);
    expect(j.filter((x) => x.group === 'silah').length).toBe(baseWeapons(CONTENT).length * 4);
    expect(baseWeapons(CONTENT)).not.toContain('yelpaze');
    expect(baseWeapons(CONTENT).every((id) => !CONTENT.weapons.find((w) => w.id === id)!.evolvedFrom)).toBe(true);
    expect(JSON.stringify(winJobs(CONTENT, 3))).toBe(JSON.stringify(j));
  });
  it('satır özeti: kazanma, ortalama/medyan süre, finale ulaşma', () => {
    const r = winRow('x', [fake(300, false, 1), fake(600, true), fake(500)]);
    expect(r).toMatchObject({ n: 3, win: 1 / 3, meanT: 1400 / 3, medT: 500, reachFinal: 2 / 3, level: 20 });
    expect(winRow('y', [fake(100), fake(200)]).medT).toBe(150);
  });
  it('aykırı değerler: süre ya da kazanma çok saparsa işaretlenir', () => {
    const rows = ['a', 'b', 'c', 'd'].map((k, i) => winRow(k, [fake([500, 510, 505, 380][i])]));
    rows.push(winRow('e', [fake(500, true)]));
    const o = outliers(rows);
    expect(o.get('d')).toBe('zayıf');
    expect(o.get('e')).toBe('güçlü');
    expect(o.has('a')).toBe(false);
  });
  it('rapor tüm tabloları içerir', () => {
    const res: WinResult[] = winJobs(CONTENT, 1).map((job, i) => ({ job, run: fake(400 + (i % 7) * 20, i % 5 === 0) }));
    const md = winReport(CONTENT, res, 'deneme');
    for (const h of ['Karakterler', 'Haritalar', 'Karakter × harita', 'Başlangıç silahı', 'zayıf oyuncu']) expect(md).toContain(h);
    for (const ch of CONTENT.characters) expect(md).toContain(ch.name);
  });
});

import { describe, it, expect } from 'vitest';
import { writeFileSync } from 'node:fs';
import { runBalance, summarize, balanceMarkdown, immortalContent, BALANCE_TARGETS as T, BOT_STYLES, type BalanceRun } from './balance';
import { Sim } from '../game/sim';
import { CONTENT } from '../content';

describe('denge botları', () => {
  it('kısa run: deterministik, hatasız, halkacı halka kullanır', () => {
    const a = runBalance('halkaci', 3, 60), b = runBalance('halkaci', 3, 60);
    expect(a).toEqual(b);
    expect(a.rings).toBeGreaterThan(5);
    expect(a.ringShare).toBeGreaterThan(0);
    expect(a.levelT[2]).toBeGreaterThan(T.level2[0]);
    expect(a.levelT[2]).toBeLessThan(T.level2[1]);
    for (const s of BOT_STYLES) expect(runBalance(s, 1, 20).endT).toBeGreaterThan(19);
  });
});

describe('S14 denge ayarları', () => {
  it('oyuncu hasar gövdesi görünenden küçük; temas, halka şifası, can yenilenmesi içerikte', () => {
    const s = new Sim({ mortal: true, waves: false, enemies: 0, weapons: [] });
    expect(s.hpMax).toBe(CONTENT.progression.playerHp + (CONTENT.characters[0].add?.hp ?? 0)); // Gezgin +20 (S48)
    s.hp = 50;
    for (let k = 0; k < 60; k++) s.step(1 / 60, 0, 0);
    expect(s.hp).toBeCloseTo(50 + CONTENT.progression.regen + (CONTENT.characters[0].add?.regen ?? 0), 1);
    expect(CONTENT.ring.healPerKill).toBeGreaterThan(0);
  });
  it('Dayanıklılık azami canı ve canı artırır; halka hasarı seviyeyle büyür', () => {
    const s = new Sim({ cards: true });
    const hp0 = s.hpMax, base1 = s.ringBase();
    s.upLv.set('can', 2); s.recomputeMods();
    expect(s.hpMax).toBe(hp0 + 40);
    expect(s.hp).toBe(hp0 + 40);
    s.level = 11;
    expect(s.ringBase()).toBeCloseTo(base1 * (1 + CONTENT.ring.perLevel * 10), 5);
  });
  it('boss çıkınca sıradan düşmanlar dağılır, elite kalır; savaş uzarsa kalabalık döner', () => {
    const s = new Sim({ seed: 2, enemies: 0, waves: true, weapons: [] });
    for (let k = 0; k < 40; k++) s.spawnEnemy(0, 300 + k * 5, 0, 1);
    s.p.enemies.c.elite[0] = 1;
    s.debugSpawnBoss(0);
    s.step(1 / 60, 0, 0);
    let regular = 0;
    for (let i = 0; i < s.p.enemies.count; i++) if (!s.p.enemies.c.boss[i] && !s.p.enemies.c.elite[i]) regular++;
    expect(regular).toBeLessThan(10); // dağıldı (dalga yeniden azar azar doldurur)
    expect(s.boss.crowd()).toBe(CONTENT.bosses[0].crowd);
    s.boss.fightT = (CONTENT.bosses[0].crowdFor ?? 0) + 1;
    expect(s.boss.crowd()).toBe(1);
  });
});

// Tam denge ölçümü (her tip 4 tohum, ~1 dk). CI'da BALANCE=1 ile çalışır, rapor dosyaya yazılır.
describe.skipIf(!process.env.BALANCE)('denge hedefleri (tam run)', () => {
  it('hedefler tutuyor', async () => {
    const all: Record<string, BalanceRun[]> = {};
    const tick = () => new Promise((r) => setTimeout(r, 0)); // uzun hesap arasında işçiyi nefes aldır (vitest RPC zaman aşımı)
    for (const s of BOT_STYLES) { all[s] = []; for (const k of [1, 2, 3, 4]) { all[s].push(runBalance(s, k)); await tick(); } }
    all['halkaci (ölümsüz)'] = [];
    for (const k of [1, 2, 3, 4]) { all['halkaci (ölümsüz)'].push(runBalance('halkaci', k, 780, { content: immortalContent() })); await tick(); }
    const md = balanceMarkdown(all);
    writeFileSync('denge-raporu.md', md + '\n');
    console.log(md);
    const h = summarize(all.halkaci), o = summarize(all.orta), k = summarize(all.kacan), im = summarize(all['halkaci (ölümsüz)']);
    expect(h.avgLevel2).toBeGreaterThan(T.level2[0]);
    expect(h.avgLevel2).toBeLessThan(T.level2[1]);
    expect(h.avgLevel5).toBeGreaterThanOrEqual(T.levelAt5[0]);
    expect(h.avgLevel5).toBeLessThanOrEqual(T.levelAt5[1]);
    expect(h.ringShare).toBeGreaterThanOrEqual(T.ringShare);
    expect(h.midKilled).toBeGreaterThanOrEqual(T.midBossKill);
    expect(h.midFight).toBeGreaterThanOrEqual(T.midBossFight[0]);
    expect(h.midFight).toBeLessThanOrEqual(T.midBossFight[1]);
    expect(k.midKilled).toBeLessThanOrEqual(T.kiterMidKill);
    expect(h.avgEndT - o.avgEndT).toBeGreaterThanOrEqual(T.skillGap);
    expect(im.finalKilled).toBeGreaterThanOrEqual(T.finalKillImmortal);
    expect(im.finalFight).toBeGreaterThanOrEqual(T.finalBossFight[0]);
    expect(im.finalFight).toBeLessThanOrEqual(T.finalBossFight[1]);
  }, 600000);
});

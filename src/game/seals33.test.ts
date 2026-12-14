import { describe, it, expect } from 'vitest';
import { Sim } from './sim';
import { STEP } from '../core/loop';
import { CONTENT, combineMods, runModsFor, validateRunMods, SEALS, RUN_RULES } from '../content';
import { takeSnapshot, restoreSnapshot } from './snapshot';
import { runSouls } from './soulTree';
import { upgrade, SAVE_VERSION, defaultSave } from '../core/save';

const mk = (cfg = {}) => new Sim({ seed: 33, waves: false, enemies: 0, bulletsPerSec: 0, ...cfg });
const avg = (s: Sim, f: (i: number) => number) => { const e = s.p.enemies; let t = 0; for (let i = 0; i < e.count; i++) t += f(i); return t / e.count; };

describe('S33 içerik', () => {
  it('10 mühür seviyesi, 8 kural; geçerli; bozuk değerler yakalanır', () => {
    expect(SEALS.length).toBe(10);
    expect(RUN_RULES.length).toBe(8);
    expect(validateRunMods(SEALS, RUN_RULES)).toEqual([]);
    const e = validateRunMods([{ ...SEALS[0], mods: { enemyHp: 9, mul: { yok: 2 } as never } }], [{ ...RUN_RULES[0], minus: '' }]).join('|');
    expect(e).toContain('enemyHp');
    expect(e).toContain('geçersiz çarpan');
    expect(e).toContain('10 seviye');
    expect(e).toContain('metin eksik');
  });
  it('birleştirme: çarpanlar çarpılır, uyarı/ruh toplanır, mühürler birikir', () => {
    const m = combineMods([{ enemyHp: 1.1, mul: { ring: 1.2 }, soul: 0.1 }, { enemyHp: 1.1, mul: { ring: 1.5 }, bossWarn: -0.2, soul: 0.1, noElites: true }]);
    expect(m.enemyHp).toBeCloseTo(1.21, 6);
    expect(m.mul.ring).toBeCloseTo(1.8, 6);
    expect(m.bossWarn).toBeCloseTo(-0.2, 6);
    expect(m.soul).toBeCloseTo(0.2, 6);
    expect(m.noElites).toBe(true);
    const lv4 = runModsFor(SEALS, RUN_RULES, 4);
    expect(lv4.enemyHp).toBeCloseTo(1.1, 6); expect(lv4.eliteChance).toBe(2); expect(lv4.heal).toBe(0.75); expect(lv4.enemySpeed).toBe(1);
    expect(runModsFor(SEALS, RUN_RULES, 0, 'cam_top').mul.ring).toBe(1.3);
  });
});

describe('S33 mühür kuralları koşuda', () => {
  it('düşman canı ve hızı artar (bosslar hariç), boss canı ayrı artar', () => {
    const a = mk(), b = mk({ seal: 10 });
    a.debugSpawn(60, 0); b.debugSpawn(60, 0);
    expect(avg(b, (i) => b.p.enemies.c.hpMax[i]) / avg(a, (i) => a.p.enemies.c.hpMax[i])).toBeCloseTo(1.1, 2);
    expect(avg(b, (i) => b.p.enemies.c.speed[i]) / avg(a, (i) => a.p.enemies.c.speed[i])).toBeGreaterThan(1.03);
    b.boss.spawn(0);
    expect(b.p.enemies.c.hp[b.boss.index]).toBeCloseTo(CONTENT.bosses[0].hp * 1.2, 3);
    expect(b.boss.hpFrac).toBeCloseTo(1, 6);
  });
  it('boss uyarısı kısalır ama 1 sn altına inmez', () => {
    const first = (seal: number) => {
      const s = mk({ seal });
      s.boss.spawn(0);
      let min = Infinity, firstLen = -1;
      for (let t = 0; t < 60 * 30; t++) {
        s.p.enemies.c.x[s.boss.index] = s.player.x + 400;
        s.step(STEP, 0, 0);
        for (const z of s.boss.zones) if (z.kind && !z.fired) { min = Math.min(min, z.t1 - z.t0); if (firstLen < 0) firstLen = z.t1 - z.t0; }
      }
      return [firstLen, min];
    };
    const [a] = first(0), [b, minB] = first(3);
    const w0 = CONTENT.bosses[0].phases[0].attacks[0].warn;
    expect(a).toBe(Math.round(w0 * 60));
    expect(b).toBe(Math.round(Math.max(1, w0 - 0.2) * 60));
    expect(minB).toBeGreaterThanOrEqual(60);
  });
  it('iyileşme −%25, kapatma yardımı −%30, kart yenileme yok, iz −%10', () => {
    const a = mk({ mortal: true }), b = mk({ mortal: true, seal: 10 });
    a.hp = b.hp = 50;
    expect(b.heal(20) / a.heal(20)).toBeCloseTo(0.75, 6);
    expect(b.trail.prm.assistR / a.trail.prm.assistR).toBeCloseTo(0.7, 6);
    expect(b.rerollsLeft).toBe(0);
    expect(a.rerollsLeft).toBeGreaterThan(0);
    expect(b.trail.prm.life / a.trail.prm.life).toBeCloseTo(0.9, 6);
  });
  it('düşman sayısı +%20 ve elitler iki kat (dalga modunda)', () => {
    const f = (seal: number) => { const s = mk({ waves: true, seal }); for (let t = 0; t < 60 * 100; t++) s.step(STEP, Math.cos(t * 0.01), Math.sin(t * 0.01)); return s.p.enemies.count; };
    expect(f(10) / f(0)).toBeGreaterThan(1.12);
    expect(runModsFor(SEALS, RUN_RULES, 2).eliteChance).toBe(2);
  }, 30000);
});

describe('S33 run kuralı kartları', () => {
  it('Cam Top: halka +%30, can −%30; Sessiz Silah: silah −%50', () => {
    const a = mk(), b = mk({ rule: 'cam_top' }), c = mk({ rule: 'sessiz_silah' });
    expect(b.mods.ring / a.mods.ring).toBeCloseTo(1.3, 6);
    expect(b.hpMax).toBe(Math.round(a.hpMax * 0.7));
    expect(c.mods.dmg / a.mods.dmg).toBeCloseTo(0.5, 6);
    expect(c.mods.ring / a.mods.ring).toBeCloseTo(1.5, 6);
  });
  it('Tek Element: yalnız başlangıç elementi seçilebilir', () => {
    const s = mk({ rule: 'tek_element', character: 'korrahibe' });
    const k = CONTENT.ring.elements.findIndex((e) => e.id === 'ates');
    expect(s.ringElem).toBe(k);
    expect(s.ringElems.filter(Boolean).length).toBe(1);
    expect(s.setRingElement((k + 1) % s.ringElems.length)).toBe(false);
    s.cycleRingSelection(); s.cycleRingSelection();
    expect(s.ringElem).toBe(k);
  });
  it('Kalabalık Sofra: elit ve sandık yok, taşlar değerli', () => {
    const s = mk({ rule: 'kalabalik_sofra' });
    s.debugSpawn(5, 0);
    s.wave.makeElite(0);
    expect(s.p.enemies.c.elite[0]).toBe(0);
    expect(s.run.gems).toBe(1.5);
  });
  it('Boss Avcısı: boss canı ve boss\'a hasar +%25', () => {
    const s = mk({ rule: 'boss_avcisi', weapons: [] });
    s.boss.spawn(0);
    const i = s.boss.index, c = s.p.enemies.c, b = CONTENT.bosses[0];
    expect(c.hp[i]).toBeCloseTo(b.hp * 1.25, 3);
    const hp0 = c.hp[i];
    (s as unknown as { hurt: (j: number, b: number, t: number, src: number, a: number, b2: number, d: boolean) => number }).hurt(i, 10, 0, s.ringSrc, 0, 1, false);
    expect(hp0 - c.hp[i]).toBeCloseTo(10 * b.ringMult * 1.25, 3);
  });
  it('ruh: mühür ve kural çarpanı; anlık görüntü mühür ve kuralı korur', () => {
    const s = mk({ seal: 5, rule: 'acgozlu', waves: true, mortal: true });
    s.kills = 500;
    for (let t = 0; t < 60 * 20; t++) s.step(STEP, 1, 0);
    expect(runSouls(s)).toBe(Math.floor((Math.floor(s.time / 10) + 10) * 1.5 * 1.1));
    const r = restoreSnapshot(JSON.parse(JSON.stringify(takeSnapshot(s))), { waves: true, mortal: true })!;
    expect(r.cfg.seal).toBe(5);
    expect(r.cfg.rule).toBe('acgozlu');
    expect(r.run.enemyCount).toBeCloseTo(1.15 * 1, 6);
  });
  it('kayıt: mühür alanları varsayılan ve sınırlı', () => {
    expect(defaultSave().meta.sealMax).toBe(0);
    expect(defaultSave().seal).toBe(0);
    const u = upgrade({ version: SAVE_VERSION, meta: { sealMax: 42 }, seal: 99 })!;
    expect(u.meta.sealMax).toBe(10);
    expect(u.seal).toBe(0);
  });
});

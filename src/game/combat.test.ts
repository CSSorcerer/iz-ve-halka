import { describe, it, expect } from 'vitest';
import { Sim, FX_LINE } from './sim';
import { STEP } from '../core/loop';
import { CONTENT, type WeaponDef } from '../content';

/** Tek silahlı, düşman çağırmayan test simi. */
function sim(w: Partial<WeaponDef> & { id: string }, extra = {}) {
  const def: WeaponDef = { name: w.id, behavior: 'nova', dmgType: 'physical', rate: 1, speed: 0, life: 0.2, dmg: 1, radius: 100, maxLevel: 5, ...w };
  const s = new Sim({ seed: 4, enemies: 0, bulletsPerSec: 0, content: { ...CONTENT, weapons: [def] }, weapons: [def.id], ...extra });
  s.weapons[0].cd = 0; // ilk tick'te ateş
  return s;
}
function put(s: Sim, x: number, y: number, hp: number, kind = 0, speed = 0) {
  const e = s.p.enemies, i = e.spawn();
  e.c.x[i] = e.c.px[i] = x; e.c.y[i] = e.c.py[i] = y;
  e.c.r[i] = 10; e.c.hp[i] = hp; e.c.speed[i] = speed; e.c.kind[i] = kind;
  return e.handle[i];
}
const hp = (s: Sim, h: number) => s.p.enemies.c.hp[s.p.enemies.indexOf(h)];
const steps = (s: Sim, n: number) => { for (let t = 0; t < n; t++) s.step(STEP, 0, 0); };

describe('otomatik silah', () => {
  it('nişanlı mermi en yakın düşmana gider ve vurur; menzil dışına ateş etmez', () => {
    const s = sim({ id: 'k', behavior: 'aim', speed: 500, life: 1, dmg: 3, radius: 5, range: 300, critChance: 0 });
    const far = put(s, 0, 900, 100);
    steps(s, 30);
    expect(s.p.bullets.count).toBe(0);
    const near = put(s, 200, 0, 100);
    steps(s, 60);
    expect(hp(s, near)).toBeLessThan(100);
    expect(hp(s, far)).toBe(100);
    expect(s.dmgBy[0]).toBeGreaterThan(0);
  });
  it('delme: aynı mermi sıradaki düşmanları da vurur', () => {
    const s = sim({ id: 'k', behavior: 'aim', speed: 400, life: 2, dmg: 1, radius: 6, range: 500, pierce: 2, rate: 99, critChance: 0 });
    const hs = [put(s, 100, 0, 50), put(s, 160, 0, 50), put(s, 220, 0, 50), put(s, 280, 0, 50)];
    steps(s, 90);
    expect(hs.map((h) => hp(s, h))).toEqual([49, 49, 49, 50]);
  });
  it('seviye hasarı artırır, addWeapon seviye atlatır', () => {
    const s = sim({ id: 'n', dmg: 2, dmgPerLevel: 0.5, rate: 99 });
    s.addWeapon('n'); // seviye 2 → 2 × 1,5 = 3
    expect(s.weapons[0].level).toBe(2);
    const h = put(s, 50, 0, 100);
    steps(s, 30);
    expect(hp(s, h)).toBe(97);
    expect(s.addWeapon('yok')).toBe(false);
  });
  it('zincir şimşek sıçrar, aynı düşmanı iki kez vurmaz', () => {
    const s = sim({ id: 'z', behavior: 'chain', dmgType: 'lightning', dmg: 2, range: 200, chains: 5, jump: 120, rate: 99 });
    const hs = [put(s, 100, 0, 50), put(s, 200, 0, 50), put(s, 300, 0, 50), put(s, 600, 0, 50)];
    steps(s, 30);
    expect(hs.map((h) => hp(s, h))).toEqual([48, 48, 48, 50]);
    let lines = 0;
    for (let k = 0; k < s.fxCount; k++) if (s.fxKind[k] === FX_LINE) lines++;
    expect(lines).toBe(3);
  });
});

describe('hasar: kritik, zırh, direnç', () => {
  it('kritik çarpanı uygulanır', () => {
    const s = sim({ id: 'n', dmg: 2, critChance: 1, critMult: 3, rate: 99 });
    const h = put(s, 50, 0, 100);
    steps(s, 30);
    expect(hp(s, h)).toBe(94);
    expect(s.crits).toBe(1);
  });
  it('direnç ve zırh: Tank (ateş %25 direnç, zırh 2)', () => {
    const s = sim({ id: 'n', dmgType: 'fire', dmg: 8, rate: 99 });
    const h = put(s, 50, 0, 12, 2);
    steps(s, 30);
    expect(hp(s, h)).toBeCloseTo(12 - (8 * 0.75 - 2), 4);
  });
  it('zırh vuruşun en az %20\'sini geçirir', () => {
    const s = sim({ id: 'n', dmg: 1, rate: 99 });
    const h = put(s, 50, 0, 12, 2);
    steps(s, 30);
    expect(hp(s, h)).toBeCloseTo(12 - 0.2, 4);
  });
  it('negatif direnç = zayıflık (Koşucu buza +%25)', () => {
    const s = sim({ id: 'n', dmgType: 'ice', dmg: 4, rate: 99 });
    const h = put(s, 50, 0, 100, 1);
    steps(s, 30);
    expect(hp(s, h)).toBeCloseTo(95, 4);
  });
});

describe('durum etkileri', () => {
  it('yanma: süre boyunca hasar verir, zırhı yok sayar', () => {
    const s = sim({ id: 'n', dmgType: 'fire', dmg: 0.0001, rate: 99, status: { kind: 'burn', chance: 1, dur: 1, power: 4 } });
    const h = put(s, 50, 0, 100, 0);
    steps(s, 200);
    expect(hp(s, h)).toBeCloseTo(96, 0);
    expect(s.dmgBy[0]).toBeCloseTo(4, 1);
  });
  it('donma yavaşlatır, sersemleme durdurur', () => {
    const run = (status?: WeaponDef['status']) => {
      const s = sim({ id: 'n', dmg: 0.0001, radius: 400, rate: 99, status });
      const h = put(s, 300, 0, 100, 0, 100);
      steps(s, 30); // 0,5 sn
      return 300 - s.p.enemies.c.x[s.p.enemies.indexOf(h)];
    };
    const free = run(), frozen = run({ kind: 'freeze', chance: 1, dur: 5, power: 0.5 }), stun = run({ kind: 'stun', chance: 1, dur: 5, power: 1 });
    expect(frozen).toBeGreaterThan(free * 0.4);
    expect(frozen).toBeLessThan(free * 0.65);
    expect(stun).toBeLessThan(free * 0.15);
  });
  it('çekilme: düşman vuruş noktasına çekilir', () => {
    const s = sim({ id: 'n', dmg: 0.0001, radius: 400, rate: 99, status: { kind: 'pull', chance: 1, dur: 0.5, power: 300 } });
    const h = put(s, 300, 0, 100, 0, 0);
    steps(s, 30);
    expect(s.p.enemies.c.x[s.p.enemies.indexOf(h)]).toBeLessThan(200);
  });
  it('zayıflama sonraki vuruşların hasarını artırır', () => {
    const s = sim({ id: 'n', dmg: 2, rate: 0.5, status: { kind: 'weaken', chance: 1, dur: 5, power: 0.5 } });
    const h = put(s, 50, 0, 100);
    steps(s, 25);
    expect(hp(s, h)).toBe(98);
    steps(s, 30);
    expect(hp(s, h)).toBe(95);
  });
  it('şans 0 ise etki uygulanmaz', () => {
    const s = sim({ id: 'n', dmg: 0.0001, rate: 99, status: { kind: 'stun', chance: 0, dur: 5, power: 1 } });
    const h = put(s, 50, 0, 100);
    steps(s, 30);
    expect(s.p.enemies.c.stunT[s.p.enemies.indexOf(h)]).toBe(0);
  });
});

describe('tecrübe taşları', () => {
  it('ölen düşman taş düşürür; mıknatısla toplanır; seviye atlanır', () => {
    const s = sim({ id: 'n', dmg: 100, radius: 200, rate: 99 });
    for (let k = 0; k < 6; k++) put(s, 150 + k * 3, 0, 1, 2); // Tank: xp 3
    steps(s, 1);
    expect(s.kills).toBe(6);
    s.step(STEP, 0, 0);
    expect(s.p.gems.count).toBeGreaterThanOrEqual(1);
    let total = 0;
    for (let i = 0; i < s.p.gems.count; i++) total += s.p.gems.c.value[i];
    expect(total).toBe(18);
    expect(s.xp).toBe(0);
    for (let t = 0; t < 120; t++) s.step(STEP, 1, 0); // taşlara yürü
    expect(s.p.gems.count).toBe(0);
    // 18 xp: seviye 1→2 ve 2→3 (eğri içerikten), kalanı tecrübede
    expect(s.level).toBe(3);
    expect(s.xp).toBe(18 - s.xpFor(1) - s.xpFor(2));
    expect(s.pendingLevelUps).toBe(2);
  });
  it('yakın taşlar birleşir, değer korunur', () => {
    const s = sim({ id: 'n', rate: 99 });
    const drop = (s as unknown as { dropGem(x: number, y: number, v: number): void }).dropGem.bind(s);
    for (let k = 0; k < 40; k++) drop(500 + (k % 5) * 3, 500 + Math.floor(k / 5) * 3, 1);
    for (let k = 0; k < 10; k++) drop(-800 + k * 200, -800, 2);
    s.step(STEP, 0, 0); s.step(STEP, 0, 0);
    steps(s, 30);
    const g = s.p.gems;
    let total = 0;
    for (let i = 0; i < g.count; i++) total += g.c.value[i];
    expect(total).toBe(60);
    expect(g.count).toBeLessThanOrEqual(10 + 4);
  });
  it('tecrübe eğrisi artan', () => {
    const s = sim({ id: 'n' });
    let prev = 0;
    for (let L = 1; L < 40; L++) { const n = s.xpFor(L); expect(n).toBeGreaterThan(prev); prev = n; }
  });
});

describe('determinizm (silahlı)', () => {
  it('tüm silahlar açık: aynı tohum aynı durum', () => {
    const run = () => {
      const s = new Sim({ seed: 11, enemies: 250, bulletsPerSec: 0, weapons: ['kivilcim', 'kor', 'ayaz', 'simsek', 'bosluk'] });
      for (let t = 0; t < 900; t++) s.step(STEP, Math.cos(t / 50), Math.sin(t / 70));
      return s;
    };
    const a = run(), b = run();
    expect(a.checksum()).toBe(b.checksum());
    expect(a.kills).toBeGreaterThan(20);
    expect(a.level).toBeGreaterThan(1);
  });
});

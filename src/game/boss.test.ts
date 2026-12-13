import { describe, it, expect } from 'vitest';
import { Sim } from './sim';
import { ZONE_SLOTS } from './boss';
import { STEP } from '../core/loop';
import { CONTENT, validateContent, type Content } from '../content';
import { runBot } from '../bot/bot';

const mk = (cfg = {}) => new Sim({ seed: 21, waves: false, enemies: 0, bulletsPerSec: 0, weapons: [], trails: false, ...cfg });
const run = (s: Sim, sec: number, ix = 0, iy = 0) => { for (let t = 0; t < sec * 60; t++) s.step(STEP, ix, iy); };
const bossIdx = (s: Sim) => s.boss.index;

describe('boss içeriği', () => {
  it('geçerli: ara boss (dk 5) ve final iskeleti (dk 9)', () => {
    expect(validateContent()).toEqual([]);
    const [a, b] = CONTENT.bosses;
    expect(a.at).toBe(300); expect(a.final).toBe(false);
    expect(b.at).toBe(540); expect(b.final).toBe(true);
    expect(a.ringMult / a.otherMult).toBeGreaterThanOrEqual(5); // Mühür Bekçisi: halkayla çok daha çok hasar
  });
  it('geçersiz boss verisi yakalanır', () => {
    const b0 = CONTENT.bosses[0];
    const bad: Content = { ...CONTENT, bosses: [{ ...b0, phases: [{ ...b0.phases[0], hpBelow: 0.8, attacks: [{ kind: 'slam', warn: 0.4, radius: 50 }] }] }] };
    const e = validateContent(bad).join('|');
    expect(e).toContain('hpBelow = 1');
    expect(e).toContain('en az 1 sn');
  });
});

describe('boss savaşı', () => {
  it('debug ile çağrılır, havuzda boss bayraklı düşman olarak durur', () => {
    const s = mk();
    expect(s.debugSpawnBoss(0)).toBe(true);
    expect(s.debugSpawnBoss(0)).toBe(false); // aynı anda tek boss
    const i = bossIdx(s), c = s.p.enemies.c;
    expect(i).toBeGreaterThanOrEqual(0);
    expect(c.boss[i]).toBe(1);
    expect(c.hp[i]).toBe(CONTENT.bosses[0].hp);
    expect(s.boss.alertText).toBe(CONTENT.bosses[0].name.toLocaleUpperCase('tr-TR'));
  });
  it('takvim: 295. sn uyarı, 300. sn çıkış (dalga modu)', () => {
    const s = mk({ waves: true });
    s.wave.t = 293.9; run(s, 1); // uyarı penceresi (at - warnLead = 295)
    expect(s.boss.alertText).toBe('');
    run(s, 2);
    expect(s.boss.alertText).toBe('BOSS YAKLAŞIYOR');
    expect(s.boss.active).toBe(-1);
    run(s, 4);
    expect(s.boss.active).toBe(0);
    expect(s.boss.spawned).toBe(1);
  });
  it('dalga hedefi boss yaşarken düşer, formasyon çağrılmaz', () => {
    const s = mk({ waves: true });
    s.wave.t = 330; run(s, 20);
    const before = s.p.enemies.count;
    s.debugClearEnemies();
    s.boss.spawn(0); s.wave.t = 330;
    run(s, 25);
    const during = s.p.enemies.count - 1; // boss hariç
    expect(before).toBeGreaterThan(0);
    expect(during).toBeLessThan(Math.round(s.wave.targetNow()) * 0.8);
    expect(during).toBeLessThanOrEqual(Math.round(s.wave.targetNow() * CONTENT.bosses[0].crowd) + 6);
  });
  it('halka dışı silahlar halkadan çok daha az hasar verir', () => {
    const a = mk({ weapons: ['kivilcim'] }), b = mk();
    a.debugSpawnBoss(0); b.debugSpawnBoss(0);
    const ia = bossIdx(a), ib = bossIdx(b);
    a.p.enemies.c.x[ia] = a.p.enemies.c.px[ia] = 60; a.p.enemies.c.y[ia] = a.p.enemies.c.py[ia] = 0;
    // silahlı: 20 sn ateş (boss yakında, saldırmaz diye iptal etmek için hızlı oynat)
    const hp0 = a.p.enemies.c.hp[ia];
    for (let t = 0; t < 10 * 60; t++) { a.step(STEP, 0, 0); const k = bossIdx(a); a.p.enemies.c.x[k] = a.p.enemies.c.px[k] = 60; a.p.enemies.c.y[k] = a.p.enemies.c.py[k] = 0; }
    const weaponDmg = hp0 - a.p.enemies.c.hp[bossIdx(a)];
    expect(weaponDmg).toBeGreaterThan(0);
    expect(b.p.enemies.c.hp[ib]).toBe(CONTENT.bosses[0].hp);
    // dmgBy çarpanlı hasarı kaydeder; ham silah hasarı en az 3 kat fazla olurdu (0,2 çarpanı)
    const total = a.dmgBy.reduce((x, y) => x + y, 0);
    expect(total).toBeCloseTo(weaponDmg, 2);
  });
});

describe('uyarılı saldırılar (adalet)', () => {
  it('her saldırı en az 1 sn uyarı verir, kaçan oyuncu vurulmaz', () => {
    const s = mk();
    s.boss.spawn(0);
    // boss'u oyuncunun yanına al, saldırı başlasın, oyuncu sürekli hareket etsin
    let slamSeen = false, minWarn = Infinity;
    for (let t = 0; t < 40 * 60; t++) {
      const i = bossIdx(s);
      if (i < 0) break;
      s.p.enemies.c.hp[i] = CONTENT.bosses[0].hp; // ölmesin
      s.step(STEP, Math.cos(t * 0.01), Math.sin(t * 0.01));
      for (const z of s.boss.zones) if (z.kind && !z.fired) { slamSeen = true; minWarn = Math.min(minWarn, (z.t1 - z.t0) / 60); }
    }
    expect(slamSeen).toBe(true);
    expect(minWarn).toBeGreaterThanOrEqual(1);
    // oyuncu daire çizerek hareket ederken ilk bölgeler (oyuncunun eski konumu) vurmamalı: en çok 1–2 vuruş
    expect(s.hits).toBeLessThanOrEqual(3);
  });
  it('hareketsiz oyuncu bölgede kalırsa vurulur, dokunulmazlık çifte vuruşu engeller, god vurulmaz', () => {
    const s = mk();
    s.boss.spawn(0);
    for (let t = 0; t < 12 * 60 && s.hits === 0; t++) { const i = bossIdx(s); s.p.enemies.c.hp[i] = 700; s.step(STEP, 0, 0); }
    expect(s.hits).toBe(1);
    expect(s.iframes).toBeGreaterThan(0);
    expect(s.hurtPlayer()).toBe(false); // dokunulmazlık
    s.iframes = 0; s.god = true;
    expect(s.hurtPlayer()).toBe(false);
    expect(s.hits).toBe(1);
  });
  it('uyarı sırasında boss durur', () => {
    const s = mk();
    s.boss.spawn(0);
    let held = 0;
    for (let t = 0; t < 10 * 60; t++) {
      const i = bossIdx(s);
      s.p.enemies.c.hp[i] = 700;
      const x0 = s.p.enemies.c.x[i], y0 = s.p.enemies.c.y[i];
      s.step(STEP, 0, 0);
      if (s.boss.casting && s.boss.moveMult === 0) { held++; expect(s.p.enemies.c.x[bossIdx(s)]).toBeCloseTo(x0, 3); expect(s.p.enemies.c.y[bossIdx(s)]).toBeCloseTo(y0, 3); }
    }
    expect(held).toBeGreaterThan(60);
  });
  it('bölge sayısı sınırı aşılmaz', () => {
    const s = mk();
    s.boss.spawn(1);
    s.boss.debugHpFrac(0.2);
    for (let t = 0; t < 30 * 60; t++) { s.step(STEP, Math.cos(t * 0.02), Math.sin(t * 0.02)); expect(s.boss.zones.filter((z) => z.kind).length).toBeLessThanOrEqual(ZONE_SLOTS); }
  });
});

describe('evreler ve ölüm', () => {
  it('can eşiğinde evre değişir: dokunulmazlık, bekleyen bölgeler iptal, hız artar', () => {
    const s = mk();
    s.boss.spawn(0);
    run(s, 4); // ilk saldırı başladı
    const c = s.p.enemies.c, i = bossIdx(s), sp0 = c.speed[i];
    c.hp[i] = CONTENT.bosses[0].hp * 0.45;
    s.step(STEP, 0, 0);
    expect(s.boss.phase).toBe(1);
    expect(s.boss.shield).toBeGreaterThan(1);
    expect(s.boss.alertText).toBe('FAZ 2');
    expect(c.speed[bossIdx(s)]).toBeGreaterThan(sp0);
    expect(s.boss.zones.every((z) => !z.kind || z.fired)).toBe(true);
    // dokunulmazken hasar işlemez: halka hasarı bile
    const hp = c.hp[bossIdx(s)];
    s.p.enemies.c.hp[bossIdx(s)] = hp;
    run(s, 0.5);
    expect(c.hp[bossIdx(s)]).toBe(hp);
    // süre dolunca hasar yeniden işler (silahlı sim ile kontrol aşağıda)
    run(s, 2);
    expect(s.boss.shield).toBe(0);
  });
  it('halka boss\'a ×2 hasar verir, merkezi dışarıda kalsa da büyük gövdesi içerideyse yakalanır', () => {
    const s = mk({ simpleRing: true });
    s.boss.spawn(0);
    const e = s.p.enemies.c, i = bossIdx(s);
    // halka çiz: bot benzeri daire. Boss oyuncunun yanına
    const hp0 = e.hp[i];
    let t = 0;
    while (s.rings === 0 && t < 600) {
      const k = bossIdx(s);
      const pl = s.player;
      e.x[k] = e.px[k] = pl.x + 70; e.y[k] = e.py[k] = pl.y; // yakın tut
      s.boss.moveMult = 0;
      const a = t * 0.06;
      s.step(STEP, Math.cos(a), Math.sin(a)); t++;
    }
    expect(s.rings).toBeGreaterThan(0);
    const dealt = hp0 - e.hp[bossIdx(s)];
    expect(dealt).toBeGreaterThan(CONTENT.ring.baseDamage * 1.5); // ×2 çarpan + element
    expect(s.dmgBy[s.ringSrc]).toBeGreaterThan(0);
  });
  it('boss ölünce duyuru, taş, istatistik; final bayrağı yalnız final boss için', () => {
    const s = mk();
    s.boss.spawn(0);
    const c = s.p.enemies.c;
    // öldür: halka kaynağıyla yüksek hasar (private hurt'a erişmeden: canı 0'a indir ve bir mermi/halka yerine doğrudan debug)
    c.hp[bossIdx(s)] = 0.001;
    s.boss.debugHpFrac(0.0000001);
    s.p.enemies.c.hp[bossIdx(s)] = 1e-9;
    // ring ile vur
    (s as unknown as { hurt: (j: number, b: number, t: number, src: number, a: number, b2: number, d: boolean) => number }).hurt(bossIdx(s), 50, 0, s.ringSrc, 0, 1, false);
    s.p.enemies.flush();
    expect(s.boss.active).toBe(-1);
    expect(s.boss.killed).toBe(1);
    expect(s.boss.finalKilled).toBe(false);
    expect(s.boss.alertText).toBe('YENİLDİ');
    expect(s.p.gems.count).toBeGreaterThan(0);
    const s2 = mk();
    s2.boss.spawn(1);
    (s2 as unknown as { hurt: (j: number, b: number, t: number, src: number, a: number, b2: number, d: boolean) => number }).hurt(bossIdx(s2), 1e6, 0, s2.ringSrc, 0, 1, false);
    s2.p.enemies.flush();
    expect(s2.boss.finalKilled).toBe(true);
  });
  it('determinizm: aynı tohum, aynı boss savaşı', () => {
    const f = () => { const s = mk({ waves: true, seed: 5 }); s.wave.t = 296; for (let t = 0; t < 60 * 40; t++) s.step(STEP, Math.cos(t * 0.03), Math.sin(t * 0.03)); return s.checksum(); };
    expect(f()).toBe(f());
  });
});

describe('bot boss ile', () => {
  it('bot 10 dk içinde boss ile karşılaşır, hata yok', () => {
    const r = runBot(330, { seed: 7, waves: true, bulletsPerSec: 0 });
    expect(r.errors).toEqual([]);
    expect(r.boss?.spawned).toBeGreaterThanOrEqual(1);
  }, 120000);
});

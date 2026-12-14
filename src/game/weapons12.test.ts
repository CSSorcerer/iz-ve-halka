import { describe, it, expect } from 'vitest';
import { Sim, FX_BEAM, FX_NOVA } from './sim';
import { STEP } from '../core/loop';
import { CONTENT, WEAPONS } from '../content';

function put(s: Sim, x: number, y: number, hp = 1e5) {
  const e = s.p.enemies, i = e.spawn();
  e.c.x[i] = e.c.px[i] = x; e.c.y[i] = e.c.py[i] = y;
  e.c.r[i] = 10; e.c.hp[i] = hp; e.c.speed[i] = 0; e.c.kind[i] = 0;
  return e.handle[i];
}
const hp = (s: Sim, h: number) => s.p.enemies.c.hp[s.p.enemies.indexOf(h)];
const mk = (id: string) => new Sim({ seed: 4, enemies: 0, bulletsPerSec: 0, weapons: [id] });
const run = (s: Sim, ticks: number) => { for (let t = 0; t < ticks; t++) s.step(STEP, 0, 0); };
const wi = (id: string) => WEAPONS.findIndex((w) => w.id === id);

describe('S19: 12 aktif silah', () => {
  it('12 gerçek silah, hepsi 5 seviye ve kartta var; davranışlar çeşitli', () => {
    const real = WEAPONS.filter((w) => w.behavior !== 'loadtest' && !w.evolvedFrom);
    expect(real.length).toBe(12);
    for (const w of real) {
      expect(w.maxLevel).toBe(5);
      expect(CONTENT.abilities.some((a) => a.weapon === w.id)).toBe(true);
    }
    expect(new Set(real.map((w) => w.behavior)).size).toBeGreaterThanOrEqual(9);
  });

  it('her silah tek başına düşmana hasar verir', () => {
    for (const w of WEAPONS) {
      if (w.behavior === 'loadtest') continue; // evrim silahları da tek başına sınanır
      const s = mk(w.id);
      // mayın: düşman oyuncunun yanına gelsin; diğerleri menzilin içinde
      const h = put(s, w.behavior === 'mine' ? 20 : w.behavior === 'orbit' ? (w.range ?? 80) : 60, 0);
      run(s, 300);
      expect(hp(s, h), w.id).toBeLessThan(1e5);
      expect(s.dmgBy[wi(w.id)], w.id).toBeGreaterThan(0);
    }
  });

  it('Yörünge: bıçaklar oyuncunun çevresinde döner, seviyeyle sayı artar', () => {
    const s = mk('yorunge');
    run(s, 20);
    const b = s.p.bullets;
    const w = WEAPONS[wi('yorunge')];
    expect(b.count).toBe(w.count);
    for (let i = 0; i < b.count; i++) expect(Math.hypot(b.c.x[i], b.c.y[i])).toBeCloseTo(w.range!, 0);
    expect(s.shotCount(w, 3)).toBe(w.count! + 1);
    expect(s.shotCount(w, 5)).toBe(w.count! + 2);
  });

  it('Hilal: gider ve geri döner (herkesi deler)', () => {
    const s = mk('hilal');
    const hs = [put(s, 120, 0), put(s, 200, 0), put(s, 280, 0)];
    run(s, 19);
    expect(s.p.bullets.count).toBe(1);
    let far = 0;
    for (let t = 0; t < 200 && s.p.bullets.count > 0; t++) { run(s, 1); if (s.p.bullets.count) far = Math.max(far, s.p.bullets.c.x[0]); }
    expect(far).toBeGreaterThan(250);
    for (const h of hs) expect(hp(s, h)).toBeLessThan(1e5);
    expect(s.p.bullets.count).toBe(0); // döndü ve kayboldu
  });

  it('Işın: hattaki düşmanlara bir kez vurur, hat dışındakine vurmaz', () => {
    const s = mk('isin');
    const a = put(s, 100, 0), b = put(s, 300, 4), off = put(s, 300, 120);
    run(s, 20);
    expect(hp(s, a)).toBeLessThan(1e5);
    expect(hp(s, b)).toBeLessThan(1e5);
    expect(hp(s, off)).toBe(1e5);
    expect([...s.fxKind].includes(FX_BEAM)).toBe(true);
  });

  it('Göktaşı: uyarı süresince hasar yok, sonra alan patlaması + sersemletme', () => {
    const s = mk('goktasi');
    const h = put(s, 200, 0), near = put(s, 240, 30);
    run(s, 22);
    expect(s.p.bullets.count).toBe(WEAPONS[wi('goktasi')].count);
    expect(hp(s, h)).toBe(1e5);
    run(s, 60);
    expect(hp(s, h)).toBeLessThan(1e5);
    expect(hp(s, near)).toBeLessThan(1e5);
    expect([...s.fxKind].includes(FX_NOVA)).toBe(true);
  });

  it('Mayın: yere kalır, düşman yaklaşınca patlar; sahadaki sayı sınırlı', () => {
    const s = mk('mayin');
    for (let t = 0; t < 360; t++) s.step(STEP, 1, 0); // yürürken arkasına bırakır
    expect(s.p.bullets.count).toBe(WEAPONS[wi('mayin')].count);
    let m = 0; // en yeni mayın (oyuncuya en yakın; uzaktaki düşman öne taşınır)
    for (let i = 1; i < s.p.bullets.count; i++) if (s.p.bullets.c.x[i] > s.p.bullets.c.x[m]) m = i;
    const x = s.p.bullets.c.x[m], y = s.p.bullets.c.y[m];
    const h = put(s, x + 20, y);
    run(s, 6);
    expect(hp(s, h)).toBeLessThan(1e5);
  });

  it('Sis Halesi: yarıçap içindekilere sürekli hasar, dışındakine yok', () => {
    const s = mk('sis');
    const inn = put(s, 50, 0), out = put(s, 200, 0);
    run(s, 120);
    expect(hp(s, inn)).toBeLessThan(1e5 - 3);
    expect(hp(s, out)).toBe(1e5);
    expect(s.auraR).toBeGreaterThan(0);
    s.removeWeapon('sis');
    expect(s.auraR).toBe(0);
  });

  it('tüm silahlarla dalgalı run deterministik ve hatasız', () => {
    const go = () => {
      const s = new Sim({ seed: 11, waves: true, weapons: WEAPONS.filter((w) => w.behavior !== 'loadtest' && !w.evolvedFrom).map((w) => w.id) });
      for (let t = 0; t < 2400; t++) { const a = t * 0.03; s.step(STEP, Math.cos(a), Math.sin(a)); }
      return s.checksum();
    };
    expect(go()).toBe(go());
  });
});

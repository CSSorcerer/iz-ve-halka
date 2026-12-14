import { describe, it, expect } from 'vitest';
import { Sim } from './sim';
import { STEP } from '../core/loop';
import { CONTENT, CHARACTERS, validateContent } from '../content';
import { takeSnapshot, restoreSnapshot } from './snapshot';

const mk = (character: string, o: Partial<ConstructorParameters<typeof Sim>[0]> = {}) => new Sim({ seed: 5, enemies: 0, bulletsPerSec: 0, weapons: [], character, ...o });
function put(s: Sim, x: number, y: number, hp = 1e4) {
  const e = s.p.enemies, i = e.spawn();
  e.c.x[i] = e.c.px[i] = x; e.c.y[i] = e.c.py[i] = y;
  e.c.r[i] = 10; e.c.hp[i] = hp; e.c.speed[i] = 0; e.c.kind[i] = 0;
  return e.handle[i];
}
function oneRing(s: Sim, R = 95) {
  const w = 260 * s.mods.move / R, start = s.rings;
  for (let t = 0; t < 600 && s.rings === start; t++) { const a = w * t * STEP; s.step(STEP, Math.cos(a), Math.sin(a)); }
}

describe('S26 karakterler: Sürat Ruhu, Mühürcü, Çift Gölge', () => {
  it('6 karakter, içerik geçerli, açılma koşulları farklı', () => {
    expect(validateContent()).toEqual([]);
    expect(CHARACTERS.length).toBe(6);
    expect(CHARACTERS.slice(3).map((c) => c.id)).toEqual(['suratruhu', 'muhurcu', 'ciftgolge']);
    for (const c of CHARACTERS.slice(1)) expect(c.unlock).toBeTruthy();
  });

  it('Sürat Ruhu: hızlı, kısa iz, uzun zincir', () => {
    const s = mk('suratruhu'), g = mk('gezgin');
    expect(s.mods.move).toBeCloseTo(1.35, 5);
    expect(s.trail.prm.life).toBeLessThan(g.trail.prm.life * 0.85);
    for (let t = 0; t < 60; t++) { s.step(STEP, 1, 0); g.step(STEP, 1, 0); }
    expect(s.player.x).toBeGreaterThan(g.player.x * 1.3);
    expect(s.mods.comboWindow).toBe(1);
  });

  it('Mühürcü: halka mühre dönüşür, içine giren düşman hasar alır ve yavaşlar; en çok 2 mühür', () => {
    const s = mk('muhurcu');
    oneRing(s);
    expect(s.rings).toBe(1);
    const live = s.mech.seals.filter((q) => q.n >= 3);
    expect(live.length).toBe(1);
    // mührün merkezine düşman koy
    const h = put(s, live[0].cx, live[0].cy);
    for (let t = 0; t < 70; t++) s.step(STEP, 0, 0);
    const i = s.p.enemies.indexOf(h);
    expect(s.p.enemies.c.hp[i]).toBeLessThan(1e4);
    expect(s.p.enemies.c.slowT[i]).toBeGreaterThan(0);
    expect(s.mech.sealHits).toBeGreaterThan(0);
    oneRing(s); oneRing(s);
    expect(s.rings).toBe(3);
    expect(s.mech.seals.length).toBe(2);
    expect(s.mech.seals.every((q) => q.n >= 3)).toBe(true);
    // diğer karakterlerde mühür yok
    const g = mk('gezgin'); oneRing(g);
    expect(g.mech.seals.length).toBe(0);
  });

  it('Çift Gölge: gölge aynada yürür; ayrılıp buluşunca iki iz halka olur ve içindekileri vurur', () => {
    const s = mk('ciftgolge');
    // hedef: oyuncunun altında, aynanın ortasında
    const h = put(s, 0, 110);
    expect(s.mech.shadowOn).toBe(true);
    for (let t = 0; t < 40; t++) s.step(STEP, 1, 0); // sağa: gölge sola
    expect(s.mech.apart).toBe(true);
    expect(s.mech.shadowX).toBeLessThan(s.mech.ax);
    expect(s.mech.shadowX + s.player.x).toBeCloseTo(2 * s.mech.ax, 3);
    for (let t = 0; t < 50; t++) s.step(STEP, 0, 1); // aşağı
    for (let t = 0; t < 120 && s.mech.shadowRings === 0; t++) s.step(STEP, -1, 0); // sola: buluşma
    expect(s.mech.shadowRings).toBe(1);
    expect(s.rings).toBeGreaterThanOrEqual(1);
    expect(s.p.enemies.c.hp[s.p.enemies.indexOf(h)]).toBeLessThan(1e4);
    expect(mk('gezgin').mech.shadowOn).toBe(false);
  });

  it('S48: Çift Gölge küçük gidip gelmeyle halka kapatmaz; iki gölge halkası arasında bekleme var', () => {
    const sh = CHARACTERS.find((c) => c.id === 'ciftgolge')!.shadow!;
    expect(sh.split).toBeGreaterThan(sh.meetR * 1.6);
    expect(sh.cd).toBeGreaterThan(0);
    const loop = (s: Sim, out: number) => { // sağa `out` adım, aşağı, sola buluşana dek
      for (let t = 0; t < out; t++) s.step(STEP, 1, 0);
      for (let t = 0; t < 50; t++) s.step(STEP, 0, 1);
      for (let t = 0; t < 160 && s.mech.apart; t++) s.step(STEP, -1, 0);
    };
    const a = mk('ciftgolge');
    loop(a, 8); // gölge ile arası split'e varmadan döner
    expect(a.mech.shadowRings).toBe(0);
    const b = mk('ciftgolge');
    loop(b, 40);
    expect(b.mech.shadowRings).toBe(1);
    loop(b, 40); // hemen ikinci tur: bekleme sürüyor
    expect(b.mech.shadowRings).toBe(1);
    for (let t = 0; t < Math.ceil(sh.cd! / STEP); t++) b.step(STEP, 0, 0);
    loop(b, 40);
    expect(b.mech.shadowRings).toBe(2);
  });

  it('determinizm ve kayıt: Çift Gölge ve Mühürcü dalgalı run aynı tohumda aynı; anlık görüntüden devam', () => {
    const go = (ch: string) => {
      const s = new Sim({ seed: 31, enemies: 0, waves: true, mortal: true, character: ch });
      s.god = true;
      for (let t = 0; t < 60 * 30; t++) { const a = t * 0.025; s.step(STEP, Math.cos(a), Math.sin(a * 0.7)); }
      return [s.kills, s.rings, s.mech.shadowRings, s.mech.sealHits, s.player.x];
    };
    for (const ch of ['ciftgolge', 'muhurcu']) expect(go(ch)).toEqual(go(ch));
    const s = mk('ciftgolge', { mortal: true });
    for (let t = 0; t < 30; t++) s.step(STEP, 1, 0);
    const r = restoreSnapshot(JSON.parse(JSON.stringify(takeSnapshot(s))), { enemies: 0, mortal: true })!;
    expect(r.char.id).toBe('ciftgolge');
    expect(r.mech.ax).toBeCloseTo(r.player.x, 3);
    expect(CONTENT.characters.find((c) => c.id === 'muhurcu')!.seals!.max).toBe(2);
  });
});

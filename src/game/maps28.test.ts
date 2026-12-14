import { describe, it, expect } from 'vitest';
import { Sim } from './sim';
import { STEP } from '../core/loop';
import { MAPS, validateContent } from '../content';
import { Terrain } from './terrain';

const mk = (map: string, o: Partial<ConstructorParameters<typeof Sim>[0]> = {}) => new Sim({ seed: 8, enemies: 0, bulletsPerSec: 0, weapons: [], map, ...o });
/** Haritada başlangıca en yakın göletin merkezi. */
function nearestPool(t: Terrain): [number, number, number] {
  const out = new Float32Array(6 * 48), n = t.poolsInRect(-1500, -1500, 1500, 1500, out);
  let best: [number, number, number] = [0, 0, 0], bd = Infinity;
  for (let i = 0; i < n; i++) { const d = Math.hypot(out[i * 6], out[i * 6 + 1]); if (d < bd) { bd = d; best = [out[i * 6], out[i * 6 + 1], out[i * 6 + 2]]; } }
  return best;
}

describe('S28 haritalar: Lav Ovası, Buz Gölü', () => {
  it('dört harita, her birinin 3–4 özel düşmanı, içerik geçerli', () => {
    expect(validateContent()).toEqual([]);
    expect(MAPS.map((m) => m.id)).toEqual(['gece-bozkiri', 'sutunlar-tapinagi', 'lav-ovasi', 'buz-golu']);
    for (const m of MAPS) expect(m.enemies!.length).toBeGreaterThanOrEqual(3);
    for (const id of ['magma', 'kayici']) expect(MAPS.some((m) => m.enemies!.includes(id))).toBe(true);
  });

  it('göletler deterministik ve başlangıç boş', () => {
    const t = new Terrain(MAPS[2].terrain, 3);
    expect(t.inPool(0, 0)).toBe(false);
    const [x, y] = nearestPool(t);
    expect(t.inPool(x, y)).toBe(true);
    expect(new Terrain(MAPS[2].terrain, 3).inPool(x, y)).toBe(true);
  });

  it('lav: oyuncu dokunulmazlıkta da yanar, iz iki kat uzun yaşar, düşman da yanar', () => {
    const s = mk('lav-ovasi', { mortal: true });
    const [x, y] = nearestPool(s.terrain);
    s.player.x = s.player.px = x; s.player.y = s.player.py = y;
    s.iframes = 5;
    const hp0 = s.hp;
    for (let t = 0; t < 60; t++) s.step(STEP, 0, 0);
    expect(s.onPool).toBe(true);
    expect(s.hp).toBeLessThan(hp0 - 5);
    expect(s.lavaDmg).toBeGreaterThan(5);
    // iz: lavda bırakılan noktanın ömrü uzun
    const life = s.trail.prm.life;
    for (let t = 0; t < 8; t++) s.step(STEP, 1, 0);
    expect(s.onPool).toBe(true);
    const last = s.trail.end - 1;
    expect(s.trail.t[last] - s.time).toBeGreaterThan(life * 0.7); // normalde ≤ 0
    // düşman lavda yanar
    const e = s.p.enemies, q = e.spawn();
    e.c.x[q] = e.c.px[q] = x + 10; e.c.y[q] = e.c.py[q] = y + 10; e.c.r[q] = 8; e.c.hp[q] = 1000; e.c.speed[q] = 0; e.c.kind[q] = 0;
    const h = e.handle[q];
    s.god = true;
    for (let t = 0; t < 60; t++) s.step(STEP, 0, 0);
    expect(e.c.hp[e.indexOf(h)]).toBeLessThan(1000);
    expect(s.dmgBy[s.envSrc]).toBeGreaterThan(0);
    expect(s.damageReport().some((r) => r.name === 'Arazi')).toBe(true);
  });

  it('buz: oyuncu kayar (yön değiştirmesi yavaş) ve daha hızlı', () => {
    const turn = (map: string) => {
      const s = mk(map);
      if (map === 'buz-golu') { const [x, y] = nearestPool(s.terrain); s.player.x = s.player.px = x; s.player.y = s.player.py = y; }
      for (let t = 0; t < 40; t++) s.step(STEP, 1, 0);
      const v0 = s.player.vx;
      for (let t = 0; t < 12; t++) s.step(STEP, -1, 0);
      return { v0, v1: s.player.vx, on: s.onPool };
    };
    const ice = turn('buz-golu'), grass = turn('gece-bozkiri');
    expect(ice.on).toBe(true);
    expect(MAPS[3].terrain!.pools!.speedMult!).toBeGreaterThan(1);
    expect(grass.v1).toBeLessThan(0); // normal zeminde çoktan döndü
    expect(ice.v1).toBeGreaterThan(0); // buzda hâlâ sağa kayıyor
  });

  it('determinizm: lav ve buz haritasında dalgalı run aynı', () => {
    const go = (map: string) => {
      const s = new Sim({ seed: 12, enemies: 0, waves: true, mortal: true, map });
      s.god = true;
      for (let t = 0; t < 60 * 25; t++) { const a = t * 0.02; s.step(STEP, Math.cos(a), Math.sin(a)); }
      return [s.kills, s.rings, s.player.x, s.lavaTime, s.dmgBy[s.envSrc]];
    };
    for (const m of ['lav-ovasi', 'buz-golu']) expect(go(m)).toEqual(go(m));
  }, 30000);
});

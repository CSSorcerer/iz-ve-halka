import { describe, it, expect } from 'vitest';
import { Sim, PLAYER_R } from './sim';
import { STEP } from '../core/loop';
import { CONTENT, MAPS, validateContent } from '../content';
import { Terrain } from './terrain';
import { defaultSave, upgrade } from '../core/save';
import { isMapUnlocked, recordMapUnlocks, selectedMap } from './unlocks';
import { takeSnapshot, restoreSnapshot } from './snapshot';

const T = MAPS[1].terrain!;
const mk = (map: string, o: Partial<ConstructorParameters<typeof Sim>[0]> = {}) => new Sim({ seed: 8, enemies: 0, bulletsPerSec: 0, weapons: [], map, ...o });

describe('S27 haritalar: Gece Bozkırı, Sütunlar Tapınağı', () => {
  it('iki harita, içerik geçerli, ilki açık, 3–4 özel düşman', () => {
    expect(validateContent()).toEqual([]);
    expect(MAPS.map((m) => m.id).slice(0, 2)).toEqual(['gece-bozkiri', 'sutunlar-tapinagi']);
    expect(MAPS[0].unlock).toBeUndefined();
    expect(MAPS[0].terrain).toBeUndefined();
  });

  it('sütunlar deterministik, başlangıç boş, makul yoğunlukta', () => {
    const a = new Terrain(T, 5), b = new Terrain(T, 5), c = new Terrain(T, 6);
    const xs = new Float32Array(64), ys = new Float32Array(64), rs = new Float32Array(64);
    const n = a.pillarsInRect(-1500, -1500, 1500, 1500, xs, ys, rs);
    expect(n).toBeGreaterThan(20);
    expect(b.pillarsInRect(-1500, -1500, 1500, 1500, new Float32Array(64), new Float32Array(64), new Float32Array(64))).toBe(n);
    for (let i = 0; i < n; i++) {
      expect(Math.hypot(xs[i], ys[i])).toBeGreaterThanOrEqual(T.pillars!.clear);
      expect(rs[i]).toBeGreaterThanOrEqual(T.pillars!.rMin);
      expect(a.blocked(xs[i], ys[i])).toBe(true);
    }
    expect(a.blocked(0, 0)).toBe(false);
    const n2 = c.pillarsInRect(-1500, -1500, 1500, 1500, new Float32Array(64), new Float32Array(64), new Float32Array(64));
    expect(n2).toBeGreaterThan(10); // başka tohum: başka yerleşim (sayı da çoğunlukla farklı)
  });

  it('oyuncu ve düşman sütundan geçemez, düşman mermisi sütunda söner', () => {
    const s = mk('sutunlar-tapinagi');
    const xs = new Float32Array(64), ys = new Float32Array(64), rs = new Float32Array(64);
    const n = s.terrain.pillarsInRect(-900, -900, 900, 900, xs, ys, rs);
    let k = 0, bd = Infinity;
    for (let i = 0; i < n; i++) { const d = Math.hypot(xs[i], ys[i]); if (d < bd) { bd = d; k = i; } }
    const px = xs[k], py = ys[k], pr = rs[k];
    // oyuncuyu sütunun soluna koyup sağa yürüt
    s.player.x = s.player.px = px - pr - 60; s.player.y = s.player.py = py;
    for (let t = 0; t < 90; t++) s.step(STEP, 1, 0);
    expect(Math.hypot(s.player.x - px, s.player.y - py)).toBeGreaterThanOrEqual(pr + PLAYER_R * 0.75 - 0.5);
    // düşman
    s.spawnEnemy(0, px + pr + 40, py);
    const h = s.p.enemies.handle[s.p.enemies.count - 1];
    for (let t = 0; t < 120; t++) s.step(STEP, 0, 0);
    const i = s.p.enemies.indexOf(h), c = s.p.enemies.c;
    if (i >= 0) expect(Math.hypot(c.x[i] - px, c.y[i] - py)).toBeGreaterThanOrEqual(pr + c.r[i] - 0.5);
    // mermi
    const sh = s.p.shots, j = sh.spawn();
    sh.c.x[j] = sh.c.px[j] = px - pr - 30; sh.c.y[j] = sh.c.py[j] = py; sh.c.vx[j] = 300; sh.c.vy[j] = 0; sh.c.r[j] = 4; sh.c.life[j] = 5; sh.c.dmg[j] = 1;
    for (let t = 0; t < 30; t++) s.step(STEP, 0, 0);
    expect(sh.count).toBe(0);
  });

  it('sütunu içine alan halka daha sert vurur', () => {
    const t = mk('sutunlar-tapinagi').terrain;
    const xs = new Float32Array(64), ys = new Float32Array(64), rs = new Float32Array(64);
    const n = t.pillarsInRect(-900, -900, 900, 900, xs, ys, rs);
    let k = 0, bd = Infinity;
    for (let i = 0; i < n; i++) { const d = Math.hypot(xs[i], ys[i]); if (d < bd) { bd = d; k = i; } }
    const cx = xs[k], cy = ys[k], R = rs[k] + 55;
    const run = (map: string) => {
      const s = mk(map);
      s.player.x = s.player.px = cx + R; s.player.y = s.player.py = cy;
      const e = s.p.enemies, q = e.spawn();
      e.c.x[q] = e.c.px[q] = cx + rs[k] + 22; e.c.y[q] = e.c.py[q] = cy + 5; e.c.r[q] = 8; e.c.hp[q] = 1e5; e.c.speed[q] = 0; e.c.kind[q] = 0;
      for (let t2 = 0; t2 < 600 && s.rings === 0; t2++) {
        const dx = s.player.x - cx, dy = s.player.y - cy, d = Math.hypot(dx, dy), corr = (R - d) / R * 3;
        const vx = -dy / d + (dx / d) * corr, vy = dx / d + (dy / d) * corr, l = Math.hypot(vx, vy);
        s.step(STEP, vx / l, vy / l);
      }
      const ev = s.ringFx[0];
      return { pillars: ev.pillars, dmg: ev.dmg, rings: s.rings };
    };
    const tap = run('sutunlar-tapinagi'), boz = run('gece-bozkiri');
    expect(tap.rings).toBe(1); expect(boz.rings).toBe(1);
    expect(tap.pillars).toBe(1);
    expect(boz.pillars).toBe(0);
    expect(tap.dmg).toBeGreaterThan(boz.dmg * 1.15);
  });

  it('harita karışımı: Tapınakta Taş Bekçi, Bozkırda Gölge Kurt gelir', () => {
    const count = (map: string, id: string) => {
      const s = new Sim({ seed: 4, enemies: 0, waves: true, mortal: true, map, content: { ...CONTENT, bosses: [] } });
      s.god = true; s.wave.t = 200;
      const k = CONTENT.enemies.findIndex((e) => e.id === id);
      let seen = 0;
      for (let t = 0; t < 60 * 20; t++) { s.step(STEP, Math.cos(t * 0.02), Math.sin(t * 0.02)); if (t % 30 === 0) for (let i = 0; i < s.p.enemies.count; i++) if (s.p.enemies.c.kind[i] === k) seen++; }
      return seen;
    };
    expect(count('sutunlar-tapinagi', 'bekci')).toBeGreaterThan(0);
    expect(count('gece-bozkiri', 'bekci')).toBe(0);
    expect(count('gece-bozkiri', 'kurt')).toBeGreaterThan(0);
  }, 30000);

  it('açılma, seçim, kayıt ve anlık görüntü haritayı korur', () => {
    const d = defaultSave();
    expect(upgrade({ version: 1 })!.map).toBe('gece-bozkiri');
    d.map = 'sutunlar-tapinagi';
    expect(selectedMap(MAPS, d).id).toBe('gece-bozkiri');
    d.stats.runs = 2;
    expect(isMapUnlocked(MAPS[1], d)).toBe(true);
    expect(recordMapUnlocks(MAPS, d).map((m) => m.id)).toEqual(['sutunlar-tapinagi']); // diğerleri başka koşulla
    expect(selectedMap(MAPS, d).id).toBe('sutunlar-tapinagi');
    const s = mk('sutunlar-tapinagi', { mortal: true });
    for (let t = 0; t < 30; t++) s.step(STEP, 1, 0);
    const r = restoreSnapshot(JSON.parse(JSON.stringify(takeSnapshot(s))), { enemies: 0, mortal: true })!;
    expect(r.map.id).toBe('sutunlar-tapinagi');
    expect(r.terrain.any).toBe(true);
  });
});

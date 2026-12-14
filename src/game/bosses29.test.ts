import { describe, it, expect } from 'vitest';
import { Sim } from './sim';
import { ZONE_ERASE, ZONE_MIRROR } from './boss';
import { STEP } from '../core/loop';
import { CONTENT, validateContent, type Content } from '../content';
import { polyArea } from './trail';

const bossK = (id: string) => CONTENT.bosses.findIndex((b) => b.id === id);
const mk = (cfg = {}) => new Sim({ seed: 29, waves: false, enemies: 0, bulletsPerSec: 0, weapons: [], ...cfg });

/** Boss'un çevresinde `R` yarıçaplı daire: teğet + yarıçapa çekme (ölümsüz oyuncu). */
function circleInput(s: Sim, R: number): [number, number] {
  const i = s.boss.index, c = s.p.enemies.c, pl = s.player;
  if (i < 0) return [0, 0];
  const dx = pl.x - c.x[i], dy = pl.y - c.y[i], d = Math.hypot(dx, dy) || 1;
  const tx = -dy / d, ty = dx / d, k = (R - d) / 30;
  const ix = tx + (dx / d) * k, iy = ty + (dy / d) * k, m = Math.hypot(ix, iy) || 1;
  return [ix / m, iy / m];
}

/** Ölümsüz halka düellosu: boss'u ölene ya da `sec` dolana dek çevresinde döner. Geçen süreyi döndürür (sn). */
function duel(s: Sim, sec: number, R: (s: Sim) => number): number {
  for (let t = 0; t < sec * 60; t++) {
    if (s.boss.index < 0) return t / 60;
    const [ix, iy] = circleInput(s, R(s));
    s.step(STEP, ix, iy);
  }
  return Infinity;
}

describe('S29 harita bossları: içerik ve takvim', () => {
  it('içerik geçerli; Silgi Kraliçe tapınakta, Ayna buz gölünde final; varsayılan haritada değil', () => {
    expect(validateContent()).toEqual([]);
    const ids = (map: string) => mk({ map }).boss.plan.map((k) => CONTENT.bosses[k].id);
    expect(ids('gece-bozkiri')).toEqual(['muhur_bekcisi', 'muhur_bekcisi_kadim']);
    expect(ids('sutunlar-tapinagi')).toEqual(['muhur_bekcisi', 'silgi_kralice']);
    expect(ids('buz-golu')).toEqual(['muhur_bekcisi', 'ayna']);
    for (const id of ['silgi_kralice', 'ayna']) {
      const b = CONTENT.bosses[bossK(id)];
      expect(b.final && b.mapOnly).toBe(true);
      expect(b.phases.length).toBe(3);
    }
  });
  it('geçersiz harita boss listesi ve saldırı değerleri yakalanır', () => {
    const m0 = CONTENT.maps[0], ay = CONTENT.bosses[bossK('ayna')];
    const bad: Content = {
      ...CONTENT,
      maps: [{ ...m0, bosses: ['yok', 'muhur_bekcisi', 'muhur_bekcisi'] }, ...CONTENT.maps.slice(1)],
      bosses: CONTENT.bosses.map((b) => (b.id === 'ayna' ? { ...ay, phases: [{ ...ay.phases[0], eraseR: 500, attacks: [{ kind: 'mirror', warn: 1.2, radius: 100, count: 9 }] }] } : b)),
    };
    const e = validateContent(bad).join('|');
    expect(e).toContain('bilinmeyen boss "yok"');
    expect(e).toContain('aynı anda');
    expect(e).toContain('mirror değerleri');
    expect(e).toContain('silgi halesi');
  });
  it('dalga modunda tapınakta 540. sn Silgi Kraliçe çıkar', () => {
    const s = mk({ map: 'sutunlar-tapinagi', waves: true });
    s.boss.loadState({ next: 1, spawned: 1, killed: 1, finalKilled: false });
    s.wave.t = 539.9;
    for (let t = 0; t < 20; t++) s.step(STEP, 0, 0);
    expect(s.boss.def?.id).toBe('silgi_kralice');
  });
});

describe('Silgi Kraliçe', () => {
  it('hale: boss yakınındaki iz silinir, uzaktaki kalır', () => {
    const s = mk({ map: 'sutunlar-tapinagi' });
    s.boss.spawn(bossK('silgi_kralice'));
    const i = s.boss.index, c = s.p.enemies.c, pl = s.player;
    s.boss.moveMult = 0;
    // Oyuncu boss'un yanından düz geçer; boss sabit (konumu her tick geri yazılır)
    c.x[i] = pl.x + 120; c.y[i] = pl.y + 30;
    const bx = c.x[i], by = c.y[i];
    for (let t = 0; t < 90; t++) { c.x[i] = bx; c.y[i] = by; s.step(STEP, 1, 0); }
    const tr = s.trail, er = s.boss.eraseR;
    expect(er).toBeGreaterThan(0);
    expect(s.boss.erased).toBeGreaterThan(0);
    for (let p = tr.start; p < tr.end; p++) expect(Math.hypot(tr.x[p] - bx, tr.y[p] - by)).toBeGreaterThanOrEqual(er - 1);
  });
  it('silme bölgesi: uyarıdan sonra içindeki izi siler ve içerideki oyuncuyu vurur', () => {
    const s = mk({ map: 'sutunlar-tapinagi', mortal: true });
    s.boss.spawn(bossK('silgi_kralice'));
    const i = s.boss.index, c = s.p.enemies.c;
    c.x[i] = s.player.x + 900; // hale uzakta
    // İlk saldırı (3 sn sonra) erase: oyuncu küçük bir alanda gezinir, iz bölgede kalır
    let saw = false;
    for (let t = 0; t < 60 * 6; t++) {
      c.x[i] = s.player.x + 900; c.y[i] = s.player.y;
      const a = t * 0.05;
      s.step(STEP, Math.cos(a) * 0.15, Math.sin(a) * 0.15);
      if (s.boss.zones.some((z) => z.kind === ZONE_ERASE && z.fired)) { saw = true; break; }
    }
    expect(saw).toBe(true);
    const z = s.boss.zones.find((q) => q.kind === ZONE_ERASE)!;
    expect(z.hit).toBe(true);
    for (let p = s.trail.start; p < s.trail.end; p++) expect(Math.hypot(s.trail.x[p] - z.x, s.trail.y[p] - z.y)).toBeGreaterThanOrEqual(z.r - 1);
  });
  it('yenilebilir: haleden geniş halka çizen ölümsüz oyuncu 2 dk içinde yener', () => {
    const s = mk({ map: 'sutunlar-tapinagi', seed: 3, weapons: undefined });
    s.boss.spawn(bossK('silgi_kralice'));
    const T = duel(s, 150, (q) => Math.min(96, Math.max(q.p.enemies.c.r[q.boss.index] + 38, q.boss.eraseR + 26)));
    expect(T).toBeLessThan(150);
    expect(s.boss.finalKilled).toBe(true);
  }, 30000);
  it('dar halka haleye takılır: boss gövdesine yapışık daire hiç kapanmaz', () => {
    const s = mk({ map: 'sutunlar-tapinagi', seed: 3 });
    s.boss.spawn(bossK('silgi_kralice'));
    duel(s, 30, (q) => q.p.enemies.c.r[q.boss.index] + 6);
    expect(s.rings).toBe(0);
    expect(s.boss.erased).toBeGreaterThan(100);
  });
});

describe('Ayna', () => {
  it('ayna bölgesi son halkanın şeklini oyuncunun üstüne kopyalar; içeride kalan vurulur, kaçan vurulmaz', () => {
    const s = mk({ map: 'buz-golu', mortal: true });
    // Önce bir halka kapat (boss yokken)
    for (let t = 0; t < 60 * 3 && s.rings === 0; t++) { const a = t * 0.06; s.step(STEP, Math.cos(a), Math.sin(a)); }
    expect(s.rings).toBeGreaterThan(0);
    const ringArea = Math.abs(polyArea(s.trail.polyX, s.trail.polyY, s.trail.polyN));
    s.boss.spawn(bossK('ayna'));
    const i = s.boss.index, c = s.p.enemies.c;
    let z = undefined as undefined | (typeof s.boss.zones)[number];
    for (let t = 0; t < 60 * 5 && !z; t++) {
      c.x[i] = s.player.x + 900; c.y[i] = s.player.y;
      s.step(STEP, 0, 0);
      z = s.boss.zones.find((q) => q.kind === ZONE_MIRROR);
    }
    expect(z).toBeTruthy();
    const area = Math.abs(polyArea(z!.px, z!.py, z!.pn));
    expect(area).toBeGreaterThan(ringArea * 0.7);
    expect(area).toBeLessThan(ringArea * 1.3);
    expect(Math.hypot(z!.x - s.player.x, z!.y - s.player.y)).toBeLessThan(2);
    expect(z!.t1 - z!.t0).toBeGreaterThanOrEqual(60);
    // Kopya: aynı tohumda biri durur, biri kaçar
    const hits0 = s.hits;
    while (!z!.fired) { c.x[i] = s.player.x + 900; s.step(STEP, 0, 0); }
    expect(s.hits).toBe(hits0 + 1);
  });
  it('halka kapatmamış oyuncuya daire düşer; kaçan oyuncu vurulmaz', () => {
    const s = mk({ map: 'buz-golu', mortal: true });
    s.boss.spawn(bossK('ayna'));
    const i = s.boss.index, c = s.p.enemies.c;
    let z = undefined as undefined | (typeof s.boss.zones)[number];
    for (let t = 0; t < 60 * 5 && !z; t++) { c.x[i] = s.player.x + 900; c.y[i] = s.player.y; s.step(STEP, 0, 0); z = s.boss.zones.find((q) => q.kind === ZONE_MIRROR); }
    expect(z!.pn).toBe(16);
    while (!z!.fired) { c.x[i] = s.player.x + 900; c.y[i] = s.player.y; s.step(STEP, 0, -1); }
    expect(z!.hit).toBe(false);
  });
  it('yenilebilir: ölümsüz halka oyuncusu 2 dk içinde yener', () => {
    const s = mk({ map: 'buz-golu', seed: 4, weapons: undefined });
    s.boss.spawn(bossK('ayna'));
    const T = duel(s, 150, (q) => Math.min(100, q.p.enemies.c.r[q.boss.index] + 38));
    expect(T).toBeLessThan(150);
    expect(s.boss.finalKilled).toBe(true);
  }, 30000);
  it('determinizm: aynı tohum, aynı Ayna savaşı', () => {
    const f = () => { const s = mk({ map: 'buz-golu', seed: 9 }); s.boss.spawn(bossK('ayna')); duel(s, 30, () => 90); return s.checksum(); };
    expect(f()).toBe(f());
  });
});

/**
 * Yankı (S35): önceki run'ın hayaleti bu run'da müttefik olarak gelir. Önceki run'ın en çok hasar veren silahıyla
 * yakındaki düşmana ruh oku atar, en çok kullanılan elementiyle çevresinde küçük halkalar kapatır.
 * Ömrü önceki run'ın süresine bağlı (uzun yaşayan run, uzun eşlik eden yankı). Hasar almaz, kart/tecrübe almaz.
 * Deterministik: rastgelelik kullanmaz (konum tick'ten, hedef ızgaradan).
 */
import type { Sim } from './sim';
import { DAMAGE_TYPES, QUICK_SCALE } from '../content';

/** Kayıttaki yankı tanımı (önceki run'dan). */
export interface GhostDef {
  /** Önceki run'ın karakteri (renk). */
  char: string;
  /** En çok hasar veren silah ve seviyesi. */
  weapon: string;
  level: number;
  /** En çok halka kapatılan element. */
  elem: string;
  /** Önceki run'ın süresi (sn). */
  time: number;
}

export const GHOST = {
  /** Ömür = önceki süre × oran, [min, max] aralığında. */
  lifeFrac: 0.6, lifeMin: 30, lifeMax: 300,
  /** Ruh oku: silah hasarı × oran; aralık silah aralığı × çarpan; menzil. */
  boltDmg: 0.6, boltRate: 1.4, boltMin: 0.45, range: 360,
  /** Yankı halkası: her `ringEvery` sn, yarıçap, taban halka hasarı × oran. */
  ringEvery: 6, ringR: 72, ringDmg: 0.5,
  /** Oyuncu çevresindeki yörünge yarıçapı ve takip hızı. */
  orbit: 70, speed: 300,
} as const;

/** Yankının ömrü (sn): önceki run süresinden. */
export const ghostLife = (time: number) => Math.max(GHOST.lifeMin, Math.min(GHOST.lifeMax, time * GHOST.lifeFrac));

/** Kayıttan gelen yankıyı doğrular (bozuksa null). İçerikte olmayan id'ler Ghost kurulurken varsayılana düşer. */
export function sanitizeGhost(v: unknown): GhostDef | null {
  if (typeof v !== 'object' || v === null) return null;
  const g = v as Record<string, unknown>;
  const str = (x: unknown) => (typeof x === 'string' ? x : '');
  const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : 0);
  if (!str(g.weapon)) return null;
  return { char: str(g.char), weapon: str(g.weapon), level: Math.max(1, Math.floor(num(g.level))), elem: str(g.elem), time: Math.min(3600, num(g.time)) };
}

/** Run sonundan yankı tanımı çıkarır (silahı yoksa null). */
export function ghostFromRun(sim: Sim): GhostDef | null {
  const ct = sim.cfg.content;
  let best = -1, bestD = -1;
  for (const s of sim.weapons) if (sim.dmgBy[s.idx] > bestD && ct.weapons[s.idx].behavior !== 'loadtest') { bestD = sim.dmgBy[s.idx]; best = s.idx; }
  if (best < 0) return null;
  let ei = 0;
  sim.ringsByElem.forEach((n, k) => { if (n > sim.ringsByElem[ei]) ei = k; });
  const slot = sim.weapons.find((s) => s.idx === best)!;
  return { char: sim.char.id, weapon: ct.weapons[best].id, level: slot.level, elem: ct.ring.elements[ei]?.id ?? ct.ring.elements[0].id, time: Math.round(sim.time / (sim.cfg.quick ? QUICK_SCALE : 1)) }; // S52: hızlı kipte normal eşdeğeri süre
}

export class Ghost {
  x = 0; y = 0; px = 0; py = 0;
  /** Kalan ömür (sn); 0 olunca söner. */
  life: number;
  readonly lifeMax: number;
  readonly wi: number;
  readonly level: number;
  readonly ei: number;
  readonly color: number;
  private cd = 1;
  private ringT: number;
  /** Görünüm için: son ok (tick, hedef), son halka tick'i, sönme tick'i. */
  boltTick = -1e9; boltX = 0; boltY = 0;
  ringTick = -1e9;
  fadeTick = -1;
  bolts = 0; ringsClosed = 0;

  constructor(private readonly sim: Sim, readonly def: GhostDef) {
    const ct = sim.cfg.content;
    const wi = ct.weapons.findIndex((w) => w.id === def.weapon);
    this.wi = wi >= 0 ? wi : 0;
    this.level = Math.max(1, Math.min(ct.weapons[this.wi].maxLevel, def.level | 0));
    const ei = ct.ring.elements.findIndex((e) => e.id === def.elem);
    this.ei = ei >= 0 ? ei : 0;
    this.color = ct.characters.find((c) => c.id === def.char)?.color ?? 0xb9b1d8;
    this.life = this.lifeMax = ghostLife(def.time) * (sim.cfg.quick ? QUICK_SCALE : 1); // S52: hızlı run'da run'ın aynı payı
    this.ringT = GHOST.ringEvery;
    this.x = this.px = sim.player.x - GHOST.orbit; this.y = this.py = sim.player.y;
  }

  get alive() { return this.life > 0; }

  update(dt: number) {
    if (this.life <= 0) return;
    const sim = this.sim, pl = sim.player;
    this.life -= dt;
    if (this.life <= 0) { this.life = 0; this.fadeTick = sim.tick; sim.burst(this.x, this.y, 24, this.color, 220, 0.7); return; }
    // Yörünge: oyuncunun çevresinde yavaşça döner, hedef noktaya sınırlı hızla gider
    this.px = this.x; this.py = this.y;
    const a = sim.tick * 0.012;
    const tx = pl.x + Math.cos(a) * GHOST.orbit, ty = pl.y + Math.sin(a) * GHOST.orbit;
    const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
    const step = Math.min(d, GHOST.speed * dt * (d > 200 ? 2 : 1));
    if (d > 1e-6) { this.x += (dx / d) * step; this.y += (dy / d) * step; }
    // Ruh oku
    this.cd -= dt;
    if (this.cd <= 0) {
      const w = sim.cfg.content.weapons[this.wi], e = sim.p.enemies.c;
      const t = sim.grid.nearest(this.x, this.y, GHOST.range);
      if (t >= 0) {
        const dmg = w.dmg * (1 + (w.dmgPerLevel ?? 0) * (this.level - 1)) * sim.mods.dmg * GHOST.boltDmg;
        this.boltTick = sim.tick; this.boltX = e.x[t]; this.boltY = e.y[t];
        sim.hurt(t, dmg, DAMAGE_TYPES.indexOf(w.dmgType), sim.ghostSrc, 0, 1, true);
        this.bolts++;
        this.cd = Math.max(GHOST.boltMin, w.rate * GHOST.boltRate);
      } else this.cd = 0.15;
    }
    // Yankı halkası: çevresindeki düşmanları elementle vurur (boss sersemletmez; zincir/birleşim yok)
    this.ringT -= dt;
    if (this.ringT <= 0) {
      this.ringT = GHOST.ringEvery;
      const near = sim.near, n = sim.grid.query(this.x, this.y, GHOST.ringR + 40, near), e = sim.p.enemies.c;
      const el = sim.cfg.content.ring.elements[this.ei], dmg = sim.ringBase() * el.dmgMult * GHOST.ringDmg;
      let hit = 0;
      for (let k = 0; k < n; k++) {
        const j = near[k];
        if (e.hp[j] <= 0) continue;
        const ex = e.x[j] - this.x, ey = e.y[j] - this.y, rr = GHOST.ringR + e.r[j] * 0.5;
        if (ex * ex + ey * ey > rr * rr) continue;
        sim.hurt(j, dmg, sim.eType[this.ei], sim.ghostSrc, 0, 1, false);
        hit++;
      }
      this.ringTick = sim.tick; this.ringsClosed++;
      if (hit > 0) sim.burst(this.x, this.y, 10, sim.elemColor(this.ei), 160, 0.4);
    }
  }
}

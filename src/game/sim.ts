/**
 * Oyun simülasyonu: Pixi'den bağımsız, deterministik (aynı tohum + aynı girdi = aynı durum).
 * Bir tick = sabit adım (1/60 sn). Sistem sırası `step` içinde sabittir.
 */
import { Rng } from '../core/rng';
import { SpatialGrid } from '../core/grid';
import { CAP, createPools, type Pools } from './components';
import { CONTENT, type Content } from '../content';
import { Trail, TRAIL_CAP, pointInPoly, type CloseKind } from './trail';

export const PLAYER_SPEED = 260; // birim/sn
export const PLAYER_R = 16;
const ENEMY_R_MAX = 16;
const SEP_R = 26; // düşmanlar arası ayrılma yarıçapı
const SPAWN_R0 = 700, SPAWN_R1 = 820; // görüş dışı halka
const DESPAWN_R = 1150;
/** İz rengi (S09'da elemente göre değişecek). */
export const TRAIL_COLOR = 0xff6b35;
/** Görsel için saklanan son halka sayısı. */
export const RING_FX_SLOTS = 8;

/** Kapanan bir halkanın kaydı (görünüm efekti + istatistik). */
export interface RingEvent {
  tick: number;
  n: number;
  xs: Float32Array;
  ys: Float32Array;
  cx: number;
  cy: number;
  /** İçeride yakalanan düşman sayısı. */
  caught: number;
  kills: number;
  dmg: number;
  kind: CloseKind;
}

export interface SimConfig {
  seed: number | string;
  /** Hedef düşman sayısı (yük testi). */
  enemies: number;
  /** Yük testi ateşi: saniyede mermi (0 = kapalı). */
  bulletsPerSec: number;
  /** Mermi izi partikülü (yük testi). */
  trails: boolean;
  /** İçerik tanımları (varsayılan: src/content). Testler kendi verisini verebilir. */
  content: Content;
  /** "Basit halka" modu: kapatma yardımı daha geniş (erişilebilirlik, S17'de ayara bağlanır). */
  simpleRing: boolean;
}

export const DEFAULT_SIM: SimConfig = { seed: 1, enemies: 400, bulletsPerSec: CONTENT.weapons[0].rate, trails: true, content: CONTENT, simpleRing: false };

export class Sim {
  readonly cfg: SimConfig;
  readonly rng: Rng;
  /** Görsel efektler ayrı akıştan beslenir; oyun akışını bozmaz. */
  readonly fx: Rng;
  readonly p: Pools;
  readonly grid = new SpatialGrid(48, CAP.enemies);
  tick = 0;
  kills = 0;
  /** Debug: ölümsüzlük (hasar sistemi S08'de gelince okunacak). */
  god = false;
  /** Seviye (S11'de gerçek tecrübe sistemine bağlanacak). */
  level = 1;
  /** Bekleyen seviye atlama kartı seçimi sayısı (S11 tüketecek). */
  pendingLevelUps = 0;
  player = { x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0 };
  /** Oyuncunun izi ve halka tespiti. */
  readonly trail: Trail;
  /** Halka gücü çarpanı (yükseltmeler S11/S20'de değiştirir). */
  ringMult = 1;
  /** Toplam halka ve tek halkada en çok yakalanan. */
  rings = 0;
  bestRing = 0;
  /** Son halkalar (halka tampon: rings % RING_FX_SLOTS). Görünüm `rings` sayacının değişimini izler. */
  readonly ringFx: RingEvent[] = [];
  private ringPending = false;
  private readonly ringBuf = new Int32Array(CAP.enemies);
  private readonly weights: Float64Array;
  private fireAcc = 0;
  private fireAngle = 0;
  private readonly near = new Int32Array(32);
  private readonly moving: ReadonlyArray<Pools['enemies'] | Pools['bullets'] | Pools['particles']>;

  constructor(cfg: Partial<SimConfig> = {}) {
    this.cfg = { ...DEFAULT_SIM, ...cfg };
    this.rng = new Rng(this.cfg.seed);
    this.fx = this.rng.fork('fx');
    this.p = createPools();
    this.weights = Float64Array.from(this.cfg.content.enemies, (d) => d.weight);
    this.moving = [this.p.enemies, this.p.bullets, this.p.particles];
    const r = this.cfg.content.ring;
    this.trail = new Trail({
      life: r.trailLife, pointStep: r.pointStep, minArea: r.minArea,
      assistR: this.cfg.simpleRing ? r.assistRSimple : r.assistR,
      assistMinCompact: r.assistMinCompact, minLoopPoints: r.minLoopPoints, hintR: r.hintR,
    });
    for (let k = 0; k < RING_FX_SLOTS; k++) {
      this.ringFx.push({ tick: -1e9, n: 0, xs: new Float32Array(TRAIL_CAP + 2), ys: new Float32Array(TRAIL_CAP + 2), cx: 0, cy: 0, caught: 0, kills: 0, dmg: 0, kind: 0 as CloseKind });
    }
  }

  /** Basit halka modunu açar/kapatır (kapatma yardımı yarıçapı). */
  setSimpleRing(on: boolean) {
    this.cfg.simpleRing = on;
    const r = this.cfg.content.ring;
    this.trail.prm.assistR = on ? r.assistRSimple : r.assistR;
  }

  /** Sim saati (sn). */
  get time() { return this.tick / 60; }

  step(dt: number, ix: number, iy: number) {
    this.tick++;
    this.savePrev();
    this.movePlayer(dt, ix, iy);
    this.updateTrail();
    this.spawnEnemies();
    const e = this.p.enemies;
    this.grid.build(e.c.x, e.c.y, e.count);
    if (this.ringPending) this.resolveRing();
    this.moveEnemies(dt);
    this.fire(dt);
    this.moveBullets(dt);
    this.moveParticles(dt);
    this.p.enemies.flush();
    this.p.bullets.flush();
    this.p.particles.flush();
  }

  // ---- debug kancaları (debug panelinden çağrılır) ----

  /** n düşmanı oyuncunun çevresindeki halkada hemen çağırır; gerçekten eklenen sayıyı döndürür. */
  debugSpawn(n: number, kind = -1): number {
    const e = this.p.enemies, c = e.c, rng = this.rng;
    let added = 0;
    for (; added < n; added++) {
      const i = e.spawn();
      if (i < 0) break;
      this.ringPos(this.tmp);
      c.x[i] = c.px[i] = this.tmp.x;
      c.y[i] = c.py[i] = this.tmp.y;
      this.initEnemy(i, kind >= 0 && kind < this.cfg.content.enemies.length ? kind : rng.weighted(this.weights));
    }
    return added;
  }

  /** Düşman alanlarını içerik tanımından doldurur. */
  private initEnemy(i: number, kind: number) {
    const c = this.p.enemies.c, d = this.cfg.content.enemies[kind];
    c.kind[i] = kind;
    c.r[i] = d.radius;
    c.hp[i] = d.hp;
    c.speed[i] = this.rng.range(d.speedMin, d.speedMax);
    c.hit[i] = 0;
  }

  /** Tüm düşmanları siler (hedef sayı 0 değilse yeniden dolar). */
  debugClearEnemies() {
    const e = this.p.enemies;
    for (let i = 0; i < e.count; i++) e.kill(i);
    e.flush();
  }

  /** Seviye atlatır: seviyeyi artırır, kart seçimi sırasına ekler. */
  debugLevelUp() {
    this.level++;
    this.pendingLevelUps++;
  }

  // ---- sistemler ----

  private savePrev() {
    const pl = this.player;
    pl.px = pl.x; pl.py = pl.y;
    for (let k = 0; k < this.moving.length; k++) {
      const pool = this.moving[k];
      const { x, y, px, py } = pool.c;
      for (let i = 0; i < pool.count; i++) { px[i] = x[i]; py[i] = y[i]; }
    }
  }

  private movePlayer(dt: number, ix: number, iy: number) {
    const pl = this.player;
    const k = 1 - Math.exp(-14 * dt); // hızlanma: hedef hıza yumuşak yaklaş
    pl.vx += (ix * PLAYER_SPEED - pl.vx) * k;
    pl.vy += (iy * PLAYER_SPEED - pl.vy) * k;
    pl.x += pl.vx * dt; pl.y += pl.vy * dt;
  }

  /** Görüş dışındaki halkada (oyuncu yönüne ağırlıklı) konum seçer. */
  private ringPos(out: { x: number; y: number }) {
    const pl = this.player, rng = this.rng;
    let a = rng.angle();
    const sp = Math.hypot(pl.vx, pl.vy);
    if (sp > 40 && rng.chance(0.5)) a = Math.atan2(pl.vy, pl.vx) + rng.range(-1.1, 1.1);
    const d = rng.range(SPAWN_R0, SPAWN_R1);
    out.x = pl.x + Math.cos(a) * d;
    out.y = pl.y + Math.sin(a) * d;
  }
  private tmp = { x: 0, y: 0 };

  private spawnEnemies() {
    const e = this.p.enemies, c = e.c, rng = this.rng;
    let budget = 40; // tick başına en fazla (ani sıçrama olmasın)
    while (e.count < this.cfg.enemies && budget-- > 0) {
      const i = e.spawn();
      if (i < 0) break;
      this.ringPos(this.tmp);
      c.x[i] = c.px[i] = this.tmp.x;
      c.y[i] = c.py[i] = this.tmp.y;
      this.initEnemy(i, rng.weighted(this.weights));
    }
  }

  private updateTrail() {
    const pl = this.player, tr = this.trail;
    if (tr.update(pl.x, pl.y, this.time)) this.ringPending = true;
    tr.updateHint(pl.x, pl.y);
  }

  /**
   * Halka gücü = temel × (1 + düşman başı bonus × yakalanan) × çarpan (yükseltmeler).
   * İçeridekiler: poligonun sınır kutusunu kapsayan çemberle ızgara sorgusu + nokta-poligon testi.
   */
  private resolveRing() {
    this.ringPending = false;
    const tr = this.trail, n = tr.polyN, xs = tr.polyX, ys = tr.polyY;
    const ev = this.ringFx[this.rings % RING_FX_SLOTS];
    this.rings++;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, sx = 0, sy = 0;
    for (let k = 0; k < n; k++) {
      const x = xs[k], y = ys[k];
      ev.xs[k] = x; ev.ys[k] = y; sx += x; sy += y;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    ev.n = n; ev.tick = this.tick; ev.kind = tr.closeKind;
    ev.cx = sx / n; ev.cy = sy / n;
    const e = this.p.enemies, c = e.c, buf = this.ringBuf;
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, rad = Math.hypot(x1 - x0, y1 - y0) / 2 + 1;
    const m = this.grid.query(mx, my, rad, buf);
    let caught = 0;
    for (let k = 0; k < m; k++) {
      const j = buf[k];
      if (c.hp[j] > 0 && pointInPoly(c.x[j], c.y[j], xs, ys, n)) buf[caught++] = j; // yerinde süz
    }
    const r = this.cfg.content.ring;
    const dmg = r.baseDamage * (1 + r.perEnemyBonus * caught) * this.ringMult;
    let kills = 0;
    for (let k = 0; k < caught; k++) {
      const j = buf[k];
      c.hp[j] -= dmg;
      c.hit[j] = 0.12;
      if (c.hp[j] <= 0) {
        e.kill(j); kills++;
        this.burst(c.x[j], c.y[j], 6, TRAIL_COLOR, 200, 0.5);
      }
    }
    this.kills += kills;
    ev.caught = caught; ev.kills = kills; ev.dmg = dmg;
    if (caught > this.bestRing) this.bestRing = caught;
    // Kenar boyunca kıvılcım
    const every = Math.max(1, Math.floor(n / 24));
    for (let k = 0; k < n; k += every) this.burst(xs[k], ys[k], 1, 0xffd1b0, 90, 0.45);
  }

  private moveEnemies(dt: number) {
    const e = this.p.enemies, c = e.c, pl = this.player, near = this.near;
    for (let i = 0; i < e.count; i++) {
      if (c.hp[i] <= 0) continue; // bu tick öldü (flush bekliyor)
      let dx = pl.x - c.x[i], dy = pl.y - c.y[i];
      const d = Math.hypot(dx, dy);
      if (d > DESPAWN_R) { // çok geride kaldı: öne taşı
        this.ringPos(this.tmp);
        c.x[i] = c.px[i] = this.tmp.x; c.y[i] = c.py[i] = this.tmp.y;
        continue;
      }
      const inv = d > 0.001 ? 1 / d : 0;
      let vx = dx * inv * c.speed[i], vy = dy * inv * c.speed[i];
      // Ayrılma: komşulardan it (uzamsal ızgara)
      const n = this.grid.query(c.x[i], c.y[i], SEP_R, near);
      let sx = 0, sy = 0;
      for (let k = 0; k < n; k++) {
        const j = near[k];
        if (j === i) continue;
        const ox = c.x[i] - c.x[j], oy = c.y[i] - c.y[j];
        const od = Math.hypot(ox, oy);
        const want = c.r[i] + c.r[j];
        if (od < want) {
          if (od < 0.001) { sx += (i < j ? 0.5 : -0.5); continue; }
          const over = want - od; // örtüşme (birim)
          sx += (ox / od) * over; sy += (oy / od) * over;
        }
      }
      c.vx[i] = vx; c.vy[i] = vy;
      // Konum düzeltmeli ayrılma: örtüşmenin bir kısmını hemen çöz (kalabalıkta sıkışmayı önler)
      const sl = Math.hypot(sx, sy), maxPush = 6;
      const f = sl > maxPush / 0.4 ? maxPush / sl : 0.4;
      c.x[i] += vx * dt + sx * f; c.y[i] += vy * dt + sy * f;
      // Oyuncunun içine girme
      dx = c.x[i] - pl.x; dy = c.y[i] - pl.y;
      const pd = Math.hypot(dx, dy), minD = c.r[i] + PLAYER_R;
      if (pd < minD && pd > 0.001) { c.x[i] = pl.x + (dx / pd) * minD; c.y[i] = pl.y + (dy / pd) * minD; }
      if (c.hit[i] > 0) c.hit[i] = Math.max(0, c.hit[i] - dt);
    }
  }

  /** Yük testi ateşi: oyuncudan dönen yelpaze. Gerçek silahlar S08'de. */
  private fire(dt: number) {
    if (this.cfg.bulletsPerSec <= 0) return;
    const b = this.p.bullets, c = b.c, pl = this.player, w = this.cfg.content.weapons[0];
    this.fireAcc += dt * this.cfg.bulletsPerSec;
    while (this.fireAcc >= 1) {
      this.fireAcc -= 1;
      this.fireAngle += 2.399963; // altın açı: eşit dağılım
      const i = b.spawn();
      if (i < 0) continue;
      const a = this.fireAngle, sp = w.speed;
      c.x[i] = c.px[i] = pl.x; c.y[i] = c.py[i] = pl.y;
      c.vx[i] = Math.cos(a) * sp + pl.vx; c.vy[i] = Math.sin(a) * sp + pl.vy;
      c.r[i] = w.radius; c.life[i] = w.life; c.dmg[i] = w.dmg;
    }
  }

  private moveBullets(dt: number) {
    const b = this.p.bullets, c = b.c, e = this.p.enemies.c, near = this.near;
    const trailEvery = this.cfg.trails ? 4 : 0;
    for (let i = 0; i < b.count; i++) {
      c.life[i] -= dt;
      if (c.life[i] <= 0) { b.kill(i); continue; }
      c.x[i] += c.vx[i] * dt; c.y[i] += c.vy[i] * dt;
      if (trailEvery && (this.tick + i) % trailEvery === 0) this.burst(c.x[i], c.y[i], 1, 0xffd27a, 30, 0.35);
      // Çarpışma: ızgaradaki adaylar (ızgara tick başında kuruldu, düşmanlar biraz kaymış olabilir)
      const n = this.grid.query(c.x[i], c.y[i], c.r[i] + ENEMY_R_MAX + 6, near);
      for (let k = 0; k < n; k++) {
        const j = near[k];
        if (e.hp[j] <= 0) continue;
        const dx = e.x[j] - c.x[i], dy = e.y[j] - c.y[i], rr = e.r[j] + c.r[i];
        if (dx * dx + dy * dy > rr * rr) continue;
        e.hp[j] -= c.dmg[i];
        e.hit[j] = 0.08;
        b.kill(i);
        this.burst(c.x[i], c.y[i], 3, 0xfff1c9, 140, 0.25);
        if (e.hp[j] <= 0) {
          this.p.enemies.kill(j);
          this.kills++;
          this.burst(e.x[j], e.y[j], 12, 0xff4f6d, 220, 0.6);
        }
        break;
      }
    }
  }

  private burst(x: number, y: number, n: number, color: number, speed: number, life: number) {
    const p = this.p.particles, c = p.c, fx = this.fx;
    for (let k = 0; k < n; k++) {
      const i = p.spawn();
      if (i < 0) return; // tavan dolu: sessizce atla
      const a = fx.angle(), s = speed * fx.range(0.3, 1);
      c.x[i] = c.px[i] = x; c.y[i] = c.py[i] = y;
      c.vx[i] = Math.cos(a) * s; c.vy[i] = Math.sin(a) * s;
      c.life[i] = c.max[i] = life * fx.range(0.6, 1);
      c.size[i] = fx.range(0.6, 1.2);
      c.color[i] = color;
    }
  }

  private moveParticles(dt: number) {
    const p = this.p.particles, c = p.c;
    const drag = Math.exp(-5 * dt);
    for (let i = 0; i < p.count; i++) {
      c.life[i] -= dt;
      if (c.life[i] <= 0) { p.kill(i); continue; }
      c.vx[i] *= drag; c.vy[i] *= drag;
      c.x[i] += c.vx[i] * dt; c.y[i] += c.vy[i] * dt;
    }
  }

  /** Durumun özeti (determinizm testi ve hata raporu için). */
  checksum(): number {
    let h = 0x811c9dc5;
    const mix = (v: number) => { h = Math.imul(h ^ (Math.round(v * 100) | 0), 0x01000193); };
    mix(this.player.x); mix(this.player.y); mix(this.kills); mix(this.rings);
    const e = this.p.enemies;
    mix(e.count);
    for (let i = 0; i < e.count; i++) { mix(e.c.x[i]); mix(e.c.y[i]); mix(e.c.hp[i]); }
    mix(this.p.bullets.count);
    return h >>> 0;
  }
}

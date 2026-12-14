/**
 * Render: her havuz bir ParticleContainer'a eşlenir (tek doku → tek draw call).
 * Particle nesneleri baştan ayrılır; her karede ilk `count` tanesi havuzdan doldurulur.
 * Sim durumuna dokunmaz, sadece okur.
 */
import { Graphics, Particle, ParticleContainer, Rectangle, Texture, type Renderer } from 'pixi.js';
import { ART_R, NO_ROTATE, drawEnemy } from './enemyArt';
import { pixiPen } from './charArt';
import { CONTENT } from '../content';
import { DMG_COLOR, FX_BEAM, FX_LINE, FX_NOVA, FX_SLOTS, WB, WPN_LOADTEST, type Sim } from './sim';
import { CAP } from './components';
import { DAMAGE_TYPES } from '../content';

/** RGB → Pixi parçacık rengi (BGR + alfa üst baytta). */
function packColor(rgb: number, alpha: number): number {
  const bgr = ((rgb & 0xff) << 16) | (rgb & 0xff00) | ((rgb >> 16) & 0xff);
  return bgr + (((alpha * 255) | 0) << 24);
}

class Layer {
  readonly pc: ParticleContainer;
  private readonly all: Particle[] = [];
  private shown = 0;
  constructor(tex: Texture, cap: number, color: boolean, scale: boolean, rotation = false, uvs = false) {
    this.pc = new ParticleContainer({ dynamicProperties: { position: true, color, vertex: scale, rotation, uvs } });
    for (let i = 0; i < cap; i++) this.all.push(new Particle({ texture: tex, anchorX: 0.5, anchorY: 0.5 }));
  }
  /** Görünen parçacık sayısını ayarlar ve diziyi döndürür (yalnızca 0..n-1 kullanılmalı). */
  use(n: number): readonly Particle[] {
    if (n !== this.shown) {
      const arr = this.pc.particleChildren;
      if (n < this.shown) arr.length = n;
      else for (let i = this.shown; i < n; i++) arr.push(this.all[i]);
      this.shown = n;
      this.pc.update();
    }
    return this.all;
  }
}

function tex(renderer: Renderer, g: Graphics): Texture {
  const t = renderer.generateTexture({ target: g, resolution: 2, antialias: true });
  g.destroy();
  return t;
}

/** Durum etkisi renkleri (düşman rengine karışır): [donma, yanma, sersemleme, zayıflama]; ikincisi renk körlüğü modu (Okabe-Ito). */
const TINTS = [0x9fe8ff, 0xff8a3d, 0xfff36b, 0xc08bff] as const;
const TINTS_CB = [0x56b4e9, 0xe69f00, 0xf0e442, 0xcc79a7] as const;
const FX_LIFE = 0.22; // sn
const DMG_INDEX: Record<string, number> = Object.fromEntries(DAMAGE_TYPES.map((t, i) => [t, i]));

function mix(a: number, b: number, t: number): number {
  const r = ((a >> 16) & 255) + ((((b >> 16) & 255) - ((a >> 16) & 255)) * t);
  const g = ((a >> 8) & 255) + ((((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  const bl = (a & 255) + (((b & 255) - (a & 255)) * t);
  return ((r & 255) << 16) | ((g & 255) << 8) | (bl & 255);
}

export class SimView {
  /** Partikül çizim oranı 0–1 (efekt yoğunluğu ayarı; yalnız görünüm, sim etkilenmez). */
  fxDensity = 1;
  /** Renk körlüğü modu (S17): durum renkleri renk körü dostu palete geçer. */
  colorBlind = false;
  readonly enemies: Layer;
  readonly bullets: Layer;
  readonly particles: Layer;
  readonly gems: Layer;
  /** Düşman mermileri (S22): koyu çerçeveli, en üstte. */
  readonly shots: Layer;
  /** Şimşek çizgileri ve nova dalgaları (az sayıda, Graphics). */
  readonly fx = new Graphics();
  /** Ölçek: doku yarıçapı → dünya yarıçapı */
  private readonly enemyTexR = ART_R;
  /** S38 siluet atlası: tür kimliği → doku; `sim.table` sırasına ilk karede eşlenir. */
  private readonly art = new Map<string, Texture>();
  private kindTex: Texture[] = [];
  private kindRot: Uint8Array = new Uint8Array(0);
  private tableRef: unknown = null;

  constructor(renderer: Renderer) {
    // Siluet atlası (S38): her tür 64×64 hücrede, tek doku kaynağı → tek draw call
    const ids = ['?', ...CONTENT.enemies.map((e) => e.id), ...CONTENT.bosses.map((b) => b.id)];
    const CELL = 64, COLS = 8, rows = Math.ceil(ids.length / COLS);
    const ag = new Graphics().rect(0, 0, CELL * COLS, CELL * rows).fill({ color: 0x000000, alpha: 0.001 });
    const pen = pixiPen(ag);
    ids.forEach((id, k) => {
      const cx = (k % COLS) * CELL + CELL / 2, cy = Math.floor(k / COLS) * CELL + CELL / 2;
      // kalemi hücreye taşı: Pen koordinatlarını kaydırarak
      const off = { circle: (x: number, y: number, r: number, f: number, al?: number) => pen.circle(x + cx, y + cy, r, f, al),
        ring: (x: number, y: number, r: number, w: number, c: number, al?: number) => pen.ring(x + cx, y + cy, r, w, c, al),
        poly: (pts: number[], f: number, al?: number) => pen.poly(pts.map((v, q) => v + (q % 2 ? cy : cx)), f, al),
        line: (pts: number[], w: number, c: number, al?: number, cl?: boolean) => pen.line(pts.map((v, q) => v + (q % 2 ? cy : cx)), w, c, al, cl) };
      drawEnemy(off, id === '?' ? '' : id);
    });
    const atlas = renderer.generateTexture({ target: ag, resolution: 2, antialias: true });
    ag.destroy();
    ids.forEach((id, k) => this.art.set(id, new Texture({ source: atlas.source, frame: new Rectangle((k % COLS) * CELL, Math.floor(k / COLS) * CELL, CELL, CELL) })));
    const enemyTex = this.art.get('?')!;
    const bulletTex = tex(renderer, new Graphics()
      .circle(0, 0, 6).fill({ color: 0xffe9a8, alpha: 0.35 })
      .circle(0, 0, 3.5).fill({ color: 0xffffff }));
    const partTex = tex(renderer, new Graphics().circle(0, 0, 3).fill({ color: 0xffffff }));
    const gemTex = tex(renderer, new Graphics()
      .poly([0, -7, 5, 0, 0, 7, -5, 0]).fill({ color: 0xffffff })
      .poly([0, -7, 5, 0, 0, 7, -5, 0]).stroke({ width: 1.5, color: 0x0e0c1a, alpha: 0.6 }));
    this.particles = new Layer(partTex, CAP.particles, true, true);
    this.gems = new Layer(gemTex, CAP.gems, true, true);
    this.enemies = new Layer(enemyTex, CAP.enemies, true, true, true, true);
    this.bullets = new Layer(bulletTex, CAP.bullets, true, true);
    const shotTex = tex(renderer, new Graphics()
      .circle(0, 0, 8).fill({ color: 0x0e0c1a, alpha: 0.85 })
      .circle(0, 0, 6).fill({ color: 0xffffff })
      .circle(0, 0, 2.5).fill({ color: 0x0e0c1a, alpha: 0.35 }));
    this.shots = new Layer(shotTex, CAP.shots, true, true);
  }

  /** Katmanları alttan üste sırayla ekle. */
  get containers() { return [this.gems.pc, this.particles.pc, this.enemies.pc, this.bullets.pc, this.fx, this.shots.pc]; }

  sync(sim: Sim, a: number) {
    const tints = this.colorBlind ? TINTS_CB : TINTS;
    // Düşmanlar
    {
      const pool = sim.p.enemies, c = pool.c, ps = this.enemies.use(pool.count);
      const inv = 1 / this.enemyTexR, enemies = sim.table;
      if (this.tableRef !== enemies) { // tür → siluet eşlemesi
        this.tableRef = enemies;
        this.kindTex = enemies.map((d) => this.art.get((d as { id?: string }).id ?? '?') ?? this.art.get('?')!);
        this.kindRot = Uint8Array.from(enemies, (d) => (NO_ROTATE.has((d as { id?: string }).id ?? '') ? 0 : 1));
      }
      const pl = sim.player, bp = sim.boss.phase;
      for (let i = 0; i < pool.count; i++) {
        const p = ps[i], k = c.kind[i];
        p.x = c.px[i] + (c.x[i] - c.px[i]) * a;
        p.y = c.py[i] + (c.y[i] - c.py[i]) * a;
        p.scaleX = p.scaleY = c.r[i] * inv;
        p.texture = this.kindTex[k];
        if (this.kindRot[k]) { // hareket yönüne (duruyorsa oyuncuya) bakar
          const vx = c.x[i] - c.px[i], vy = c.y[i] - c.py[i];
          p.rotation = vx * vx + vy * vy > 0.04 ? Math.atan2(vy, vx) : Math.atan2(pl.y - c.y[i], pl.x - c.x[i]);
        } else p.rotation = c.boss[i] ? sim.tick * 0.004 * (1 + bp) : 0; // simetrik bosslar evreyle hızlanan yavaş dönüş
        let col = enemies[k].color;
        if (c.boss[i] && bp > 0) col = mix(col, 0xff5a3a, Math.min(0.5, bp * 0.22)); // boss evreleri: renk ısınır
        if (c.elite[i]) col = mix(col, 0xfff3b0, 0.4);
        if (c.haste[i]) col = mix(col, 0xff8c3a, 0.35);
        if (c.hit[i] > 0) col = c.boss[i] ? mix(col, 0xffffff, 0.5) : 0xffffff;
        else if (c.stunT[i] > 0) col = mix(col, tints[2], 0.7);
        else if (c.slowT[i] > 0) col = mix(col, tints[0], 0.7);
        else if (c.burnT[i] > 0) col = mix(col, tints[1], 0.55);
        else if (c.weakT[i] > 0) col = mix(col, tints[3], 0.5);
        p.color = packColor(col, 1);
      }
    }
    // Mermiler
    {
      const pool = sim.p.bullets, c = pool.c, ps = this.bullets.use(pool.count), W = sim.cfg.content.weapons;
      for (let i = 0; i < pool.count; i++) {
        const p = ps[i];
        p.x = c.px[i] + (c.x[i] - c.px[i]) * a;
        p.y = c.py[i] + (c.y[i] - c.py[i]) * a;
        const wi = c.wpn[i];
        p.scaleX = p.scaleY = c.r[i] > 0 ? Math.max(1, c.r[i] / 4) : 0; // r = 0: göktaşı (uyarı fx katmanında)
        p.color = packColor(wi === WPN_LOADTEST ? 0xffffff : DMG_COLOR[DMG_INDEX[W[wi].dmgType]], 1);
      }
    }
    // Düşman mermileri (Büyücü küresi nabız atar)
    {
      const pool = sim.p.shots, c = pool.c, ps = this.shots.use(pool.count), T = sim.table;
      for (let i = 0; i < pool.count; i++) {
        const p = ps[i];
        p.x = c.px[i] + (c.x[i] - c.px[i]) * a;
        p.y = c.py[i] + (c.y[i] - c.py[i]) * a;
        p.scaleX = p.scaleY = (c.r[i] / 6) * (c.homing[i] ? 0.9 + 0.15 * Math.sin((sim.tick + i * 5) * 0.3) : 1);
        p.color = packColor(T[c.kind[i]].color, c.life[i] < 0.3 ? c.life[i] / 0.3 : 1);
      }
    }
    // Tecrübe taşları: değer büyüdükçe renk ve boy değişir
    {
      const pool = sim.p.gems, c = pool.c, ps = this.gems.use(pool.count);
      const pulse = 0.85 + 0.15 * Math.sin(sim.tick * 0.15);
      for (let i = 0; i < pool.count; i++) {
        const p = ps[i];
        p.x = c.px[i] + (c.x[i] - c.px[i]) * a;
        p.y = c.py[i] + (c.y[i] - c.py[i]) * a;
        const v = c.value[i];
        p.scaleX = p.scaleY = (v >= 20 ? 1.9 : v >= 5 ? 1.45 : v >= 3 ? 1.15 : 0.9) * pulse;
        p.color = packColor(v >= 20 ? 0xff6bd6 : v >= 5 ? 0x7dff8a : v >= 3 ? 0x5ad1ff : 0x7fb8ff, 1);
      }
    }
    // Anlık efektler
    {
      const g = this.fx;
      g.clear();
      const now = sim.tick + a;
      for (let k = 0; k < FX_SLOTS; k++) {
        const age = (now - sim.fxTick[k]) / 60;
        if (age < 0 || age > FX_LIFE) continue;
        const t = 1 - age / FX_LIFE, col = sim.fxColor[k];
        if (sim.fxKind[k] === FX_LINE) {
          // Şimşek: ortası rastgele değil, sabit zikzak (titremesin diye tick'ten)
          const x0 = sim.fxX0[k], y0 = sim.fxY0[k], x1 = sim.fxX1[k], y1 = sim.fxY1[k];
          const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
          const j = 10 * (((sim.fxTick[k] * 7 + k) % 5) - 2) / 2;
          g.moveTo(x0, y0).lineTo(x0 + dx * 0.33 + nx * j, y0 + dy * 0.33 + ny * j)
            .lineTo(x0 + dx * 0.66 - nx * j, y0 + dy * 0.66 - ny * j).lineTo(x1, y1)
            .stroke({ width: 4 * t + 1, color: col, alpha: t });
        } else if (sim.fxKind[k] === FX_BEAM) {
          g.moveTo(sim.fxX0[k], sim.fxY0[k]).lineTo(sim.fxX1[k], sim.fxY1[k])
            .stroke({ width: 26 * t + 2, color: col, alpha: 0.35 * t, cap: 'round' })
            .moveTo(sim.fxX0[k], sim.fxY0[k]).lineTo(sim.fxX1[k], sim.fxY1[k])
            .stroke({ width: 7 * t + 1, color: 0xffffff, alpha: 0.9 * t, cap: 'round' });
        } else if (sim.fxKind[k] === FX_NOVA) {
          const r = sim.fxX1[k] * (0.6 + 0.4 * (1 - t));
          g.circle(sim.fxX0[k], sim.fxY0[k], r).fill({ color: col, alpha: 0.12 * t }).stroke({ width: 5 * t + 1, color: col, alpha: 0.8 * t });
        }
      }
    }
    // S19: göktaşı uyarısı, mayınlar, hale
    {
      const g = this.fx, pool = sim.p.bullets, c = pool.c, W = sim.cfg.content.weapons, area = sim.mods.area;
      for (let i = 0; i < pool.count; i++) {
        const wi = c.wpn[i];
        if (wi === WPN_LOADTEST) continue;
        const beh = sim.wBeh[wi], w = W[wi];
        if (beh === WB.meteor) {
          const R = (w.aoe ?? 60) * area, u = 1 - c.life[i] / w.life; // 0 → 1 düşüş
          g.circle(c.x[i], c.y[i], R).stroke({ width: 2, color: 0xff6b5a, alpha: 0.7 }).circle(c.x[i], c.y[i], R * u).fill({ color: 0xff6b5a, alpha: 0.22 });
        } else if (beh === WB.mine) {
          const armed = w.life - c.life[i] >= 0.4, blink = armed && (sim.tick + i * 7) % 40 < 8;
          g.poly([c.x[i], c.y[i] - 8, c.x[i] + 7, c.y[i], c.x[i], c.y[i] + 8, c.x[i] - 7, c.y[i]])
            .fill({ color: blink ? 0xffffff : DMG_COLOR[3], alpha: armed ? 0.95 : 0.5 }).stroke({ width: 1.5, color: 0x0e0c1a, alpha: 0.8 });
        }
      }
      // S22: kalkanlar, destekçi alanları; S23: elit aurası
      const e = sim.p.enemies, ec = e.c, en = sim.cfg.content.enemies, T = sim.table;
      for (let i = 0; i < e.count; i++) {
        const k = ec.kind[i];
        if (ec.hp[i] <= 0) continue;
        const x = ec.px[i] + (ec.x[i] - ec.px[i]) * a, y = ec.py[i] + (ec.y[i] - ec.py[i]) * a;
        if (ec.elite[i] && !ec.boss[i]) {
          const pu = 0.75 + 0.25 * Math.sin(sim.tick * 0.15 + i), rr = ec.r[i] + 7 + 3 * pu, col = T[k].color;
          if (ec.elite[i] === 2) g.circle(x, y, rr + 6).fill({ color: col, alpha: 0.13 * pu }).circle(x, y, rr).stroke({ width: 3, color: col, alpha: 0.9 }).circle(x, y, rr + 5).stroke({ width: 1.5, color: 0xffd34d, alpha: 0.8 * pu });
          else g.circle(x, y, rr).stroke({ width: 2, color: 0xfff3b0, alpha: 0.5 * pu });
        }
        if (!sim.ai.has[k]) continue;
        if (ec.awake[i] === 0 && sim.ai.wake[k] > 0) g.circle(x, y, sim.ai.wake[k]).stroke({ width: 1, color: T[k].color, alpha: 0.12 });
        if (ec.shield[i]) g.circle(x, y, ec.r[i] + 5).stroke({ width: 3, color: 0xdde6ff, alpha: 0.9 });
        const sup = en[k].ai?.support;
        if (sup) g.circle(x, y, sup.radius).stroke({ width: 1.5, color: en[k].color, alpha: 0.22 + 0.1 * Math.sin(sim.tick * 0.08 + i) });
      }
      // S23: Magma patlama uyarıları, sandıklar
      const ai = sim.ai;
      for (let q = 0; q < ai.blastN; q++) {
        const u = 1 - ai.blastT[q] / ai.blastMax[q], R = ai.blastR[q];
        g.circle(ai.blastX[q], ai.blastY[q], R).stroke({ width: 2, color: 0xff5a1f, alpha: 0.8 }).circle(ai.blastX[q], ai.blastY[q], R * u).fill({ color: 0xff5a1f, alpha: 0.25 });
      }
      const wv = sim.wave, bob = Math.sin(sim.tick * 0.1) * 3;
      for (let q = 0; q < wv.chestN; q++) {
        const x = wv.chestX[q], y = wv.chestY[q] + bob;
        g.circle(x, y, 20).fill({ color: 0xffd34d, alpha: 0.15 })
          .roundRect(x - 11, y - 8, 22, 16, 3).fill({ color: 0xc8862a }).stroke({ width: 2, color: 0x0e0c1a, alpha: 0.8 })
          .rect(x - 11, y - 3, 22, 3).fill({ color: 0xffd34d }).rect(x - 2, y - 4, 4, 6).fill({ color: 0xfff3b0 });
      }
      if (sim.auraR > 0) {
        const pl = sim.player, x = pl.px + (pl.x - pl.px) * a, y = pl.py + (pl.y - pl.py) * a;
        const pulse = 0.85 + 0.15 * Math.sin(sim.tick * 0.12);
        g.circle(x, y, sim.auraR).fill({ color: sim.auraColor, alpha: 0.07 * pulse }).stroke({ width: 2, color: sim.auraColor, alpha: 0.35 * pulse });
      }
    }
    // Partiküller
    {
      const pool = sim.p.particles, c = pool.c, ps = this.particles.use(pool.count), dens = this.fxDensity;
      for (let i = 0; i < pool.count; i++) {
        const p = ps[i];
        p.x = c.px[i] + (c.x[i] - c.px[i]) * a;
        p.y = c.py[i] + (c.y[i] - c.py[i]) * a;
        const t = c.life[i] / c.max[i];
        p.scaleX = p.scaleY = (i % 10) / 10 < dens ? c.size[i] * (0.4 + 0.6 * t) : 0;
        p.color = packColor(c.color[i], t);
      }
    }
  }
}

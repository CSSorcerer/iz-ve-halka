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
import { PAL, STATUS_TINTS, STATUS_TINTS_CB } from '../ui/theme';
import { LOOK, lw } from './look';
import { holeFactor, lit } from './ambientLight';
import { DECOR_BASE, DECOR_KINDS, DECOR_MAX, PILLAR_BASE, PILLAR_CELL, drawDecorObj, drawPillar, type DecorField } from './decorArt';
import { TILT, FLY_H, LIFT, UPRIGHT_SY, bandSort, fogAlpha, shadowAll, standY } from './depth';

/** RGB → Pixi parçacık rengi (BGR + alfa üst baytta). */
export function packColor(rgb: number, alpha: number): number {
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

const FX_LIFE = 0.22; // sn
/** Y4: kıvılcım çizim payı: efekt yoğunluğu tam → %100, orta → %75, düşük → %50. */
export function particleShare(fx: number): number {
  return fx >= 0.9 ? 1 : fx >= 0.5 ? 0.75 : 0.5;
}
/** Y1: gölge katmanında düşmanlardan sonraki yuvalar: oyuncu + sandıklar. */
const SHADOW_EXTRA = 9;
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
  /** Düşman mermileri (S22): koyu çerçeveli, en üstte. G1: sivri dört köşeli yıldız, hep kırmızı/turuncu ailesi
   * (oyuncu mermisi yuvarlak ve yumuşak haleli: renk körlüğünde de şekilden ayrılır). */
  readonly shots: Layer;
  /** Y1: gövde gölgeleri (zemin katı, yumuşak elips; tek doku). */
  readonly shadows: Layer;
  /** Y1: dik duran nesneler (sandık), dik katta çizilir. */
  readonly props = new Graphics();
  /** Y1: y-sıralama tamponları (ayırma yok). */
  private readonly sortY = new Float32Array(CAP.enemies + DECOR_MAX);
  private readonly sortOrder = new Int32Array(CAP.enemies + DECOR_MAX);
  /** Y2: görünür dekor/sütun listesi (main.ts günceller); düşmanlarla birlikte sıralanır. */
  decor: DecorField | null = null;
  /** Y5: dekor objeleri de zemin gibi ışık deliğine göre kararır (düşmanlar kararmaz). `short` = ekran kısa kenarı (dünya birimi); null = kapalı. */
  shade: { ambient: number; edge: number; short: number } | null = null;
  private decorTex: Texture[] = [];
  private pillarTex!: Texture;
  private readonly sortCounts = new Int32Array(400);
  /** Şimşek çizgileri ve nova dalgaları (az sayıda, Graphics). */
  readonly fx = new Graphics();
  /** Ölçek: doku yarıçapı → dünya yarıçapı */
  private readonly enemyTexR = ART_R;
  /** S38 siluet atlası: tür kimliği → doku; `sim.table` sırasına ilk karede eşlenir. */
  private readonly art = new Map<string, Texture>();
  private kindTex: Texture[] = [];
  /** Y3: boss evre 1 ve 2 gövdeleri (boss olmayanlarda taban doku). */
  private kindTex1: Texture[] = [];
  private kindTex2: Texture[] = [];
  private kindRot: Uint8Array = new Uint8Array(0);
  private tableRef: unknown = null;

  constructor(renderer: Renderer) {
    // Siluet atlası (S38): her tür 64×64 hücrede, tek doku kaynağı → tek draw call
    const ids = ['?', ...CONTENT.enemies.map((e) => e.id), ...CONTENT.bosses.map((b) => b.id)];
    const decorIds = DECOR_KINDS.map((d) => `decor:${d}`);
    const phaseIds = CONTENT.bosses.flatMap((b) => [`${b.id}@1`, `${b.id}@2`]); // Y3: evreye göre değişen boss gövdesi
    ids.push(...decorIds, ...phaseIds);
    const CELL = 64, COLS = 8, rows = Math.ceil(ids.length / COLS);
    const ag = new Graphics().rect(0, 0, CELL * COLS, CELL * rows + PILLAR_CELL).fill({ color: PAL.outline, alpha: 0.001 });
    const pen = pixiPen(ag);
    ids.forEach((id, k) => {
      const cx = (k % COLS) * CELL + CELL / 2, cy = Math.floor(k / COLS) * CELL + CELL / 2;
      // kalemi hücreye taşı: Pen koordinatlarını kaydırarak
      const off = { circle: (x: number, y: number, r: number, f: number, al?: number) => pen.circle(x + cx, y + cy, r, f, al),
        ring: (x: number, y: number, r: number, w: number, c: number, al?: number) => pen.ring(x + cx, y + cy, r, w, c, al),
        poly: (pts: number[], f: number, al?: number) => pen.poly(pts.map((v, q) => v + (q % 2 ? cy : cx)), f, al),
        line: (pts: number[], w: number, c: number, al?: number, cl?: boolean) => pen.line(pts.map((v, q) => v + (q % 2 ? cy : cx)), w, c, al, cl) };
      if (id.startsWith('decor:')) drawDecorObj(off, id.slice(6) as (typeof DECOR_KINDS)[number]); // Y2: dekor objeleri (nötr gri, tint ile boyanır)
      else if (id.includes('@')) drawEnemy(off, id.split('@')[0], undefined, Number(id.split('@')[1]));
      else drawEnemy(off, id === '?' ? '' : id);
    });
    { // Y2: arazi sütunu: atlasın altındaki 128'lik hücre
      const cx = PILLAR_CELL / 2, cy = CELL * rows + PILLAR_CELL / 2;
      drawPillar({ circle: (x, y, r, f, al) => pen.circle(x + cx, y + cy, r, f, al), ring: (x, y, r, w, c, al) => pen.ring(x + cx, y + cy, r, w, c, al),
        poly: (pts, f, al) => pen.poly(pts.map((v, q) => v + (q % 2 ? cy : cx)), f, al), line: (pts, w, c, al, cl) => pen.line(pts.map((v, q) => v + (q % 2 ? cy : cx)), w, c, al, cl) });
    }
    const atlas = renderer.generateTexture({ target: ag, resolution: 2, antialias: true });
    ag.destroy();
    ids.forEach((id, k) => this.art.set(id, new Texture({ source: atlas.source, frame: new Rectangle((k % COLS) * CELL, Math.floor(k / COLS) * CELL, CELL, CELL) })));
    this.decorTex = decorIds.map((id) => this.art.get(id)!);
    this.pillarTex = new Texture({ source: atlas.source, frame: new Rectangle(0, CELL * rows, PILLAR_CELL, PILLAR_CELL) });
    const enemyTex = this.art.get('?')!;
    const bulletTex = tex(renderer, new Graphics()
      .circle(0, 0, 6).fill({ color: PAL.bulletGlow, alpha: 0.35 })
      .circle(0, 0, 3.5).fill({ color: PAL.white }));
    const partTex = tex(renderer, new Graphics().circle(0, 0, 3).fill({ color: PAL.white }));
    const gemTex = tex(renderer, new Graphics()
      .poly([0, -7, 5, 0, 0, 7, -5, 0]).fill({ color: PAL.white })
      .poly([0, -7, 5, 0, 0, 7, -5, 0]).stroke({ width: 1.5, color: PAL.outline, alpha: 0.6 }));
    this.particles = new Layer(partTex, CAP.particles * 2, true, true); // Y4: her kıvıcıma bir iz kopyası (yüksek kademe)
    this.gems = new Layer(gemTex, CAP.gems, true, true);
    this.enemies = new Layer(enemyTex, CAP.enemies + DECOR_MAX, true, true, true, true); // Y2: dekor ve sütunlar da bu katta (y-sıralama)
    this.bullets = new Layer(bulletTex, CAP.bullets, true, true);
    const spike = (r0: number, r1: number) => [0, 1, 2, 3, 4, 5, 6, 7].flatMap((k) => { const a = (k / 8) * Math.PI * 2, r = k % 2 ? r0 : r1; return [Math.cos(a) * r, Math.sin(a) * r]; });
    const shotTex = tex(renderer, new Graphics()
      .poly(spike(5.5, 10)).fill({ color: PAL.outline, alpha: 0.9 })
      .poly(spike(3.6, 7.6)).fill({ color: PAL.white })
      .circle(0, 0, 2.2).fill({ color: PAL.outline, alpha: 0.4 }));
    this.shots = new Layer(shotTex, CAP.shots, true, true, true);
    // Y1: gölge: yumuşak kenarlı koyu elips (iç içe 5 halka); zemin katında ayrıca TILT ile basıklaşır
    const sg = new Graphics();
    for (let k = 0; k < 5; k++) sg.ellipse(0, 0, 32 * (1 - k * 0.15), 18 * (1 - k * 0.15)).fill({ color: PAL.ink, alpha: 0.2 });
    this.shadows = new Layer(tex(renderer, sg), CAP.enemies + DECOR_MAX + SHADOW_EXTRA, true, true);
    // Dik kat: sıkışmayı geri al (konumlar standY ile)
    for (const pc of [this.enemies.pc, this.bullets.pc, this.shots.pc, this.gems.pc, this.particles.pc]) pc.scale.set(1, UPRIGHT_SY);
    this.props.scale.set(1, UPRIGHT_SY);
  }

  /** Katmanları alttan üste sırayla ekle. */
  get containers() { return [this.shadows.pc, this.gems.pc, this.props, this.particles.pc, this.enemies.pc, this.bullets.pc, this.fx, this.shots.pc]; }

  sync(sim: Sim, a: number) {
    const tints = this.colorBlind ? STATUS_TINTS_CB : STATUS_TINTS;
    // Düşmanlar
    {
      const pool = sim.p.enemies, c = pool.c, df = this.decor, dn = df ? df.n : 0, ps = this.enemies.use(pool.count + dn);
      const inv = 1 / this.enemyTexR, enemies = sim.table;
      if (this.tableRef !== enemies) { // tür → siluet eşlemesi
        this.tableRef = enemies;
        this.kindTex = enemies.map((d) => this.art.get((d as { id?: string }).id ?? '?') ?? this.art.get('?')!);
        this.kindTex1 = enemies.map((d, q) => this.art.get(`${(d as { id?: string }).id}@1`) ?? this.kindTex[q]);
        this.kindTex2 = enemies.map((d, q) => this.art.get(`${(d as { id?: string }).id}@2`) ?? this.kindTex[q]);
        this.kindRot = Uint8Array.from(enemies, (d) => (NO_ROTATE.has((d as { id?: string }).id ?? '') ? 0 : 1));
      }
      const pl = sim.player, bp = sim.boss.phase;
      const plx = pl.px + (pl.x - pl.px) * a, ply = pl.py + (pl.y - pl.py) * a;
      // Y1: önde (aşağıda) olan üstte: bant sıralaması, parçacık j ← düşman order[j]
      // Y2: indeks ≥ n → dekor/sütun (i − n)
      const ys = this.sortY, order = this.sortOrder, n = pool.count, N = n + dn;
      for (let i = 0; i < n; i++) ys[i] = c.py[i] + (c.y[i] - c.py[i]) * a;
      for (let q = 0; q < dn; q++) ys[n + q] = df!.y[q];
      bandSort(ys, N, order, this.sortCounts);
      const sh = this.shadows.use(N + SHADOW_EXTRA), all = shadowAll(LOOK.glow);
      for (let j = 0; j < N; j++) {
        const i = order[j], p = ps[j];
        if (i >= n) { // dekor / sütun: tabanı ayak noktasında, tint harita tonu
          const q = i - n, kd = df!.kind[q], sc = df!.scale[q], s = sh[j];
          p.x = df!.x[q];
          p.y = standY(ys[i], (kd < 0 ? PILLAR_BASE : DECOR_BASE) * sc);
          p.texture = kd < 0 ? this.pillarTex : this.decorTex[kd];
          p.scaleX = df!.flip[q] ? -sc : sc; p.scaleY = sc; p.rotation = 0;
          const sd = this.shade;
          p.color = packColor(sd ? lit(df!.tint[q], sd.ambient, holeFactor(Math.hypot(df!.x[q] - plx, (ys[i] - ply) * TILT) / sd.short, sd.edge)) : df!.tint[q], 1);
          s.x = df!.x[q] + 4 * sc; s.y = ys[i] + 2 * sc; s.scaleX = s.scaleY = (kd < 0 ? 1.15 : kd === 2 ? 0.5 : 0.62) * sc;
          s.color = packColor(PAL.ink, 1);
          continue;
        }
        const k = c.kind[i];
        const ex = c.px[i] + (c.x[i] - c.px[i]) * a, ey = ys[i];
        // Y3: dolgun gövde dönmez (ışık hep üstten): yatay harekete (duruyorsa oyuncuya) göre aynalanır, hafif eğilir;
        // yürürken küçük sekme. Elit %15 büyük görünür (sim yarıçapı aynı). Boss evreyle gövde değişir ve büyür.
        const sz = c.r[i] * inv * (c.elite[i] && !c.boss[i] ? 1.15 : c.boss[i] ? 1 + 0.06 * Math.min(2, bp) : 1);
        const vx = c.x[i] - c.px[i], vy = c.y[i] - c.py[i], moving = vx * vx + vy * vy > 0.04;
        const bob = moving && !c.boss[i] ? Math.abs(Math.sin((sim.tick + i * 7) * 0.35)) * c.r[i] * 0.18 : 0;
        p.x = ex;
        p.y = standY(ey, c.r[i] * LIFT + bob);
        p.texture = c.boss[i] && bp >= 2 ? this.kindTex2[k] : c.boss[i] && bp >= 1 ? this.kindTex1[k] : this.kindTex[k];
        if (this.kindRot[k]) {
          const fx = moving ? vx : pl.x - c.x[i];
          const face = fx < 0 ? -1 : 1, sp = moving ? Math.min(1, Math.hypot(vx, vy) / 3) : 0;
          p.scaleX = sz * face; p.scaleY = sz;
          p.rotation = face * sp * 0.12; // ileri eğilme
        } else { p.scaleX = p.scaleY = sz; p.rotation = 0; }
        const s = sh[j];
        s.x = ex; s.y = ey;
        s.scaleX = s.scaleY = all || c.elite[i] || c.boss[i] ? c.r[i] / (c.boss[i] ? 26 : 36) : 0; // boss: büyük gölge
        s.color = packColor(PAL.ink, 1);
        let col = enemies[k].color;
        if (c.boss[i] && bp > 0) col = mix(col, PAL.heat, Math.min(0.5, bp * 0.22)); // boss evreleri: renk ısınır
        if (c.elite[i]) col = mix(col, PAL.cream, 0.4);
        if (c.haste[i]) col = mix(col, PAL.haste, 0.35);
        if (c.hit[i] > 0) col = c.boss[i] ? mix(col, PAL.white, 0.5) : PAL.white;
        else if (c.stunT[i] > 0) col = mix(col, tints[2], 0.7);
        else if (c.slowT[i] > 0) col = mix(col, tints[0], 0.7);
        else if (c.burnT[i] > 0) col = mix(col, tints[1], 0.55);
        else if (c.weakT[i] > 0) col = mix(col, tints[3], 0.5);
        p.color = packColor(col, c.boss[i] ? 1 : fogAlpha(ex - plx, ey - ply)); // uzak sis: doğma halkası kenarda belirerek gelir
      }
      // Oyuncu ve sandık gölgeleri (son yuvalar)
      for (let q = 0; q < SHADOW_EXTRA; q++) sh[N + q].scaleX = sh[N + q].scaleY = 0;
      if (!(sim.ended === 'dead')) { const s = sh[N]; s.x = plx; s.y = ply; s.scaleX = s.scaleY = 0.62; s.color = packColor(PAL.ink, 1); }
      const wv = sim.wave;
      for (let q = 0; q < Math.min(wv.chestN, SHADOW_EXTRA - 1); q++) { const s = sh[N + 1 + q]; s.x = wv.chestX[q]; s.y = wv.chestY[q] + 2; s.scaleX = s.scaleY = 0.5; s.color = packColor(PAL.ink, 1); }
    }
    // Mermiler
    {
      const pool = sim.p.bullets, c = pool.c, ps = this.bullets.use(pool.count), W = sim.cfg.content.weapons;
      for (let i = 0; i < pool.count; i++) {
        const p = ps[i];
        p.x = c.px[i] + (c.x[i] - c.px[i]) * a;
        p.y = standY(c.py[i] + (c.y[i] - c.py[i]) * a, FLY_H);
        const wi = c.wpn[i];
        p.scaleX = p.scaleY = c.r[i] > 0 ? Math.max(1, c.r[i] / 4) : 0; // r = 0: göktaşı (uyarı fx katmanında)
        p.color = packColor(wi === WPN_LOADTEST ? PAL.white : DMG_COLOR[DMG_INDEX[W[wi].dmgType]], 1);
      }
    }
    // Düşman mermileri (G1): tehlike ailesi; düz = kırmızı, güdümlü (Büyücü küresi) = turuncu ve nabız atar; döner
    {
      const pool = sim.p.shots, c = pool.c, ps = this.shots.use(pool.count);
      for (let i = 0; i < pool.count; i++) {
        const p = ps[i];
        p.x = c.px[i] + (c.x[i] - c.px[i]) * a;
        p.y = standY(c.py[i] + (c.y[i] - c.py[i]) * a, FLY_H);
        p.scaleX = p.scaleY = (c.r[i] / 7.6) * (c.homing[i] ? 0.9 + 0.15 * Math.sin((sim.tick + i * 5) * 0.3) : 1);
        p.rotation = (sim.tick + a) * (c.homing[i] ? 0.12 : 0.07) + i;
        p.color = packColor(c.homing[i] ? PAL.shotHoming : PAL.shot, c.life[i] < 0.3 ? c.life[i] / 0.3 : 1);
      }
    }
    // Tecrübe taşları: değer büyüdükçe renk ve boy değişir
    {
      const pool = sim.p.gems, c = pool.c, ps = this.gems.use(pool.count);
      const pulse = 0.85 + 0.15 * Math.sin(sim.tick * 0.15);
      for (let i = 0; i < pool.count; i++) {
        const p = ps[i];
        p.x = c.px[i] + (c.x[i] - c.px[i]) * a;
        p.y = standY(c.py[i] + (c.y[i] - c.py[i]) * a, 5 + 2 * pulse);
        const v = c.value[i];
        p.scaleX = p.scaleY = (v >= 20 ? 1.9 : v >= 5 ? 1.45 : v >= 3 ? 1.15 : 0.9) * pulse;
        p.color = packColor(v >= 20 ? PAL.gem20 : v >= 5 ? PAL.gem5 : v >= 3 ? PAL.gem3 : PAL.gem1, 1);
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
            .stroke({ width: lw(4 * t + 1), color: col, alpha: t });
        } else if (sim.fxKind[k] === FX_BEAM) {
          g.moveTo(sim.fxX0[k], sim.fxY0[k]).lineTo(sim.fxX1[k], sim.fxY1[k])
            .stroke({ width: 26 * t + 2, color: col, alpha: 0.35 * t * (0.4 + 0.6 * LOOK.glowK), cap: 'round' })
            .moveTo(sim.fxX0[k], sim.fxY0[k]).lineTo(sim.fxX1[k], sim.fxY1[k])
            .stroke({ width: 7 * t + 1, color: PAL.white, alpha: 0.9 * t, cap: 'round' });
        } else if (sim.fxKind[k] === FX_NOVA) {
          const r = sim.fxX1[k] * (0.6 + 0.4 * (1 - t));
          g.circle(sim.fxX0[k], sim.fxY0[k], r).fill({ color: col, alpha: 0.12 * t }).stroke({ width: lw(5 * t + 1), color: col, alpha: 0.8 * t });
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
          // G1: oyuncunun göktaşı dost işaret (altın); kırmızı/turuncu yalnız tehlike
          g.circle(c.x[i], c.y[i], R).stroke({ width: lw(2), color: PAL.friendly, alpha: 0.6 }).circle(c.x[i], c.y[i], R * u).fill({ color: PAL.friendly, alpha: 0.16 });
        } else if (beh === WB.mine) {
          const armed = w.life - c.life[i] >= 0.4, blink = armed && (sim.tick + i * 7) % 40 < 8;
          g.poly([c.x[i], c.y[i] - 8, c.x[i] + 7, c.y[i], c.x[i], c.y[i] + 8, c.x[i] - 7, c.y[i]])
            .fill({ color: blink ? PAL.white : DMG_COLOR[3], alpha: armed ? 0.95 : 0.5 }).stroke({ width: lw(1.5), color: PAL.outline, alpha: 0.8 });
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
          if (ec.elite[i] === 2) g.circle(x, y, rr + 6).fill({ color: col, alpha: 0.13 * pu }).circle(x, y, rr).stroke({ width: 3, color: col, alpha: 0.9 }).circle(x, y, rr + 5).stroke({ width: lw(1.5), color: PAL.chestHi, alpha: 0.8 * pu });
          else g.circle(x, y, rr).stroke({ width: lw(2), color: PAL.cream, alpha: 0.5 * pu });
        }
        if (!sim.ai.has[k]) continue;
        if (ec.awake[i] === 0 && sim.ai.wake[k] > 0) g.circle(x, y, sim.ai.wake[k]).stroke({ width: lw(1), color: T[k].color, alpha: 0.12 });
        if (ec.shield[i]) g.circle(x, y, ec.r[i] + 5).stroke({ width: 3, color: PAL.shield, alpha: 0.9 });
        const sup = en[k].ai?.support;
        if (sup) g.circle(x, y, sup.radius).stroke({ width: lw(1.5), color: en[k].color, alpha: 0.22 + 0.1 * Math.sin(sim.tick * 0.08 + i) });
      }
      // S23: Magma patlama uyarıları, sandıklar
      const ai = sim.ai;
      for (let q = 0; q < ai.blastN; q++) {
        const u = 1 - ai.blastT[q] / ai.blastMax[q], R = ai.blastR[q];
        g.circle(ai.blastX[q], ai.blastY[q], R).stroke({ width: lw(2), color: PAL.blast, alpha: 0.8 }).circle(ai.blastX[q], ai.blastY[q], R * u).fill({ color: PAL.blast, alpha: 0.25 });
      }
      const wv = sim.wave, bob = Math.sin(sim.tick * 0.1) * 3, pg = this.props.clear();
      for (let q = 0; q < wv.chestN; q++) {
        g.circle(wv.chestX[q], wv.chestY[q], 20).fill({ color: PAL.chestHi, alpha: 0.15 }); // zeminde ışık
        const x = wv.chestX[q], y = standY(wv.chestY[q], 10 + bob); // Y1: dik durur, hafif süzülür
        pg.roundRect(x - 11, y - 8, 22, 16, 3).fill({ color: PAL.chest }).stroke({ width: 2, color: PAL.outline, alpha: 0.8 })
          .rect(x - 11, y - 3, 22, 3).fill({ color: PAL.chestHi }).rect(x - 2, y - 4, 4, 6).fill({ color: PAL.cream });
      }
      if (sim.auraR > 0) {
        const pl = sim.player, x = pl.px + (pl.x - pl.px) * a, y = pl.py + (pl.y - pl.py) * a;
        const pulse = 0.85 + 0.15 * Math.sin(sim.tick * 0.12);
        g.circle(x, y, sim.auraR).fill({ color: sim.auraColor, alpha: 0.07 * pulse }).stroke({ width: lw(2), color: sim.auraColor, alpha: 0.35 * pulse });
      }
    }
    // Partiküller
    {
      // Y4: kıvılcımlar %30 büyük; yoğunluk kademeye bağlı (düşükte %50); yüksek kademede her kıvılcımın arkasında
      // hareket izi kopyası (bir önceki konuma doğru, küçük ve soluk) → görsel yoğunluk iki kat, sim aynı, havuz sınırı aynı.
      const pool = sim.p.particles, c = pool.c, n = pool.count, trail = LOOK.glow >= 2;
      const ps = this.particles.use(trail ? n * 2 : n), dens = particleShare(this.fxDensity);
      for (let i = 0; i < n; i++) {
        const p = ps[i];
        p.x = c.px[i] + (c.x[i] - c.px[i]) * a;
        p.y = standY(c.py[i] + (c.y[i] - c.py[i]) * a, FLY_H);
        const t = c.life[i] / c.max[i], on = (i % 10) / 10 < dens;
        p.scaleX = p.scaleY = on ? c.size[i] * (0.4 + 0.6 * t) * 1.3 : 0;
        p.color = packColor(c.color[i], t);
        if (trail) {
          const q = ps[n + i];
          q.x = c.px[i] + (c.x[i] - c.px[i]) * (a - 1.2);
          q.y = standY(c.py[i] + (c.y[i] - c.py[i]) * (a - 1.2), FLY_H);
          q.scaleX = q.scaleY = on ? c.size[i] * (0.3 + 0.4 * t) : 0;
          q.color = packColor(c.color[i], t * 0.5);
        }
      }
    }
  }
}

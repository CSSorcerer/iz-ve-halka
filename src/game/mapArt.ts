/**
 * Harita zeminleri ve dekorları (S39). Sanat yönü §4.3: her harita tek baskın ton, dekor koyu, düşük kontrastlı,
 * hareketsiz (lav çatlakları yavaşça parlar), oyuncu katmanının altında. Ortam parçacıkları yalnız görsel (sim'e dokunmaz).
 * Dekor 512 birimlik döşemeye bir kez çizilir; dünya sabit döşenir (TilingSprite), her karede yeniden çizim yok.
 */
import { Container, Graphics, Particle, ParticleContainer, Rectangle, Sprite, Texture, TilingSprite, type Renderer } from 'pixi.js';
import { GROUND_TILE, MACRO_PX, MACRO_SCALE, groundPalette, groundTile, macroTile } from './ground';
import type { MapDef } from '../content';
import { LOOK } from './look';

export const DECOR_TILE = 512;
/** G1/S57 parlaklık hiyerarşisi: zemin dekoru ve ortam parçacıkları sönük (düşman/mermi/iz öne çıksın). */
export const DECOR_ALPHA = 0.7;
export const AMBIENT_ALPHA = 0.7;

export interface Ambient { color: number; n: number; vx: number; vy: number; size: number; twinkle: boolean }

/** Harita başına ortam parçacıkları (bilinmeyen → ateş böceği). */
export const AMBIENT: Record<string, Ambient> = {
  'gece-bozkiri': { color: 0xd8ff8a, n: 16, vx: 6, vy: -3, size: 1.8, twinkle: true }, // ateş böcekleri
  'sutunlar-tapinagi': { color: 0xc9b996, n: 22, vx: 4, vy: 2, size: 1.4, twinkle: false }, // toz
  'lav-ovasi': { color: 0xff7a2f, n: 28, vx: 3, vy: -22, size: 1.8, twinkle: true }, // köz
  'buz-golu': { color: 0xeaf6ff, n: 36, vx: -6, vy: 18, size: 1.6, twinkle: false }, // kar
};

export function mixColor(a: number, b: number, t: number): number {
  const ch = (sh: number) => Math.round(((a >> sh) & 255) + (((b >> sh) & 255) - ((a >> sh) & 255)) * t) & 255;
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** Dekorun kullandığı renkler ve alfa (testte zemin kontrastı denetlenir). */
export function decorPalette(m: Pick<MapDef, 'background' | 'grid'>) {
  return { line: mixColor(m.grid, 0xffffff, 0.08), soft: m.grid, bright: mixColor(m.grid, 0xffffff, 0.3) };
}

function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h += 0x6d2b79f5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Haritanın dekor döşemesini çizer: `glow` true ise yalnız parlayan katman (lav çatlakları). */
export function drawDecor(g: Graphics, m: Pick<MapDef, 'id' | 'background' | 'grid'>, glow = false) {
  const S = DECOR_TILE, r = rng(m.id), pal = decorPalette(m);
  g.rect(0, 0, S, S).fill({ color: m.background, alpha: 0.001 });
  // Kesintisiz döşeme: her öğe 9 konumda çizilir (rastgele değerler önceden alınır, kopyalar aynı)
  const at = (x: number, y: number, f: (x: number, y: number) => void) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) f(x + ox, y + oy); };
  switch (m.id) {
    case 'sutunlar-tapinagi': { // döşeme taşları, çatlaklar, mühür kazıları
      if (glow) return;
      // Y2: döşeme derzleri artık zemin dokusunda (ground.ts)
      for (let k = 0; k < 7; k++) {
        const x = r() * S, y = r() * S;
        const u = r(), v = r(), w = r();
        at(x, y, (x, y) => { g.moveTo(x, y).lineTo(x + 12 + u * 10, y + 6 - v * 14).lineTo(x + 26, y + w * 10).stroke({ width: 1.2, color: pal.line, alpha: 0.35 }); });
      }
      for (let k = 0; k < 2; k++) {
        const x = 64 + r() * (S - 128), y = 64 + r() * (S - 128), R = 22 + r() * 10;
        g.circle(x, y, R).stroke({ width: 1.5, color: pal.soft, alpha: 0.5 });
        const tri = [0, 1, 2].flatMap((q) => [x + Math.cos(q * 2.094 - 1.571) * R * 0.75, y + Math.sin(q * 2.094 - 1.571) * R * 0.75]);
        g.poly(tri, true).stroke({ width: 1.2, color: pal.soft, alpha: 0.5 });
      }
      break;
    }
    case 'lav-ovasi': { // dallanan çatlak ağları (koyu + parlayan katman)
      for (let k = 0; k < 6; k++) {
        let x = r() * S, y = r() * S, a = r() * Math.PI * 2;
        const pts: number[] = [x, y];
        for (let q = 0; q < 9; q++) { a += (r() - 0.5) * 1.2; x += Math.cos(a) * 18; y += Math.sin(a) * 18; pts.push(x, y); }
        const draw = (ox: number, oy: number) => {
          g.moveTo(pts[0] + ox, pts[1] + oy);
          for (let q = 2; q < pts.length; q += 2) g.lineTo(pts[q] + ox, pts[q + 1] + oy);
          if (glow) g.stroke({ width: 2, color: 0xff5a1f, alpha: 0.5, cap: 'round', join: 'round' });
          else g.stroke({ width: 4, color: mixColor(m.background, 0x000000, 0.4), alpha: 0.8, cap: 'round', join: 'round' });
        };
        for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) draw(ox, oy);
      }
      if (!glow) for (let k = 0; k < 20; k++) { const x = r() * S, y = r() * S; g.circle(x, y, 1 + r() * 2).fill({ color: pal.soft, alpha: 0.45 }); } // kül
      break;
    }
    case 'buz-golu': { // köşeli buz çatlakları, kar tozu
      if (glow) return;
      for (let k = 0; k < 5; k++) {
        const x = r() * S, y = r() * S, a = r() * Math.PI, L = 60 + r() * 80;
        const ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L, bx = x + Math.cos(a) * L * 0.5, by = y + Math.sin(a) * L * 0.5, ba = a + (r() > 0.5 ? 0.7 : -0.7);
        for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
          g.moveTo(x + ox, y + oy).lineTo(ex + ox, ey + oy).moveTo(bx + ox, by + oy).lineTo(bx + Math.cos(ba) * L * 0.35 + ox, by + Math.sin(ba) * L * 0.35 + oy);
        }
        g.stroke({ width: 1.3, color: pal.bright, alpha: 0.35 });
      }
      for (let k = 0; k < 40; k++) { const x = r() * S, y = r() * S; g.circle(x, y, 0.8 + r()).fill({ color: pal.bright, alpha: 0.3 }); }
      break;
    }
    default: { // Gece Bozkırı: çimen tutamları, uzak yıldızlar
      if (glow) return;
      for (let k = 0; k < 24; k++) {
        const x = r() * S, y = r() * S;
        const hs = [r(), r(), r()];
        at(x, y, (x, y) => {
          for (let q = -1; q <= 1; q++) g.moveTo(x, y).lineTo(x + q * 4, y - 7 - hs[q + 1] * 4);
          g.stroke({ width: 1.3, color: pal.line, alpha: 0.5, cap: 'round' });
        });
      }
    }
  }
}

/** Harita zemini: dekor döşemesi (+ lavda parlayan katman) ve ortam parçacıkları. */
export class MapView {
  readonly under = new Container();
  /** Ortam parçacıkları (dünya katmanı, düşmanların altında). S44: tek doku + ParticleContainer; her karede geometri kurulmaz. */
  readonly ambient = new ParticleContainer({ dynamicProperties: { position: true, color: true, vertex: false, rotation: false, uvs: false } });
  private readonly dots: Particle[] = [];
  private readonly decor: TilingSprite;
  /** Y2: dokulu zemin (512 kesintisiz, dekorla tek dokuda) + ayrı periyotlu büyük leke katmanı (640; düşük kademede yok). */
  private readonly macro: TilingSprite | null = null;
  private readonly glow: TilingSprite | null;
  private readonly amb: Ambient;
  private readonly seeds: Float32Array;

  constructor(renderer: Renderer, readonly map: MapDef) {
    const make = (glow: boolean, ground?: Texture | null): Texture => {
      const g = new Graphics();
      drawDecor(g, map, glow);
      let target: Container = g;
      if (ground) { // Y2: zemin dokusu + dekor tek dokuya pişirilir (ekranı kaplayan katman sayısı az kalsın)
        target = new Container();
        g.alpha = DECOR_ALPHA;
        target.addChild(new Sprite(ground), g);
      }
      const t = renderer.generateTexture({ target, resolution: 1, antialias: true, frame: new Rectangle(0, 0, DECOR_TILE, DECOR_TILE) });
      target.destroy({ children: true });
      return t;
    };
    const px = (data: Uint8ClampedArray, n: number): Texture | null => {
      if (typeof document === 'undefined') return null;
      const cv = document.createElement('canvas');
      cv.width = cv.height = n;
      cv.getContext('2d')!.putImageData(new ImageData(data as unknown as Uint8ClampedArray<ArrayBuffer>, n, n), 0, 0);
      return Texture.from(cv);
    };
    const gt = px(groundTile(map.id, groundPalette(map)), GROUND_TILE), mt = px(macroTile(map.id), MACRO_PX);
    this.decor = new TilingSprite({ texture: make(false, gt), width: 100, height: 100 });
    if (!gt) this.decor.alpha = DECOR_ALPHA;
    this.under.addChild(this.decor);
    if (mt) {
      this.macro = new TilingSprite({ texture: mt, width: 100, height: 100 });
      this.macro.tileScale.set(MACRO_SCALE);
      this.under.addChild(this.macro);
    }
    this.glow = map.id === 'lav-ovasi' ? new TilingSprite({ texture: make(true), width: 100, height: 100 }) : null;
    if (this.glow) { this.glow.blendMode = 'add'; this.under.addChild(this.glow); }
    this.amb = AMBIENT[map.id] ?? AMBIENT['gece-bozkiri'];
    const r = rng(`${map.id}:amb`);
    this.seeds = Float32Array.from({ length: this.amb.n * 3 }, () => r());
    const dot = renderer.generateTexture({ target: new Graphics().circle(8, 8, 8).fill(0xffffff), resolution: 2, antialias: true, frame: new Rectangle(0, 0, 16, 16) });
    for (let k = 0; k < this.amb.n; k++) {
      const sz = this.amb.size * (0.7 + this.seeds[k * 3 + 2] * 0.6) / 8; // çap / doku yarıçapı
      const p = new Particle({ texture: dot, anchorX: 0.5, anchorY: 0.5, scaleX: sz, scaleY: sz, tint: this.amb.color });
      this.dots.push(p);
    }
  }

  /** Görünen dünya dikdörtgeni (x0,y0)–(x1,y1) ve zaman (sn). Dekor 512'ye hizalanır: desen dünyaya sabit. */
  sync(x0: number, y0: number, x1: number, y1: number, tSec: number, density = 1) {
    const S = DECOR_TILE, gx = Math.floor(x0 / S) * S, gy = Math.floor(y0 / S) * S;
    for (const sp of [this.decor, this.glow]) {
      if (!sp) continue;
      sp.position.set(gx, gy);
      sp.width = Math.ceil((x1 - gx) / S + 1) * S; sp.height = Math.ceil((y1 - gy) / S + 1) * S;
    }
    if (this.macro) this.macro.visible = LOOK.glow > 0;
    if (this.macro?.visible) { // ayrı periyot: 640'a hizalı
      const M = MACRO_PX * MACRO_SCALE, mx = Math.floor(x0 / M) * M, my = Math.floor(y0 / M) * M;
      this.macro.position.set(mx, my);
      this.macro.width = Math.ceil((x1 - mx) / M + 1) * M; this.macro.height = Math.ceil((y1 - my) / M + 1) * M;
    }
    if (this.glow) { // lav nefesi; ışıma kapalı kademede yok (look.ts)
      this.glow.visible = LOOK.glow > 0;
      this.glow.alpha = (0.45 + 0.35 * Math.sin(tSec * 0.9)) * DECOR_ALPHA;
    }
    // Ortam: görünen alan içinde sarmalanan sabit tohumlu noktalar
    const a = this.amb, w = x1 - x0, h = y1 - y0, pc = this.ambient;
    const n = Math.round(a.n * density);
    if (pc.particleChildren.length !== n) { pc.removeParticles(); for (let k = 0; k < n; k++) pc.addParticle(this.dots[k]); }
    for (let k = 0; k < n; k++) {
      const s0 = this.seeds[k * 3], s1 = this.seeds[k * 3 + 1], s2 = this.seeds[k * 3 + 2];
      const sp = 0.6 + s2 * 0.8;
      const wx = s0 * 1600 + a.vx * sp * tSec + Math.sin(tSec * 0.7 + s2 * 9) * 10, wy = s1 * 1600 + a.vy * sp * tSec;
      const x = x0 + (((wx - x0) % w) + w) % w, y = y0 + (((wy - y0) % h) + h) % h;
      const al = a.twinkle ? 0.25 + 0.55 * Math.max(0, Math.sin(tSec * (1.5 + s2 * 2) + s0 * 20)) : 0.45;
      const d = this.dots[k];
      d.x = x; d.y = y; d.alpha = al * AMBIENT_ALPHA;
    }
  }
}

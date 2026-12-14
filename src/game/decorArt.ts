/**
 * Yükseklikli dekor objeleri (Y2/S59): kaya, kırık sütun, kemik, kristal, kuru ağaç ve arazi sütunu.
 * - Yalnız görsel: çarpışma yok (arazi sütununun çarpışması sim'de, çizimi burada).
 * - Düşman atlasına bir kez, **nötr gri tonlarda** çizilir; harita tonu parçacık rengiyle (tint) verilir.
 *   Üstten ışık: açık üst yüz, koyu alt kenar, sol üstte kenar ışığı.
 * - Konum: dünya hücresi başına karma (deterministik); göletin ve sütunun üstüne düşmez. Düşmanlarla birlikte y-sıralanır.
 */
import type { Pen } from './charArt';

export type DecorKind = 'kaya' | 'kirik' | 'kemik' | 'kristal' | 'agac';
export const DECOR_KINDS: readonly DecorKind[] = ['kaya', 'kirik', 'kemik', 'kristal', 'agac'];
/** Arazi sütunu: atlasın büyük hücresinde. */
export const PILLAR_KIND = 'sutun';

/** Hücre içi taban çizgisi: obje tabanı hücre merkezinin bu kadar altında (doku birimi). */
export const DECOR_BASE = 24;
/** Sütun hücresi 128×128; taban merkezden 52 aşağıda, gövde yarıçapı 22. */
export const PILLAR_CELL = 128;
export const PILLAR_BASE = 52;
export const PILLAR_R = 22;

// Nötr tonlar (tint ile çarpılır)
const HI = 0xffffff, LT = 0xd6d6d6, MID = 0xa0a0a0, DK = 0x666666, DEEP = 0x3c3c3c;

/** Objeyi hücre merkezine göre çizer (taban y = +DECOR_BASE). */
export function drawDecorObj(p: Pen, kind: DecorKind) {
  const B = DECOR_BASE;
  switch (kind) {
    case 'kaya': { // köşeli kaya: koyu gövde, açık üst yüz, kenar ışığı
      p.poly([-20, B, -22, B - 10, -14, B - 22, 2, B - 27, 16, B - 20, 21, B - 6, 18, B], DK);
      p.poly([-20, B - 9, -14, B - 21, 2, B - 26, 15, B - 19, 19, B - 9, 4, B - 6, -10, B - 5], MID);
      p.poly([-12, B - 19, 2, B - 25, 13, B - 18, 3, B - 14, -6, B - 14], LT);
      p.line([-21, B - 9, -14, B - 21, 2, B - 26], 1.6, HI, 0.7);
      p.poly([-20, B, 18, B, 16, B - 3, -18, B - 3], DEEP, 0.8);
      break;
    }
    case 'kirik': { // kırık sütun kütüğü: kaide + silindir, kırık üst
      p.poly([-17, B, -17, B - 5, 17, B - 5, 17, B], DK);
      p.poly([-15, B - 5, -15, B - 6, 15, B - 6, 15, B - 5], MID);
      p.poly([-11, B - 6, -11, B - 30, -4, B - 34, 3, B - 29, 7, B - 36, 11, B - 31, 11, B - 6], MID);
      p.poly([-11, B - 6, -11, B - 30, -6, B - 33, -6, B - 6], LT); // ışıklı sol yüz
      p.poly([5, B - 6, 5, B - 32, 7, B - 36, 11, B - 31, 11, B - 6], DK); // gölgeli sağ yüz
      p.line([-2, B - 8, -2, B - 30], 1.2, DK, 0.6); // yiv
      p.line([-11, B - 30, -4, B - 34, 3, B - 29, 7, B - 36], 1.4, HI, 0.7);
      break;
    }
    case 'kemik': { // kafatası + çapraz kemikler, alçak
      p.line([-16, B - 2, 14, B - 12], 4, LT);
      p.line([-14, B - 12, 16, B - 2], 4, MID);
      for (const [x, y] of [[-16, B - 2], [14, B - 12], [-14, B - 12], [16, B - 2]]) p.circle(x, y, 3, HI);
      p.circle(0, B - 14, 9, LT);
      p.poly([-6, B - 9, 6, B - 9, 4, B - 4, -4, B - 4], MID);
      p.circle(-3.5, B - 14, 2.4, DEEP); p.circle(3.5, B - 14, 2.4, DEEP);
      p.circle(-3, B - 19, 3, HI, 0.6);
      break;
    }
    case 'kristal': { // üç sivri prizma kümesi
      const prism = (x: number, h: number, w: number, lean: number) => {
        p.poly([x - w, B - 2, x - w + lean, B - h, x + lean, B - h - w * 1.4, x + w + lean, B - h, x + w, B - 2], MID);
        p.poly([x - w, B - 2, x - w + lean, B - h, x + lean, B - h - w * 1.4, x + lean, B - 2], LT);
        p.line([x - w + lean, B - h, x + lean, B - h - w * 1.4], 1.3, HI, 0.8);
      };
      prism(-9, 18, 5, -4); prism(9, 15, 5, 4); prism(0, 28, 6.5, 0);
      p.poly([-16, B, 16, B, 13, B - 3, -13, B - 3], DK, 0.9);
      break;
    }
    case 'agac': { // kuru ağaç: gövde + dallar
      p.poly([-4, B, -3, B - 22, -1, B - 34, 2, B - 34, 3, B - 22, 5, B], DK);
      p.poly([-4, B, -3, B - 22, -1, B - 34, 0, B - 34, 0, B], MID);
      p.line([0, B - 22, -12, B - 32, -18, B - 31], 2.6, DK);
      p.line([-12, B - 32, -13, B - 40], 1.8, DK);
      p.line([1, B - 28, 12, B - 38, 19, B - 39], 2.4, DK);
      p.line([12, B - 38, 14, B - 45], 1.6, DK);
      p.line([0, B - 34, 2, B - 44], 1.8, MID);
      p.poly([-9, B, 9, B, 7, B - 3, -7, B - 3], DEEP, 0.8);
      break;
    }
  }
}

/** Arazi sütunu (128'lik hücre, merkez 0,0, taban y = +PILLAR_BASE, gövde yarıçapı PILLAR_R). */
export function drawPillar(p: Pen) {
  const B = PILLAR_BASE, R = PILLAR_R, top = B - 92;
  p.poly([-R - 7, B, -R - 7, B - 9, R + 7, B - 9, R + 7, B], DK); // kaide
  p.poly([-R - 7, B - 9, -R - 4, B - 13, R + 4, B - 13, R + 7, B - 9], MID);
  p.poly([-R, B - 13, -R, top + 10, R, top + 10, R, B - 13], MID); // gövde
  p.poly([-R, B - 13, -R, top + 10, -R * 0.35, top + 10, -R * 0.35, B - 13], LT); // ışıklı sol
  p.poly([R * 0.45, B - 13, R * 0.45, top + 10, R, top + 10, R, B - 13], DK); // gölgeli sağ
  for (const x of [-R * 0.6, -R * 0.1, R * 0.4]) p.line([x, B - 16, x, top + 13], 1.2, DEEP, 0.45); // yivler
  p.poly([-R - 6, top + 10, -R - 6, top, R + 6, top, R + 6, top + 10], MID); // başlık
  p.poly([-R - 6, top + 10, -R - 6, top, -R * 0.3, top, -R * 0.3, top + 10], LT);
  p.line([-R - 6, top, R + 6, top], 1.6, HI, 0.8);
  p.line([-R, top + 10, -R, B - 13], 1.4, HI, 0.5); // kenar ışığı
}

export interface DecorSpec { kinds: readonly DecorKind[]; tint: Partial<Record<DecorKind, number>>; density: number }

/** Harita başına dekor türleri ve tonu (sönük: düşmanlar öne çıksın; test edilir). */
export const MAP_DECOR: Record<string, DecorSpec> = {
  'gece-bozkiri': { kinds: ['kaya', 'agac', 'kemik', 'kaya'], tint: { kaya: 0x5c5670, agac: 0x4a4458, kemik: 0x5e5a6c }, density: 0.32 },
  'sutunlar-tapinagi': { kinds: ['kirik', 'kaya', 'kemik', 'kirik'], tint: { kirik: 0x6c6454, kaya: 0x5e5866, kemik: 0x5e584f }, density: 0.3 },
  'lav-ovasi': { kinds: ['kaya', 'kristal', 'kemik', 'kaya'], tint: { kaya: 0x4a3430, kristal: 0x7a3a24, kemik: 0x58483f }, density: 0.3 },
  'buz-golu': { kinds: ['kristal', 'kaya', 'agac', 'kristal'], tint: { kristal: 0x4a6a80, kaya: 0x4c5c6c, agac: 0x44505c }, density: 0.28 },
};
/** Arazi sütununun tonu. */
export const PILLAR_TINT = 0x8a7f6a;

/** Dekor hücresi (dünya birimi). */
export const DECOR_CELL = 190;
/** Aynı anda görünen en çok dekor + sütun. */
export const DECOR_MAX = 96;

function h2(x: number, y: number, s: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function seedOf(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Bir hücrenin dekoru (yoksa null). Deterministik: aynı harita + hücre hep aynı obje. */
export function decorAt(mapId: string, cx: number, cy: number): { x: number; y: number; kind: DecorKind; scale: number; flip: boolean } | null {
  const spec = MAP_DECOR[mapId] ?? MAP_DECOR['gece-bozkiri'], s = seedOf(mapId);
  if (h2(cx, cy, s) >= spec.density) return null;
  const x = (cx + 0.15 + 0.7 * h2(cx, cy, s + 1)) * DECOR_CELL, y = (cy + 0.15 + 0.7 * h2(cx, cy, s + 2)) * DECOR_CELL;
  const kind = spec.kinds[Math.floor(h2(cx, cy, s + 3) * spec.kinds.length)];
  return { x, y, kind, scale: 0.8 + 0.5 * h2(cx, cy, s + 4), flip: h2(cx, cy, s + 5) < 0.5 };
}

/** Görünür dekor ve sütun listesi (ayırma yok; sabit diziler). `update` yalnız görünen hücre aralığı değişince yeniden hesaplar. */
export class DecorField {
  readonly x = new Float32Array(DECOR_MAX);
  readonly y = new Float32Array(DECOR_MAX);
  readonly scale = new Float32Array(DECOR_MAX);
  /** Tür indeksi: DECOR_KINDS sırası; -1 = arazi sütunu. */
  readonly kind = new Int8Array(DECOR_MAX);
  readonly tint = new Int32Array(DECOR_MAX);
  readonly flip = new Uint8Array(DECOR_MAX);
  n = 0;
  private key = '';
  private readonly px = new Float32Array(64);
  private readonly py = new Float32Array(64);
  private readonly pr = new Float32Array(64);

  constructor(readonly mapId: string) {}

  update(x0: number, y0: number, x1: number, y1: number, terrain: {
    inPool(x: number, y: number): boolean; blocked(x: number, y: number): boolean;
    pillarsInRect?(x0: number, y0: number, x1: number, y1: number, xs: Float32Array, ys: Float32Array, rs: Float32Array): number;
    pillars?: unknown;
  }) {
    const c0 = Math.floor(x0 / DECOR_CELL) - 1, c1 = Math.floor(x1 / DECOR_CELL) + 1, r0 = Math.floor(y0 / DECOR_CELL) - 1, r1 = Math.floor(y1 / DECOR_CELL) + 1;
    const key = `${c0},${r0},${c1},${r1}`;
    if (key === this.key) return;
    this.key = key;
    const spec = MAP_DECOR[this.mapId] ?? MAP_DECOR['gece-bozkiri'];
    let n = 0;
    // Arazi sütunları önce (çarpışmalı, her zaman çizilir)
    if (terrain.pillars && terrain.pillarsInRect) {
      const m = terrain.pillarsInRect(c0 * DECOR_CELL, r0 * DECOR_CELL, (c1 + 1) * DECOR_CELL, (r1 + 1) * DECOR_CELL, this.px, this.py, this.pr);
      for (let i = 0; i < m && n < DECOR_MAX; i++, n++) {
        this.x[n] = this.px[i]; this.y[n] = this.py[i]; this.scale[n] = this.pr[i] / PILLAR_R; this.kind[n] = -1; this.tint[n] = PILLAR_TINT; this.flip[n] = 0;
      }
    }
    for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) {
      if (n >= DECOR_MAX) break;
      const d = decorAt(this.mapId, cx, cy);
      if (!d || terrain.inPool(d.x, d.y) || terrain.blocked(d.x, d.y) || terrain.blocked(d.x + 30, d.y) || terrain.blocked(d.x - 30, d.y)) continue;
      this.x[n] = d.x; this.y[n] = d.y; this.scale[n] = d.scale; this.kind[n] = DECOR_KINDS.indexOf(d.kind);
      this.tint[n] = spec.tint[d.kind] ?? 0x5c5670; this.flip[n] = d.flip ? 1 : 0;
      n++;
    }
    this.n = n;
  }
}

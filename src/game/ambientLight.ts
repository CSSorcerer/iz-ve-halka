/**
 * Ortam ışığı (Y5/S62): harita başına ortam rengi + oyuncu çevresinde ışık deliği. Tek Sprite, çarpma (multiply) karışımı:
 * doku ortada beyaz (renk değişmez), dışa doğru `edge` grisine iner; tint = haritanın ortam rengi.
 * **Yalnız zemin katını karartır**: dünya kabında zemin + arazinin hemen üstünde, ışık lekeleri/iz/gövdelerin altında
 * (eğik bakışla delik de elips olur). Böylece kenarlarda zemin kararır ama düşman/mermi/iz parlaklığı aynı kalır:
 * kontrast azalmaz, artar (test: `y5tone.test.ts`). Işık lekeleri ve bloom karanlığı deler. Yalnız orta/yüksek kademe.
 */
import { Sprite, Texture } from 'pixi.js';

/** Işık deliği: iç yarıçap (tam ışık) ve dış yarıçap (kenar tonu), ekranın kısa kenarının katı. */
export const HOLE = { inner: 0.34, outer: 1.05 };
const N = 256;
/** Doku yarıçapı, dış yarıçapın katı: dışı sabit kenar tonu; böylece oyuncu ekranın neresinde olursa olsun köşeler örtülür. */
const SPAN = 3;

/** Haritanın ortam ışığı (tanımsızsa nötr). */
export function mapLight(m: { light?: { ambient: number; fog: number; edge: number }; background: number }) {
  return m.light ?? { ambient: 0xffffff, fog: m.background, edge: 1 };
}

/** Bir noktadaki çarpan (0–1): merkezden uzaklık `d` (kısa kenar oranı). */
export function holeFactor(d: number, edge: number): number {
  if (d <= HOLE.inner) return 1;
  if (d >= HOLE.outer) return edge;
  const t = (d - HOLE.inner) / (HOLE.outer - HOLE.inner), s = t * t * (3 - 2 * t);
  return 1 + (edge - 1) * s;
}

/** Ufuk: ışık deliğinin yukarısı (uzak) daha koyu, aşağısı hafifçe; `dy` kısa kenar oranı (negatif = yukarı). Açıkken ayrı ufuk sisi katmanı çizilmez. */
export const UFUK = { top0: -0.3, top1: -1.0, top: 0.3, bot0: 0.5, bot1: 1.1, bot: 0.12 };
export function horizonFactor(dy: number): number {
  const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return 1 - UFUK.top * ss(UFUK.top0, UFUK.top1, dy) - UFUK.bot * ss(UFUK.bot0, UFUK.bot1, dy);
}

/** Kanal başına çarpma (ortam rengi × kenar çarpanı) sonrası renk. */
export function lit(color: number, ambient: number, k: number): number {
  const ch = (sh: number) => Math.round((((color >> sh) & 255) * ((ambient >> sh) & 255) / 255) * k) & 255;
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

const texCache = new Map<number, Texture>();
function holeTexture(edge: number): Texture {
  const key = Math.round(edge * 100);
  const hit = texCache.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const c = cv.getContext('2d')!, img = c.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = SPAN * HOLE.outer / (N / 2), dx = (x - N / 2 + 0.5) * k, dy = (y - N / 2 + 0.5) * k; // kısa kenar oranı
    const v = Math.round(255 * holeFactor(Math.hypot(dx, dy), edge) * horizonFactor(dy)), i = (y * N + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  const t = Texture.from(cv);
  texCache.set(key, t);
  return t;
}

export class AmbientLight {
  readonly sprite = new Sprite();
  constructor(light: { ambient: number; edge: number }) {
    this.sprite.texture = holeTexture(light.edge);
    this.sprite.tint = light.ambient;
    this.sprite.blendMode = 'multiply';
    this.sprite.anchor.set(0.5);
    this.sprite.eventMode = 'none';
  }
  /** Işık deliği oyuncunun dünya konumunda; `short` ekranın kısa kenarı (dünya birimi). Doku 3 × dış yarıçap: köşeler örtülür. */
  sync(wx: number, wy: number, short: number, glow: number) {
    this.sprite.visible = glow >= 1;
    if (!this.sprite.visible) return;
    const R = short * HOLE.outer;
    this.sprite.position.set(wx, wy);
    this.sprite.scale.set((SPAN * R) / (N / 2));
  }
}

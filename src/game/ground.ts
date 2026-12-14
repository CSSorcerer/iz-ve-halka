/**
 * Dokulu zemin (Y2/S59): nokta ızgarası yerine harita başına kodla üretilen malzeme. Saf (DOM'suz) piksel üretici;
 * `mapArt.ts` sonucu tuvale basıp TilingSprite dokusu yapar.
 *
 * - Değer gürültüsü (value noise), kafes periyodik → 512'lik döşeme kesintisiz (dikiş yok).
 * - Malzemeler: bozkır toprak + çimen yamaları; tapınak taş döşeme (şaşırtmalı sıra, aşınmış derz);
 *   lav koyu bazalt + soğumuş çatlak; buz levha (hücre) + kar birikintisi.
 * - Büyük leke katmanı (`macroTile`): ayrı periyotlu (640) düşük frekanslı koyulaşma; 512 ile birlikte tekrar 2560'ta bir.
 * - Renkler yalnız `groundPalette`ten gelir; en parlak ton okunabilirlik testinde (düşman/mermi kontrastı) denetlenir.
 */

export const GROUND_TILE = 512;
/** Büyük leke dokusu: 128 piksel, dünyada 640 birim (×5). */
export const MACRO_PX = 128;
export const MACRO_SCALE = 5;

export interface GroundPalette {
  /** Ana ton (çoğunluk). */
  base: number;
  /** İkinci malzeme (çimen, kar, döşeme açığı, bazalt damarı). */
  alt: number;
  /** Derz/çatlak/çukur. */
  dark: number;
  /** En parlak ton (kenar ışığı, kar tepesi): kontrast testinin sınırı. */
  light: number;
}

const mix = (a: number, b: number, t: number) => {
  const ch = (sh: number) => Math.round(((a >> sh) & 255) + (((b >> sh) & 255) - ((a >> sh) & 255)) * t) & 255;
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

/** Malzeme tonları: harita zemini (`background`) ve ızgara tonundan (`grid`) türetilir, malzemeye özgü renk katkısıyla. */
export const MATERIAL_TINT: Record<string, { alt: number; light: number; lift: number }> = {
  'gece-bozkiri': { alt: 0x1e2420, light: 0x3a3650, lift: 0.22 }, // toprak-mor + koyu çimen
  'sutunlar-tapinagi': { alt: 0x2a2433, light: 0x4a4256, lift: 0.3 }, // taş grisi-mor
  'lav-ovasi': { alt: 0x1a1414, light: 0x4a2418, lift: 0.18 }, // bazalt + kızgın kenar
  'buz-golu': { alt: 0x1a2a3c, light: 0x34506a, lift: 0.25 }, // buz levha + kar
};

export function groundPalette(m: { id: string; background: number; grid: number }): GroundPalette {
  const t = MATERIAL_TINT[m.id] ?? MATERIAL_TINT['gece-bozkiri'];
  const base = mix(m.background, m.grid, t.lift);
  return { base, alt: mix(base, t.alt, 0.7), dark: mix(m.background, 0x000000, 0.35), light: mix(base, t.light, 0.75) };
}

/** Tamsayı karması → [0,1). */
function hash(x: number, y: number, s: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function seedOf(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Periyodik değer gürültüsü: `cells` kafes hücresi `size` piksele yayılır, kenarlar sarar. */
export function valueNoise(px: number, py: number, size: number, cells: number, seed: number): number {
  const fx = (px / size) * cells, fy = (py / size) * cells;
  const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
  const w = (v: number) => ((v % cells) + cells) % cells;
  const a = hash(w(x0), w(y0), seed), b = hash(w(x0 + 1), w(y0), seed), c = hash(w(x0), w(y0 + 1), seed), d = hash(w(x0 + 1), w(y0 + 1), seed);
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** Katmanlı gürültü (fbm), 0–1. */
export function fbm(px: number, py: number, size: number, cells: number, octaves: number, seed: number): number {
  let v = 0, amp = 0.5, tot = 0, c = cells;
  for (let o = 0; o < octaves; o++) { v += valueNoise(px, py, size, c, seed + o * 101) * amp; tot += amp; amp *= 0.5; c *= 2; }
  return v / tot;
}

/** Periyodik Voronoi: en yakın ve ikinci en yakın nokta uzaklığı (hücre birimi) + hücre kimliği. */
function voronoi(px: number, py: number, size: number, cells: number, seed: number) {
  const fx = (px / size) * cells, fy = (py / size) * cells, cx = Math.floor(fx), cy = Math.floor(fy);
  let d1 = 9, d2 = 9, id = 0;
  for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
    const gx = cx + ox, gy = cy + oy, wx = ((gx % cells) + cells) % cells, wy = ((gy % cells) + cells) % cells;
    const sx = gx + hash(wx, wy, seed), sy = gy + hash(wx, wy, seed + 7);
    const d = Math.hypot(sx - fx, sy - fy);
    if (d < d1) { d2 = d1; d1 = d; id = wx * 131 + wy; } else if (d < d2) d2 = d;
  }
  return { d1, d2, id };
}

const lerp3 = (out: number[], a: number, b: number, t: number) => {
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  out[0] = ((a >> 16) & 255) + ((((b >> 16) & 255) - ((a >> 16) & 255)) * t);
  out[1] = ((a >> 8) & 255) + ((((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  out[2] = (a & 255) + (((b & 255) - (a & 255)) * t);
};

/**
 * Malzeme değeri: her piksel için [renkA, renkB, karışım] seçilir, sonra parlaklık oynaması eklenir.
 * Sonuç RGBA (opak). Renkler palet tonlarının arasında kalır (en parlak `light`).
 */
export function groundTile(id: string, pal: GroundPalette, S = GROUND_TILE): Uint8ClampedArray {
  const out = new Uint8ClampedArray(S * S * 4), seed = seedOf(id), c = [0, 0, 0];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const n = fbm(x, y, S, 4, 4, seed);           // geniş leke
    const fine = valueNoise(x, y, S, 128, seed + 9); // ince tane
    let from = pal.base, to = pal.alt, t = 0, shade = (fine - 0.5) * 0.18 + (n - 0.5) * 0.25;
    switch (id) {
      case 'sutunlar-tapinagi': { // taş döşeme: 128'lik levhalar, şaşırtmalı sıra, aşınmış derz
        const row = Math.floor(y / 128), ox = (row % 2) * 64, lx = (x + ox) % 128, ly = y % 128;
        const slab = hash(Math.floor((x + ox) / 128) % 4, row % 4, seed);
        const edge = Math.min(lx, 128 - lx, ly, 128 - ly) + (fbm(x, y, S, 16, 2, seed + 3) - 0.5) * 5; // aşınmış kenar
        t = slab * 0.8;
        if (edge < 2.5) { from = pal.dark; to = pal.dark; shade = 0; } // derz
        else if (edge < 5) shade += 0.18; // levha kenarı hafif aydınlık (üstten ışık)
        shade += (fbm(x, y, S, 8, 3, seed + 5) - 0.5) * 0.35; // leke/yıpranma
        break;
      }
      case 'lav-ovasi': { // bazalt: koyu, kaba; soğumuş çatlak ağı (Voronoi kenarı)
        const v = voronoi(x, y, S, 6, seed);
        t = n * 0.9;
        const crack = v.d2 - v.d1;
        if (crack < 0.035) { from = pal.dark; to = pal.dark; shade = 0; }
        else if (crack < 0.08) { from = pal.base; to = pal.light; t = 0.35 * (1 - (crack - 0.035) / 0.045); } // çatlağın kızgın kenarı
        shade += (fine - 0.5) * 0.25;
        break;
      }
      case 'buz-golu': { // buz levhaları (hücre başına ton) + kar birikintisi + levha kenarı
        const v = voronoi(x, y, S, 5, seed);
        t = hash(v.id, 3, seed) * 0.6;
        const snow = fbm(x, y, S, 4, 4, seed + 31);
        if (snow > 0.58) { from = pal.alt; to = pal.light; t = Math.min(1, (snow - 0.58) * 4); }
        if (v.d2 - v.d1 < 0.022) { from = pal.base; to = pal.light; t = 0.55; shade = 0; } // levha çizgisi (ince, açık)
        break;
      }
      default: { // bozkır: toprak + çimen yamaları
        const grass = fbm(x, y, S, 8, 4, seed + 17);
        t = grass > 0.5 ? Math.min(0.85, (grass - 0.5) * 3.5) : 0;
        if (fine > 0.93 && t < 0.4) { from = pal.light; to = pal.light; } // çakıl
        shade += (valueNoise(x, y, S, 64, seed + 21) - 0.5) * 0.2;
      }
    }
    lerp3(c, from, to, t);
    const k = 1 + shade;
    const i = (y * S + x) * 4;
    out[i] = Math.min(c[0] * k, lightCap(pal, 0)); out[i + 1] = Math.min(c[1] * k, lightCap(pal, 1)); out[i + 2] = Math.min(c[2] * k, lightCap(pal, 2)); out[i + 3] = 255;
  }
  return out;
}

/** Kanal üst sınırı: hiçbir piksel `light` tonundan (ve tabandan %25 fazlasından) parlak olmaz. */
function lightCap(pal: GroundPalette, ch: number): number {
  const sh = 16 - ch * 8;
  return Math.max((pal.light >> sh) & 255, ((pal.base >> sh) & 255) * 1.25);
}

/** Büyük leke katmanı (siyah + saydamlık), 128 piksel, periyodik. */
export function macroTile(id: string, N = MACRO_PX): Uint8ClampedArray {
  const out = new Uint8ClampedArray(N * N * 4), seed = seedOf(id) + 999;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const n = fbm(x, y, N, 3, 3, seed);
    const i = (y * N + x) * 4;
    out[i] = out[i + 1] = out[i + 2] = 0;
    out[i + 3] = Math.round(Math.max(0, (n - 0.45) * 1.6) * 255 * 0.55);
  }
  return out;
}

/** Göreli parlaklık (sRGB) — test ve okunabilirlik denetimi için. */
export function maxPixelLuminance(px: Uint8ClampedArray): number {
  let m = 0;
  const L = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  for (let i = 0; i < px.length; i += 4) { const l = 0.2126 * L(px[i]) + 0.7152 * L(px[i + 1]) + 0.0722 * L(px[i + 2]); if (l > m) m = l; }
  return m;
}

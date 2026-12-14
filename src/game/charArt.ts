/**
 * Karakter çizimleri (S37): tek kaynak, iki çizici. Oyunda Pixi Graphics, menüde Canvas 2D aynı fonksiyonla çizilir.
 * Sanat yönü (SANAT_YONU.md §5): başlık her zaman beyaz-leylak; karakter rengi cüppede, yüz parıltısında ve aksesuarda (Y3).
 * Her karakterin siluet farkı aksesuarındadır (renk körlüğü modunda da ayrılır).
 */
import type { Graphics } from 'pixi.js';

/** En küçük çizim arayüzü (Pixi ve Canvas için). Koordinatlar karakterin merkezine göre. */
export interface Pen {
  circle(x: number, y: number, r: number, fill: number, alpha?: number): void;
  ring(x: number, y: number, r: number, width: number, color: number, alpha?: number): void;
  poly(pts: number[], fill: number, alpha?: number): void;
  line(pts: number[], width: number, color: number, alpha?: number, closed?: boolean): void;
}

/** Çizim durumu: yön (radyan), hız oranı 0–1 (yürüme eğimi), zaman (sn), beden rengi (vurulmada kırmızı). */
export interface Pose { dir: number; speed: number; t: number; body: number; alpha: number }

export const BODY = 0xf6f3ff;
export const CORE_R = 14;


/** Y3: figür tonları: cüppe astarı / yüz boşluğu (koyu), parlama. */
const ROBE_DARK = 0x231d36, FACE = 0x15111f, SHINE = 0xffffff;

/**
 * Karakteri çizer (Y3/S60: eğik bakışta dik duran, yandan görünen figür). Bilinmeyen id → Gezgin.
 * Figür: başlık (beden rengi, `CORE_R` daire) + yüz boşluğunda karakter renginde parıltı (r 6) + karakter renginde cüppe
 * (koyu astar, arkaya savrulan etek) + adım atan ayaklar. Yön yalnız sağ/sol (`cos(dir)` işareti); ışık hep üstten.
 * Aksesuar karakteri ayırır: atkı, alev tacı, kristal asa, hız kopyaları, mühür, ikiz küre.
 */
export function drawCharacter(p: Pen, id: string, color: number, pose: Pose) {
  const { dir, speed, t, alpha: A } = pose;
  const f = Math.cos(dir) < 0 ? -1 : 1, X = (x: number) => x * f;
  const flow = 3 + speed * 6 + Math.sin(t * 6) * 1.5; // cüppe eteği arkaya savrulur
  const step = Math.sin(t * 12) * 3 * speed;
  const HY = -6; // başlık merkezi
  // arkada kalan aksesuarlar
  if (id === 'suratruhu') { // hız kopyaları ve şimşek kuyruğu (arkada)
    const n = 0.4 + speed * 0.6;
    for (let k = 2; k >= 1; k--) p.circle(X(-k * 9 * n), HY, CORE_R - k * 2, color, (0.28 - k * 0.09) * A);
    const z: number[] = [];
    for (let k = 0; k < 4; k++) z.push(X(-(10 + k * 5 * n)), 6 + (k % 2 ? 1 : -1) * (3 + 1.5 * Math.sin(t * 22 + k)));
    p.line(z, 2.5, color, 0.9 * A);
  } else if (id === 'muhurcu') { // başın arkasında dönen mühür karesi
    const rot = -t * 0.9, R = 8, cy = -26, cx = X(-4), sq: number[] = [];
    for (let k = 0; k < 4; k++) sq.push(cx + Math.cos(rot + Math.PI / 4 + (k / 4) * Math.PI * 2) * R, cy + Math.sin(rot + Math.PI / 4 + (k / 4) * Math.PI * 2) * R * 0.6);
    p.line(sq, 2, color, 0.85 * A, true);
    for (let k = 0; k < 4; k++) p.circle(sq[k * 2], sq[k * 2 + 1], 2.4, color, A);
  } else if (id === 'ciftgolge') { // ikiz küre: arkadan geçerken başlığın arkasında
    const a = t * 1.4;
    if (Math.sin(a) < 0) { p.circle(Math.cos(a) * 21, HY + Math.sin(a) * 7, 5, color, 0.55 * A); p.ring(Math.cos(a) * 21, HY + Math.sin(a) * 7, 5, 1.5, color, 0.9 * A); }
  }
  // ayaklar (adım)
  p.circle(X(-4 + step), 18, 2.6, ROBE_DARK, A);
  p.circle(X(5 - step), 18, 2.6, ROBE_DARK, A);
  // cüppe: koyu astar + karakter renginde gövde + etek kenarı
  p.poly([X(-9), -2, X(9), -2, X(13), 17, X(-15 - flow), 18], ROBE_DARK, A);
  p.poly([X(-8), -1, X(8), -1, X(11), 14.5, X(-13 - flow), 15.5], color, 0.85 * A);
  p.poly([X(-8), -1, X(1), -1, X(-2), 14.8, X(-13 - flow), 15.5], SHINE, 0.12 * A); // arka yüz hafif açık (üstten ışık)
  p.line([X(-14 - flow), 16.5, X(12), 15.5], 2, color, 0.6 * A);
  if (id === 'gezgin' || !['korrahibe', 'buzcizeri', 'suratruhu', 'muhurcu', 'ciftgolge'].includes(id)) { // atkı: boyundan arkaya dalgalanır
    for (const s of [-1, 1]) {
      const pts: number[] = [];
      for (let k = 0; k <= 4; k++) pts.push(X(-2 - k * (3.5 + speed * 2)), 1 + s * 2 + k * 1.2 + Math.sin(t * 7 + k * 1.3 + s) * (1 + k * 0.7));
      p.line(pts, 3.2, color, 0.9 * A);
    }
  }
  // başlık
  p.poly([X(-6), -16, X(-17), -6 + Math.sin(t * 5) * 1.5, X(-9), 0], pose.body, A); // başlık ucu arkaya
  p.circle(0, HY, CORE_R, pose.body, A);
  p.circle(X(-5), HY - 7, 4, SHINE, 0.35 * A); // üst parlama
  p.circle(X(4), HY + 1, 8, FACE, A); // yüz boşluğu
  if (id === 'ciftgolge') p.circle(X(-5), HY + 2, CORE_R - 4, color, 0.45 * A); // hilal gölge
  // iç parıltı (karakter rengi), hareket yönüne hafif kayar: "bakış"
  p.circle(X(5 + speed * 1.5), HY + 1, 6, color, A);
  p.circle(X(6.5 + speed * 1.5), HY - 1, 1.6, SHINE, 0.9 * A);
  // önde kalan aksesuarlar
  switch (id) {
    case 'korrahibe': { // alev tacı: başlığın üstünde titrek alev dilleri
      for (let k = 0; k < 5; k++) {
        const x = X((k - 2) * 4.5), h = 7 + 3 * Math.sin(t * 9 + k * 1.9) + speed * 4, base = HY - 11 + Math.abs(k - 2) * 1.5;
        p.poly([x - 3, base, x + X(Math.sin(t * 7 + k)) * 1.5, base - h, x + 3, base], color, 0.85 * A);
        p.poly([x - 1.2, base, x, base - h * 0.55, x + 1.2, base], 0xfff1c9, 0.8 * A);
      }
      break;
    }
    case 'buzcizeri': { // kristal asa önde + dönen iki buz kıymığı
      p.line([X(13), 17, X(15), -20], 2.6, 0xd8f4ff, 0.9 * A);
      p.poly([X(15), -29, X(19), -23, X(15), -17, X(11), -23], color, 0.95 * A);
      p.poly([X(15), -29, X(17), -23, X(15), -17], SHINE, 0.5 * A);
      const rot = t * 0.6;
      for (let k = 0; k < 2; k++) { const a = rot + k * Math.PI, x = X(15) + Math.cos(a) * 8, y = -23 + Math.sin(a) * 3; p.poly([x, y - 3, x + 1.5, y, x, y + 3, x - 1.5, y], color, 0.8 * A); }
      break;
    }
    case 'suratruhu': { // önde hız oku
      p.line([X(14), HY - 6, X(20), HY, X(14), HY + 6], 2.5, color, 0.95 * A);
      break;
    }
    case 'ciftgolge': {
      const a = t * 1.4;
      if (Math.sin(a) >= 0) { p.circle(Math.cos(a) * 21, HY + Math.sin(a) * 7, 5, color, 0.55 * A); p.ring(Math.cos(a) * 21, HY + Math.sin(a) * 7, 5, 1.5, color, 0.9 * A); }
      break;
    }
  }
}

/** Pixi Graphics için çizici. */
export function pixiPen(g: Graphics): Pen {
  return {
    circle: (x, y, r, fill, alpha = 1) => { g.circle(x, y, r).fill({ color: fill, alpha }); },
    ring: (x, y, r, width, color, alpha = 1) => { g.circle(x, y, r).stroke({ width, color, alpha }); },
    poly: (pts, fill, alpha = 1) => { g.poly(pts).fill({ color: fill, alpha }); },
    line: (pts, width, color, alpha = 1, closed = false) => {
      if (closed) { g.poly(pts).stroke({ width, color, alpha, join: 'round' }); return; }
      g.moveTo(pts[0], pts[1]);
      for (let k = 2; k < pts.length; k += 2) g.lineTo(pts[k], pts[k + 1]);
      g.stroke({ width, color, alpha, cap: 'round', join: 'round' });
    },
  };
}

/** Canvas 2D için çizici (menü). */
export function canvasPen(c: CanvasRenderingContext2D): Pen {
  const col = (n: number, a: number) => `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  const path = (pts: number[], closed: boolean) => { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let k = 2; k < pts.length; k += 2) c.lineTo(pts[k], pts[k + 1]); if (closed) c.closePath(); };
  return {
    circle: (x, y, r, fill, alpha = 1) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = col(fill, alpha); c.fill(); },
    ring: (x, y, r, width, color, alpha = 1) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.lineWidth = width; c.strokeStyle = col(color, alpha); c.stroke(); },
    poly: (pts, fill, alpha = 1) => { path(pts, true); c.fillStyle = col(fill, alpha); c.fill(); },
    line: (pts, width, color, alpha = 1, closed = false) => { path(pts, closed); c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = col(color, alpha); c.stroke(); },
  };
}

/** Menü için küçük portre: `size` px kare canvas'a, sağa bakan duruşla. */
export function drawPortrait(cv: HTMLCanvasElement, id: string, color: number, t = 0.4, locked = false) {
  const c = cv.getContext('2d');
  if (!c) return;
  const s = cv.width / 66; // Y3: dik figür (başlık + cüppe) daha uzun
  c.clearRect(0, 0, cv.width, cv.height);
  c.save();
  c.translate(cv.width / 2, cv.height * 0.54);
  c.scale(s, s);
  drawCharacter(canvasPen(c), id, locked ? 0x5a5478 : color, { dir: 0, speed: 0.6, t, body: locked ? 0x8a82b0 : BODY, alpha: 1 });
  c.restore();
}

/**
 * Karakter çizimleri (S37): tek kaynak, iki çizici. Oyunda Pixi Graphics, menüde Canvas 2D aynı fonksiyonla çizilir.
 * Sanat yönü (SANAT_YONU.md §5): beden her zaman beyaz-leylak yumuşak daire; karakter rengi iç noktada ve aksesuarda.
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

const pol = (cx: number, cy: number, a: number, r: number): [number, number] => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];

/** Karakteri çizer. Bilinmeyen id → Gezgin. */
export function drawCharacter(p: Pen, id: string, color: number, pose: Pose) {
  const { dir, speed, t, alpha: A } = pose;
  const back = dir + Math.PI;
  switch (id) {
    case 'korrahibe': { // alev tacı: arkaya doğru uzayan titrek alev dilleri
      for (let k = 0; k < 5; k++) {
        const a = back + (k - 2) * 0.42, h = 9 + 4 * Math.sin(t * 9 + k * 1.9) + speed * 6;
        const [bx0, by0] = pol(0, 0, a - 0.22, CORE_R - 2), [bx1, by1] = pol(0, 0, a + 0.22, CORE_R - 2), [tx, ty] = pol(0, 0, a, CORE_R + h);
        p.poly([bx0, by0, tx, ty, bx1, by1], color, 0.85 * A);
        const [ix, iy] = pol(0, 0, a, CORE_R + h * 0.55);
        p.poly([...pol(0, 0, a - 0.1, CORE_R), ix, iy, ...pol(0, 0, a + 0.1, CORE_R)], 0xfff1c9, 0.8 * A);
      }
      break;
    }
    case 'buzcizeri': { // kristal kabuk: yavaş dönen 6 ince buz dikeni + altıgen kontur
      const rot = t * 0.6;
      for (let k = 0; k < 6; k++) {
        const a = rot + (k / 6) * Math.PI * 2, L = k % 2 ? 7 : 11;
        p.poly([...pol(0, 0, a - 0.16, CORE_R), ...pol(0, 0, a, CORE_R + L), ...pol(0, 0, a + 0.16, CORE_R), ...pol(0, 0, a, CORE_R - 3)], color, 0.9 * A);
      }
      const hex: number[] = [];
      for (let k = 0; k < 6; k++) hex.push(...pol(0, 0, rot + Math.PI / 6 + (k / 6) * Math.PI * 2, CORE_R + 3));
      p.line(hex, 1.5, color, 0.6 * A, true);
      break;
    }
    case 'suratruhu': { // hız izleri: arkada iki soluk kopya ve şimşek kuyruğu
      const n = 0.4 + speed * 0.6;
      for (let k = 2; k >= 1; k--) { const [x, y] = pol(0, 0, back, k * 9 * n); p.circle(x, y, CORE_R - k * 2, color, (0.28 - k * 0.09) * A); }
      const z: number[] = [], px = Math.cos(back), py = Math.sin(back), qx = -py, qy = px;
      for (let k = 0; k < 4; k++) { const d = CORE_R + k * 6 * n, s = (k % 2 ? 1 : -1) * (3 + 1.5 * Math.sin(t * 22 + k)); z.push(px * d + qx * s, py * d + qy * s); }
      p.line(z, 2.5, color, 0.9 * A);
      // ön chevron (yön)
      const [fx, fy] = pol(0, 0, dir, CORE_R + 6);
      p.line([...pol(0, 0, dir - 0.5, CORE_R + 2), fx, fy, ...pol(0, 0, dir + 0.5, CORE_R + 2)], 2.5, color, 0.95 * A);
      break;
    }
    case 'muhurcu': { // dönen mühür karesi, köşelerinde rün noktaları
      const rot = -t * 0.9, R = CORE_R + 7;
      const sq: number[] = [];
      for (let k = 0; k < 4; k++) sq.push(...pol(0, 0, rot + Math.PI / 4 + (k / 4) * Math.PI * 2, R));
      p.line(sq, 2, color, 0.85 * A, true);
      for (let k = 0; k < 4; k++) { const [x, y] = pol(0, 0, rot + Math.PI / 4 + (k / 4) * Math.PI * 2, R); p.circle(x, y, 2.6, color, A); }
      break;
    }
    case 'ciftgolge': { // ikiz: yanında küçük gölge küre, bedende hilal gölgesi aşağıda çizilir
      const a = t * 1.4, [x, y] = pol(0, 0, a, CORE_R + 9);
      p.circle(x, y, 5, color, 0.55 * A);
      p.ring(x, y, 5, 1.5, color, 0.9 * A);
      break;
    }
    default: { // Gezgin: rüzgârda dalgalanan iki atkı ucu
      for (const s of [-1, 1]) {
        const pts: number[] = [], px = Math.cos(back), py = Math.sin(back), qx = -py, qy = px;
        for (let k = 0; k <= 4; k++) {
          const d = CORE_R - 2 + k * (3 + speed * 2), w = s * (5 + k * 1.2) + Math.sin(t * 7 + k * 1.3 + s) * (1.5 + k * 0.8);
          pts.push(px * d + qx * w, py * d + qy * w);
        }
        p.line(pts, 3.5, color, 0.9 * A);
      }
    }
  }
  // beden
  p.circle(0, 0, CORE_R, pose.body, A);
  if (id === 'ciftgolge') { // hilal: bedenin bir yanı karakter renginde gölgeli
    const [x, y] = pol(0, 0, dir + Math.PI * 0.75, 6);
    p.circle(x, y, CORE_R - 3, color, 0.45 * A);
  }
  // iç nokta (karakter rengi), hareket yönüne hafif kayar: "bakış"
  const [ex, ey] = pol(0, 0, dir, 2 + speed * 2);
  p.circle(ex, ey, 6, color, A);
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
  const s = cv.width / 52;
  c.clearRect(0, 0, cv.width, cv.height);
  c.save();
  c.translate(cv.width / 2, cv.height / 2);
  c.scale(s, s);
  drawCharacter(canvasPen(c), id, locked ? 0x5a5478 : color, { dir: 0, speed: 0.6, t, body: locked ? 0x8a82b0 : BODY, alpha: 1 });
  c.restore();
}

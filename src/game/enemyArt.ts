/**
 * Düşman ve boss gövdeleri (S38 siluetleri; Y3/S60 dolgun gövde). Köşeli/sivri siluet korunur; içi artık koyu değil,
 * **üstten ışıklı dolgu**: koyu alt kenar, orta ton gövde, açık üst, sol üstte parlama; kontur tür renginde (en parlak kısım).
 * Nötr gri çizilir, parçacık rengiyle tür rengine boyanır. Hepsi `R` yarıçaplı daireye sığar; atlas hücresine bir kez çizilir.
 * Çizimler sağa bakar; eğik bakışta dönmez, yatay harekete göre aynalanır ve hafifçe eğilir (ışık hep üstten kalır).
 */
import type { Pen } from './charArt';

/** Atlas çizim yarıçapı (doku birimi). */
export const ART_R = 28;
/** Koyu iç dolgu (tür rengiyle çarpılınca koyu ton) ve kontur (tür rengi). */
const FILL = 0x34343c, LINE = 0xffffff, DETAIL = 0xffffff;
/** Y3 gölgelendirme tonları (tint ile çarpılır): alt kenar, gövde, üst ışık. */
export const SHADE = { low: 0x4a4a52, mid: 0x9a9aa4, high: 0xd8d8e0 } as const;
const W = 2.6;

/** Noktaları (cx, cy) çevresinde `k` oranında küçült. */
const shrink = (pts: number[], k: number, cx: number, cy: number) => pts.map((v, q) => (q % 2 ? cy + (v - cy) * k : cx + (v - cx) * k));

const star = (n: number, r0: number, r1: number, rot = 0) => {
  const pts: number[] = [];
  for (let k = 0; k < n * 2; k++) { const a = rot + (k / (n * 2)) * Math.PI * 2, r = k % 2 ? r0 : r1; pts.push(Math.cos(a) * r, Math.sin(a) * r); }
  return pts;
};
const ngon = (n: number, r: number, rot = 0) => {
  const pts: number[] = [];
  for (let k = 0; k < n; k++) { const a = rot + (k / n) * Math.PI * 2; pts.push(Math.cos(a) * r, Math.sin(a) * r); }
  return pts;
};
/** Dolgun gövde: koyu alt kenar → orta ton → üstte açık yüz → parlama; tür renginde kontur. */
const body = (p: Pen, pts: number[], w = W) => {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let k = 0; k < pts.length; k += 2) { x0 = Math.min(x0, pts[k]); x1 = Math.max(x1, pts[k]); y0 = Math.min(y0, pts[k + 1]); y1 = Math.max(y1, pts[k + 1]); }
  const cx = (x0 + x1) / 2, h = y1 - y0;
  p.poly(pts, SHADE.low);
  p.poly(shrink(pts, 0.82, cx, y0 + h * 0.3), SHADE.mid);
  p.poly(shrink(pts, 0.45, cx - (x1 - x0) * 0.06, y0 + h * 0.12), SHADE.high, 0.85);
  p.line(pts, w, LINE, 1, true);
  p.circle(cx - (x1 - x0) * 0.18, y0 + h * 0.24, Math.max(1.5, Math.min(x1 - x0, h) * 0.08), LINE, 0.8);
};
/** Dolgun küre (bölünen vb.). */
const ball = (p: Pen, x: number, y: number, r: number) => {
  p.circle(x, y, r, SHADE.low);
  p.circle(x, y - r * 0.12, r * 0.82, SHADE.mid);
  p.circle(x - r * 0.15, y - r * 0.35, r * 0.38, SHADE.high, 0.85);
  p.ring(x, y, r - 1, 2.2, LINE);
  p.circle(x - r * 0.3, y - r * 0.42, r * 0.12, LINE, 0.8);
};

/** Türe göre çizim. `R` dış yarıçap. Bilinmeyen tür → daire. */
export const ENEMY_ART: Record<string, (p: Pen, R: number) => void> = {
  // ---- düşmanlar ----
  surungen: (p, R) => body(p, [R, 0, -R * 0.6, R * 0.75, -R * 0.25, 0, -R * 0.6, -R * 0.75]), // ok ucu
  kosucu: (p, R) => { body(p, [R, 0, -R * 0.2, R * 0.45, -R, 0, -R * 0.2, -R * 0.45]); p.line([-R * 0.2, 0, R * 0.5, 0], 2, DETAIL, 0.7); }, // ince elmas
  tank: (p, R) => { body(p, ngon(8, R, Math.PI / 8), W + 1); body(p, ngon(4, R * 0.45, Math.PI / 4), 2.5); }, // ağır sekizgen
  suru: (p, R) => body(p, star(4, R * 0.4, R, 0)), // küçük yıldız
  silgi: (p, R) => { body(p, [R, -R * 0.55, R, R * 0.55, -R, R * 0.55, -R, -R * 0.55]); p.line([R * 0.1, -R * 0.55, R * 0.1, R * 0.55], 2.5, DETAIL, 0.8); }, // silgi
  okcu: (p, R) => { body(p, [R, 0, -R * 0.7, R * 0.85, -R * 0.35, 0, -R * 0.7, -R * 0.85]); p.line([-R * 0.6, -R * 0.6, R * 0.2, 0, -R * 0.6, R * 0.6], 2, DETAIL, 0.7); }, // yay
  buyucu: (p, R) => { body(p, ngon(6, R, 0)); p.circle(0, 0, R * 0.3, LINE); p.circle(R * 0.08, 0, R * 0.13, FILL); }, // göz
  bolunen: (p, R) => { for (const k of [1, 2, 0]) { const a = (k / 3) * Math.PI * 2 - Math.PI / 2; ball(p, Math.cos(a) * R * 0.4, Math.sin(a) * R * 0.4, R * 0.56); } }, // üç küre (üstteki önde)
  parca: (p, R) => body(p, [R, 0, -R * 0.8, R * 0.8, -R * 0.8, -R * 0.8]), // üçgen
  kalkanli: (p, R) => { body(p, ngon(5, R * 0.8, 0)); p.line([R * 0.6, -R * 0.85, R, 0, R * 0.6, R * 0.85], W + 1.5, LINE); }, // önde kalkan yayı
  sicrayan: (p, R) => body(p, [R, 0, 0, R * 0.9, -R * 0.15, R * 0.3, -R, R * 0.55, -R * 0.5, 0, -R, -R * 0.55, -R * 0.15, -R * 0.3, 0, -R * 0.9]), // ok/yay
  sifaci: (p, R) => { const a = R * 0.32; body(p, [a, -R, a, -a, R, -a, R, a, a, a, a, R, -a, R, -a, a, -R, a, -R, -a, -a, -a, -a, -R]); }, // artı
  totem: (p, R) => { body(p, [R * 0.55, -R, R * 0.55, R, -R * 0.55, R, -R * 0.55, -R]); for (const y of [-0.45, 0.05, 0.55]) p.line([-R * 0.4, R * y, R * 0.4, R * y], 2.5, DETAIL, 0.8); }, // dikili taş
  kurt: (p, R) => body(p, [R, 0, R * 0.1, R * 0.5, -R * 0.2, R, -R * 0.45, R * 0.45, -R, 0, -R * 0.45, -R * 0.45, -R * 0.2, -R, R * 0.1, -R * 0.5]), // kulaklı baş
  bekci: (p, R) => { body(p, ngon(4, R, Math.PI / 4)); p.line(ngon(3, R * 0.42, 0), 2.5, DETAIL, 0.85, true); }, // taş + rün
  magma: (p, R) => { body(p, star(7, R * 0.68, R, 0.2)); p.circle(0, 0, R * 0.25, LINE, 0.8); }, // dikenli kabuk
  kayici: (p, R) => body(p, [R, 0, -R * 0.1, R * 0.6, -R, 0, -R * 0.1, -R * 0.6]), // uçurtma
  yansima: (p, R) => { body(p, [R, -R * 0.1, -R * 0.2, R * 0.9, -R * 0.8, R * 0.1, -R * 0.3, -R * 0.85]); p.line([R * 0.4, -R * 0.1, -R * 0.4, R * 0.3], 2, DETAIL, 0.7); }, // kırık ayna
  // ---- bosslar ----
  muhur_bekcisi: (p, R) => { body(p, ngon(12, R, 0)); p.line(ngon(3, R * 0.7, 0), 2.5, DETAIL, 0.9, true); p.line(ngon(3, R * 0.7, Math.PI), 2.5, DETAIL, 0.9, true); }, // mühür
  muhur_bekcisi_kadim: (p, R) => { body(p, star(12, R * 0.86, R, 0), W + 0.5); p.line(ngon(3, R * 0.7, 0), 2.5, DETAIL, 0.9, true); p.line(ngon(3, R * 0.7, Math.PI), 2.5, DETAIL, 0.9, true); p.ring(0, 0, R * 0.3, 2.5, DETAIL, 0.9); }, // çift mühür
  silgi_kralice: (p, R) => { body(p, [R * 0.8, -R * 0.6, R * 0.8, R * 0.6, -R * 0.8, R * 0.6, -R * 0.8, -R * 0.6]); body(p, [-R * 0.8, -R * 0.6, -R, -R, -R * 0.4, -R * 0.75, 0, -R, R * 0.4, -R * 0.75, R, -R, R * 0.8, -R * 0.6], 2.5); }, // taçlı silgi
  ayna: (p, R) => { body(p, ngon(4, R, 0)); p.line(ngon(4, R * 0.6, 0), 2, DETAIL, 0.8, true); p.line([-R * 0.3, -R * 0.3, R * 0.15, R * 0.15], 2.5, DETAIL, 0.9); }, // ayna elması
  sonsuz_yilan: (p, R) => { body(p, [R, 0, R * 0.3, R * 0.8, -R * 0.8, R * 0.6, -R, 0, -R * 0.8, -R * 0.6, R * 0.3, -R * 0.8]); p.circle(R * 0.35, -R * 0.35, R * 0.13, LINE); p.circle(R * 0.35, R * 0.35, R * 0.13, LINE); }, // yılan başı
  tas_muhafiz: (p, R) => { body(p, ngon(8, R, Math.PI / 8), W + 1); p.line([-R * 0.5, -R * 0.2, 0, R * 0.1, R * 0.3, -R * 0.4], 2.5, DETAIL, 0.8); p.line([0, R * 0.1, -R * 0.1, R * 0.6], 2.5, DETAIL, 0.8); }, // çatlak taş
  magma_ana: (p, R) => { body(p, star(9, R * 0.75, R, 0)); p.circle(0, 0, R * 0.42, LINE, 0.85); p.circle(0, 0, R * 0.22, FILL); }, // kaynayan çekirdek
  kiragi_devi: (p, R) => { body(p, star(6, R * 0.55, R, 0)); for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI; p.line([Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, -Math.cos(a) * R * 0.5, -Math.sin(a) * R * 0.5], 2.5, DETAIL, 0.85); } }, // kar tanesi
};

/** Dış sınır (merkezden en uzak nokta + çizgi yarısı); atlas hücresine sığdırmak için. */
export function artExtent(f: (p: Pen, R: number) => void, R = ART_R): number {
  let m = 0;
  const at = (x: number, y: number, e = 0) => { m = Math.max(m, Math.hypot(x, y) + e); };
  f({ circle: (x, y, r) => at(x, y, r), ring: (x, y, r, w) => at(x, y, r + w / 2),
    poly: (pts) => { for (let k = 0; k < pts.length; k += 2) at(pts[k], pts[k + 1]); },
    line: (pts, w) => { for (let k = 0; k < pts.length; k += 2) at(pts[k], pts[k + 1], w / 2); } }, R);
  return m;
}

/** Hücre yarı genişliği (64 px hücre) eksi pay. */
export const ART_MAX = 31;

/** Çizer; bilinmeyen tür için konturlu daire. Sınırı aşan siluet orantılı küçültülür. `phase` > 0: boss evresi katmanı. */
export function drawEnemy(p: Pen, id: string, R = ART_R, phase = 0) {
  const f = ENEMY_ART[id];
  if (!f) { p.circle(0, 0, R, FILL); p.ring(0, 0, R - W / 2, W, LINE); return; }
  const ext = artExtent(f, R), r = ext > ART_MAX ? R * (ART_MAX / ext) : R;
  f(p, r);
  if (phase > 0) bossPhase(p, r, phase);
}

/**
 * Y3: boss evre katmanı (gövde evreyle değişir): 1. evre parlayan çatlaklar + ısınan çekirdek,
 * 2. evre daha çok çatlak, kırık kabuk parçaları ve parlak çekirdek. Hepsi gövdenin içinde (hücreye sığar).
 */
export function bossPhase(p: Pen, R: number, phase: number) {
  const n = phase >= 2 ? 6 : 3;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + 0.4, b = a + 0.35;
    p.line([Math.cos(a) * R * 0.18, Math.sin(a) * R * 0.18, Math.cos(b) * R * 0.45, Math.sin(b) * R * 0.45, Math.cos(a) * R * 0.72, Math.sin(a) * R * 0.72], phase >= 2 ? 2.4 : 1.8, LINE, 0.95);
  }
  p.circle(0, 0, R * (phase >= 2 ? 0.3 : 0.2), LINE, 0.9);
  if (phase >= 2) for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + Math.PI / 4; p.poly([Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, Math.cos(a + 0.2) * R * 0.66, Math.sin(a + 0.2) * R * 0.66, Math.cos(a - 0.15) * R * 0.68, Math.sin(a - 0.15) * R * 0.68], FILL, 0.9); }
}

/** Aynalanmayan / eğilmeyen türler (simetrik ya da "ayakta duran" siluetler). Y3'ten beri hiçbir gövde dönmez. */
export const NO_ROTATE = new Set(['tank', 'buyucu', 'bolunen', 'sifaci', 'totem', 'bekci', 'magma', 'muhur_bekcisi', 'muhur_bekcisi_kadim', 'silgi_kralice', 'ayna', 'tas_muhafiz', 'magma_ana', 'kiragi_devi']);

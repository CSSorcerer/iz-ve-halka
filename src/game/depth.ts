/**
 * Sahte 3D derinlik (Y1/S58): eğik bakış, dik duran gövdeler, gölge, y-sıralama, ufuk sisi. Yalnız çizim; sim'e dokunmaz.
 *
 * Nasıl çalışır:
 * - Dünya kabı dikeyde `TILT` kadar sıkışır (`world.scale = (s, s·TILT)`): zemin, iz, halka, alan efektleri yere yatar.
 * - Gövdeler (oyuncu, düşman, boss, sandık, mermi, kıvılcım, taş, hasar sayısı) "dik kat"ta çizilir: kabın ölçeği
 *   `(1, 1/TILT)` sıkışmayı geri alır, konum `y·TILT − yükseklik` olur. Döndürme bu katta bozulmadan (eğilmeden) çalışır.
 * - Gölge: her gövdenin ayak noktasında (sim konumu) yumuşak elips, zemin katında.
 * - Y-sıralama: düşman katında önde (ekranda aşağıda) olan üstte; bant (kova) sıralaması, O(n).
 * - Sim konumları (çarpışma) ayak noktasıdır: gölge = gerçek yer.
 */

/** Dikey sıkışma (1 = tepeden, küçüldükçe daha eğik). */
export const TILT = 0.8;
/** Dik kat ölçeği: sıkışmayı geri alır. */
export const UPRIGHT_SY = 1 / TILT;
/** Ekranda görünen en büyük yarı yükseklik (dünya birimi). Dikey telefonda eğim daha çok alan gösterir; bunun üstünde
 * hafifçe yakınlaştırılır ki düşmanların doğduğu halka (sim 700–820) ekranın çok içine girmesin. */
export const MAX_HALF_H = 800;
/** Gövde yüksekliği: merkez, ayak noktasından yarıçap × LIFT kadar yukarıda. */
export const LIFT = 0.6;
/** Mermi, kıvılcım ve taşların yerden yüksekliği (dünya birimi, dik katta). */
export const FLY_H = 10;
/** Y-sıralama bant genişliği (dünya birimi). */
export const SORT_BAND = 8;

/** Dünya ölçeği: kısa kenar `viewShort` birim gösterir; dikey ekranda görünen yarı yükseklik `MAX_HALF_H`yi aşmaz. */
export function tiltedScale(w: number, h: number, viewShort: number, tilt = TILT): number {
  return Math.max(Math.min(w, h) / viewShort, h / (2 * MAX_HALF_H * tilt));
}

/** Görünen dünya dikdörtgeni (kamera merkezi, ekran boyutu, ölçek; pay `pad` birim). */
export function viewBounds(cx: number, cy: number, w: number, h: number, scale: number, pad = 0, tilt = TILT) {
  const hw = w / scale / 2 + pad, hh = h / (scale * tilt) / 2 + pad;
  return { x0: cx - hw, y0: cy - hh, x1: cx + hw, y1: cy + hh };
}

/** Girdi yönü (ekran) → dünya yönü: ekranda gösterilen yöne gidilsin diye dikey bileşen eğimle büyür; büyüklük korunur. */
export function screenDirToWorld(x: number, y: number, tilt = TILT): [number, number] {
  const m = Math.hypot(x, y);
  if (m < 1e-9) return [0, 0];
  const wy = y / tilt, l = Math.hypot(x, wy);
  return [(x / l) * m, (wy / l) * m];
}

/** Dünya yönü → ekran açısı (dik katta döndürme için). */
export function screenAngle(vx: number, vy: number, tilt = TILT): number {
  return Math.atan2(vy * tilt, vx);
}

/** Dik katta konum: ayak noktası (x, y) ve yükseklik → (x, y·TILT − h). */
export function standY(y: number, height: number, tilt = TILT): number {
  return y * tilt - height;
}

/**
 * Bant sıralaması: `ys[0..n)` değerlerine göre artan sırada indeksleri `order`a yazar (bant içinde kararlı).
 * Bant `SORT_BAND` birim; aynı banttakiler havuz sırasında kalır (gözle ayırt edilmez, O(n + bant)).
 * `counts` yeniden kullanılır (ayırma yok); bant sayısı üst sınırı aşılırsa son banda yığılır.
 */
export function bandSort(ys: ArrayLike<number>, n: number, order: Int32Array, counts: Int32Array, band = SORT_BAND): void {
  if (n <= 0) return;
  let lo = Infinity;
  for (let i = 0; i < n; i++) if (ys[i] < lo) lo = ys[i];
  const B = counts.length - 1;
  counts.fill(0);
  for (let i = 0; i < n; i++) { const b = Math.min(B - 1, Math.max(0, ((ys[i] - lo) / band) | 0)); counts[b + 1]++; }
  for (let b = 1; b <= B; b++) counts[b] += counts[b - 1];
  for (let i = 0; i < n; i++) { const b = Math.min(B - 1, Math.max(0, ((ys[i] - lo) / band) | 0)); order[counts[b]++] = i; }
}

/** Uzaklık sisi: kameradan uzaklaştıkça gövde söner (doğma halkası ekranın kenarında belirerek gelir). */
export const FOG = { near: 620, far: 820, min: 0.35 };
export function fogAlpha(dx: number, dy: number): number {
  const d = Math.hypot(dx, dy);
  if (d <= FOG.near) return 1;
  if (d >= FOG.far) return FOG.min;
  return 1 - (1 - FOG.min) * ((d - FOG.near) / (FOG.far - FOG.near));
}

/** Gölge kademesi: ışıma tam değilse (orta/düşük efekt basamağı) sıradan düşmanlar gölgesiz, yalnız oyuncu/elit/boss/sandık. */
export function shadowAll(glow: number): boolean {
  return glow >= 2;
}

/** Ufuk sisi: ekranın üst kenarı koyulaşır (uzak), alt kenar hafifçe. Kesirler ekran yüksekliğine göre. */
export const HORIZON = { top: 0.26, topAlpha: 0.75, bottom: 0.12, bottomAlpha: 0.35 };

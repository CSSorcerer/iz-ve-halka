/**
 * İz ve Halka çekirdeği (Pixi'den bağımsız, deterministik, oyun sırasında bellek ayırmaz).
 *
 * İz: oyuncunun arkasında `pointStep` aralıklı noktalar, her biri `life` sn yaşar.
 * Halka iki yolla kapanır:
 *  1. Kesişim: yeni segment eski bir segmenti keserse kesişim noktasından itibaren döngü halka olur.
 *  2. Kapatma yardımı: iz ucu eski bir noktaya `assistR` kadar yaklaşırsa (ve döngü yeterince
 *     büyük ve derli topluysa) halka kendiliğinden kapanır. Mobilde parmakla tam kesişim zordur.
 * Alanı `minArea` altındaki küçük kesişim döngüleri izden kesilip atılır; böylece iz her zaman
 * kendini kesmeyen (basit) bir çizgi kalır ve bulunan her halka basit poligon olur.
 */

export const TRAIL_CAP = 1024;

export interface TrailParams {
  life: number;
  pointStep: number;
  minArea: number;
  assistR: number;
  assistMinCompact: number;
  minLoopPoints: number;
  hintR: number;
}

/** Halkanın nasıl kapandığı. */
export const CloseKind = { None: 0, Cross: 1, Assist: 2 } as const;
export type CloseKind = (typeof CloseKind)[keyof typeof CloseKind];

// ---- geometri (saf fonksiyonlar) ----

/** İşaretli alan (shoelace). Saat yönü/tersi işarete yansır; mutlak değer alan. */
export function polyArea(xs: ArrayLike<number>, ys: ArrayLike<number>, n: number): number {
  let s = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) s += (xs[j] + xs[i]) * (ys[j] - ys[i]);
  return s / 2;
}

export function polyPerimeter(xs: ArrayLike<number>, ys: ArrayLike<number>, n: number): number {
  let s = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) s += Math.hypot(xs[i] - xs[j], ys[i] - ys[j]);
  return s;
}

/** Çift-tek kuralıyla nokta-poligon testi (ışın atma). */
export function pointInPoly(x: number, y: number, xs: ArrayLike<number>, ys: ArrayLike<number>, n: number): boolean {
  let c = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const yi = ys[i], yj = ys[j];
    if ((yi > y) !== (yj > y) && x < ((xs[j] - xs[i]) * (y - yi)) / (yj - yi) + xs[i]) c = !c;
  }
  return c;
}

const hit = { x: 0, y: 0 };
/** AB ve CD segmentleri kesişiyorsa noktayı `hit`e yazar, true döner. Paralel segmentler kesişmez sayılır. */
export function segCross(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number, out = hit): boolean {
  const r1 = bx - ax, r2 = by - ay, s1 = dx - cx, s2 = dy - cy;
  const den = r1 * s2 - r2 * s1;
  if (Math.abs(den) < 1e-9) return false;
  const qx = cx - ax, qy = cy - ay;
  const u = (qx * s2 - qy * s1) / den, v = (qx * r2 - qy * r1) / den;
  if (u < 0 || u > 1 || v < 0 || v > 1) return false;
  out.x = ax + r1 * u; out.y = ay + r2 * u;
  return true;
}

// ---- iz ----

export class Trail {
  /** Noktalar [start, end) aralığında, eskiden yeniye. */
  readonly x = new Float32Array(TRAIL_CAP);
  readonly y = new Float32Array(TRAIL_CAP);
  readonly t = new Float64Array(TRAIL_CAP);
  start = 0;
  end = 0;

  /** Son kapanan halka (update true döndüğünde geçerli). */
  readonly polyX = new Float32Array(TRAIL_CAP + 2);
  readonly polyY = new Float32Array(TRAIL_CAP + 2);
  polyN = 0;
  polyArea = 0;
  closeKind: CloseKind = CloseKind.None;

  /** Yeni noktalara eklenen ek ömür (sn; S28 lav: iz uzar). */
  lifeBonus = 0;

  /** Silinmeye direnç 0..1 (S51 Mühürlü İz): silinecek noktaların bu oranı korunur. */
  eraseResist = 0;

  /** İpucu: kapatmaya en uygun eski nokta (dizi indeksi) ya da -1. */
  hint = -1;

  constructor(public prm: TrailParams) {}

  get length() { return this.end - this.start; }

  reset() { this.start = this.end = 0; this.hint = -1; }

  /** `idx` dahil eski noktaları siler (S22 Silgi). Silinen nokta sayısını döndürür. */
  eraseUpTo(idx: number): number {
    if (idx < this.start || idx >= this.end) return 0;
    const n = Math.floor((idx + 1 - this.start) * (1 - this.eraseResist));
    if (n <= 0) return 0;
    this.start += n;
    this.hint = -1;
    return n;
  }

  private push(x: number, y: number, t: number) {
    if (this.end >= TRAIL_CAP) this.compact();
    if (this.end >= TRAIL_CAP) this.start++; // hâlâ dolu (aşırı uzun iz): en eskiyi at
    const i = this.end++;
    this.x[i] = x; this.y[i] = y; this.t[i] = t + this.lifeBonus;
  }

  /** Canlı noktaları dizinin başına kaydırır (seyrek; amortize O(1)). */
  private compact() {
    const s = this.start, n = this.end - s;
    if (s === 0) return;
    this.x.copyWithin(0, s, this.end); this.y.copyWithin(0, s, this.end); this.t.copyWithin(0, s, this.end);
    this.start = 0; this.end = n;
    if (this.hint >= 0) this.hint -= s;
  }

  /** Süresi dolan noktaları kuyruktan atar. */
  expire(now: number) {
    const life = this.prm.life, t = this.t;
    while (this.start < this.end && now - t[this.start] > life) this.start++;
    if (this.start === this.end) this.start = this.end = 0;
  }

  /**
   * Oyuncu konumuyla izi ilerletir. Halka kapanırsa true döner; poligon `polyX/polyY/polyN`de,
   * iz yeni uçtan başlayarak sıfırlanır.
   */
  update(px: number, py: number, now: number): boolean {
    this.closeKind = CloseKind.None;
    this.expire(now);
    const { x, y } = this;
    if (this.start === this.end) { this.push(px, py, now); return false; }
    const last = this.end - 1, lx = x[last], ly = y[last];
    if ((px - lx) * (px - lx) + (py - ly) * (py - ly) < this.prm.pointStep * this.prm.pointStep) return false;

    // 1) Kesişim: en yeni segmentten eskiye (ilk bulunan = en küçük, basit döngü).
    //    Son iki segment komşu olduğu için atlanır.
    for (let i = this.end - 4; i >= this.start; i--) {
      if (!segCross(lx, ly, px, py, x[i], y[i], x[i + 1], y[i + 1])) continue;
      const hx = hit.x, hy = hit.y;
      let n = 0;
      this.polyX[n] = hx; this.polyY[n++] = hy;
      for (let k = i + 1; k < this.end; k++) { this.polyX[n] = x[k]; this.polyY[n++] = y[k]; }
      this.polyX[n] = px; this.polyY[n++] = py;
      const a = Math.abs(polyArea(this.polyX, this.polyY, n));
      if (a >= this.prm.minArea) return this.closed(n, a, CloseKind.Cross, px, py, now);
      // Küçük döngü (titreme/dönüş): döngüyü izden kes, iz basit kalsın.
      this.end = i + 1;
      this.push(hx, hy, now);
      this.push(px, py, now);
      return false;
    }

    // 2) Kapatma yardımı: uç, yeterince eski bir noktaya yakın mı? (en eski aday = en büyük halka)
    const ar = this.prm.assistR;
    if (ar > 0) {
      const ar2 = ar * ar, lim = this.end - this.prm.minLoopPoints;
      let tries = 0;
      for (let i = this.start; i < lim && tries < 6; i++) {
        const dx = x[i] - px, dy = y[i] - py;
        if (dx * dx + dy * dy > ar2) continue;
        tries++;
        let n = 0;
        for (let k = i; k < this.end; k++) { this.polyX[n] = x[k]; this.polyY[n++] = y[k]; }
        this.polyX[n] = px; this.polyY[n++] = py;
        const a = Math.abs(polyArea(this.polyX, this.polyY, n));
        if (a < this.prm.minArea) continue;
        const per = polyPerimeter(this.polyX, this.polyY, n);
        if ((4 * Math.PI * a) / (per * per) < this.prm.assistMinCompact) continue;
        return this.closed(n, a, CloseKind.Assist, px, py, now);
      }
    }

    this.push(px, py, now);
    return false;
  }

  private closed(n: number, area: number, kind: CloseKind, px: number, py: number, now: number): true {
    this.polyN = n; this.polyArea = area; this.closeKind = kind;
    this.start = this.end = 0;
    this.hint = -1;
    this.push(px, py, now);
    return true;
  }

  /**
   * Kapatma ipucu: oyuncuya `hintR` içinde en yakın, kapatılınca geçerli halka verecek eski nokta.
   * Sonuç `hint` alanına yazılır (dizi indeksi, yoksa -1).
   */
  updateHint(px: number, py: number) {
    this.hint = -1;
    const { x, y } = this, lim = this.end - this.prm.minLoopPoints;
    if (lim <= this.start || this.prm.hintR <= 0) return;
    let best = -1, bd = this.prm.hintR * this.prm.hintR;
    for (let i = this.start; i < lim; i++) {
      const dx = x[i] - px, dy = y[i] - py, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    if (best < 0) return;
    // Bu noktadan kapatılırsa alan yeterli mi? (poligon: best..uç + oyuncu)
    let s = 0, jx = px, jy = py;
    for (let i = best; i < this.end; i++) { s += (jx + x[i]) * (jy - y[i]); jx = x[i]; jy = y[i]; }
    s += (jx + px) * (jy - py);
    if (Math.abs(s / 2) >= this.prm.minArea) this.hint = best;
  }
}

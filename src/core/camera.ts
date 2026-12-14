/** Yumuşak takip kamerası + sarsıntı. Konumlar dünya birimi. */

/**
 * Sarsıntı standardı (G1/S57): olay → genlik (dünya birimi) ve süre (sn). Genlik süre boyunca doğrusal söner.
 * Büyük hareket = önemli olay: vuruş en küçük, ölüm en büyük.
 */
export const SHAKE = {
  ringSmall: { amp: 3, dur: 0.12 },
  ringBig: { amp: 7, dur: 0.25 },
  hit: { amp: 8, dur: 0.25 },
  bossAlert: { amp: 5, dur: 0.5 },
  bossPhase: { amp: 9, dur: 0.4 },
  bossDown: { amp: 12, dur: 0.7 },
  death: { amp: 12, dur: 0.6 },
} as const;
export type ShakeKind = keyof typeof SHAKE;
/** Üst sınır (üst üste binen olaylar). */
export const SHAKE_MAX = 14;
/** "Azaltılmış hareket" açıkken sarsıntı çarpanı. */
export const REDUCED_SHAKE = 0.3;
/** Hareket yönüne önden bakış: hız × süre (sn), üst sınır (dünya birimi), yumuşatma hızı. */
export const LEAD = { time: 0.18, max: 60, rate: 3 };

export class Camera {
  x = 0; y = 0;
  private px = 0; private py = 0;
  /** Yumuşatılmış önden bakış payı. */
  leadX = 0; leadY = 0;
  shake = 0;
  /** Sönme hızı (genlik/sn), son eklenen olaydan. */
  private decay = 30;
  /** Sarsıntıyı ayarlardan kapatmak için. */
  shakeEnabled = true;
  /** Azaltılmış hareket: sarsıntı ve önden bakış kısılır. */
  reduced = false;
  snap(x: number, y: number) { this.x = this.px = x; this.y = this.py = y; this.leadX = this.leadY = 0; }
  update(dt: number, tx: number, ty: number) {
    this.px = this.x; this.py = this.y;
    const k = 1 - Math.exp(-8 * dt); // kare hızından bağımsız yumuşatma
    this.x += (tx - this.x) * k;
    this.y += (ty - this.y) * k;
    this.shake = Math.max(0, this.shake - dt * this.decay);
  }
  /** Oyuncuyu izle: hedef = konum + yumuşatılmış, sınırlı önden bakış (ani yön değişiminde kamera savrulmaz). */
  follow(dt: number, x: number, y: number, vx: number, vy: number) {
    const kl = this.reduced ? 0.5 : 1;
    let lx = vx * LEAD.time * kl, ly = vy * LEAD.time * kl;
    const l = Math.hypot(lx, ly), m = LEAD.max * kl;
    if (l > m) { lx *= m / l; ly *= m / l; }
    const k = 1 - Math.exp(-LEAD.rate * dt);
    this.leadX += (lx - this.leadX) * k;
    this.leadY += (ly - this.leadY) * k;
    this.update(dt, x + this.leadX, y + this.leadY);
  }
  /** Sarsıntı ekle: standart olay adı ya da genlik (eski kullanım, 0,25 sn). */
  addShake(kind: ShakeKind | number) {
    if (!this.shakeEnabled) return;
    const s = typeof kind === 'number' ? { amp: kind, dur: 0.25 } : SHAKE[kind];
    const amp = s.amp * (this.reduced ? REDUCED_SHAKE : 1);
    if (amp <= 0) return;
    this.shake = Math.min(SHAKE_MAX, Math.max(this.shake, amp) + (this.shake > 0 ? amp * 0.25 : 0));
    this.decay = this.shake / s.dur;
  }
  /** Render için ara değerli konum. */
  viewX(alpha: number) { return this.px + (this.x - this.px) * alpha + (this.shake ? (Math.random() - 0.5) * this.shake : 0); }
  viewY(alpha: number) { return this.py + (this.y - this.py) * alpha + (this.shake ? (Math.random() - 0.5) * this.shake : 0); }
}

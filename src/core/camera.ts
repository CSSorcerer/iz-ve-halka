/** Yumuşak takip kamerası + sarsıntı. Konumlar dünya birimi. */
export class Camera {
  x = 0; y = 0;
  private px = 0; private py = 0;
  shake = 0;
  /** Sarsıntıyı ayarlardan kapatmak için. */
  shakeEnabled = true;
  snap(x: number, y: number) { this.x = this.px = x; this.y = this.py = y; }
  update(dt: number, tx: number, ty: number) {
    this.px = this.x; this.py = this.y;
    const k = 1 - Math.exp(-8 * dt); // kare hızından bağımsız yumuşatma
    this.x += (tx - this.x) * k;
    this.y += (ty - this.y) * k;
    this.shake = Math.max(0, this.shake - dt * 30);
  }
  addShake(amount: number) { if (this.shakeEnabled) this.shake = Math.min(12, this.shake + amount); }
  /** Render için ara değerli konum. */
  viewX(alpha: number) { return this.px + (this.x - this.px) * alpha + (this.shake ? (Math.random() - 0.5) * this.shake : 0); }
  viewY(alpha: number) { return this.py + (this.y - this.py) * alpha + (this.shake ? (Math.random() - 0.5) * this.shake : 0); }
}

/** Yüzen joystick mantığı (saf, DOM'suz): dokunulan yer merkez olur. */
export interface JoystickConfig {
  radius: number;   // tam hız için gereken mesafe (px)
  deadZone: number; // 0-1, bunun altı hareketsiz
  curve: number;    // >1: küçük sapmada yumuşak, sonda hızlı
}
export const DEFAULT_JOY: JoystickConfig = { radius: 70, deadZone: 0.12, curve: 1.4 };

export class Joystick {
  active = false;
  baseX = 0; baseY = 0; knobX = 0; knobY = 0;
  /** Çıkış vektörü, uzunluğu 0-1. */
  x = 0; y = 0;
  private id = -1;
  constructor(public cfg: JoystickConfig = DEFAULT_JOY) {}

  /** Sabit tipte merkez bu noktadır (ekran px); null = yüzen. */
  fixedAt: { x: number; y: number } | null = null;

  down(id: number, px: number, py: number) {
    if (this.active) return;
    this.active = true; this.id = id;
    const f = this.fixedAt;
    this.baseX = this.knobX = f ? f.x : px; this.baseY = this.knobY = f ? f.y : py;
    this.x = this.y = 0;
    if (f) this.move(id, px, py);
  }
  move(id: number, px: number, py: number) {
    if (!this.active || id !== this.id) return;
    let dx = px - this.baseX, dy = py - this.baseY;
    const len = Math.hypot(dx, dy);
    const r = this.cfg.radius;
    if (len > r) { dx *= r / len; dy *= r / len; }
    this.knobX = this.baseX + dx; this.knobY = this.baseY + dy;
    const n = Math.min(1, len / r);
    if (n < this.cfg.deadZone) { this.x = this.y = 0; return; }
    const t = (n - this.cfg.deadZone) / (1 - this.cfg.deadZone);
    const mag = Math.pow(t, this.cfg.curve);
    this.x = (dx / Math.min(len, r)) * mag;
    this.y = (dy / Math.min(len, r)) * mag;
  }
  /** Parmak kimliğine bakmadan bırakır (kartlar açılınca, sekme odağı kaybedince). */
  release() { this.active = false; this.id = -1; this.x = this.y = 0; }
  up(id: number) {
    if (!this.active || id !== this.id) return;
    this.active = false; this.id = -1; this.x = this.y = 0;
  }
}

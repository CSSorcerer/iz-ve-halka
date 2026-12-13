/** Zaman hızı: her mantık adımı için kaç sim adımı çalışacağını söyler (0,25x … 8x, duraklatma). */
export class TimeScale {
  speed = 1;
  paused = false;
  private acc = 0;
  private once = false;
  /** Bir sabit adım geldiğinde çağrılır; çalıştırılacak sim adımı sayısı. */
  steps(): number {
    if (this.paused) {
      if (this.once) { this.once = false; return 1; }
      return 0;
    }
    this.acc += this.speed;
    const n = Math.floor(this.acc);
    this.acc -= n;
    return n;
  }
  /** Duraklatılmışken tek adım ister. */
  requestStep() { this.once = true; }
}

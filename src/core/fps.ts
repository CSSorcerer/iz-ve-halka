/** Basit FPS ölçer (son 30 kare ortalaması). */
export class FpsMeter {
  private times: number[] = [];
  tick(now: number): number {
    this.times.push(now);
    if (this.times.length > 30) this.times.shift();
    if (this.times.length < 2) return 0;
    return ((this.times.length - 1) * 1000) / (now - this.times[0]);
  }
}

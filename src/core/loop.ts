/** Sabit adımlı oyun döngüsü: mantık 60 Hz, render ekran hızında. */
export interface LoopHandlers {
  update(dt: number): void;
  render(alpha: number): void;
}

export const STEP = 1 / 60;
export const MAX_FRAME = 0.1;
/** Bir karede en fazla bu kadar mantık adımı (ölüm sarmalını önler). */
export const MAX_STEPS = 5;

/** Saf adımlayıcı: geçen süreyi sabit adımlara böler. Test edilebilir. */
export class Stepper {
  private acc = 0;
  /** Geçen süreyi (sn) ekler, çalıştırılacak adım sayısını ve alpha'yı döndürür. */
  advance(frameDt: number): { steps: number; alpha: number } {
    this.acc += Math.min(MAX_FRAME, Math.max(0, frameDt));
    let steps = 0;
    while (this.acc >= STEP && steps < MAX_STEPS) {
      this.acc -= STEP;
      steps++;
    }
    if (steps === MAX_STEPS) this.acc = 0; // geride kalındı, birikimi at
    return { steps, alpha: this.acc / STEP };
  }
  reset() { this.acc = 0; }
}

export function startLoop(h: LoopHandlers): () => void {
  const stepper = new Stepper();
  let last = performance.now();
  let raf = 0;
  const frame = (now: number) => {
    const { steps, alpha } = stepper.advance((now - last) / 1000);
    last = now;
    for (let i = 0; i < steps; i++) h.update(STEP);
    h.render(alpha);
    raf = requestAnimationFrame(frame);
  };
  // Sekme arka plana gidince döngü durur; dönünce zaman sıçraması olmasın.
  const onVis = () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!raf) { last = performance.now(); stepper.reset(); raf = requestAnimationFrame(frame); }
  };
  document.addEventListener('visibilitychange', onVis);
  raf = requestAnimationFrame(frame);
  return () => { document.removeEventListener('visibilitychange', onVis); cancelAnimationFrame(raf); };
}

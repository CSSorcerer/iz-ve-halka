/** Sabit adımlı oyun döngüsü: mantık 60 Hz, render ekran hızında. */
export interface LoopHandlers {
  update(dt: number): void;
  render(alpha: number): void;
}

export const STEP = 1 / 60;
const MAX_FRAME = 0.1;

export function startLoop(h: LoopHandlers): () => void {
  let last = performance.now();
  let acc = 0;
  let raf = 0;
  const frame = (now: number) => {
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      h.update(STEP);
      acc -= STEP;
    }
    h.render(acc / STEP);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}

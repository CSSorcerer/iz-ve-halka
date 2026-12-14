/**
 * Düşük can (G1/S57): eşik, derinlik ve kalp atışı aralığı. Görsel (kenar nabzı, screenFx.ts) ve ses (kalp atışı,
 * sfxWatch.ts) aynı ritmi kullanır. Sim'den bağımsız, test edilir.
 */
/** Can oranı bunun altına inince uyarı başlar. */
export const LOW_HP = 0.3;

/** 0 (eşikte ya da üstünde) → 1 (can sıfıra yakın). */
export function lowHpDepth(hpFrac: number): number {
  if (!(hpFrac < LOW_HP)) return 0;
  return Math.min(1, Math.max(0, 1 - hpFrac / LOW_HP));
}

/** Kalp atışı aralığı (sn): eşikte ~0,95, can bittikçe 0,55'e hızlanır. */
export function heartInterval(hpFrac: number): number {
  return 0.95 - 0.4 * lowHpDepth(hpFrac);
}

/** Atış eğrisi (0–1): döngü evresinde (0–1) iki tepe, "lub-dub" (ikincisi küçük). */
export function heartPulse(phase: number): number {
  const p = phase - Math.floor(phase);
  const peak = (c: number, w: number) => Math.exp(-((p - c) * (p - c)) / (w * w));
  return Math.min(1, peak(0.04, 0.06) + 0.6 * peak(0.24, 0.06));
}

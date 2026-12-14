/**
 * Ortak görünüm ayarları (G1/S57), tek yerden:
 * - Işıma (glow): tam ekran filtre yok; ucuz sahte ışıma = toplamalı (add) karışımlı geniş, soluk çizgi/daire.
 *   Kademesi efekt yoğunluğundan (kalite basamağı × ayar) gelir: düşük kademede kapanır.
 * - En ince çizgi: dünya birimiyle çizilen çizgiler ekranda dünya ölçeği × çözünürlük kadar piksel olur; 3x telefonda
 *   düşük çözünürlük basamağında 1 birimlik çizgi pikselin altına iner ve kaybolur. `lw` bunu en az `MIN_LINE_PX` cihaz pikseline çeker.
 * Çizim dosyaları `LOOK`u her karede okur; `setLook` main.ts'te düzen/kalite değişince çağrılır.
 */

/** Işıma kademesi: 0 kapalı, 1 yarım, 2 tam. */
export type GlowLevel = 0 | 1 | 2;
/** Kademe → ışıma saydamlık çarpanı. */
export const GLOW_K: readonly number[] = [0, 0.6, 1];
/** Ekranda en ince çizgi (cihaz pikseli). */
export const MIN_LINE_PX = 1.5;

export const LOOK = {
  glow: 2 as GlowLevel,
  /** Işıma saydamlık çarpanı (GLOW_K[glow]). */
  glowK: 1,
  /** En ince çizgi (dünya birimi). */
  minLine: 1,
};

/** Efekt yoğunluğu (0–1) → ışıma kademesi. Düşük kalite basamağı (0,3) ve "düşük efekt" ayarı ışımayı kapatır. */
export function glowLevel(fx: number): GlowLevel {
  return fx >= 0.9 ? 2 : fx >= 0.5 ? 1 : 0;
}

/** Dünya ölçeği (CSS px / birim) ve çizim çözünürlüğü (cihaz px / CSS px) → en ince çizgi (dünya birimi). */
export function minLineWorld(worldScale: number, res: number): number {
  return MIN_LINE_PX / Math.max(0.05, worldScale * res);
}

export function setLook(fx: number, worldScale: number, res: number) {
  LOOK.glow = glowLevel(fx);
  LOOK.glowK = GLOW_K[LOOK.glow];
  LOOK.minLine = minLineWorld(worldScale, res);
}

/** Çizgi kalınlığı: en ince çizginin altına inmez. */
export function lw(w: number): number {
  return w < LOOK.minLine ? LOOK.minLine : w;
}

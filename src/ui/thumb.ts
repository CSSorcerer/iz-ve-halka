/** Tek elle oynama (başparmak bölgesi): HUD düğmelerinin yerleşimi. Saf fonksiyon, testlenebilir. */
export const PAUSE_SIZE = 52;
export const THUMB_MARGIN = 16;
export const THUMB_BOTTOM = 28;
/** Ekranın alt bu kadarlık kesri başparmak bölgesi sayılır. */
export const THUMB_ZONE = 0.4;

export interface Insets { top: number; right: number; bottom: number; left: number }

/**
 * Duraklat düğmesi: joystick'in (sabit kipte sağ/sol alt) karşı alt köşesinde,
 * böylece joystick sürüklerken yanlışlıkla basılmaz ama başparmak bölgesinde kalır.
 */
export function pauseButtonRect(w: number, h: number, leftHand: boolean, ins: Insets): { x: number; y: number; size: number } {
  const x = leftHand ? w - ins.right - THUMB_MARGIN - PAUSE_SIZE : ins.left + THUMB_MARGIN;
  return { x, y: h - ins.bottom - THUMB_BOTTOM - PAUSE_SIZE, size: PAUSE_SIZE };
}

/** Dikey ekranda mı (yerleşim dikey öncelikli). */
export const isPortrait = (w: number, h: number) => h >= w;

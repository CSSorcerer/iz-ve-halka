/** Ekran yönü ve yönden bağımsız yerleşim hesapları (S55, saf; DOM'suz). */
export interface Insets { top: number; right: number; bottom: number; left: number }

export const isLandscape = (w: number, h: number) => w > h;

/** Sabit joystick merkezi: sağ elde sağ alt, sol elde sol alt; çentik payı dışarıda kalır. Dar yatay ekranda yukarı taşmaz. */
export function fixedJoyPos(w: number, h: number, ins: Insets, leftHand: boolean) {
  const r = 90;
  const x = leftHand ? ins.left + r : w - ins.right - r;
  const y = Math.max(ins.top + r, h - ins.bottom - 110);
  return { x: Math.min(Math.max(x, r), Math.max(r, w - r)), y };
}

/** Dünya ölçeği: kısa kenara göre, yani döndürünce görüş alanı kısa kenarda aynı kalır. */
export const worldScale = (w: number, h: number, viewShort: number) => Math.min(w, h) / viewShort;

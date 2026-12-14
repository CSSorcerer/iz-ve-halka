/**
 * Element şekilleri (S17, renk körlüğü modu): her element rengi dışında şekliyle de ayırt edilir.
 * Ateş üçgen, Buz kare, Şimşek baklava, Boşluk daire (`content/ring.ts` `shape`).
 */
import type { Graphics } from 'pixi.js';
import type { ElementShape } from '../content/types';
import { PAL } from '../ui/theme';
import { lw } from './look';

/** Şekli yola ekler (dolgu/kontur çağıran tarafta). r: dış yarıçap. */
export function shapePath(g: Graphics, shape: ElementShape, x: number, y: number, r: number): Graphics {
  switch (shape) {
    case 'triangle': return g.poly([x, y - r, x + r * 0.9, y + r * 0.7, x - r * 0.9, y + r * 0.7]);
    case 'square': { const h = r * 0.75; return g.rect(x - h, y - h, h * 2, h * 2); }
    case 'diamond': return g.poly([x, y - r, x + r * 0.75, y, x, y + r, x - r * 0.75, y]);
    default: return g.circle(x, y, r * 0.8);
  }
}

/** Dolu, koyu konturlu küçük işaret (her zeminde okunur). */
export function shapeMark(g: Graphics, shape: ElementShape, x: number, y: number, r: number, color: number, alpha = 1): Graphics {
  shapePath(g, shape, x, y, r).fill({ color, alpha }).stroke({ width: lw(2), color: PAL.outline, alpha: 0.8 * alpha });
  if (shape === 'circle') g.circle(x, y, r * 0.3).fill({ color: PAL.outline, alpha: 0.8 * alpha }); // boşluk: içi delik
  return g;
}

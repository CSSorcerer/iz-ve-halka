/**
 * Ufuk sisi (Y1/S58): ekranın üst kenarı (uzak) harita zemin renginde koyulaşır, alt kenar hafifçe. Derinlik hissi verir
 * ve eğik bakışta doğma halkasının görünen kenarını yumuşatır. Ucuz: tek dikey gradyan dokusu (bir kez kodla çizilir), iki Sprite.
 */
import { Container, Sprite, Texture } from 'pixi.js';
import { HORIZON } from './depth';

let gradTex: Texture | null = null;
/** Beyaz, üstte opak alta doğru saydamlaşan dikey gradyan (tint ile boyanır). */
function gradient(): Texture {
  if (gradTex) return gradTex;
  const cv = document.createElement('canvas');
  cv.width = 4; cv.height = 128;
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 4, 128);
  gradTex = Texture.from(cv);
  return gradTex;
}

export class Horizon {
  readonly view = new Container();
  private readonly top: Sprite;
  private readonly bottom: Sprite;
  constructor() {
    this.top = new Sprite(gradient());
    this.bottom = new Sprite(gradient());
    this.top.alpha = HORIZON.topAlpha;
    this.bottom.alpha = HORIZON.bottomAlpha;
    this.view.addChild(this.top, this.bottom);
    this.view.eventMode = 'none';
  }
  setColor(c: number) { this.top.tint = c; this.bottom.tint = c; }
  layout(w: number, h: number) {
    this.top.width = w; this.top.height = h * HORIZON.top;
    this.bottom.width = w; this.bottom.height = -h * HORIZON.bottom; // ters çevrilmiş: alttan yukarı saydamlaşır
    this.bottom.y = h;
  }
}

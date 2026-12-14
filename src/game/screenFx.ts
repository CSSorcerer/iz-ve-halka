/**
 * Ekran kenarı geri bildirimi (G1/S57): hasar alınca kırmızı vinyet + çok kısa renk flaşı, düşük canda kenar nabzı
 * (kalp atışı ritmiyle). Ucuz: vinyet tek doku (bir kez kodla çizilir) ve tek Sprite; flaş tek dikdörtgen.
 * "Azaltılmış hareket": flaş yok, nabız durur (sabit kenar), vurulma vinyeti kısık.
 */
import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import { PAL } from '../ui/theme';
import { heartInterval, heartPulse, lowHpDepth } from './lowHp';

/** Vurulma vinyeti ömrü (sn) ve tepe saydamlığı. */
export const HURT_LIFE = 0.45;
export const HURT_ALPHA = 0.55;
/** Renk flaşı ömrü (sn) ve tepe saydamlığı. */
export const FLASH_LIFE = 0.08;
export const FLASH_ALPHA = 0.14;

export interface EdgeInput {
  /** Son vurulmadan bu yana geçen süre (sn); vurulma yoksa büyük. */
  hurtAge: number;
  hpFrac: number;
  /** Uyarı gösterilsin mi (ölümlü run ve bitmemiş). */
  live: boolean;
  /** Gerçek zaman (sn), nabız evresi için. */
  t: number;
  reduced: boolean;
}

/** Kenar vinyeti ve flaş saydamlığı (Pixi'den bağımsız, test edilir). */
export function edgeFx(s: EdgeInput): { edge: number; flash: number } {
  let edge = 0, flash = 0;
  if (s.hurtAge >= 0 && s.hurtAge < HURT_LIFE) {
    const k = 1 - s.hurtAge / HURT_LIFE;
    edge = HURT_ALPHA * k * k * (s.reduced ? 0.6 : 1);
    if (!s.reduced && s.hurtAge < FLASH_LIFE) flash = FLASH_ALPHA * (1 - s.hurtAge / FLASH_LIFE);
  }
  const d = s.live ? lowHpDepth(s.hpFrac) : 0;
  if (d > 0) {
    const base = 0.18 + 0.22 * d;
    const low = s.reduced ? base : base * (0.45 + 0.55 * heartPulse(s.t / heartInterval(s.hpFrac)));
    edge = Math.max(edge, low);
  }
  return { edge, flash };
}

/** Kenarlarda koyulaşan, ortası saydam beyaz doku (tint ile boyanır). */
function vignetteTexture(): Texture {
  const N = 256, cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(N / 2, N / 2, N * 0.28, N / 2, N / 2, N * 0.72);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,1)');
  c.fillStyle = g;
  c.fillRect(0, 0, N, N);
  return Texture.from(cv);
}

export class ScreenFx {
  readonly view = new Container();
  private readonly edge: Sprite;
  private readonly flash = new Graphics();
  private w = 1; private h = 1;
  private flashOn = false;

  constructor() {
    this.edge = new Sprite(vignetteTexture());
    this.edge.tint = PAL.hpLow;
    this.edge.visible = false;
    this.view.addChild(this.edge, this.flash);
    this.view.eventMode = 'none';
  }

  layout(w: number, h: number) {
    this.w = w; this.h = h;
    this.edge.width = w; this.edge.height = h;
    this.flashOn = true; // bir sonraki karede yeniden çiz
  }

  sync(s: EdgeInput) {
    const { edge, flash } = edgeFx(s);
    this.edge.visible = edge > 0.005;
    this.edge.alpha = edge;
    if (flash > 0 || this.flashOn) {
      this.flash.clear();
      this.flashOn = flash > 0;
      if (this.flashOn) this.flash.rect(0, 0, this.w, this.h).fill({ color: PAL.bad, alpha: flash });
    }
  }
}

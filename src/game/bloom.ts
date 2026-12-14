/**
 * Gerçek bloom (Y4/S61), yalnız yüksek kademede: parlak katmanlar (iz, halka, büyü efektleri, mermiler, kıvılcımlar)
 * ¼ çözünürlüklü dokuya çizilir, aynı boyutta bulanıklaştırılır, ekrana toplamalı (add) geri eklenir.
 * Diğer kademelerde kapalı; oralarda mevcut sahte ışıma (look.ts) kullanılır.
 * Maliyet: parlak katmanların ikinci kez çizimi + 1/16 piksel alanında iki küçük geçiş.
 */
import { BlurFilter, Container, Matrix, RenderTexture, Sprite, type Renderer } from 'pixi.js';

/** Bloom dokusunun ekrana oranı ve saydamlığı. */
export const BLOOM = { down: 4, strength: 5, alpha: 0.85 };

/** Kademe kararı: yalnız en üst kalite basamağında (0: "Yüksek" ya da otomatiğin tepesi) ve tam ışımada. */
export function bloomOn(glow: number, qualityLevel: number): boolean {
  return glow >= 2 && qualityLevel === 0;
}

export class Bloom {
  /** Ekran katmanına eklenir (dünyanın üstünde, arayüzün altında). */
  readonly sprite = new Sprite();
  private rtA: RenderTexture | null = null;
  private rtB: RenderTexture | null = null;
  private readonly blurSprite = new Sprite();
  private readonly blurRoot = new Container();
  private readonly m = new Matrix();
  private w = 0; private h = 0;

  constructor(private readonly renderer: Renderer) {
    this.sprite.blendMode = 'add';
    this.sprite.alpha = BLOOM.alpha;
    this.sprite.eventMode = 'none';
    this.sprite.visible = false;
    const f = new BlurFilter({ strength: BLOOM.strength, quality: 2 });
    f.resolution = 1;
    this.blurSprite.filters = [f];
    this.blurRoot.addChild(this.blurSprite);
  }

  resize(w: number, h: number) {
    const bw = Math.max(8, Math.ceil(w / BLOOM.down)), bh = Math.max(8, Math.ceil(h / BLOOM.down));
    if (bw === this.w && bh === this.h) return;
    this.w = bw; this.h = bh;
    this.rtA?.destroy(true); this.rtB?.destroy(true);
    this.rtA = RenderTexture.create({ width: bw, height: bh, resolution: 1 });
    this.rtB = RenderTexture.create({ width: bw, height: bh, resolution: 1 });
    this.blurSprite.texture = this.rtA;
    this.sprite.texture = this.rtB;
    this.sprite.scale.set(BLOOM.down);
  }

  /** `world`ün yalnız `bright` çocuklarını çizip bulanıklaştırır. `on` false ise gizlenir. */
  render(world: Container, bright: ReadonlySet<Container>, on: boolean) {
    this.sprite.visible = on && !!this.rtA;
    if (!this.sprite.visible) return;
    const kids = world.children, vis: boolean[] = [];
    for (let i = 0; i < kids.length; i++) { vis.push(kids[i].visible); kids[i].visible = kids[i].visible && bright.has(kids[i]); }
    const L = world.localTransform, k = 1 / BLOOM.down;
    this.m.set(L.a * k, L.b * k, L.c * k, L.d * k, L.tx * k, L.ty * k);
    this.renderer.render({ container: world, target: this.rtA!, clear: true, clearColor: [0, 0, 0, 0], transform: this.m });
    for (let i = 0; i < kids.length; i++) kids[i].visible = vis[i];
    this.renderer.render({ container: this.blurRoot, target: this.rtB!, clear: true, clearColor: [0, 0, 0, 0] });
  }
}

/**
 * Render: her havuz bir ParticleContainer'a eşlenir (tek doku → tek draw call).
 * Particle nesneleri baştan ayrılır; her karede ilk `count` tanesi havuzdan doldurulur.
 * Sim durumuna dokunmaz, sadece okur.
 */
import { Graphics, Particle, ParticleContainer, type Renderer, type Texture } from 'pixi.js';
import type { Sim } from './sim';
import { CAP } from './components';

/** RGB → Pixi parçacık rengi (BGR + alfa üst baytta). */
function packColor(rgb: number, alpha: number): number {
  const bgr = ((rgb & 0xff) << 16) | (rgb & 0xff00) | ((rgb >> 16) & 0xff);
  return bgr + (((alpha * 255) | 0) << 24);
}

class Layer {
  readonly pc: ParticleContainer;
  private readonly all: Particle[] = [];
  private shown = 0;
  constructor(tex: Texture, cap: number, color: boolean, scale: boolean) {
    this.pc = new ParticleContainer({ dynamicProperties: { position: true, color, vertex: scale, rotation: false, uvs: false } });
    for (let i = 0; i < cap; i++) this.all.push(new Particle({ texture: tex, anchorX: 0.5, anchorY: 0.5 }));
  }
  /** Görünen parçacık sayısını ayarlar ve diziyi döndürür (yalnızca 0..n-1 kullanılmalı). */
  use(n: number): readonly Particle[] {
    if (n !== this.shown) {
      const arr = this.pc.particleChildren;
      if (n < this.shown) arr.length = n;
      else for (let i = this.shown; i < n; i++) arr.push(this.all[i]);
      this.shown = n;
      this.pc.update();
    }
    return this.all;
  }
}

function tex(renderer: Renderer, g: Graphics): Texture {
  const t = renderer.generateTexture({ target: g, resolution: 2, antialias: true });
  g.destroy();
  return t;
}

export class SimView {
  readonly enemies: Layer;
  readonly bullets: Layer;
  readonly particles: Layer;
  /** Ölçek: doku yarıçapı → dünya yarıçapı */
  private readonly enemyTexR = 16;

  constructor(renderer: Renderer) {
    const enemyTex = tex(renderer, new Graphics()
      .circle(0, 0, 16).fill({ color: 0x3a0f22 })
      .circle(0, 0, 14.5).stroke({ width: 3, color: 0xffffff }));
    const bulletTex = tex(renderer, new Graphics()
      .circle(0, 0, 6).fill({ color: 0xffe9a8, alpha: 0.35 })
      .circle(0, 0, 3.5).fill({ color: 0xffffff }));
    const partTex = tex(renderer, new Graphics().circle(0, 0, 3).fill({ color: 0xffffff }));
    this.particles = new Layer(partTex, CAP.particles, true, true);
    this.enemies = new Layer(enemyTex, CAP.enemies, true, true);
    this.bullets = new Layer(bulletTex, CAP.bullets, false, false);
  }

  /** Katmanları alttan üste sırayla ekle. */
  get containers() { return [this.particles.pc, this.enemies.pc, this.bullets.pc]; }

  sync(sim: Sim, a: number) {
    // Düşmanlar
    {
      const pool = sim.p.enemies, c = pool.c, ps = this.enemies.use(pool.count);
      const inv = 1 / this.enemyTexR;
      for (let i = 0; i < pool.count; i++) {
        const p = ps[i];
        p.x = c.px[i] + (c.x[i] - c.px[i]) * a;
        p.y = c.py[i] + (c.y[i] - c.py[i]) * a;
        p.scaleX = p.scaleY = c.r[i] * inv;
        const base = c.kind[i] === 0 ? 0xff4f6d : c.kind[i] === 1 ? 0xffb347 : 0xb36bff;
        p.color = packColor(c.hit[i] > 0 ? 0xffffff : base, 1);
      }
    }
    // Mermiler
    {
      const pool = sim.p.bullets, c = pool.c, ps = this.bullets.use(pool.count);
      for (let i = 0; i < pool.count; i++) {
        const p = ps[i];
        p.x = c.px[i] + (c.x[i] - c.px[i]) * a;
        p.y = c.py[i] + (c.y[i] - c.py[i]) * a;
      }
    }
    // Partiküller
    {
      const pool = sim.p.particles, c = pool.c, ps = this.particles.use(pool.count);
      for (let i = 0; i < pool.count; i++) {
        const p = ps[i];
        p.x = c.px[i] + (c.x[i] - c.px[i]) * a;
        p.y = c.py[i] + (c.y[i] - c.py[i]) * a;
        const t = c.life[i] / c.max[i];
        p.scaleX = p.scaleY = c.size[i] * (0.4 + 0.6 * t);
        p.color = packColor(c.color[i], t);
      }
    }
  }
}

/**
 * Zemine düşen ışık lekeleri (Y4/S61): tek radyal doku, toplamalı (add) ParticleContainer, zemin katında (eğik bakışta
 * elips). Işık kaynakları: oyuncu, halka kapanışı, patlama (nova), mermiler, düşman mermileri, lav göletleri.
 * Kademe: ışıma tam → hepsi; yarım → mermilerin üçte biri; kapalı → yalnız oyuncu, halka ve lav. Sim'i yalnız okur.
 */
import { Particle, ParticleContainer, Texture } from 'pixi.js';
import { DMG_COLOR, FX_NOVA, FX_SLOTS, RING_FX_SLOTS, WPN_LOADTEST, type Sim } from './sim';
import { STEP } from '../core/loop';
import { DAMAGE_TYPES } from '../content';
import { PAL } from '../ui/theme';
import { packColor } from './view';

export const LIGHT_CAP = 320;
const TEX_R = 64;
const DMG_INDEX: Record<string, number> = Object.fromEntries(DAMAGE_TYPES.map((t, i) => [t, i]));

/** Işık yarıçapı (dünya birimi) ve saydamlık tablosu. */
export const LIGHT = {
  player: { r: 150, a: 0.2 },
  bullet: { r: 34, a: 0.16 },
  shot: { r: 28, a: 0.2 },
  ring: { life: 0.7, a: 0.55 },
  nova: { a: 0.4 },
  lava: { k: 1.7, a: 0.2 },
};

/** Kademe → mermi ışığı adımı (her n'inci mermi); 0 = yok. */
export function bulletLightStep(glow: number): number {
  return glow >= 2 ? 1 : glow >= 1 ? 3 : 0;
}

let tex: Texture | null = null;
function lightTexture(): Texture {
  if (tex) return tex;
  const N = TEX_R * 2, cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(TEX_R, TEX_R, 0, TEX_R, TEX_R, TEX_R);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, N, N);
  tex = Texture.from(cv);
  return tex;
}

export class Lights {
  readonly pc = new ParticleContainer({ dynamicProperties: { position: true, color: true, vertex: true, rotation: false, uvs: false } });
  private readonly all: Particle[] = [];
  private shown = 0;
  private readonly pools = new Float32Array(6 * 48);

  constructor() {
    this.pc.blendMode = 'add';
    const t = lightTexture();
    for (let i = 0; i < LIGHT_CAP; i++) this.all.push(new Particle({ texture: t, anchorX: 0.5, anchorY: 0.5 }));
  }

  sync(sim: Sim, a: number, glow: number, x0: number, y0: number, x1: number, y1: number, tSec: number) {
    let n = 0;
    const put = (x: number, y: number, r: number, color: number, alpha: number) => {
      if (n >= LIGHT_CAP || alpha <= 0.005) return;
      const p = this.all[n++];
      p.x = x; p.y = y; p.scaleX = p.scaleY = r / TEX_R; p.color = packColor(color, Math.min(1, alpha));
    };
    // oyuncu
    const pl = sim.player;
    if (sim.ended !== 'dead') put(pl.px + (pl.x - pl.px) * a, pl.py + (pl.y - pl.py) * a, LIGHT.player.r, sim.char.color, LIGHT.player.a * (0.9 + 0.1 * Math.sin(tSec * 2.4)));
    // halka kapanışı: büyük, sönen ışık
    const now = sim.tick + a;
    for (let k = 0; k < RING_FX_SLOTS; k++) {
      const ev = sim.ringFx[k], age = (now - ev.tick) * STEP;
      if (age < 0 || age > LIGHT.ring.life || ev.n < 3) continue;
      const u = age / LIGHT.ring.life;
      put(ev.cx, ev.cy, Math.max(90, ev.r * 1.7) * (0.8 + 0.4 * u), ev.color, LIGHT.ring.a * (1 - u) * (1 - u) * (1 + Math.min(1, ev.caught / 12) * 0.5));
    }
    // patlamalar
    for (let k = 0; k < FX_SLOTS; k++) {
      if (sim.fxKind[k] !== FX_NOVA) continue;
      const age = (now - sim.fxTick[k]) / 60;
      if (age < 0 || age > 0.3) continue;
      put(sim.fxX0[k], sim.fxY0[k], sim.fxX1[k] * 1.4, sim.fxColor[k], LIGHT.nova.a * (1 - age / 0.3));
    }
    // lav göletleri (nefes alır)
    const po = sim.terrain.pools;
    if (po && po.kind === 'lava') {
      const m = sim.terrain.poolsInRect(x0, y0, x1, y1, this.pools), b = this.pools;
      for (let i = 0; i < m; i++) put(b[i * 6], b[i * 6 + 1], b[i * 6 + 2] * LIGHT.lava.k, po.color, LIGHT.lava.a * (0.8 + 0.2 * Math.sin(tSec * 0.9 + i)));
    }
    // mermiler (kademeye bağlı)
    const step = bulletLightStep(glow);
    if (step > 0) {
      const bp = sim.p.bullets, c = bp.c, W = sim.cfg.content.weapons;
      for (let i = 0; i < bp.count; i += step) {
        const wi = c.wpn[i];
        if (wi === WPN_LOADTEST || c.r[i] <= 0) continue;
        put(c.px[i] + (c.x[i] - c.px[i]) * a, c.py[i] + (c.y[i] - c.py[i]) * a, LIGHT.bullet.r, DMG_COLOR[DMG_INDEX[W[wi].dmgType]], LIGHT.bullet.a);
      }
      const sp = sim.p.shots, s = sp.c;
      for (let i = 0; i < sp.count; i += step) put(s.px[i] + (s.x[i] - s.px[i]) * a, s.py[i] + (s.y[i] - s.py[i]) * a, LIGHT.shot.r, s.homing[i] ? PAL.shotHoming : PAL.shot, LIGHT.shot.a);
    }
    if (n !== this.shown) {
      const arr = this.pc.particleChildren;
      if (n < this.shown) arr.length = n;
      else for (let i = this.shown; i < n; i++) arr.push(this.all[i]);
      this.shown = n;
      this.pc.update();
    }
  }
}

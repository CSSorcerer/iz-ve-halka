/**
 * Oyuncu çizimi ve animasyonları (S37). Sim'i yalnız okur.
 * - Yürüme: hareket yönüne döner, hızla öne doğru uzar ve hafif yassılaşır; dururken nefes alır.
 * - Vurulma: beden kırmızılaşır, beyaz halka dışa açılır.  - Seviye: gök mavisi halka dalgası.
 * - Diriliş: altın halka dalgaları.  - Ölüm: büzülüp söner, parçalar dağılır (gerçek zamanla; sim durmuştur).
 * - Zafer: altın nabız.
 * - G1/S57: konum halesi (kalabalıkta kaybolmasın): zeminde karakter renginde yumuşak ışık + ince halka; toplamalı karışım,
 *   ışıma kademesiyle (look.ts) söner, düşük kademede yalnız ince halka kalır.
 */
import { Container, Graphics } from 'pixi.js';
import type { Sim } from './sim';
import { drawCharacter, pixiPen, BODY, CORE_R } from './charArt';
import { PAL } from '../ui/theme';
import { LOOK, lw } from './look';

/** Hale yarıçapı (dünya birimi): halka göstergesinin (r 26) dışına taşar. */
export const HALO_R = 48;

const HIT_TICKS = 24;

export class PlayerView {
  /** Döndürülen/ölçeklenen beden kabı (aksesuarlar dahil). */
  readonly body = new Container();
  private readonly g = new Graphics();
  /** Dönmeyen efekt katmanı (halka dalgaları, ölüm parçaları). */
  readonly fx = new Graphics();
  private dir = 0;
  private speedS = 0;
  private shownLevel = 1;
  private levelMs = -1e9;
  private endMs = -1;
  private readonly pen = pixiPen(this.g);
  /** Konum halesi (dönmez; oyuncu kabının en altında). */
  readonly halo = new Graphics();
  private haloColor = -1; private haloGlow = -1; private haloLine = -1;

  constructor() { this.body.addChild(this.g); this.halo.blendMode = 'add'; }

  /** Hale yalnız renk ya da ışıma kademesi değişince yeniden çizilir; nabız saydamlıkla. */
  private drawHalo(color: number) {
    if (color === this.haloColor && LOOK.glow === this.haloGlow && LOOK.minLine === this.haloLine) return; // kare başına ayırma yok
    this.haloColor = color; this.haloGlow = LOOK.glow; this.haloLine = LOOK.minLine;
    const h = this.halo.clear();
    if (LOOK.glow > 0) for (let k = 0; k < 4; k++) h.circle(0, 0, HALO_R * (1 - k * 0.18)).fill({ color, alpha: 0.05 * LOOK.glowK });
    h.circle(0, 0, HALO_R).stroke({ width: lw(1.5), color, alpha: 0.35 });
  }

  sync(sim: Sim, nowMs: number) {
    const pl = sim.player, t = nowMs / 1000;
    const sp = Math.hypot(pl.vx, pl.vy), max = 300;
    if (sp > 20) {
      const target = Math.atan2(pl.vy, pl.vx);
      let d = target - this.dir;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.dir += d * 0.3; // yumuşak dönüş
    }
    this.speedS += (Math.min(1, sp / max) - this.speedS) * 0.2;
    const s = this.speedS;
    if (sim.level !== this.shownLevel) { this.shownLevel = sim.level; this.levelMs = nowMs; }
    if (sim.ended && this.endMs < 0) this.endMs = nowMs;

    // Beden
    const hit = sim.tick - sim.hitTick < HIT_TICKS;
    let scale = 1, alpha = 1;
    if (sim.ended === 'dead') { const k = Math.min(1, (nowMs - this.endMs) / 900); scale = 1 - 0.85 * k; alpha = 1 - k; }
    const breathe = 1 + 0.035 * Math.sin(t * 3) * (1 - s);
    this.g.clear();
    drawCharacter(this.pen, sim.char.id, sim.char.color, { dir: 0, speed: s, t, body: hit ? PAL.playerHurt : BODY, alpha });
    this.body.rotation = this.dir;
    this.body.scale.set(scale * breathe * (1 + 0.12 * s), scale * breathe * (1 - 0.07 * s));

    // Konum halesi: ölümde söner
    this.drawHalo(sim.char.color);
    this.halo.alpha = sim.ended === 'dead' ? alpha : 0.8 + 0.2 * Math.sin(t * 2.4);
    this.halo.scale.set(1 + 0.04 * Math.sin(t * 2.4));

    // Efektler
    const f = this.fx;
    f.clear();
    const wave = (ageS: number, dur: number, r0: number, r1: number, color: number, w = 3) => {
      if (ageS < 0 || ageS > dur) return;
      const k = ageS / dur;
      f.circle(0, 0, r0 + (r1 - r0) * (1 - (1 - k) * (1 - k))).stroke({ width: lw(w * (1 - k) + 1), color, alpha: 0.9 * (1 - k) });
    };
    if (hit && sim.ended !== 'dead') wave((sim.tick - sim.hitTick) / 60, HIT_TICKS / 60, CORE_R, CORE_R + 22, PAL.white, 3);
    wave((nowMs - this.levelMs) / 1000, 0.6, CORE_R + 4, CORE_R + 46, PAL.info, 4);
    const rv = (sim.tick - sim.reviveTick) / 60;
    if (sim.reviveTick > 0) for (let k = 0; k < 3; k++) wave(rv - k * 0.25, 0.9, CORE_R, CORE_R + 70, PAL.gold, 4);
    if (sim.ended === 'dead') {
      const k = Math.min(1, (nowMs - this.endMs) / 900);
      if (k < 1) for (let q = 0; q < 10; q++) {
        const a = (q / 10) * Math.PI * 2 + 0.3, r = CORE_R + 50 * k;
        f.circle(Math.cos(a) * r, Math.sin(a) * r, 3.5 * (1 - k) + 0.5).fill({ color: q % 2 ? sim.char.color : BODY, alpha: 1 - k });
      }
    } else if (sim.ended === 'won') {
      const k = ((nowMs - this.endMs) / 1000) % 1;
      f.circle(0, 0, CORE_R + 8 + 30 * k).stroke({ width: 3, color: PAL.gold, alpha: 0.8 * (1 - k) });
    }
  }
}

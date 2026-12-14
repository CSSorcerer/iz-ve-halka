/** Karakter mekaniklerinin çizimi (S26): Mühürcü mühürleri, Çift Gölge'nin gölgesi ve iki izi. Sim'i yalnız okur. */
import { Graphics } from 'pixi.js';
import type { Sim } from './sim';
import { drawCharacter, pixiPen } from './charArt';
import { PAL } from '../ui/theme';
import { lw } from './look';
import { UPRIGHT_SY } from './depth';

export class CharView {
  readonly g = new Graphics();
  /** Çift Gölge'nin gölge bedeni (S37 çizimi, ayrı katman). */
  readonly shadow = new Graphics();
  private readonly pen = pixiPen(this.shadow);

  sync(sim: Sim, a: number) {
    const g = this.g, m = sim.mech;
    g.clear(); this.shadow.clear();
    // Mühürler: soluk dolgu, nabızlı kontur, kenarda dönen işaretler
    for (const s of m.seals) {
      if (s.n < 3) continue;
      const age = (sim.tick - s.born) / 60, pu = 0.7 + 0.3 * Math.sin(sim.tick * 0.08 + s.born);
      g.poly(Array.from({ length: s.n * 2 }, (_, k) => (k & 1 ? s.ys[k >> 1] : s.xs[k >> 1]))).fill({ color: s.color, alpha: 0.08 + 0.04 * pu })
        .stroke({ width: 3, color: s.color, alpha: 0.55 * pu + (age < 0.4 ? 0.4 * (1 - age / 0.4) : 0) });
      const step = Math.max(1, Math.floor(s.n / 8)), rot = sim.tick * 0.02;
      for (let k = 0; k < s.n; k += step) {
        const x = s.xs[k], y = s.ys[k], r = 5;
        g.poly([x + Math.cos(rot) * r, y + Math.sin(rot) * r, x + Math.cos(rot + 2.1) * r, y + Math.sin(rot + 2.1) * r, x + Math.cos(rot + 4.2) * r, y + Math.sin(rot + 4.2) * r]).stroke({ width: lw(1.5), color: PAL.white, alpha: 0.6 * pu });
      }
    }
    if (!m.shadowOn) return;
    const col = sim.char.color, pl = sim.player;
    // Ayrık yollar: oyuncunun yolu ince, gölgenin yolu kesikli görünümde
    if (m.apart && m.pathN - m.pathS > 1) {
      g.moveTo(m.sX[m.pathS], m.sY[m.pathS]);
      for (let k = m.pathS + 1; k < m.pathN; k++) g.lineTo(m.sX[k], m.sY[k]);
      g.lineTo(m.shadowX, m.shadowY).stroke({ width: 5, color: col, alpha: 0.55, cap: 'round', join: 'round' });
      // buluşma ipucu: aynanın ekseni
      const py = pl.py + (pl.y - pl.py) * a;
      g.moveTo(m.ax, py - 40).lineTo(m.ax, py + 40).stroke({ width: lw(1.5), color: col, alpha: 0.35 });
    }
    const x = m.shadowX, y = m.shadowY;
    const pl2 = sim.player, dir = Math.atan2(pl2.vy, -pl2.vx); // ayna: yatay hız ters
    drawCharacter(this.pen, 'ciftgolge', col, { dir, speed: Math.min(1, Math.hypot(pl2.vx, pl2.vy) / 300), t: sim.tick / 60, body: col, alpha: 0.5 });
    this.shadow.position.set(x, y - 14 * UPRIGHT_SY); // Y1: dik durur
    this.shadow.scale.set(1, UPRIGHT_SY);
    g.circle(x, y, 14).stroke({ width: lw(2), color: col, alpha: 0.8 });
  }
}

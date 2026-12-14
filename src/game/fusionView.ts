/**
 * Birleşim çizimi (S18): süreli alanlar (plazma, kara güneş, fırtına gözü) ve anlık patlama flaşları + ad yazısı.
 * Sim'i yalnız okur. Renk `sim.fusionColor` (renk körlüğü modunda Okabe-Ito).
 */
import { Container, Graphics, Text } from 'pixi.js';
import type { Sim } from './sim';
import { FUSION_FX_SLOTS } from './fusion';
import { STEP } from '../core/loop';
import { PAL } from '../ui/theme';

const FLASH = 0.6;
const LABELS = 3;

export class FusionView {
  readonly under = new Container();
  readonly over = new Container();
  private readonly g = new Graphics();
  private readonly labels: (Text & { born?: number })[] = [];
  private seen = 0;
  private seq = 0;
  textScale = 1;

  constructor() {
    this.under.addChild(this.g);
    for (let k = 0; k < LABELS; k++) {
      const t = new Text({ text: '', style: { fontFamily: 'system-ui, sans-serif', fontWeight: '900', fontSize: 30, fill: PAL.white, align: 'center', stroke: { color: PAL.outline, width: 7 } } });
      t.anchor.set(0.5); t.visible = false;
      this.labels.push(t); this.over.addChild(t);
    }
  }

  sync(sim: Sim, alpha: number) {
    const g = this.g, fu = sim.fusion, defs = fu.defs, now = sim.tick + alpha, ts = now * STEP;
    g.clear();
    for (const fd of fu.fields) {
      if (fd.fi < 0) continue;
      const f = defs[fd.fi], col = sim.fusionColor(fd.fi);
      const life = fd.t / fd.life, fade = Math.min(1, fd.t * 3, (fd.life - fd.t) * 6 + 0.2);
      const R = fd.r;
      if (f.kind === 'plasma') {
        g.circle(fd.x, fd.y, R).fill({ color: col, alpha: 0.18 * fade });
        g.circle(fd.x, fd.y, R * (0.92 + Math.sin(ts * 14) * 0.04)).stroke({ width: 5, color: col, alpha: 0.8 * fade });
        for (let k = 0; k < 6; k++) { const a = ts * 2 + k * 1.047; g.circle(fd.x + Math.cos(a) * R * 0.6, fd.y + Math.sin(a) * R * 0.6, 6).fill({ color: PAL.white, alpha: 0.5 * fade }); }
      } else if (f.kind === 'blacksun') {
        g.circle(fd.x, fd.y, R).fill({ color: col, alpha: 0.1 * fade });
        g.circle(fd.x, fd.y, R * 0.28).fill({ color: PAL.abyss, alpha: 0.95 * fade }).stroke({ width: 6, color: col, alpha: fade });
        for (let k = 0; k < 4; k++) {
          const a0 = -ts * 3 + k * 1.571;
          g.arc(fd.x, fd.y, R * (0.45 + 0.4 * ((ts * 0.8 + k * 0.25) % 1)), a0, a0 + 1).stroke({ width: 3, color: col, alpha: 0.6 * fade });
        }
      } else { // storm: dönen girdap kolları
        g.circle(fd.x, fd.y, R).fill({ color: col, alpha: 0.12 * fade }).stroke({ width: 3, color: col, alpha: 0.6 * fade });
        for (let k = 0; k < 3; k++) {
          const base = ts * 5 + k * 2.094;
          g.moveTo(fd.x, fd.y);
          for (let q = 1; q <= 10; q++) { const u = q / 10, a = base + u * 2.4; g.lineTo(fd.x + Math.cos(a) * R * u, fd.y + Math.sin(a) * R * u); }
          g.stroke({ width: 4, color: PAL.white, alpha: 0.5 * fade, cap: 'round' });
        }
      }
      void life;
    }
    // Anlık flaş (her türde; alanlar da açılışta flaşlanır)
    for (const ev of fu.events) {
      const age = (now - ev.tick) * STEP;
      if (age < 0 || age > FLASH) continue;
      const u = age / FLASH, a = 1 - u, col = sim.fusionColor(ev.fi);
      g.circle(ev.x, ev.y, ev.r * (0.5 + u * 0.6)).fill({ color: col, alpha: 0.28 * a * a });
      g.circle(ev.x, ev.y, ev.r * (0.4 + u * 0.75)).stroke({ width: 8 * a + 2, color: age < 0.08 ? PAL.white : col, alpha: a });
    }
    // Yazılar
    if (fu.count !== this.seen) {
      const start = Math.max(this.seen, fu.count - FUSION_FX_SLOTS);
      for (let n = start; n < fu.count; n++) {
        const ev = fu.events[n % FUSION_FX_SLOTS], f = defs[ev.fi];
        const t = this.labels[this.seq++ % LABELS];
        t.text = `${f.symbol} ${f.label}`;
        t.style.fill = sim.fusionColor(ev.fi);
        t.position.set(ev.x, ev.y - 34);
        t.born = ev.tick; t.visible = true;
      }
      this.seen = fu.count;
    }
    for (const t of this.labels) {
      if (!t.visible) continue;
      const age = (now - (t.born ?? 0)) * STEP;
      if (age > 1.4) { t.visible = false; continue; }
      t.alpha = Math.min(1, (1.4 - age) * 3);
      t.scale.set((age < 0.15 ? 0.6 + age * 2.7 : 1) * this.textScale);
      t.y -= 0.4;
    }
  }
}

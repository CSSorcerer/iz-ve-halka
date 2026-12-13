/**
 * İz, kapatma ipucu ve halka efekti çizimi. Sim'i yalnızca okur.
 * İz her karede yeniden çizilir (~100 nokta): yaşa göre birkaç alfa grubuna bölünüp
 * grup başına tek yol çizilir (az çizim komutu).
 */
import { Container, Graphics, Text } from 'pixi.js';
import { RING_FX_SLOTS, TRAIL_COLOR, type Sim } from './sim';
import { STEP } from '../core/loop';

const FX_LIFE = 0.75; // sn
const ALPHA_BANDS = 6;
const LABELS = 4;

export class RingView {
  readonly under = new Container(); // düşmanların altında: halka dolgusu + iz
  readonly over = new Container(); // üstte: yazılar
  private readonly fill = new Graphics();
  private readonly trail = new Graphics();
  private readonly labels: Text[] = [];
  private labelSeq = 0;
  private seenRings = 0;
  /** Kapatma ipucu çizgisi (ayarlardan kapatılabilir). */
  showHint = true;

  constructor() {
    this.under.addChild(this.fill, this.trail);
    for (let k = 0; k < LABELS; k++) {
      const t = new Text({ text: '', style: { fontFamily: 'system-ui, sans-serif', fontWeight: '800', fontSize: 26, fill: 0xffffff, stroke: { color: 0x0e0c1a, width: 6 } } });
      t.anchor.set(0.5);
      t.visible = false;
      this.labels.push(t);
      this.over.addChild(t);
    }
  }

  /** Yeni kapanan halka sayısı (main titreşim/sarsıntı için kullanır). */
  sync(sim: Sim, alpha: number, rx: number, ry: number, now: number): number {
    const fresh = sim.rings - this.seenRings;
    this.seenRings = sim.rings;
    this.drawRings(sim, alpha, fresh);
    this.drawTrail(sim, rx, ry, now);
    return fresh;
  }

  private drawRings(sim: Sim, alpha: number, fresh: number) {
    const g = this.fill;
    g.clear();
    const nowT = sim.tick + alpha;
    for (let k = 0; k < RING_FX_SLOTS; k++) {
      const ev = sim.ringFx[k];
      const age = (nowT - ev.tick) * STEP;
      if (age < 0 || age > FX_LIFE || ev.n < 3) continue;
      const u = age / FX_LIFE, a = 1 - u;
      const xs = ev.xs, ys = ev.ys;
      g.moveTo(xs[0], ys[0]);
      for (let i = 1; i < ev.n; i++) g.lineTo(xs[i], ys[i]);
      g.closePath();
      g.fill({ color: TRAIL_COLOR, alpha: 0.34 * a * a });
      // dış hat: kalınlaşarak söner; ilk anda beyaz flaş
      g.stroke({ width: 4 + 10 * u, color: age < 0.08 ? 0xffffff : TRAIL_COLOR, alpha: a, join: 'round' });
    }
    // Yazı: "HALKA ×n"
    const start = Math.max(0, sim.rings - fresh);
    for (let r = start; r < sim.rings; r++) {
      const ev = sim.ringFx[r % RING_FX_SLOTS];
      const t = this.labels[this.labelSeq++ % LABELS];
      t.text = ev.caught ? `HALKA ×${ev.caught}` : 'HALKA';
      t.style.fontSize = ev.caught >= 15 ? 34 : ev.caught >= 5 ? 28 : 22;
      t.style.fill = ev.caught ? 0xffd1b0 : 0xffffff;
      t.position.set(ev.cx, ev.cy);
      (t as Text & { born?: number }).born = ev.tick;
      t.visible = true;
    }
    for (const t of this.labels) {
      if (!t.visible) continue;
      const age = (nowT - ((t as Text & { born?: number }).born ?? 0)) * STEP;
      if (age > 1.1) { t.visible = false; continue; }
      t.alpha = Math.min(1, (1.1 - age) * 3);
      t.scale.set(age < 0.12 ? 0.7 + age * 2.5 : 1);
      t.y -= 0.5;
    }
  }

  private drawTrail(sim: Sim, rx: number, ry: number, now: number) {
    const g = this.trail, tr = sim.trail, xs = tr.x, ys = tr.y, ts = tr.t;
    g.clear();
    const n = tr.end - tr.start;
    if (n <= 0) return;
    const life = tr.prm.life, t0 = sim.time;
    // iki geçiş: geniş yarı saydam parıltı + ince parlak çekirdek
    for (let pass = 0; pass < 2; pass++) {
      const width = pass === 0 ? 16 : 5, amul = pass === 0 ? 0.16 : 1;
      let i = tr.start;
      while (i < tr.end) {
        // aynı alfa bandındaki ardışık segmentleri tek yolda topla
        const band = Math.min(ALPHA_BANDS - 1, Math.floor((1 - (t0 - ts[i]) / life) * ALPHA_BANDS));
        g.moveTo(xs[i], ys[i]);
        let j = i + 1;
        while (j < tr.end) {
          g.lineTo(xs[j], ys[j]);
          const b = Math.min(ALPHA_BANDS - 1, Math.floor((1 - (t0 - ts[j]) / life) * ALPHA_BANDS));
          if (b !== band) break;
          j++;
        }
        if (j >= tr.end) g.lineTo(rx, ry); // son nokta → oyuncunun çizilen konumu
        const a = Math.max(0.05, (band + 1) / ALPHA_BANDS);
        g.stroke({ width, color: TRAIL_COLOR, alpha: a * amul, cap: 'round', join: 'round' });
        i = j >= tr.end ? tr.end : j;
      }
    }
    // Kapatma ipucu: oyuncudan hedef noktaya kesikli çizgi + nabız atan halka
    const h = tr.hint;
    if (this.showHint && h >= tr.start && h < tr.end) {
      const hx = xs[h], hy = ys[h];
      const dx = hx - rx, dy = hy - ry, d = Math.hypot(dx, dy);
      if (d > 1) {
        const ux = dx / d, uy = dy / d, dash = 8, gap = 7;
        for (let s = 0; s < d; s += dash + gap) {
          const e = Math.min(d, s + dash);
          g.moveTo(rx + ux * s, ry + uy * s).lineTo(rx + ux * e, ry + uy * e);
        }
        g.stroke({ width: 2.5, color: 0xffffff, alpha: 0.7, cap: 'round' });
      }
      g.circle(hx, hy, 8 + Math.sin(now * 0.012) * 2.5).stroke({ width: 2.5, color: 0xffffff, alpha: 0.85 });
    }
  }
}

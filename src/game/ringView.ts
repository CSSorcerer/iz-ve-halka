/**
 * İz, kapatma ipucu ve halka efekti çizimi. Sim'i yalnızca okur.
 * İz her karede yeniden çizilir (~100 nokta): yaşa göre birkaç alfa grubuna bölünüp
 * grup başına tek yol çizilir (az çizim komutu).
 */
import { Container, Graphics, Text } from 'pixi.js';
import { RING_FX_SLOTS, type Sim } from './sim';
import { STEP } from '../core/loop';
import { shapeMark } from './shapes';
import { PAL } from '../ui/theme';
import { lw } from './look';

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
  /** Renk körlüğü modu (S17): halka kenarına ve ize element şekli işaretleri çizilir. */
  shapes = false;
  /** Yazı boyutu ölçeği (S17). */
  textScale = 1;

  constructor() {
    this.under.addChild(this.fill, this.trail);
    for (let k = 0; k < LABELS; k++) {
      const t = new Text({ text: '', style: { fontFamily: 'system-ui, sans-serif', fontWeight: '800', fontSize: 26, fill: PAL.white, align: 'center', stroke: { color: PAL.outline, width: 6 } } });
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
      const col = ev.color, elem = ev.elem;
      g.moveTo(xs[0], ys[0]);
      for (let i = 1; i < ev.n; i++) g.lineTo(xs[i], ys[i]);
      g.closePath();
      // Element görünümü: buz daha dolu ve uzun beyaz flaş, şimşek ince ve parlak, boşluk içe büzülen ikinci halka
      const fillA = elem === 1 ? 0.42 : elem === 2 ? 0.22 : 0.34;
      g.fill({ color: col, alpha: fillA * a * a });
      const flash = elem === 1 ? 0.16 : 0.08;
      const w0 = elem === 2 ? 3 : 4, grow = elem === 2 ? 6 : 10;
      // zincir büyüdükçe dış hat kalınlaşır
      const comboW = 1 + Math.min(4, ev.combo - 1) * 0.18;
      g.stroke({ width: (w0 + grow * u) * comboW, color: age < flash ? PAL.white : col, alpha: a, join: 'round' });
      if (this.shapes) { // S17: kenar boyunca element şekli (renge bakmadan okunur)
        const shape = sim.cfg.content.ring.elements[elem]?.shape ?? 'circle';
        const every = Math.max(1, Math.floor(ev.n / 8));
        for (let i = 0; i < ev.n; i += every) shapeMark(g, shape, xs[i], ys[i], 9, col, a);
      }
      if (elem === 3) { // boşluk: poligon merkeze doğru küçülür
        const k = 1 - u, cx = ev.cx, cy = ev.cy;
        g.moveTo(cx + (xs[0] - cx) * k, cy + (ys[0] - cy) * k);
        for (let i = 1; i < ev.n; i++) g.lineTo(cx + (xs[i] - cx) * k, cy + (ys[i] - cy) * k);
        g.closePath();
        g.stroke({ width: 3, color: PAL.white, alpha: 0.55 * a, join: 'round' });
      }
    }
    // Yankı (S20): bekleyen yankı soluk kesikli kontur, vurduğunda parlayan kontur
    for (const ec of sim.echoes) {
      const age = (nowT - ec.fired) * STEP;
      const pending = ec.due >= 0;
      if (!pending && age > 0.5) continue;
      if (ec.n < 3) continue;
      g.moveTo(ec.xs[0], ec.ys[0]);
      for (let i = 1; i < ec.n; i++) g.lineTo(ec.xs[i], ec.ys[i]);
      g.closePath();
      if (pending) g.stroke({ width: lw(2), color: ec.color, alpha: 0.35 + 0.2 * Math.sin(nowT * 0.4) });
      else { const a = 1 - age / 0.5; g.fill({ color: ec.color, alpha: 0.2 * a }).stroke({ width: 6 * a + 1, color: PAL.white, alpha: a }); }
    }
    // Yazı: "HALKA ×n"
    const start = Math.max(0, sim.rings - fresh);
    for (let r = start; r < sim.rings; r++) {
      const ev = sim.ringFx[r % RING_FX_SLOTS];
      const t = this.labels[this.labelSeq++ % LABELS];
      const def = sim.cfg.content.ring.elements[ev.elem];
      const lab = def ? `${def.symbol} ${def.label}` : 'HALKA';
      t.text = (ev.caught ? `${lab} ×${ev.caught}` : lab) + (ev.combo > 1 ? `\nZİNCİR ×${ev.combo}` : '');
      t.style.fontSize = ev.caught >= 15 ? 34 : ev.caught >= 5 ? 28 : 22;
      t.style.fill = ev.color;
      t.position.set(ev.cx, ev.cy);
      (t as Text & { born?: number }).born = ev.tick;
      t.visible = true;
    }
    for (const t of this.labels) {
      if (!t.visible) continue;
      const age = (nowT - ((t as Text & { born?: number }).born ?? 0)) * STEP;
      if (age > 1.1) { t.visible = false; continue; }
      t.alpha = Math.min(1, (1.1 - age) * 3);
      t.scale.set((age < 0.12 ? 0.7 + age * 2.5 : 1) * this.textScale);
      t.y -= 0.5;
    }
  }

  private drawTrail(sim: Sim, rx: number, ry: number, now: number) {
    const g = this.trail, tr = sim.trail, xs = tr.x, ys = tr.y, ts = tr.t;
    g.clear();
    const n = tr.end - tr.start;
    if (n <= 0) return;
    const life = tr.prm.life, t0 = sim.time, col = sim.trailColor;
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
        g.stroke({ width, color: col, alpha: a * amul, cap: 'round', join: 'round' });
        i = j >= tr.end ? tr.end : j;
      }
    }
    if (this.shapes) { // S17: iz üzerinde seyrek element işaretleri
      const shape = sim.cfg.content.ring.elements[sim.ringElem]?.shape ?? 'circle';
      for (let i = tr.end - 1; i >= tr.start; i -= 12) {
        const a = Math.max(0.15, 1 - (t0 - ts[i]) / life);
        shapeMark(g, shape, xs[i], ys[i], 7, col, a);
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
        g.stroke({ width: lw(2.5), color: PAL.white, alpha: 0.7, cap: 'round' });
      }
      g.circle(hx, hy, 8 + Math.sin(now * 0.012) * 2.5).stroke({ width: lw(2.5), color: PAL.white, alpha: 0.85 });
    }
  }
}

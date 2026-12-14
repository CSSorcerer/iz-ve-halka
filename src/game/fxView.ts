/**
 * Işıma ve özel efektler (S40). Tam ekran filtre yok (telefon dostu): toplamalı karışımlı geniş çizgiler "ışıma",
 * koyu çekirdek + içe kıvrılan kollar "bükülme" hissi verir. Sanat yönü §3/§7: ışıma yalnız halka/iz (katman 1).
 * - Halka parlaması: kapanan halkanın çevresinde genişleyen sıcak hale, büyük halkada kısa ekran flaşı (≤ 120 ms, ≤ 0,3).
 * - İz ışıması: izin altında geniş, soluk element rengi.
 * - Donma: güçlü yavaşlamış düşmanların üstünde buz kristali; donma çözülürken kristal küçülür.
 * - Boşluk bükülmesi: boşluk halkası ve boşluklu birleşim alanlarında koyu çekirdek, içe dönen spiral kollar, büzülen halkalar.
 * Sim'i yalnız okur. `density` (efekt yoğunluğu) çizim sayısını keser. G1: ışıma saydamlığı `LOOK.glowK` (look.ts) ile
 * tek yerden ölçeklenir; ışıma kapalı kademede iz ışıması ve geniş hale çizilmez (yalnız ince beyaz kenar kalır).
 */
import { Container, Graphics } from 'pixi.js';
import { RING_FX_SLOTS, type Sim } from './sim';
import { STEP } from '../core/loop';
import { PAL } from '../ui/theme';
import { LOOK, lw } from './look';

const GLOW_LIFE = 0.45; // sn
const FLASH_LIFE = 0.12;
const FROST_MAX = 80;
const VOID_ELEM = 'bosluk';

export class FxView {
  /** Düşmanların altında: iz ışıması, halka halesi, bükülme çekirdeği. */
  readonly under = new Container();
  /** Düşmanların üstünde: donma kristalleri. */
  readonly over = new Graphics();
  private readonly dark = new Graphics();
  private readonly glow = new Graphics();
  density = 1;

  constructor() {
    this.glow.blendMode = 'add';
    this.over.blendMode = 'add';
    this.under.addChild(this.dark, this.glow);
  }

  sync(sim: Sim, alpha: number) {
    const g = this.glow, d = this.dark, now = sim.tick + alpha, ct = sim.cfg.content;
    g.clear(); d.clear(); this.over.clear();
    const voidIdx = ct.ring.elements.findIndex((e) => e.id === VOID_ELEM);
    // İz ışıması
    const tr = sim.trail, n = tr.end - tr.start;
    if (n > 2 && LOOK.glow > 0) {
      const col = sim.elemColor(sim.ringElem);
      g.moveTo(tr.x[tr.start], tr.y[tr.start]);
      for (let i = tr.start + 1; i < tr.end; i++) g.lineTo(tr.x[i], tr.y[i]);
      g.stroke({ width: 16, color: col, alpha: 0.1 * LOOK.glowK, cap: 'round', join: 'round' });
    }
    // Halka halesi ve boşluk bükülmesi
    for (let k = 0; k < RING_FX_SLOTS; k++) {
      const ev = sim.ringFx[k], age = (now - ev.tick) * STEP;
      if (age < 0 || ev.n < 3) continue;
      if (age < GLOW_LIFE) {
        const u = age / GLOW_LIFE, a = 1 - u, big = Math.min(1, ev.caught / 12);
        if (LOOK.glow > 0) {
          g.moveTo(ev.xs[0], ev.ys[0]);
          for (let i = 1; i < ev.n; i++) g.lineTo(ev.xs[i], ev.ys[i]);
          g.closePath();
          g.stroke({ width: (14 + 26 * u) * (1 + big * 0.6), color: ev.color, alpha: 0.32 * a * a * LOOK.glowK, join: 'round' });
        }
        g.moveTo(ev.xs[0], ev.ys[0]);
        for (let i = 1; i < ev.n; i++) g.lineTo(ev.xs[i], ev.ys[i]);
        g.closePath();
        g.stroke({ width: 7, color: PAL.white, alpha: 0.35 * a * a * a, join: 'round' });
      }
      if (ev.elem === voidIdx && age < 0.9) this.warp(ev.cx, ev.cy, Math.max(30, ev.r || 60), age / 0.9, ev.color, now);
    }
    // Boşluklu birleşim alanları
    const fus = ct.ring.fusions;
    for (const fd of sim.fusion.fields) {
      if (fd.fi < 0) continue;
      const f = fus[fd.fi];
      if (f.a !== VOID_ELEM && f.b !== VOID_ELEM) continue;
      const life = fd.t / Math.max(0.01, fd.life);
      this.warp(fd.x, fd.y, fd.r, 0.5 - 0.5 * life, sim.fusionColor(fd.fi), now, Math.min(1, life * 4));
    }
    // Donma kristalleri
    const e = sim.p.enemies, c = e.c, lim = Math.round(FROST_MAX * this.density);
    let shown = 0;
    const o = this.over;
    for (let i = 0; i < e.count && shown < lim; i++) {
      if (c.slowT[i] <= 0 || c.slow[i] < 0.5 || c.hp[i] <= 0) continue;
      shown++;
      const x = c.px[i] + (c.x[i] - c.px[i]) * alpha, y = c.py[i] + (c.y[i] - c.py[i]) * alpha;
      const r = c.r[i] * (0.6 + 0.4 * Math.min(1, c.slowT[i] / 0.6)), rot = i * 0.7;
      for (let q = 0; q < 3; q++) {
        const a = rot + (q / 3) * Math.PI;
        o.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r).lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      o.stroke({ width: lw(2), color: PAL.frost, alpha: 0.75 * Math.min(1, c.slowT[i] / 0.3) });
      o.circle(x, y, c.r[i] + 3).stroke({ width: lw(1.5), color: PAL.frostRing, alpha: 0.35 });
    }
  }

  /** Bükülme: koyu çekirdek, içe kıvrılan 3 kol, merkeze büzülen 2 halka. `u` 0→1 ilerleme, `fade` saydamlık. */
  private warp(x: number, y: number, R: number, u: number, color: number, now: number, fade = 1) {
    const a = (1 - u) * fade;
    if (a <= 0.01) return;
    this.dark.circle(x, y, R * (0.35 + 0.15 * (1 - u))).fill({ color: PAL.abyss, alpha: 0.55 * a });
    const g = this.glow, spin = now * 0.06;
    for (let arm = 0; arm < 3; arm++) {
      const base = spin + (arm / 3) * Math.PI * 2;
      g.moveTo(x + Math.cos(base) * R, y + Math.sin(base) * R);
      for (let s = 1; s <= 8; s++) { const t = s / 8, rr = R * (1 - t * 0.85), aa = base + t * 2.4; g.lineTo(x + Math.cos(aa) * rr, y + Math.sin(aa) * rr); }
      g.stroke({ width: lw(2.5), color, alpha: 0.55 * a, cap: 'round' });
    }
    for (let q = 0; q < 2; q++) {
      const k = ((now * 0.02 + q * 0.5) % 1);
      g.circle(x, y, R * (1 - k) + 2).stroke({ width: lw(2), color, alpha: 0.4 * a * k });
    }
  }

  /** Ekran flaşı saydamlığı: son büyük halka (≥ 10 düşman) kapanışından sonraki 120 ms. */
  flash(sim: Sim, alpha: number): number {
    const now = sim.tick + alpha;
    let best = 0;
    for (let k = 0; k < RING_FX_SLOTS; k++) {
      const ev = sim.ringFx[k], age = (now - ev.tick) * STEP;
      if (age < 0 || age > FLASH_LIFE || ev.caught < 10) continue;
      best = Math.max(best, 0.3 * (1 - age / FLASH_LIFE));
    }
    return best;
  }
}

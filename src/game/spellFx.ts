/**
 * Halka kapanışı büyüsü (Y4/S61): her kapanan halkada
 * - zeminde (yatık) parlak **rünlü daire** (iç/dış çember, dönen rün çentikleri) ve keskin **şok dalgası**;
 * - dik katta yükselen **ışık sütunu**;
 * - element parçaları: ateş = halka kenarında yükselen alev dilleri, buz = gökten düşen buz kıymıkları,
 *   şimşek = gökten inen dallanan yıldırımlar, boşluk = içe doğru dönerek yükselen karanlık zerreler (zemin bükülmesi fxView'da).
 * Büyüklük yakalanan düşman sayısıyla ölçeklenir. Rastgelelik yok (olayın tick'inden tohum): titremez.
 * Kademe (`detail`): 0 = yalnız rün dairesi + şok dalgası; 1 = + sütun + yarım parça; 2 = hepsi. Sim'i yalnız okur.
 */
import { Container, Graphics } from 'pixi.js';
import { RING_FX_SLOTS, type Sim } from './sim';
import { STEP } from '../core/loop';
import { PAL } from '../ui/theme';
import { UPRIGHT_SY, standY } from './depth';
import { lw } from './look';

export const SPELL = {
  /** Rün dairesi ve parça ömrü (sn). */
  life: 1.0,
  /** Işık sütunu ömrü ve taban yüksekliği (dünya birimi; büyüklükle artar). */
  column: { life: 0.65, h: 150, hBig: 170 },
  shock: { life: 0.45, grow: 0.7 },
};

/** Büyüklük 0–1: yakalanan düşman sayısından. */
export function spellSize(caught: number): number {
  return Math.min(1, caught / 12);
}

/** Kademe → element parçası sayısı çarpanı. */
export function spellParts(detail: number): number {
  return detail >= 2 ? 1 : detail >= 1 ? 0.5 : 0;
}

/** Deterministik [0,1) (olay + indeks). */
function h(a: number, b: number): number {
  let x = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

const ELEM_IDS = ['ates', 'buz', 'simsek', 'bosluk'];

export class SpellFx {
  /** Zemin katı (dünya kabı içinde, düşmanların altında): rün dairesi, şok dalgası. */
  readonly ground = new Graphics();
  /** Dik kat (düşmanların üstünde): sütun ve element parçaları. */
  readonly upright = new Container();
  private readonly up = new Graphics();
  detail = 2;

  constructor() {
    this.ground.blendMode = 'add';
    this.up.blendMode = 'add';
    this.upright.scale.set(1, UPRIGHT_SY);
    this.upright.addChild(this.up);
  }

  sync(sim: Sim, alpha: number) {
    const g = this.ground, u = this.up, now = sim.tick + alpha, els = sim.cfg.content.ring.elements;
    g.clear(); u.clear();
    const parts = spellParts(this.detail);
    for (let k = 0; k < RING_FX_SLOTS; k++) {
      const ev = sim.ringFx[k], age = (now - ev.tick) * STEP;
      if (age < 0 || age > SPELL.life || ev.n < 3) continue;
      const big = spellSize(ev.caught), R = Math.max(40, ev.r), col = ev.color, t = age / SPELL.life, fade = 1 - t;
      const cx = ev.cx, cy = ev.cy, seed = ev.tick;
      // Rün dairesi: iki çember + dönen çentikler, açılışta büyür
      const open = Math.min(1, age / 0.15), rr = R * (0.85 + 0.15 * open), rot = age * 1.2 + (seed % 7);
      g.circle(cx, cy, rr).stroke({ width: lw(3 + 2 * big), color: col, alpha: 0.8 * fade });
      g.circle(cx, cy, rr * 0.78).stroke({ width: lw(1.5), color: PAL.white, alpha: 0.55 * fade });
      const marks = 12 + Math.round(big * 8);
      for (let q = 0; q < marks; q++) {
        const a = rot + (q / marks) * Math.PI * 2, r0 = rr * 0.8, r1 = rr * 0.96, wob = q % 3 === 0 ? 0.05 : 0;
        g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0).lineTo(cx + Math.cos(a + wob) * r1, cy + Math.sin(a + wob) * r1);
      }
      g.stroke({ width: lw(2), color: col, alpha: 0.7 * fade });
      g.circle(cx, cy, rr * 0.78).fill({ color: col, alpha: 0.1 * fade });
      // Şok dalgası
      if (age < SPELL.shock.life) {
        const s = age / SPELL.shock.life, sr = R * (1 + SPELL.shock.grow * (1 - (1 - s) * (1 - s)) * (1 + big * 0.6));
        g.circle(cx, cy, sr).stroke({ width: lw(6 * (1 - s) + 1.5), color: PAL.white, alpha: 0.7 * (1 - s) });
        g.circle(cx, cy, sr * 0.96).stroke({ width: lw(10 * (1 - s) + 2), color: col, alpha: 0.35 * (1 - s) });
      }
      if (this.detail < 1) continue;
      const by = standY(cy, 0);
      // Işık sütunu
      if (age < SPELL.column.life) {
        const s = age / SPELL.column.life, H = (SPELL.column.h + SPELL.column.hBig * big) * Math.min(1, age / 0.12), w = R * (0.45 + 0.25 * big) * (1 - 0.5 * s);
        for (let q = 0; q < 4; q++) { const k2 = 1 - q * 0.22; u.rect(cx - w * k2 * 0.5, by - H * (1 - q * 0.1), w * k2, H * (1 - q * 0.1)).fill({ color: q === 3 ? PAL.white : col, alpha: (q === 3 ? 0.35 : 0.12) * (1 - s) }); }
        u.ellipse(cx, by, w * 0.8, w * 0.25).fill({ color: PAL.white, alpha: 0.4 * (1 - s) });
      }
      if (parts <= 0) continue;
      const id = ELEM_IDS.includes(els[ev.elem]?.id) ? els[ev.elem].id : '';
      const n = Math.max(3, Math.round((8 + 10 * big) * parts));
      if (id === 'ates') { // halka kenarında yükselen alev dilleri
        for (let q = 0; q < n; q++) {
          const a = (q / n) * Math.PI * 2 + h(seed, q) * 0.4, x = cx + Math.cos(a) * rr * 0.9, y = standY(cy + Math.sin(a) * rr * 0.9, 0);
          const life = 0.25 + 0.6 * h(seed, q + 99), s = Math.min(1, t / life);
          if (s >= 1) continue;
          const hh = (22 + 30 * big) * (0.6 + 0.6 * h(seed, q + 7)) * Math.sin(s * Math.PI), wd = 5 + 3 * big, sway = Math.sin(age * 18 + q) * 3;
          u.poly([x - wd, y, x + sway, y - hh, x + wd, y]).fill({ color: col, alpha: 0.75 * (1 - s) });
          u.poly([x - wd * 0.45, y, x + sway * 0.6, y - hh * 0.6, x + wd * 0.45, y]).fill({ color: PAL.cream, alpha: 0.7 * (1 - s) });
        }
      } else if (id === 'buz') { // gökten düşen buz kıymıkları, yere değince kırılır
        for (let q = 0; q < n; q++) {
          const a = h(seed, q) * Math.PI * 2, d = Math.sqrt(h(seed, q + 3)) * rr * 0.9, gx = cx + Math.cos(a) * d, gy = standY(cy + Math.sin(a) * d, 0);
          const delay = h(seed, q + 11) * 0.35, s = (age - delay) / 0.3;
          if (s < 0) continue;
          if (s < 1) { const y = gy - 160 * (1 - s); u.poly([gx, y - 12, gx + 3.5, y, gx, y + 5, gx - 3.5, y]).fill({ color: col, alpha: 0.9 }).poly([gx, y - 12, gx + 1.5, y, gx, y + 5]).fill({ color: PAL.white, alpha: 0.6 }); }
          else if (s < 2) { const f = 2 - s; for (let m = 0; m < 3; m++) { const b = m * 2.1 + q; u.circle(gx + Math.cos(b) * 8 * (s - 1), gy - 4 * Math.sin((s - 1) * Math.PI), 1.8).fill({ color: PAL.white, alpha: 0.8 * f }); } }
        }
      } else if (id === 'simsek') { // gökten inen dallanan yıldırım
        const bolts = Math.max(1, Math.round((2 + 4 * big) * parts));
        for (let q = 0; q < bolts; q++) {
          const delay = h(seed, q) * 0.25, s = (age - delay) / 0.22;
          if (s < 0 || s > 1) continue;
          const a = h(seed, q + 5) * Math.PI * 2, d = q === 0 ? 0 : rr * 0.7 * h(seed, q + 9), gx = cx + Math.cos(a) * d, gy = standY(cy + Math.sin(a) * d, 0);
          const top = gy - 220, pts: number[] = [gx + (h(seed, q + 2) - 0.5) * 40, top];
          for (let m = 1; m <= 6; m++) pts.push(gx + (m === 6 ? 0 : (h(seed + m, q) - 0.5) * 34), top + (gy - top) * (m / 6));
          const al = (1 - s) * (s < 0.15 ? 1 : 0.8);
          u.moveTo(pts[0], pts[1]);
          for (let m = 2; m < pts.length; m += 2) u.lineTo(pts[m], pts[m + 1]);
          u.stroke({ width: 5, color: col, alpha: 0.45 * al }).moveTo(pts[0], pts[1]);
          for (let m = 2; m < pts.length; m += 2) u.lineTo(pts[m], pts[m + 1]);
          u.stroke({ width: 2, color: PAL.white, alpha: 0.95 * al });
          const bi = 4 + (q % 2) * 2, bx = pts[bi], byy = pts[bi + 1]; // dal
          u.moveTo(bx, byy).lineTo(bx + (h(seed, q + 13) - 0.5) * 60, byy + 30).stroke({ width: 1.5, color: PAL.white, alpha: 0.7 * al });
          u.ellipse(gx, gy, 18, 6).fill({ color: PAL.white, alpha: 0.5 * al });
        }
      } else if (id === 'bosluk') { // içe dönerek yükselen karanlık zerreler + parlak kenar
        for (let q = 0; q < n; q++) {
          const a0 = (q / n) * Math.PI * 2, sp = age * (3 + 2 * h(seed, q)), d = rr * (1 - t) * (0.7 + 0.3 * h(seed, q + 1));
          const x = cx + Math.cos(a0 + sp) * d, y = standY(cy + Math.sin(a0 + sp) * d, 40 * t * (0.5 + h(seed, q + 2)));
          u.circle(x, y, 3 + 2 * big).fill({ color: PAL.abyss, alpha: 0.8 * fade }).circle(x, y, 3 + 2 * big).stroke({ width: 1.2, color: col, alpha: 0.9 * fade });
        }
      }
    }
  }
}

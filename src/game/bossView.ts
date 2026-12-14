/**
 * Boss çizimi: saldırı bölgeleri (uyarı), boss çevresindeki mühür halkası, can çubuğu ve duyuru yazısı.
 * Sim'i yalnızca okurlar. Bölgeler "tehlike" dilindedir: parlak, konturlu, kırmızı; oyuncu efektleri yarı saydam kalır.
 */
import { Container, Graphics, Text } from 'pixi.js';
import { ZONE_AFTER, ZONE_ERASE, ZONE_MIRROR, ZONE_NOVA, ZONE_SLAM, ZONE_SLOTS, ZONE_SUMMON, type BossZone } from './boss';
import type { Sim } from './sim';
import { PAL } from '../ui/theme';
import { lw } from './look';

function mixColor(a: number, b: number, t: number): number {
  const ch = (sh: number) => Math.round(((a >> sh) & 255) + (((b >> sh) & 255) - ((a >> sh) & 255)) * t) & 255;
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

const ALERT_LIFE = 150; // tick (2,5 sn)
const DANGER = PAL.bossZone;
const ERASE = PAL.bossErase, MIRROR = PAL.bossMirror;

export class BossView {
  /** Dünya katmanı: bölgeler düşmanların altında, mühür boss'un üstünde. */
  readonly under = new Container();
  readonly over = new Container();
  /** Ekran katmanı: can çubuğu + duyuru. */
  readonly hud = new Container();
  private readonly zones = new Graphics();
  private readonly seal = new Graphics();
  private readonly bar = new Graphics();
  private readonly name: Text;
  private readonly banner: Text;
  private seenAlert = 0;
  private shownName = '';
  private w = 0;
  private h = 0;
  private top = 0;

  constructor() {
    this.under.addChild(this.zones);
    this.over.addChild(this.seal);
    const st = { fontFamily: 'system-ui, sans-serif', fontWeight: '800', fill: PAL.white, stroke: { color: PAL.outline, width: 5 } } as const;
    this.name = new Text({ text: '', style: { ...st, fontSize: 14 } });
    this.name.anchor.set(0.5, 1);
    this.banner = new Text({ text: '', style: { ...st, fontSize: 30, align: 'center', stroke: { color: PAL.outline, width: 7 } } });
    this.banner.anchor.set(0.5);
    this.banner.visible = false;
    this.hud.addChild(this.bar, this.name, this.banner);
  }

  /** Ayna bölgesi: kopyalanan halka poligonu; uyarıda dolgu koyulaşır, vuruşta flaş. */
  private mirror(g: Graphics, z: BossZone, now: number, p: number) {
    const pts: number[] = [];
    for (let k = 0; k < z.pn; k++) pts.push(z.px[k], z.py[k]);
    if (!z.fired || now < z.t1) {
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.45);
      g.poly(pts, true).fill({ color: MIRROR, alpha: 0.08 + 0.25 * p }).stroke({ width: 4, color: MIRROR, alpha: 0.7 + 0.3 * pulse });
      // İçe doğru küçülen kopya: vuruşa kalan süre
      const sp: number[] = [];
      for (let k = 0; k < z.pn; k++) sp.push(z.x + (z.px[k] - z.x) * p, z.y + (z.py[k] - z.y) * p);
      if (p > 0.05) g.poly(sp, true).stroke({ width: lw(2), color: PAL.white, alpha: 0.5 });
    } else {
      const t = 1 - Math.min(1, (now - z.t1) / ZONE_AFTER);
      g.poly(pts, true).fill({ color: z.hit ? PAL.bossHit : PAL.white, alpha: 0.5 * t }).stroke({ width: 6 * t + 1, color: MIRROR, alpha: t });
    }
  }

  /** Ekran yerleşimi: can çubuğunun üst kenarı (güvenli alan dahil) ve ekran boyutu. */
  layout(w: number, h: number, top: number) { this.w = w; this.h = h; this.top = top; }

  /** Yeni vuruş (oyuncu bölgeye girdi) olup olmadığını main'e bildirmez; sim.hitTick okunur. */
  sync(sim: Sim, alpha: number) {
    const bd = sim.boss, g = this.zones, now = sim.tick + alpha;
    g.clear();
    for (let k = 0; k < ZONE_SLOTS; k++) {
      const z = bd.zones[k];
      if (!z.kind) continue;
      const total = Math.max(1, z.t1 - z.t0), p = Math.min(1, (now - z.t0) / total);
      if (z.kind === ZONE_MIRROR) { this.mirror(g, z, now, p); continue; }
      if (!z.fired || now < z.t1) {
        // Uyarı: dolgu giderek koyulaşır, içte büyüyen halka vuruşa kalan süreyi gösterir, dış kontur sabit
        const tint = z.kind === ZONE_SUMMON ? PAL.hpHigh : z.kind === ZONE_ERASE ? ERASE : DANGER;
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.45);
        g.circle(z.x, z.y, z.r).fill({ color: tint, alpha: 0.08 + 0.22 * p });
        g.circle(z.x, z.y, z.r * Math.max(0.05, p)).fill({ color: tint, alpha: 0.12 + 0.18 * p });
        g.circle(z.x, z.y, z.r).stroke({ width: 4, color: tint, alpha: 0.7 + 0.3 * pulse });
        if (z.kind === ZONE_SLAM) g.circle(z.x, z.y, 6).fill({ color: PAL.white, alpha: 0.9 });
        if (z.kind === ZONE_ERASE) { // silgi: çapraz çizgi (izin silineceğini anlatır)
          const d = z.r * 0.4;
          g.moveTo(z.x - d, z.y - d).lineTo(z.x + d, z.y + d).moveTo(z.x + d, z.y - d).lineTo(z.x - d, z.y + d).stroke({ width: 5, color: PAL.white, alpha: 0.6 });
        }
      } else {
        // Vuruş: kısa beyaz flaş, vurduysa kırmızı
        const t = 1 - Math.min(1, (now - z.t1) / ZONE_AFTER);
        g.circle(z.x, z.y, z.r * (1 + 0.08 * (1 - t))).fill({ color: z.hit ? PAL.bossHit : PAL.white, alpha: 0.5 * t })
          .stroke({ width: 6 * t + 1, color: z.kind === ZONE_NOVA ? PAL.bossNova : PAL.white, alpha: t });
      }
    }
    // Sonsuz Yılan gövdesi: kuyruğa doğru küçülen halkalar; sersemken soluk (zararsız)
    const bdef = bd.def;
    if (bd.bodyN > 0 && bdef?.body) {
      const stun = bd.stunT > 0, r0 = bdef.body.r;
      for (let m = bd.bodyN - 1; m >= 0; m--) {
        const f = 1 - (m / bd.bodyN) * 0.45, r = r0 * f, x = bd.bodyX[m], y = bd.bodyY[m];
        g.circle(x, y, r).fill({ color: stun ? PAL.bossStunFill : PAL.bossFill, alpha: stun ? 0.5 : 0.92 })
          .stroke({ width: 3, color: stun ? PAL.bossStun : bdef.color, alpha: stun ? 0.5 : 0.95 });
        // pul oku: bir önceki parçaya (başa) doğru
        const px = m > 0 ? bd.bodyX[m - 1] : x, py = m > 0 ? bd.bodyY[m - 1] : y, a = Math.atan2(py - y, px - x);
        if (m % 2 === 0 && m > 0) {
          const ca = Math.cos(a), sa = Math.sin(a), q = r * 0.55;
          g.moveTo(x - ca * q * 0.4 - sa * q, y - sa * q * 0.4 + ca * q).lineTo(x + ca * q * 0.6, y + sa * q * 0.6).lineTo(x - ca * q * 0.4 + sa * q, y - sa * q * 0.4 - ca * q)
            .stroke({ width: lw(2), color: stun ? PAL.bossStun : bdef.color, alpha: stun ? 0.4 : 0.8, cap: 'round', join: 'round' });
        }
      }
    }
    // Silgi halesi: boss'un çevresinde izin silindiği alan
    const er = bd.eraseR;
    if (er > 0 && bd.index >= 0) {
      const c = sim.p.enemies.c, j = bd.index;
      const x = c.px[j] + (c.x[j] - c.px[j]) * alpha, y = c.py[j] + (c.y[j] - c.py[j]) * alpha;
      g.circle(x, y, er).fill({ color: ERASE, alpha: 0.07 }).stroke({ width: lw(2), color: ERASE, alpha: 0.35 + 0.15 * Math.sin(now * 0.2) });
    }
        // Mühür: boss'un çevresinde dönen kesikli halka. Halka dışı hasar azalırken soluk, dokunulmazken dolu.
    const s = this.seal;
    s.clear();
    const i = bd.index, def = bd.def;
    if (i >= 0 && def) {
      const c = sim.p.enemies.c;
      const x = c.px[i] + (c.x[i] - c.px[i]) * alpha, y = c.py[i] + (c.y[i] - c.py[i]) * alpha, r = c.r[i] + 10;
      // Evreler (S38): her evrede mühür parçası artar, dönüş hızlanır, renk ısınır
      const ph = bd.phase, spin = now * 0.02 * (1 + ph * 0.6), segs = 10 + ph * 3, shield = bd.shield > 0;
      const col = ph > 0 ? mixColor(def.color, PAL.heat, Math.min(0.5, ph * 0.22)) : def.color;
      for (let q = 0; q < segs; q++) {
        const a0 = spin + (q / segs) * Math.PI * 2, a1 = a0 + (Math.PI * 2) / segs * 0.55;
        s.arc(x, y, r, a0, a1).stroke({ width: shield ? 6 : 4, color: shield ? PAL.white : col, alpha: shield ? 0.95 : 0.65 });
      }
      if (ph > 0) s.circle(x, y, r + 7).stroke({ width: lw(1.5), color: col, alpha: 0.25 + 0.15 * Math.sin(now * 0.15) });
      if (bd.casting) s.circle(x, y, c.r[i] + 22 + 4 * Math.sin(now * 0.5)).stroke({ width: 3, color: DANGER, alpha: 0.8 });
      if (bd.stunT > 0) { // sersem: başın üstünde dönen yıldızlar
        for (let q = 0; q < 4; q++) {
          const a = now * 0.08 + (q / 4) * Math.PI * 2, sx = x + Math.cos(a) * (c.r[i] + 6), sy = y - c.r[i] - 10 + Math.sin(a) * 6;
          s.star(sx, sy, 5, 7, 3).fill({ color: PAL.cream, alpha: 0.95 });
        }
      }
    }
    // Can çubuğu
    const b = this.bar;
    b.clear();
    if (def && i >= 0) {
      const bw = Math.min(this.w * 0.82, 440), x0 = (this.w - bw) / 2, y0 = this.top + 24, hh = 12;
      const f = bd.hpFrac;
      b.roundRect(x0 - 2, y0 - 2, bw + 4, hh + 4, 7).fill({ color: PAL.outline, alpha: 0.85 }).stroke({ width: 1.5, color: PAL.hudEdge, alpha: 0.9 }); // Y5: bronz çerçeve
      b.roundRect(x0, y0, bw * f, hh, 5).fill({ color: bd.shield > 0 ? PAL.white : def.color });
      // Evre işaretleri
      for (let q = 1; q < def.phases.length; q++) b.rect(x0 + bw * def.phases[q].hpBelow - 1, y0 - 3, 2, hh + 6).fill({ color: PAL.white, alpha: 0.8 });
      if (this.shownName !== def.name) { this.shownName = def.name; this.name.text = def.name; }
      this.name.visible = true;
      this.name.position.set(this.w / 2, y0 - 4);
    } else this.name.visible = false;
    // Duyuru
    if (bd.alertSeq !== this.seenAlert) { this.seenAlert = bd.alertSeq; this.banner.text = bd.alertText; }
    const age = sim.tick - bd.alertTick;
    if (age >= 0 && age < ALERT_LIFE) {
      const t = age / ALERT_LIFE, a = t < 0.1 ? t / 0.1 : t > 0.7 ? (1 - t) / 0.3 : 1;
      this.banner.visible = true;
      this.banner.alpha = a;
      this.banner.scale.set(1 + 0.25 * Math.max(0, 1 - t * 6));
      this.banner.style.fill = bd.alertText === 'YENİLDİ' ? PAL.bossDownText : bd.alertText === 'BOSS YAKLAŞIYOR' ? PAL.gold : PAL.bossWarnText;
      this.banner.position.set(this.w / 2, this.h * 0.3);
    } else this.banner.visible = false;
  }
}

/**
 * Karakterlere özgü halka mekanikleri (S26).
 *  - Mühürcü: kapanan halkalar kalıcı **mühür tuzağı** olur (en çok `max`); içindeki düşmanlar `every` sn'de bir hasar alır
 *    ve yavaşlar. Yeni halka en eski mührün yerine geçer.
 *  - Çift Gölge: oyuncunun, dikey bir eksene göre aynası olan bir **gölge** yürür ve kendi izini bırakır. Oyuncu ile gölge
 *    ayrılıp yeniden buluşunca iki iz birleşip halka olur (oyuncu yolu + gölge yolu ters sırada).
 * Deterministik; Pixi yok. Görünüm `charView.ts`.
 */
import type { Sim } from './sim';
import { TRAIL_CAP, CloseKind, polyArea, pointInPoly } from './trail';
import { DAMAGE_TYPES, type StatusDef } from '../content';

const SEAL_PTS = TRAIL_CAP + 2;
/** Gölge yolu en çok bu kadar nokta tutar (her iki yol; toplam poligon ≤ TRAIL_CAP). */
const PATH_CAP = TRAIL_CAP >> 1;
const ST_FREEZE = 1;

export interface Seal { n: number; xs: Float32Array; ys: Float32Array; cx: number; cy: number; r: number; elem: number; color: number; born: number; dmg: number }

export class CharMech {
  readonly seals: Seal[] = [];
  /** Mühür vuruş sayısı (test/istatistik). */
  sealHits = 0;
  private sealT = 0;
  private readonly slowDef: StatusDef = { kind: 'freeze', chance: 1, dur: 0.6, power: 0 };
  private readonly buf: Int32Array;
  // ---- Çift Gölge ----
  readonly shadowOn: boolean;
  /** Ayna ekseninin x'i; gölge = (2·ax − x, y). */
  ax = 0;
  shadowX = 0; shadowY = 0;
  /** Ayrık yollar (oyuncu ve gölge), son buluşmadan beri; zaman damgalı. */
  readonly pX = new Float32Array(PATH_CAP); readonly pY = new Float32Array(PATH_CAP);
  readonly sX = new Float32Array(PATH_CAP); readonly sY = new Float32Array(PATH_CAP);
  private readonly pT = new Float32Array(PATH_CAP);
  pathN = 0;
  /** Yol başı (süresi dolan noktalar atılır). */
  pathS = 0;
  apart = false;
  /** Bu ayrılıkta `split` eşiği aşıldı mı (S48). */
  far = false;
  /** Son gölge halkasının zamanı (sn). */
  lastClose = -1e9;
  /** Gölge buluşmasıyla kapanan halka sayısı. */
  shadowRings = 0;

  constructor(private readonly sim: Sim) {
    const ch = sim.char;
    this.buf = new Int32Array(512);
    this.shadowOn = !!ch.shadow;
    for (let k = 0; k < (ch.seals?.max ?? 0); k++) this.seals.push({ n: 0, xs: new Float32Array(SEAL_PTS), ys: new Float32Array(SEAL_PTS), cx: 0, cy: 0, r: 0, elem: 0, color: 0, born: -1e9, dmg: 0 });
    if (ch.seals) this.slowDef.power = ch.seals.slow;
  }

  reset(x: number) { this.lastClose = -1e9; this.ax = x; this.pathN = this.pathS = 0; this.apart = false; }

  /** Halka kapandı (Sim.resolveRing): Mühürcü için en eski mührün yerine yazar. */
  onRing(xs: Float32Array, ys: Float32Array, n: number, cx: number, cy: number, r: number, elem: number, color: number, baseDmg: number) {
    if (!this.seals.length) return;
    let s = this.seals[0];
    for (const q of this.seals) if (q.born < s.born) s = q;
    s.n = n; s.xs.set(xs.subarray(0, n)); s.ys.set(ys.subarray(0, n));
    s.cx = cx; s.cy = cy; s.r = r; s.elem = elem; s.color = color; s.born = this.sim.tick; s.dmg = baseDmg;
  }

  update(dt: number) {
    const sim = this.sim, sd = sim.char.seals;
    if (sd && this.seals.length) {
      this.sealT -= dt;
      if (this.sealT <= 0) { this.sealT = sd.every; this.pulseSeals(sd.dmgMult); }
    }
    if (this.shadowOn) this.updateShadow(dt);
  }

  private pulseSeals(mult: number) {
    const sim = this.sim, c = sim.p.enemies.c, buf = this.buf, ct = sim.cfg.content.ring;
    for (const s of this.seals) {
      if (s.n < 3) continue;
      const m = sim.grid.query(s.cx, s.cy, s.r * 1.6 + 30, buf);
      const dmg = sim.ringBase() * mult, type = ct.elements[s.elem]?.dmgType;
      for (let k = 0; k < m; k++) {
        const j = buf[k];
        if (c.hp[j] <= 0 || !pointInPoly(c.x[j], c.y[j], s.xs, s.ys, s.n)) continue;
        sim.hurt(j, dmg, Math.max(0, DAMAGE_TYPES.indexOf(type ?? 'physical')), sim.ringSrc, 0, 1, false);
        if (c.hp[j] > 0) sim.applyStatusDef(j, this.slowDef, ST_FREEZE, sim.ringSrc, s.cx, s.cy);
        this.sealHits++;
        if ((k + sim.tick) % 3 === 0) sim.burst(c.x[j], c.y[j], 1, s.color, 80, 0.3);
      }
    }
  }

  private updateShadow(dt: number) {
    const sim = this.sim, pl = sim.player, sh = sim.char.shadow!, prm = sim.trail.prm;
    this.ax += (pl.x - this.ax) * (1 - Math.exp(-sh.drift * dt));
    this.shadowX = 2 * this.ax - pl.x; this.shadowY = pl.y;
    const gap = Math.abs(pl.x - this.shadowX), now = sim.time;
    // süresi dolan noktaları at
    while (this.pathS < this.pathN && now - this.pT[this.pathS] > prm.life) this.pathS++;
    if (!this.apart) {
      if (gap > sh.meetR * 1.6) { this.apart = true; this.far = false; this.pathN = this.pathS = 0; this.push(pl.x, pl.y, now); }
      return;
    }
    if (gap > (sh.split ?? sh.meetR * 1.6)) this.far = true;
    const lx = this.pX[this.pathN - 1], ly = this.pY[this.pathN - 1];
    if (this.pathN === 0 || Math.hypot(pl.x - lx, pl.y - ly) >= prm.pointStep) this.push(pl.x, pl.y, now);
    if (gap < sh.meetR) { // buluşma: iki iz birleşir (yeterince ayrıldıysa)
      this.apart = false;
      if (this.far && now - this.lastClose >= (sh.cd ?? 0)) this.close();
    }
  }

  private push(x: number, y: number, t: number) {
    if (this.pathN >= PATH_CAP) { // dolu: başı kaydır
      const s = Math.max(1, this.pathS);
      this.pX.copyWithin(0, s); this.pY.copyWithin(0, s); this.sX.copyWithin(0, s); this.sY.copyWithin(0, s); this.pT.copyWithin(0, s);
      this.pathN -= s; this.pathS = 0;
    }
    const i = this.pathN++;
    this.pX[i] = x; this.pY[i] = y; this.sX[i] = 2 * this.ax - x; this.sY[i] = y; this.pT[i] = t;
  }

  private close() {
    const sim = this.sim, tr = sim.trail, a = this.pathS, b = this.pathN, m = b - a;
    if (m < tr.prm.minLoopPoints || sim.ringBusy()) return;
    const xs = tr.polyX, ys = tr.polyY;
    let n = 0;
    for (let k = a; k < b; k++) { xs[n] = this.pX[k]; ys[n++] = this.pY[k]; }
    xs[n] = this.shadowX; ys[n++] = this.shadowY;
    for (let k = b - 1; k >= a; k--) { xs[n] = this.sX[k]; ys[n++] = this.sY[k]; }
    const area = Math.abs(polyArea(xs, ys, n));
    if (area < tr.prm.minArea) return;
    tr.polyN = n; tr.polyArea = area; tr.closeKind = CloseKind.Cross;
    this.shadowRings++;
    this.lastClose = sim.time;
    this.pathN = this.pathS = 0;
    sim.queueRing();
  }
}

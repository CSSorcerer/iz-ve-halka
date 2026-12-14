/**
 * Dalga yöneticisi: zamana göre hedef düşman sayısı ve karışımı, formasyonlar, tavan, elite birleşme.
 * Sim'in `rng` akışını kullanır (deterministik). Ayarlar `content/waves.ts`.
 */
import type { Sim } from './sim';
import type { FormationDef } from '../content';

const FORM_DIST = 760; // formasyonların oyuncuya uzaklığı (görüş dışı)

export class WaveDirector {
  /** Dalga saati (sn). Debug "ileri sar" bunu artırır. */
  t = 0;
  /** Çağrılan formasyon sayısı ve oluşan elite sayısı (istatistik). */
  formations = 0;
  elites = 0;
  private acc = 0;
  private mergeT = 0;
  private nextForm: number[] | null = null;
  private readonly fKind: Int32Array;
  private readonly mixes: Float64Array[];
  private readonly mixBuf: Float64Array;
  private readonly buf = new Int32Array(48);

  constructor(private readonly sim: Sim) {
    const ct = sim.cfg.content, ids = ct.enemies.map((e) => e.id);
    this.fKind = Int32Array.from(ct.waves.formations, (f) => ids.indexOf(f.enemy));
    this.mixes = ct.waves.phases.map((ph) => {
      const w = new Float64Array(ids.length);
      let sum = 0;
      ids.forEach((id, k) => { w[k] = ph.mix[id] ?? 0; sum += w[k]; });
      if (sum > 0) for (let k = 0; k < w.length; k++) w[k] /= sum;
      return w;
    });
    this.mixBuf = new Float64Array(ids.length);
  }

  get cap() { return Math.min(this.sim.cfg.content.waves.cap, this.sim.p.enemies.cap); }

  /** Şu anki evre sırası. */
  get phase(): number {
    const ph = this.sim.cfg.content.waves.phases;
    let k = 0;
    while (k + 1 < ph.length && this.t >= ph[k + 1].from) k++;
    return k;
  }

  /** Şu anki hedef canlı düşman sayısı (evreler arası doğrusal). */
  targetNow(): number {
    const ph = this.sim.cfg.content.waves.phases, k = this.phase;
    if (k + 1 >= ph.length) return ph[k].target;
    const f = (this.t - ph[k].from) / (ph[k + 1].from - ph[k].from);
    return ph[k].target + (ph[k + 1].target - ph[k].target) * f;
  }

  /** Düşman canı çarpanı (zamanla artar). */
  hpMult(): number { return 1 + this.sim.cfg.content.waves.hpPerMin * (this.t / 60); }

  /** Hedef evre karışımı (evreler arası doğrusal), `mixBuf` içinde. */
  private mixNow(): Float64Array {
    const ph = this.sim.cfg.content.waves.phases, k = this.phase, a = this.mixes[k], out = this.mixBuf;
    if (k + 1 >= ph.length) { out.set(a); return out; }
    const f = (this.t - ph[k].from) / (ph[k + 1].from - ph[k].from), b = this.mixes[k + 1];
    for (let q = 0; q < out.length; q++) out[q] = a[q] + (b[q] - a[q]) * f;
    return out;
  }

  /** Her tick, düşman ızgarası kurulmadan önce: tek tek ve formasyonla düşman çağırır. */
  update(dt: number) {
    const sim = this.sim, w = sim.cfg.content.waves, e = sim.p.enemies, rng = sim.rng;
    this.t += dt;
    const cap = this.cap, hm = this.hpMult();
    // Formasyonlar
    if (!this.nextForm) this.nextForm = w.formations.map((f) => f.from + rng.range(0, 8));
    for (let k = 0; k < w.formations.length; k++) {
      if (this.t < this.nextForm[k]) continue;
      if (sim.boss.active >= 0) { this.nextForm[k] = this.t + 4; continue; } // boss savaşında formasyon yok
      const f = w.formations[k];
      if (e.count + f.count <= cap) {
        this.spawnFormation(f, this.fKind[k], hm);
        this.formations++;
        this.nextForm[k] = this.t + f.every * rng.range(0.8, 1.2);
      } else this.nextForm[k] = this.t + 3; // tavan dolu: biraz sonra yeniden dene
    }
    // Tek tek çağrı (hedefe kadar, saniyede en çok spawnPerSec)
    this.acc = Math.min(this.acc + w.spawnPerSec * dt, 4);
    const goal = Math.min(Math.round(this.targetNow() * sim.boss.crowd()), cap);
    if (e.count < goal) {
      const mix = this.mixNow();
      while (this.acc >= 1 && e.count < goal) {
        this.acc -= 1;
        sim.ringPos(sim.tmp);
        if (!sim.spawnEnemy(rng.weighted(mix), sim.tmp.x, sim.tmp.y, hm)) break;
      }
    }
  }

  private spawnFormation(f: FormationDef, kind: number, hm: number) {
    const sim = this.sim, rng = sim.rng, pl = sim.player, n = f.count;
    const r = sim.cfg.content.enemies[kind].radius, gap = 2 * r + 5;
    const at = (x: number, y: number) => sim.spawnEnemy(kind, x, y, hm);
    switch (f.kind) {
      case 'cluster': {
        sim.ringPos(sim.tmp);
        const cx = sim.tmp.x, cy = sim.tmp.y, spread = gap * Math.sqrt(n) * 0.6;
        for (let k = 0; k < n; k++) { const a = rng.angle(), d = rng.range(0, spread); at(cx + Math.cos(a) * d, cy + Math.sin(a) * d); }
        break;
      }
      case 'ring': {
        const a0 = rng.angle();
        for (let k = 0; k < n; k++) { const a = a0 + (k / n) * Math.PI * 2, d = FORM_DIST + rng.range(-10, 10); at(pl.x + Math.cos(a) * d, pl.y + Math.sin(a) * d); }
        break;
      }
      case 'wall':
        this.wall(rng.angle(), n, gap, kind, hm);
        break;
      case 'pincer': {
        const a = rng.angle(), h = Math.ceil(n / 2);
        this.wall(a, h, gap, kind, hm);
        this.wall(a + Math.PI, n - h, gap, kind, hm);
        break;
      }
    }
  }

  /** Oyuncuya dik, `a` yönünde FORM_DIST uzakta düz sıra. */
  private wall(a: number, n: number, gap: number, kind: number, hm: number) {
    const pl = this.sim.player, cx = pl.x + Math.cos(a) * FORM_DIST, cy = pl.y + Math.sin(a) * FORM_DIST;
    const tx = -Math.sin(a), ty = Math.cos(a);
    for (let k = 0; k < n; k++) { const o = (k - (n - 1) / 2) * gap; this.sim.spawnEnemy(kind, cx + tx * o, cy + ty * o, hm); }
  }

  /**
   * Elite birleşme (ızgara kurulduktan sonra çağrılır): tavana yaklaşınca, oyuncudan uzakta yan yana duran aynı türden
   * `count` düşman tek elite olur (can toplamının `hpKeep` oranı, daha büyük/yavaş, tecrübe toplanır). Sayı azalır, güç korunur.
   */
  merge(dt: number) {
    const sim = this.sim, m = sim.cfg.content.waves.merge, e = sim.p.enemies, c = e.c;
    if (e.count < m.at * this.cap) { this.mergeT = 0; return; }
    this.mergeT -= dt;
    if (this.mergeT > 0) return;
    this.mergeT = m.every;
    const pl = sim.player, buf = this.buf, minD2 = m.minDist * m.minDist;
    let made = 0;
    for (let i = 0; i < e.count && made < m.perPass; i++) {
      if (c.hp[i] <= 0 || c.elite[i] || c.boss[i]) continue;
      const dx = c.x[i] - pl.x, dy = c.y[i] - pl.y;
      if (dx * dx + dy * dy < minD2) continue;
      const q = sim.grid.query(c.x[i], c.y[i], m.radius, buf), kind = c.kind[i];
      let got = 1, hp = c.hp[i], xp = c.xp[i];
      for (let k = 0; k < q && got < m.count; k++) {
        const j = buf[k];
        if (j === i || c.hp[j] <= 0 || c.elite[j] || c.boss[j] || c.kind[j] !== kind) continue;
        got++; hp += c.hp[j]; xp += c.xp[j];
      }
      if (got < m.count) continue;
      // İkinci geçiş: aynı süzgeçle seçilenleri sessizce sil
      let taken = 1;
      for (let k = 0; k < q && taken < m.count; k++) {
        const j = buf[k];
        if (j === i || c.hp[j] <= 0 || c.elite[j] || c.boss[j] || c.kind[j] !== kind) continue;
        c.hp[j] = 0; e.kill(j); taken++;
        sim.burst(c.x[j], c.y[j], 2, 0xfff3b0, 120, 0.3);
      }
      c.hp[i] = c.hpMax[i] = hp * m.hpKeep; c.xp[i] = xp; c.elite[i] = 1;
      c.r[i] = Math.min(m.maxRadius, c.r[i] * m.radiusMult);
      c.speed[i] *= m.speedMult;
      c.hit[i] = 0.25;
      sim.burst(c.x[i], c.y[i], 8, 0xfff3b0, 180, 0.5);
      made++; this.elites++;
    }
  }
}

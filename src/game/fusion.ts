/**
 * Element birleşimleri (S18). İki farklı elementli halka `overlapWindow` içinde üst üste kapanınca
 * (merkez uzaklığı < (r1 + r2) × `overlapFactor`) ya da Çift Element yükseltmesi tetikleyince birleşim oluşur.
 * Anlık türler (buhar, kristal, mutlak sıfır) hemen işler; alan türleri (plazma, kara güneş, fırtına gözü) süre boyunca
 * `fieldTick` aralıkla vurur. Kristal: işaretli düşman ölünce çevresine parça saçar (tick başına sınırlı, zincirlenebilir).
 * Hasar kaynağı halka sayılır (boss halka çarpanı işler); `dmg` birleşim payını ayrıca tutar (run sonu ekranı).
 * Sim'i yalnız sim'in kendi adımı içinde değiştirir; tüm zarlar `sim.rng` (deterministik).
 */
import type { Sim, RingEvent } from './sim';
import type { FusionDef } from '../content/types';
import { DAMAGE_TYPES, STATUS_KINDS } from '../content/types';
import { CAP } from './components';

export const FIELD_CAP = 8;
export const FUSION_FX_SLOTS = 8;
const SHARD_Q = 64;

export interface FusionField {
  /** -1 = boş yuva; yoksa birleşim sırası. */
  fi: number;
  x: number; y: number; r: number;
  /** Kalan ve toplam süre (sn). */
  t: number; life: number;
  /** Saniye başına toplam hasar. */
  dps: number;
  acc: number;
  strikeAcc: number;
  born: number;
}

/** Görünüm için birleşim kaydı (flaş + yazı). */
export interface FusionEvent { tick: number; fi: number; x: number; y: number; r: number; caught: number; dual: boolean }

export class FusionSystem {
  readonly defs: readonly FusionDef[];
  readonly fields: FusionField[] = [];
  readonly events: FusionEvent[] = [];
  /** Toplam birleşim, türe göre sayı, toplam birleşim hasarı. */
  count = 0;
  readonly byFusion: Int32Array;
  dmg = 0;
  /** Son yıldırım çarpmaları (görünüm): halka tampon. */
  strikeCount = 0;
  private readonly pair: Int8Array;
  private readonly ne: number;
  private readonly fType: Uint8Array;
  private readonly fStat: Int8Array[];
  private readonly buf = new Int32Array(CAP.enemies);
  private readonly qx = new Float32Array(SHARD_Q);
  private readonly qy = new Float32Array(SHARD_Q);
  private readonly qd = new Float32Array(SHARD_Q);
  private qn = 0;

  constructor(private readonly sim: Sim) {
    const r = sim.cfg.content.ring;
    this.defs = r.fusions;
    this.ne = r.elements.length;
    this.pair = new Int8Array(this.ne * this.ne).fill(-1);
    r.fusions.forEach((f, fi) => {
      const a = r.elements.findIndex((e) => e.id === f.a), b = r.elements.findIndex((e) => e.id === f.b);
      if (a >= 0 && b >= 0) { this.pair[a * this.ne + b] = fi; this.pair[b * this.ne + a] = fi; }
    });
    this.byFusion = new Int32Array(r.fusions.length);
    this.fType = Uint8Array.from(r.fusions, (f) => DAMAGE_TYPES.indexOf(f.dmgType));
    this.fStat = r.fusions.map((f) => Int8Array.from(f.statuses, (s) => STATUS_KINDS.indexOf(s.kind)));
    for (let k = 0; k < FIELD_CAP; k++) this.fields.push({ fi: -1, x: 0, y: 0, r: 0, t: 0, life: 0, dps: 0, acc: 0, strikeAcc: 0, born: 0 });
    for (let k = 0; k < FUSION_FX_SLOTS; k++) this.events.push({ tick: -1e9, fi: 0, x: 0, y: 0, r: 0, caught: 0, dual: false });
  }

  /** İki element sırasının birleşimi (-1 yok). */
  pairOf(a: number, b: number): number { return a >= 0 && b >= 0 && a < this.ne && b < this.ne ? this.pair[a * this.ne + b] : -1; }

  /** Halka kapandıktan sonra çağrılır (hasar uygulanmış, `ev` dolu). */
  onRing(ev: RingEvent, slots: readonly RingEvent[]) {
    const sim = this.sim, rules = sim.cfg.content.ring.fusion;
    const minTick = ev.tick - rules.overlapWindow * 60;
    let best: RingEvent | null = null, bestFi = -1;
    for (const p of slots) {
      if (p === ev || p.fused || p.n < 3 || p.tick < minTick || p.tick > ev.tick || p.elem === ev.elem) continue;
      const fi = this.pairOf(p.elem, ev.elem);
      if (fi < 0) continue;
      if (Math.hypot(p.cx - ev.cx, p.cy - ev.cy) >= (p.r + ev.r) * rules.overlapFactor) continue;
      if (!best || p.tick > best.tick) { best = p; bestFi = fi; }
    }
    if (best) {
      best.fused = ev.fused = true;
      this.trigger(bestFi, (best.cx + ev.cx) / 2, (best.cy + ev.cy) / 2, Math.max(best.r, ev.r), ev.dmg, false);
      return;
    }
    const dual = sim.mods.dual;
    if (dual > 0 && sim.rng.chance(Math.min(1, dual))) {
      const other = sim.nextOwnedElem(ev.elem);
      const fi = this.pairOf(ev.elem, other);
      if (fi >= 0) { ev.fused = true; this.trigger(fi, ev.cx, ev.cy, ev.r, ev.dmg, true); }
    }
  }

  /** Birleşimi `x,y` merkezinde, taban yarıçap `r` ve taban hasar `base` ile başlatır. */
  trigger(fi: number, x: number, y: number, r: number, base: number, dual = false) {
    const sim = this.sim, f = this.defs[fi], boost = 1 + sim.mods.fusion;
    const R = r * f.radiusMult * (1 + sim.mods.fusion * 0.5), dmg = base * f.dmgMult * boost;
    this.count++; this.byFusion[fi]++;
    const ev = this.events[(this.count - 1) % FUSION_FX_SLOTS];
    ev.tick = sim.tick; ev.fi = fi; ev.x = x; ev.y = y; ev.r = R; ev.caught = 0; ev.dual = dual;
    const color = sim.fusionColor(fi);
    if (f.dur > 0) {
      // Süreli alan: boş yuva; canlı alan sınırdaysa en eskisi düşer
      const max = Math.min(FIELD_CAP, sim.cfg.content.ring.fusion.maxFields);
      let live = 0, empty = -1, oldest = -1;
      for (let k = 0; k < FIELD_CAP; k++) {
        const fd = this.fields[k];
        if (fd.fi < 0) { if (empty < 0) empty = k; continue; }
        live++;
        if (oldest < 0 || fd.born < this.fields[oldest].born) oldest = k;
      }
      const slot = live < max && empty >= 0 ? empty : oldest;
      const fd = this.fields[slot];
      fd.fi = fi; fd.x = x; fd.y = y; fd.r = R; fd.t = fd.life = f.dur; fd.dps = dmg; fd.acc = 0; fd.strikeAcc = 0; fd.born = sim.tick;
      for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; sim.burst(x + Math.cos(a) * R, y + Math.sin(a) * R, 1, color, 120, 0.5); }
      return;
    }
    const c = sim.p.enemies.c, buf = this.buf;
    const m = sim.grid.query(x, y, R, buf);
    let caught = 0;
    for (let k = 0; k < m; k++) {
      const j = buf[k];
      if (c.hp[j] <= 0) continue;
      caught++;
      if (f.kind === 'crystal') { c.shardT[j] = 4; c.shardD[j] = dmg * f.power; }
      this.dmg += sim.hurt(j, dmg, this.fType[fi], sim.ringSrc, 0, 1, false);
      if (c.hp[j] <= 0) continue;
      const sts = f.statuses, ks = this.fStat[fi];
      for (let q = 0; q < sts.length; q++) sim.applyStatusDef(j, sts[q], ks[q], sim.ringSrc, x, y);
      if (f.kind === 'steam' && !c.boss[j]) { // itme: merkezden dışarı
        const dx = c.x[j] - x, dy = c.y[j] - y, d = Math.hypot(dx, dy) || 1;
        c.pullT[j] = 0.3; c.pullX[j] = x + (dx / d) * (R + 400); c.pullY[j] = y + (dy / d) * (R + 400); c.pullV[j] = f.power;
      }
    }
    ev.caught = caught;
    const n = f.kind === 'zero' ? 40 : 28;
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; sim.burst(x + Math.cos(a) * R * 0.9, y + Math.sin(a) * R * 0.9, 1, k % 2 ? 0xffffff : color, f.kind === 'steam' ? 380 : 160, 0.6); }
  }

  /** Kristal işaretli düşman öldü: parça patlaması kuyruğa (aynı tick içinde özyineleme olmasın). */
  queueShard(x: number, y: number, d: number) {
    if (this.qn >= SHARD_Q || d <= 0) return;
    this.qx[this.qn] = x; this.qy[this.qn] = y; this.qd[this.qn] = d; this.qn++;
  }

  get activeFields(): number { let n = 0; for (const f of this.fields) if (f.fi >= 0) n++; return n; }

  update(dt: number) {
    const sim = this.sim, rules = sim.cfg.content.ring.fusion, c = sim.p.enemies.c, buf = this.buf;
    for (const fd of this.fields) {
      if (fd.fi < 0) continue;
      const f = this.defs[fd.fi];
      fd.t -= dt;
      if (fd.t <= 0) { fd.fi = -1; continue; }
      fd.acc += dt;
      if (f.kind === 'storm') fd.strikeAcc += f.power * dt;
      while (fd.acc >= rules.fieldTick) {
        fd.acc -= rules.fieldTick;
        const m = sim.grid.query(fd.x, fd.y, fd.r, buf);
        let live = 0;
        for (let k = 0; k < m; k++) if (c.hp[buf[k]] > 0) buf[live++] = buf[k];
        if (f.kind === 'storm') {
          // Fırtına gözü: içeridekileri merkeze hafif çeker, rastgele düşmanlara yıldırım
          for (let k = 0; k < live; k++) this.pull(buf[k], fd.x, fd.y, 140, rules.fieldTick + 0.05);
          const per = fd.dps / Math.max(0.001, f.power);
          while (fd.strikeAcc >= 1) {
            fd.strikeAcc -= 1;
            if (live === 0) break;
            const j = buf[sim.rng.int(0, live - 1)];
            if (c.hp[j] <= 0) continue;
            this.dmg += sim.hurt(j, per, this.fType[fd.fi], sim.ringSrc, 0, 1, false);
            if (c.hp[j] > 0) for (let q = 0; q < f.statuses.length; q++) sim.applyStatusDef(j, f.statuses[q], this.fStat[fd.fi][q], sim.ringSrc, fd.x, fd.y);
            sim.strike(fd.x, fd.y, c.x[j], c.y[j], sim.fusionColor(fd.fi));
            this.strikeCount++;
          }
          continue;
        }
        const d = fd.dps * rules.fieldTick;
        for (let k = 0; k < live; k++) {
          const j = buf[k];
          if (f.kind === 'blacksun') this.pull(j, fd.x, fd.y, f.power, rules.fieldTick + 0.05);
          this.dmg += sim.hurt(j, d, this.fType[fd.fi], sim.ringSrc, 0, 1, false);
          if (c.hp[j] > 0) for (let q = 0; q < f.statuses.length; q++) sim.applyStatusDef(j, f.statuses[q], this.fStat[fd.fi][q], sim.ringSrc, fd.x, fd.y);
        }
      }
    }
    // Kristal parçaları
    let done = 0;
    while (this.qn > 0 && done < rules.shardPerTick) {
      this.qn--; done++;
      const x = this.qx[this.qn], y = this.qy[this.qn], d = this.qd[this.qn];
      const m = sim.grid.query(x, y, rules.shardR, buf);
      for (let k = 0; k < m; k++) if (c.hp[buf[k]] > 0) this.dmg += sim.hurt(buf[k], d, 2, sim.ringSrc, 0, 1, false);
      sim.burst(x, y, 8, 0xe8fffb, 300, 0.4);
    }
  }

  private pull(j: number, x: number, y: number, v: number, dur: number) {
    const c = this.sim.p.enemies.c;
    if (c.boss[j]) return;
    c.pullT[j] = Math.max(c.pullT[j], dur); c.pullX[j] = x; c.pullY[j] = y; c.pullV[j] = v;
  }

  /** Run kaydı/devamında alanlar ve kuyruk sıfırlanır. */
  reset() { for (const f of this.fields) f.fi = -1; this.qn = 0; }
}

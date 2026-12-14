/**
 * Hasar sayıları (S43): okunaklı ve birleştirilmiş.
 * - Aynı düşmana kısa sürede gelen vuruşlar tek sayıda toplanır (sayı büyür, "zıplar").
 * - Halka vuruşları tek tek yazılmaz: halkanın ortasında element renginde tek, büyük toplam.
 * - Kritik sarı ve büyük; boss vuruşu turuncu. Ayar "az" iken yalnız kritik, boss ve halka toplamı.
 * Mantık (`DmgNumbers`) Pixi'den bağımsız, test edilir; `DmgView` BitmapText havuzuyla çizer.
 */
import { BitmapFont, BitmapText, Container } from 'pixi.js';
import { DMG_CRIT, DMG_FX, DMG_RING, DMG_BOSS, type Sim } from './sim';
import { PAL } from '../ui/theme';
import { UPRIGHT_SY, standY } from './depth';

export const MAX_LABELS = 48;
/** Bu sürede aynı düşmana gelen vuruşlar birleşir (sn). */
export const MERGE_WINDOW = 0.45;
const LIFE = 0.75, RING_LIFE = 1.2;

export type LabelKind = 'hit' | 'crit' | 'boss' | 'ring';
export interface Label {
  active: boolean;
  key: number;
  kind: LabelKind;
  x: number; y: number;
  v: number;
  age: number; life: number;
  /** Son eklemeden beri geçen süre (birleşme penceresi). */
  since: number;
  bump: number;
  color: number;
}

export class DmgNumbers {
  readonly labels: Label[] = Array.from({ length: MAX_LABELS }, () => ({ active: false, key: 0, kind: 'hit' as LabelKind, x: 0, y: 0, v: 0, age: 0, life: 0, since: 0, bump: 0, color: 0 }));
  private seenDmg = 0;
  private seenRings = 0;

  reset(sim: Sim) { this.seenDmg = sim.dmgN; this.seenRings = sim.rings; for (const l of this.labels) l.active = false; }

  /** `all` = küçük vuruşlar da yazılsın (ayar "hepsi"). */
  update(sim: Sim, dt: number, all: boolean) {
    for (const l of this.labels) if (l.active) {
      l.age += dt; l.since += dt; l.bump = Math.max(0, l.bump - dt * 6);
      if (l.age >= l.life) l.active = false;
    }
    // halka toplamları
    if (sim.rings - this.seenRings > sim.ringFx.length) this.seenRings = sim.rings - sim.ringFx.length;
    for (; this.seenRings < sim.rings; this.seenRings++) {
      const ev = sim.ringFx[this.seenRings % sim.ringFx.length];
      if (ev.dmg >= 1) this.add(-1 - this.seenRings, 'ring', ev.cx, ev.cy, ev.dmg, ev.color, false);
    }
    // vuruşlar (taşma: en yenileri)
    const f = sim.dmgFx;
    if (sim.dmgN - this.seenDmg > DMG_FX) this.seenDmg = sim.dmgN - DMG_FX;
    for (; this.seenDmg < sim.dmgN; this.seenDmg++) {
      const k = this.seenDmg & (DMG_FX - 1), fl = f.flags[k];
      if (fl & DMG_RING) continue;
      const kind: LabelKind = fl & DMG_CRIT ? 'crit' : fl & DMG_BOSS ? 'boss' : 'hit';
      if (kind === 'hit' && !all) continue;
      this.add(f.key[k], kind, f.x[k], f.y[k], f.v[k], kind === 'crit' ? PAL.gold : kind === 'boss' ? PAL.ember : PAL.text, true);
    }
  }

  private add(key: number, kind: LabelKind, x: number, y: number, v: number, color: number, merge: boolean) {
    if (merge) for (const l of this.labels) {
      if (l.active && l.key === key && l.since < MERGE_WINDOW && l.kind !== 'ring') {
        l.v += v; l.x = x; l.since = 0; l.bump = 1; l.age = Math.min(l.age, 0.15);
        if (kind === 'crit' || (kind === 'boss' && l.kind === 'hit')) { l.kind = kind; l.color = color; } // en önemli tür görünür
        return;
      }
    }
    // boş yer; yoksa en küçük (halka sayısını değil) olanı değiştir
    let slot = -1, low = Infinity;
    for (let i = 0; i < this.labels.length; i++) {
      const l = this.labels[i];
      if (!l.active) { slot = i; break; }
      const score = l.kind === 'ring' ? Infinity : l.v * (1 - l.age / l.life);
      if (score < low) { low = score; slot = i; }
    }
    if (slot < 0) return;
    const l = this.labels[slot];
    l.active = true; l.key = key; l.kind = kind; l.x = x; l.y = y; l.v = v; l.color = color;
    l.age = 0; l.since = 0; l.bump = 1; l.life = kind === 'ring' ? RING_LIFE : LIFE;
  }
}

/** Yazı boyutu: hasarla logaritmik büyür; kritik ve halka daha büyük. */
export function labelSize(l: Pick<Label, 'v' | 'kind'>): number {
  const base = l.kind === 'ring' ? 32 : l.kind === 'crit' ? 24 : l.kind === 'boss' ? 21 : 17;
  return Math.min(l.kind === 'ring' ? 56 : 36, base + Math.log10(Math.max(1, l.v)) * (l.kind === 'ring' ? 6 : 3));
}

export function fmtDmg(v: number): string {
  return v >= 10000 ? `${(v / 1000).toFixed(0)}B` : v >= 1000 ? `${(v / 1000).toFixed(1).replace('.', ',')}B` : String(Math.max(1, Math.round(v)));
}

const FONT = 'izDmg';

export class DmgView {
  /** Y1: dik kat (ölçek 1/TILT), konumlar standY ile. */
  readonly g = new Container();
  readonly logic = new DmgNumbers();
  private readonly texts: BitmapText[] = [];

  constructor() {
    this.g.scale.set(1, UPRIGHT_SY);
    if (!BitmapFont.install) return;
    BitmapFont.install({
      name: FONT, chars: [['0', '9'], 'B,'],
      style: { fontFamily: 'system-ui, sans-serif', fontWeight: '900', fontSize: 48, fill: PAL.white, stroke: { color: PAL.ink, width: 7, join: 'round' } },
      resolution: 1,
    });
    for (let i = 0; i < MAX_LABELS; i++) {
      const t = new BitmapText({ text: '', style: { fontFamily: FONT, fontSize: 48 } });
      t.anchor.set(0.5); t.visible = false;
      this.texts.push(t); this.g.addChild(t);
    }
  }

  reset(sim: Sim) { this.logic.reset(sim); }

  /** `mode` 0 kapalı · 1 az (kritik, boss, halka) · 2 hepsi. */
  update(sim: Sim, dt: number, mode: number) {
    if (mode <= 0) { this.g.visible = false; this.logic.reset(sim); return; }
    this.g.visible = true;
    this.logic.update(sim, dt, mode >= 2);
    const L = this.logic.labels;
    for (let i = 0; i < L.length; i++) {
      const l = L[i], t = this.texts[i];
      if (!t) continue;
      if (!l.active) { t.visible = false; continue; }
      t.visible = true;
      const s = fmtDmg(l.v);
      if (t.text !== s) t.text = s;
      const p = l.age / l.life;
      const rise = l.kind === 'ring' ? 18 * p : 34 * p;
      t.position.set(l.x, standY(l.y, 22 + rise)); // Y1: dik katta (yazı basıklaşmaz)
      const pop = l.age < 0.08 ? 0.6 + 5 * l.age : 1; // açılış büyümesi
      t.scale.set((labelSize(l) / 48) * pop * (1 + 0.25 * l.bump));
      t.tint = l.color;
      t.alpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
    }
  }
}

/**
 * Ses olayları (S41): Sim durumundaki değişimlerden ses olayı listesi çıkarır. Sim'e dokunmaz; ses motorundan bağımsız (test edilir).
 * Her karede `poll(sim)` çağrılır; önceki kareden bu yana olanlar döner.
 */
import type { Sim } from './sim';
import { heartInterval, lowHpDepth } from './lowHp';

export type SfxKind = 'ring' | 'combo' | 'fusion' | 'hit' | 'hurt' | 'kill' | 'gem' | 'level' | 'card' | 'evolve'
  | 'bossAlert' | 'bossPhase' | 'bossDown' | 'revive' | 'death' | 'win' | 'chest' | 'crit' | 'heartbeat';

export interface SfxEvent {
  kind: SfxKind;
  /** Halka: element sırası; birleşim: birleşim sırası; zincir: zincir sayısı; öldürme: bu karede öldürülen sayı. */
  v: number;
  /** Halkada yakalanan düşman (büyüklük), diğerlerinde 0. */
  size: number;
}

export class SfxWatch {
  private rings = 0; private level = 1; private kills = 0; private gems = 0; private hit = -1e9; private evo = -1e9;
  private alert = 0; private picks = 0; private revive = -1e9; private ended: string | null = null; private fusions = 0; private crits = 0;
  private dmg = 0;
  /** Sıradaki kalp atışı (oyun saniyesi, G1/S57); düşük can değilken -1. */
  private beatAt = -1;

  /** Sim baştan başlarken (ya da devam ederken) mevcut durumu taban alır: geçmiş olaylar çalmaz. */
  reset(sim: Sim) {
    this.rings = sim.rings; this.level = sim.level; this.kills = sim.kills; this.gems = sim.gemsCollected; this.hit = sim.hitTick;
    this.evo = sim.evolvedTick; this.alert = sim.boss.alertSeq; this.picks = sim.picks; this.revive = sim.reviveTick;
    this.ended = sim.ended; this.fusions = sim.fusion.count; this.crits = sim.crits; this.dmg = this.totalDmg(sim); this.beatAt = -1;
  }

  private totalDmg(sim: Sim) { let t = 0; for (let k = 0; k < sim.dmgBy.length; k++) if (k !== sim.ringSrc) t += sim.dmgBy[k]; return t; }

  poll(sim: Sim): SfxEvent[] {
    const out: SfxEvent[] = [];
    const ev = (kind: SfxKind, v = 0, size = 0) => out.push({ kind, v, size });
    for (let r = this.rings; r < sim.rings; r++) {
      const fx = sim.ringFx[r % sim.ringFx.length];
      ev('ring', fx.elem, fx.caught);
      if (fx.combo >= 2) ev('combo', fx.combo);
    }
    this.rings = sim.rings;
    { const ev0 = sim.fusion.events, n = sim.fusion.count;
      for (let k = Math.max(this.fusions, n - ev0.length); k < n; k++) ev('fusion', ev0[k % ev0.length].fi); } // v = birleşim sırası (S53)
    this.fusions = sim.fusion.count;
    if (sim.hitTick !== this.hit) { ev('hurt'); this.hit = sim.hitTick; }
    if (sim.kills > this.kills) ev('kill', sim.kills - this.kills);
    this.kills = sim.kills;
    const d = this.totalDmg(sim);
    if (d > this.dmg + 0.5) ev('hit');
    this.dmg = d;
    if (sim.crits > this.crits) ev('crit', sim.crits - this.crits);
    this.crits = sim.crits;
    if (sim.gemsCollected > this.gems) ev('gem', sim.gemsCollected - this.gems);
    this.gems = sim.gemsCollected;
    if (sim.level > this.level) ev('level', sim.level);
    this.level = sim.level;
    if (sim.picks > this.picks) ev('card');
    this.picks = sim.picks;
    if (sim.evolvedTick !== this.evo) { ev('evolve'); this.evo = sim.evolvedTick; }
    if (sim.reviveTick !== this.revive) { ev('revive'); this.revive = sim.reviveTick; }
    if (sim.boss.alertSeq !== this.alert) {
      this.alert = sim.boss.alertSeq;
      const t = sim.boss.alertText;
      ev(t === 'YENİLDİ' ? 'bossDown' : t.startsWith('FAZ') ? 'bossPhase' : 'bossAlert');
    }
    // Düşük can: kalp atışı (v = derinlik %, 0–100); eşiğe girince hemen ilk atış
    const hpf = sim.hpMax > 0 ? sim.hp / sim.hpMax : 1;
    if (sim.cfg.mortal && !sim.ended && !sim.god && sim.hp > 0 && lowHpDepth(hpf) > 0) {
      if (this.beatAt < 0 || sim.time >= this.beatAt) { ev('heartbeat', Math.round(lowHpDepth(hpf) * 100)); this.beatAt = sim.time + heartInterval(hpf); }
    } else this.beatAt = -1;
    if (sim.ended && sim.ended !== this.ended) ev(sim.ended === 'won' ? 'win' : 'death');
    this.ended = sim.ended;
    return out;
  }
}

/** Zincir perdesi: her zincir halkası yarım ton değil, majör dizide bir basamak yukarı (kulağa "yükseliyor" gelir). */
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
export function comboSemitones(combo: number): number {
  const k = Math.max(0, Math.min(14, combo - 1));
  return Math.floor(k / 7) * 12 + MAJOR[k % 7];
}

/**
 * Ruh Ağacı kuralları (S32): satın alma, sıfırlama, koşu yapılandırması ve run sonu ruh. Veri `content/soulTree.ts`,
 * tasarım META_TASARIM.md. Kayıt `SaveData.meta` (souls, tree, elem, soulsEarned).
 */
import type { SaveData } from '../core/save';
import { soulsForRun, type Content, type SoulNodeDef } from '../content';
import type { Sim, SimConfig } from './sim';

export type NodeState = 'owned' | 'open' | 'poor' | 'locked';

/** Düğümün durumu: alındı, alınabilir, önkoşul tamam ama ruh yetmiyor, önkoşul eksik. */
export function nodeState(n: SoulNodeDef, d: SaveData): NodeState {
  const owned = d.meta.tree;
  if (owned.includes(n.id)) return 'owned';
  if (!(n.req ?? []).every((r) => owned.includes(r))) return 'locked';
  return d.meta.souls >= n.cost ? 'open' : 'poor';
}

/** Düğümü satın alır (ruh düşer). Başarısızsa false. */
export function buyNode(c: Content, d: SaveData, id: string): boolean {
  const n = c.soulTree.find((x) => x.id === id);
  if (!n || nodeState(n, d) !== 'open') return false;
  d.meta.souls -= n.cost;
  d.meta.tree.push(id);
  return true;
}

/** Ağacı sıfırlar: harcanan ruhun tamamı geri gelir. İade edilen miktarı döndürür. */
export function resetTree(c: Content, d: SaveData): number {
  const back = c.soulTree.filter((n) => d.meta.tree.includes(n.id)).reduce((s, n) => s + n.cost, 0);
  d.meta.souls += back;
  d.meta.tree = [];
  return back;
}

/** Ağaçta harcanmış ruh. */
export function spentSouls(c: Content, d: SaveData): number {
  return c.soulTree.filter((n) => d.meta.tree.includes(n.id)).reduce((s, n) => s + n.cost, 0);
}

/** Bir ayrıcalığın kayıttaki toplamı. */
export function perkOf(c: Content, d: SaveData, kind: NonNullable<SoulNodeDef['perk']>['kind']): number {
  return c.soulTree.filter((n) => n.perk?.kind === kind && d.meta.tree.includes(n.id)).reduce((s, n) => s + n.perk!.amount, 0);
}

/** Koşu yapılandırması: alınmış düğümler, hâlâ kilitli içerik, Element Ustası seçimi. */
export function treeConfig(c: Content, d: SaveData): Pick<SimConfig, 'tree' | 'locked' | 'elem'> {
  const tree = c.soulTree.filter((n) => d.meta.tree.includes(n.id)).map((n) => n.id);
  const locked = c.soulTree.filter((n) => n.unlock && !d.meta.tree.includes(n.id)).map((n) => n.unlock!);
  const elem = perkOf(c, d, 'elemChoice') > 0 && c.ring.elements.some((e) => e.id === d.meta.elem) ? d.meta.elem : undefined;
  return { tree, locked, elem };
}

/** Run sonu kazanılan ruh (formül: content/soulTree.ts `soulsForRun`). */
export function runSouls(sim: Sim): number {
  const finals = sim.boss.finalKilled ? 1 : 0;
  return soulsForRun({ time: sim.time, kills: sim.kills, midBosses: Math.max(0, sim.boss.killed - finals), finals,
    seal: sim.cfg.seal ?? 0, bonus: sim.perks.soul + sim.run.soul });
}

/** Ruhu kayda yazar; eklenen miktarı döndürür. `mult`: günlük mücadele çarpanı (S34). */
export function awardSouls(sim: Sim, d: SaveData, mult = 1): number {
  const n = Math.round(runSouls(sim) * mult);
  d.meta.souls += n;
  d.meta.soulsEarned += n;
  return n;
}

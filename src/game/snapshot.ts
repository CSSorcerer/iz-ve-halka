/**
 * Run kaydı (S13): "kaydet ve devam et". Tüm havuzu değil, oyunun anlamlı durumunu saklar:
 * konum, can, seviye, silahlar/yükseltmeler, hakların, istatistikler, dalga saati, boss takvimi, rastgelelik durumu.
 * Devam edince sahadaki düşman, mermi ve taşlar yoktur (dalga yöneticisi yeniden doldurur); 2 sn dokunulmazlık verilir.
 * Boss savaşının ortasında kaydedildiyse boss kısa bir uyarıyla yeniden çıkar (canı dolu).
 */
import { Sim, type SimConfig } from './sim';
import type { RngState } from '../core/rng';
import { sanitizeGhost, type GhostDef } from './ghost';

export const RUN_SNAP_VERSION = 1;
export const RESUME_IFRAMES = 2;

export interface RunSnapshot {
  v: number;
  seed: number | string;
  /** S25 karakter; eski kayıtta yok (Gezgin). */
  character?: string;
  /** S27 harita; eski kayıtta yok (Gece Bozkırı). */
  map?: string;
  /** S23 bekleyen sandık kartları. */
  chests?: number;
  /** S32 Ruh Ağacı: run başındaki düğümler, kilitli içerik, başlangıç elementi, kalan diriliş, bekleyen başlangıç kartı. */
  tree?: string[]; locked?: string[]; elem?: string; revives?: number; startCards?: number;
  /** S33 mühür seviyesi ve run kuralı. */
  seal?: number; rule?: string;
  /** S34 günlük mücadele anahtarı ve kodeks karşılaşmaları. */
  daily?: string; seen?: string[];
  /** S52 hızlı kip; eski kayıtta yok (normal). */
  quick?: boolean;
  /** S35 yankı hayaleti ve kalan ömrü. */
  ghost?: GhostDef | null; ghostLife?: number;
  rng: RngState;
  tick: number;
  x: number; y: number;
  hp: number; hpMax: number;
  level: number; xp: number; pending: number;
  weapons: { id: string; level: number }[];
  upgrades: [string, number][];
  banished: string[];
  rerolls: number; banishes: number; picks: number;
  kills: number; crits: number; gems: number;
  rings: number; bestRing: number; bestCombo: number; ringsByElem: number[];
  ringElem: number; ringAuto: boolean;
  dmgBy: number[];
  /** S18: birleşim sayısı (türe göre) ve hasarı; eski kayıtta yok. */
  fusions?: number[]; fusionDmg?: number;
  dmgTaken: number; hits: number;
  waveT: number; formations: number; elites: number;
  boss: { next: number; spawned: number; killed: number; finalKilled: boolean };
}

export function takeSnapshot(sim: Sim): RunSnapshot {
  const ct = sim.cfg.content;
  let waveT = sim.wave.t;
  const bd = sim.boss.def;
  if (bd) waveT = Math.min(waveT, bd.at - 3); // savaşın ortasındaysa: boss yeniden çıksın
  return {
    v: RUN_SNAP_VERSION,
    seed: sim.cfg.seed,
    character: sim.char.id, map: sim.map.id, chests: sim.chestCards,
    tree: [...(sim.cfg.tree ?? [])], locked: [...(sim.cfg.locked ?? [])], elem: sim.cfg.elem, revives: sim.revivesLeft, startCards: sim.startCards,
    seal: sim.cfg.seal ?? 0, rule: sim.cfg.rule, daily: sim.cfg.daily, quick: !!sim.cfg.quick,
    ghost: sim.ghost ? { ...sim.ghost.def } : null, ghostLife: sim.ghost?.life ?? 0,
    seen: [...sim.seenIds, ...[...sim.seenKinds].flatMap((v, k) => (v ? [`#${k}`] : []))],
    rng: sim.rng.getState(),
    tick: sim.tick,
    x: sim.player.x, y: sim.player.y,
    hp: sim.hp, hpMax: sim.hpMax,
    level: sim.level, xp: sim.xp,
    pending: sim.pendingLevelUps,
    weapons: sim.weapons.map((s) => ({ id: ct.weapons[s.idx].id, level: s.level })),
    upgrades: [...sim.upLv.entries()],
    banished: [...sim.banished],
    rerolls: sim.rerollsLeft, banishes: sim.banishesLeft, picks: sim.picks,
    kills: sim.kills, crits: sim.crits, gems: sim.gemsCollected,
    rings: sim.rings, bestRing: sim.bestRing, bestCombo: sim.bestCombo, ringsByElem: [...sim.ringsByElem],
    ringElem: sim.ringElem, ringAuto: sim.ringAuto,
    dmgBy: [...sim.dmgBy],
    fusions: [...sim.fusion.byFusion], fusionDmg: sim.fusion.dmg,
    dmgTaken: sim.dmgTaken, hits: sim.hits,
    waveT, formations: sim.wave.formations, elites: sim.wave.elites,
    boss: sim.boss.saveState(),
  };
}

const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** Anlık görüntüden yeni Sim kurar. Bozuk/uyumsuz kayıt için null (oyun yeni run ile açılır). */
export function restoreSnapshot(raw: unknown, cfg: Partial<SimConfig> = {}): Sim | null {
  try {
    const s = raw as RunSnapshot;
    if (!s || typeof s !== 'object' || s.v !== RUN_SNAP_VERSION || !Array.isArray(s.rng) || s.rng.length !== 4) return null;
    const sim = new Sim({ ...cfg, seed: s.seed, weapons: [], character: typeof s.character === 'string' ? s.character : 'gezgin',
      map: typeof s.map === 'string' ? s.map : 'gece-bozkiri',
      tree: Array.isArray(s.tree) ? s.tree : cfg.tree, locked: Array.isArray(s.locked) ? s.locked : cfg.locked,
      elem: typeof s.elem === 'string' ? s.elem : cfg.elem,
      seal: typeof s.seal === 'number' ? s.seal : cfg.seal, rule: typeof s.rule === 'string' ? s.rule : cfg.rule,
      daily: typeof s.daily === 'string' ? s.daily : undefined, quick: s.quick === true, ghost: sanitizeGhost(s.ghost) });
    const ct = sim.cfg.content;
    sim.rng.setState(s.rng);
    sim.tick = Math.max(0, num(s.tick));
    sim.player.x = sim.player.px = num(s.x); sim.player.y = sim.player.py = num(s.y);
    sim.mech.reset(sim.player.x);
    sim.hpMax = Math.max(1, num(s.hpMax, sim.hpMax)); sim.hp = Math.min(sim.hpMax, Math.max(1, num(s.hp, sim.hpMax)));
    sim.level = Math.max(1, num(s.level, 1)); sim.xp = Math.max(0, num(s.xp)); sim.xpNeed = sim.xpFor(sim.level);
    sim.pendingLevelUps = Math.max(0, num(s.pending));
    sim.chestCards = Math.min(sim.pendingLevelUps, Math.max(0, num(s.chests)));
    sim.startCards = Math.min(sim.pendingLevelUps, Math.max(0, num(s.startCards)));
    sim.revivesLeft = Math.max(0, num(s.revives, sim.revivesLeft));
    for (const w of s.weapons ?? []) {
      sim.addWeapon(w.id);
      const slot = sim.weapons.find((q) => ct.weapons[q.idx].id === w.id);
      if (slot) slot.level = Math.max(1, Math.min(ct.weapons[slot.idx].maxLevel, num(w.level, 1)));
    }
    for (const [id, lv] of s.upgrades ?? []) if (ct.abilities.some((a) => a.id === id)) sim.upLv.set(id, num(lv, 1));
    for (const id of s.banished ?? []) sim.banished.add(id);
    sim.rerollsLeft = num(s.rerolls); sim.banishesLeft = num(s.banishes); sim.picks = num(s.picks);
    sim.recomputeMods();
    sim.kills = num(s.kills); sim.crits = num(s.crits); sim.gemsCollected = num(s.gems);
    sim.rings = num(s.rings); sim.bestRing = num(s.bestRing); sim.bestCombo = num(s.bestCombo);
    (s.ringsByElem ?? []).forEach((v, k) => { if (k < sim.ringsByElem.length) sim.ringsByElem[k] = num(v); });
    sim.ringElem = Math.max(0, Math.min(sim.ringElems.length - 1, num(s.ringElem))); sim.ringAuto = !!s.ringAuto;
    (s.dmgBy ?? []).forEach((v, k) => { if (k < sim.dmgBy.length) sim.dmgBy[k] = num(v); });
    (s.fusions ?? []).forEach((v, k) => { if (k < sim.fusion.byFusion.length) { sim.fusion.byFusion[k] = num(v); sim.fusion.count += num(v); } });
    sim.fusion.dmg = num(s.fusionDmg);
    sim.dmgTaken = num(s.dmgTaken); sim.hits = num(s.hits);
    sim.wave.t = Math.max(0, num(s.waveT)); sim.wave.formations = num(s.formations); sim.wave.elites = num(s.elites);
    sim.boss.loadState(s.boss);
    if (sim.ghost) { sim.ghost.life = Math.max(0, Math.min(sim.ghost.lifeMax, num(s.ghostLife, sim.ghost.life))); sim.ghost.x = sim.ghost.px = sim.player.x; sim.ghost.y = sim.ghost.py = sim.player.y; }
    for (const k of Array.isArray(s.seen) ? s.seen : []) {
      if (typeof k !== 'string') continue;
      if (k[0] === '#') { const i = Number(k.slice(1)); if (i >= 0 && i < sim.seenKinds.length) sim.seenKinds[i] = 1; } else sim.seenIds.add(k);
    }
    sim.iframes = RESUME_IFRAMES;
    return sim;
  } catch { return null; }
}

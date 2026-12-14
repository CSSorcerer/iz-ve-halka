/**
 * S34: kodeks girdileri (karşılaşılanlar), günlük mücadele ve başarımlar. Kayıt verisi üzerinde çalışır; Pixi yok.
 */
import type { AchievementDef, AchStat, Content } from '../content';
import type { SaveData } from '../core/save';
import type { Sim } from './sim';

// ---- Kodeks ----

/** Bu run'da karşılaşılan kodeks anahtarları (`tür:id`), yalnız kodeksi olanlar. */
export function codexSeen(sim: Sim): string[] {
  const ct = sim.cfg.content, out = new Set<string>();
  sim.seenKinds.forEach((v, k) => {
    if (!v) return;
    out.add(k < ct.enemies.length ? `enemy:${ct.enemies[k].id}` : `boss:${ct.bosses[k - ct.enemies.length]?.id}`);
  });
  for (const id of sim.seenIds) out.add(id);
  sim.ringsByElem.forEach((n, k) => { if (n > 0 && ct.ring.elements[k]) out.add(`element:${ct.ring.elements[k].id}`); });
  sim.fusion.byFusion.forEach((n, k) => { if (n > 0 && ct.ring.fusions[k]) out.add(`fusion:${ct.ring.fusions[k].id}`); });
  const known = new Set(ct.codex.map((e) => `${e.kind}:${e.id}`));
  return [...out].filter((k) => known.has(k));
}

/** Yeni görülenleri `meta.seen`e ekler; yeni girdi sayısını döndürür. */
export function recordSeen(d: SaveData, keys: readonly string[]): number {
  const have = new Set(d.meta.seen);
  let n = 0;
  for (const k of keys) if (!have.has(k)) { have.add(k); d.meta.seen.push(k); n++; }
  return n;
}

export const isSeen = (d: Pick<SaveData, 'meta'>, kind: string, id: string) => d.meta.seen.includes(`${kind}:${id}`);

// ---- Günlük mücadele ----

/** Yerel tarihten günlük anahtar: `YYYY-AA-GG`. */
export function dailyKey(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export interface DailySetup { key: string; seed: string; character: string; map: string; rule: string }

/** Herkes için aynı günlük kurulum: tohum, karakter (kilitli olsa da), harita ve run kuralı tarihten türer. */
export function dailySetup(ct: Pick<Content, 'characters' | 'maps' | 'runRules'>, key: string): DailySetup {
  const h = hash(`gunluk:${key}`);
  return {
    key, seed: `gunluk-${key}`,
    character: ct.characters[h % ct.characters.length].id,
    map: ct.maps[(h >>> 8) % ct.maps.length].id,
    rule: ct.runRules[(h >>> 16) % ct.runRules.length].id,
  };
}

/** Günlük ruh çarpanı: bugünün günlük run'ı ve bugün henüz alınmadıysa ×1,5 (alındı olarak işaretler). */
export const DAILY_SOUL_MULT = 1.5;
export function claimDailyMult(sim: Sim, d: SaveData, today = dailyKey()): number {
  if (!sim.cfg.daily || sim.cfg.daily !== today) return 1;
  if (d.daily.key !== today) d.daily = { key: today, best: 0, bonus: false, runs: 0 };
  if (d.daily.bonus) return 1;
  d.daily.bonus = true;
  return DAILY_SOUL_MULT;
}

/** Günlük rekoru (süre) günceller; yeni rekorsa true. */
export function recordDaily(sim: Sim, d: SaveData, today = dailyKey()): boolean {
  if (!sim.cfg.daily || sim.cfg.daily !== today) return false;
  if (d.daily.key !== today) d.daily = { key: today, best: 0, bonus: false, runs: 0 };
  d.daily.runs++;
  if (sim.time > d.daily.best) { d.daily.best = sim.time; return true; }
  return false;
}

// ---- Başarımlar ----

/** Run sonu değerleri (kayıt toplamları güncellendikten ve kodeks yazıldıktan sonra çağrılır). */
export function achStats(sim: Sim | null, d: SaveData): Record<AchStat, number> {
  const won = sim?.ended === 'won' ? 1 : 0, finals = sim?.boss.finalKilled ? 1 : 0;
  return {
    'run.time': sim?.time ?? 0, 'run.kills': sim?.kills ?? 0, 'run.bestRing': sim?.bestRing ?? 0, 'run.bestCombo': sim?.bestCombo ?? 0,
    'run.level': sim?.level ?? 0, 'run.evolutions': sim?.evolutions ?? 0, 'run.fusions': sim?.fusion.count ?? 0,
    'run.midBosses': sim ? Math.max(0, sim.boss.killed - finals) : 0, 'run.finals': finals, 'run.won': won,
    'run.sealWon': won && sim ? (sim.cfg.seal ?? 0) : 0, 'run.daily': sim?.cfg.daily && sim.ended ? 1 : 0,
    'total.runs': d.stats.runs, 'total.kills': d.stats.kills, 'total.wins': d.stats.wins,
    'total.codex': d.meta.seen.length, 'total.nodes': d.meta.tree.length,
  };
}

/** Başarım ilerlemesi [şu an, hedef] (menü). Run değerleri için yalnız kazanılmışsa hedef gösterilir. */
export function achProgress(a: AchievementDef, d: SaveData): [number, number] {
  if (d.meta.ach.includes(a.id)) return [a.value, a.value];
  if (a.stat.startsWith('total.')) return [Math.min(a.value, Math.floor(achStats(null, d)[a.stat])), a.value];
  return [0, a.value];
}

/** Yeni kazanılan başarımları kayda yazar, ruhlarını ekler ve döndürür. */
export function checkAchievements(ct: Pick<Content, 'achievements'>, sim: Sim | null, d: SaveData): AchievementDef[] {
  const st = achStats(sim, d), out: AchievementDef[] = [];
  for (const a of ct.achievements) {
    if (d.meta.ach.includes(a.id)) continue;
    if (a.map && (!sim || sim.map.id !== a.map)) continue;
    if (st[a.stat] >= a.value) {
      d.meta.ach.push(a.id);
      d.meta.souls += a.souls; d.meta.soulsEarned += a.souls;
      out.push(a);
    }
  }
  return out;
}

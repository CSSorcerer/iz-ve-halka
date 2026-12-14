import { MOD_KEYS, type RunModDef, type RunRuleDef, type SealDef } from './types';

/**
 * Mühür seviyeleri (S33, META_TASARIM.md §5): zaferden sonra açılır, kurallar birikir (seviye 4 = 1+2+3+4).
 * Run sonu ruh × (1 + 0,1 × seviye). Boss uyarısı hiçbir zaman 1 sn'nin altına inmez.
 */
export const SEALS: readonly SealDef[] = [
  { level: 1, rule: 'Düşman canı +%10', mods: { enemyHp: 1.1 } },
  { level: 2, rule: 'Elitler iki kat sık', mods: { eliteChance: 2 } },
  { level: 3, rule: 'Boss saldırı uyarısı 0,2 sn kısa (en az 1 sn)', mods: { bossWarn: -0.2 } },
  { level: 4, rule: 'Tüm iyileşme −%25', mods: { heal: 0.75 } },
  { level: 5, rule: 'Düşman hızı +%8', mods: { enemySpeed: 1.08 } },
  { level: 6, rule: 'Halka kapatma yardımı −%30', mods: { assist: 0.7 } },
  { level: 7, rule: 'Run başında kart yenileme yok', mods: { noRerolls: true } },
  { level: 8, rule: 'Boss canı +%20', mods: { bossHp: 1.2 } },
  { level: 9, rule: 'İz ömrü −%10', mods: { mul: { trail: 0.9 } } },
  { level: 10, rule: 'Düşman sayısı +%20', mods: { enemyCount: 1.2 } },
];

/** Run kuralı kartları (S33, §6): run başında üçünden biri (ya da kuralsız). Her kural bir artı, bir eksi, ruh +%10. */
export const RUN_RULES: readonly RunRuleDef[] = [
  { id: 'cam_top', name: 'Cam Top', plus: 'Halka hasarı +%30', minus: 'Azami can −%30', mods: { mul: { ring: 1.3 }, hpMult: 0.7, soul: 0.1 } },
  { id: 'uzun_golge', name: 'Uzun Gölge', plus: 'İz %30 uzun yaşar', minus: 'Hareket −%10', mods: { mul: { trail: 1.3, move: 0.9 }, soul: 0.1 } },
  { id: 'acgozlu', name: 'Açgözlü', plus: 'Tecrübe +%25', minus: 'Düşman sayısı +%15', mods: { mul: { xp: 1.25 }, enemyCount: 1.15, soul: 0.1 } },
  { id: 'kalabalik_sofra', name: 'Kalabalık Sofra', plus: 'Taşlar %50 değerli', minus: 'Elit yok, sandık yok', mods: { gems: 1.5, noElites: true, soul: 0.1 } },
  { id: 'tek_element', name: 'Tek Element', plus: 'Halka hasarı +%20', minus: 'Halka yalnız başlangıç elementinde', mods: { mul: { ring: 1.2 }, singleElem: true, soul: 0.1 } },
  { id: 'sessiz_silah', name: 'Sessiz Silah', plus: 'Halka hasarı +%50', minus: 'Silah hasarı −%50', mods: { mul: { ring: 1.5, dmg: 0.5 }, soul: 0.1 } },
  { id: 'hizli_hasat', name: 'Hızlı Hasat', plus: 'Taş mıknatısı +%50', minus: 'Kart yenileme yok', mods: { mul: { magnet: 1.5 }, noRerolls: true, soul: 0.1 } },
  { id: 'boss_avcisi', name: 'Boss Avcısı', plus: 'Boss\'a hasar +%25, ruh +%15', minus: 'Boss canı +%25', mods: { bossDmg: 1.25, bossHp: 1.25, soul: 0.25 } },
];

/** Değiştiricileri birleştirir (çarpanlar çarpılır, uyarı/ruh toplanır, bayraklar ya da). */
export function combineMods(list: readonly RunModDef[]): Required<Omit<RunModDef, 'mul'>> & { mul: Partial<Record<string, number>> } {
  const out = {
    mul: {} as Partial<Record<string, number>>, hpMult: 1, enemyHp: 1, enemySpeed: 1, enemyCount: 1, eliteChance: 1,
    bossHp: 1, bossDmg: 1, bossWarn: 0, heal: 1, assist: 1, gems: 1, noRerolls: false, noElites: false, singleElem: false, soul: 0,
  };
  for (const m of list) {
    for (const [k, v] of Object.entries(m.mul ?? {})) out.mul[k] = (out.mul[k] ?? 1) * v!;
    for (const k of ['hpMult', 'enemyHp', 'enemySpeed', 'enemyCount', 'eliteChance', 'bossHp', 'bossDmg', 'heal', 'assist', 'gems'] as const) out[k] *= m[k] ?? 1;
    out.bossWarn += m.bossWarn ?? 0; out.soul += m.soul ?? 0;
    out.noRerolls ||= !!m.noRerolls; out.noElites ||= !!m.noElites; out.singleElem ||= !!m.singleElem;
  }
  return out;
}

/** Mühür seviyesi `level` (0–10) ve kural `rule` için birikimli değiştiriciler. */
export function runModsFor(seals: readonly SealDef[], rules: readonly RunRuleDef[], level: number, rule?: string) {
  return combineMods([...seals.filter((s) => s.level <= level).map((s) => s.mods), ...rules.filter((r) => r.id === rule).map((r) => r.mods)]);
}

export function validateRunMods(seals: readonly SealDef[], rules: readonly RunRuleDef[]): string[] {
  const errs: string[] = [];
  const check = (who: string, m: RunModDef) => {
    for (const [k, v] of Object.entries(m.mul ?? {})) if (!(MOD_KEYS as readonly string[]).includes(k) || !(v! > 0)) errs.push(`${who}: geçersiz çarpan "${k}"`);
    for (const k of ['hpMult', 'enemyHp', 'enemySpeed', 'enemyCount', 'eliteChance', 'bossHp', 'bossDmg', 'heal', 'assist', 'gems'] as const) {
      const v = m[k];
      if (v !== undefined && !(v > 0 && v <= 3)) errs.push(`${who}: ${k} 0–3 olmalı`);
    }
    if (m.bossWarn !== undefined && !(m.bossWarn >= -0.5 && m.bossWarn <= 1)) errs.push(`${who}: boss uyarısı −0,5…1 sn`);
    if (m.soul !== undefined && !(m.soul >= 0 && m.soul <= 1)) errs.push(`${who}: ruh bonusu 0–1`);
  };
  seals.forEach((s, k) => { if (s.level !== k + 1 || !s.rule) errs.push(`mühür ${k + 1}: seviye sırası/metin`); check(`mühür ${s.level}`, s.mods); });
  if (seals.length !== 10) errs.push('mühür: 10 seviye olmalı');
  const ids = new Set<string>();
  for (const r of rules) {
    if (ids.has(r.id)) errs.push(`kural ${r.id}: iki kez`);
    ids.add(r.id);
    if (!r.name || !r.plus || !r.minus) errs.push(`kural ${r.id}: metin eksik`);
    check(`kural ${r.id}`, r.mods);
  }
  if (rules.length < 3) errs.push('kural: en az 3');
  return errs;
}

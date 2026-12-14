import type { Content } from './types';

/**
 * Hızlı kip (S52): 10 dakikalık run'ın aynısı ~yarı sürede. Dalga saati işleyen her şey `scale` ile sıkışır:
 * evre/formasyon/elit/boss zamanları ×scale, düşman canı artışı ÷scale (aynı evrede aynı can), tecrübe eğrisi ×scale
 * (`QUICK_XP`: yarı sürede aynı seviye), elit olasılığı ÷scale (aynı sayıda elit ve sandık). Final boss 9:00 → 4:30.
 * Savaş içi süreler (boss saldırıları, `crowdFor`, silah bekleme) gerçek zamandır, değişmez.
 */
export const QUICK_SCALE = 0.5;
/**
 * Tecrübe eğrisi çarpanı. Yarı sürede ~%62 öldürme olur (formasyonlar sıklaşır, elitler ×2 tecrübe getirir),
 * bu yüzden eğri ×0,5 değil ×0,8: bot ölçümünde run sonu seviyesi normal kiple aynı kalsın (S52).
 */
export const QUICK_XP = 0.8;

const cache = new WeakMap<Content, Content>();
const made = new WeakSet<Content>();

/** Hızlı kip içeriği (aynı temel içerik için tek nesne; testler kendi içeriğini de sıkıştırabilir). */
export function quickContent(c: Content, k = QUICK_SCALE): Content {
  if (made.has(c)) return c; // zaten sıkışmış (ör. kayıttan dönüşte sim.cfg yeniden verilirse) iki kez sıkışmasın
  if (k === QUICK_SCALE) { const hit = cache.get(c); if (hit) return hit; }
  const w = c.waves, p = c.progression, xk = k === QUICK_SCALE ? QUICK_XP : k;
  const out: Content = {
    ...c,
    waves: {
      ...w,
      hpPerMin: w.hpPerMin / k,
      phases: w.phases.map((ph) => ({ ...ph, from: ph.from * k })),
      formations: w.formations.map((f) => ({ ...f, from: f.from * k, every: f.every * k })),
      elite: { ...w.elite, from: w.elite.from * k, chance: Math.min(1, w.elite.chance / k) },
    },
    progression: { ...p, xpBase: p.xpBase * xk, xpLinear: p.xpLinear * xk, xpQuad: p.xpQuad * xk },
    bosses: c.bosses.map((b) => ({ ...b, at: b.at * k })),
  };
  made.add(out);
  if (k === QUICK_SCALE) cache.set(c, out);
  return out;
}

/** Run kipi: menüde seçilir, kayıtta kalır. Günlük mücadele her zaman normal. */
export type RunMode = 'normal' | 'quick';

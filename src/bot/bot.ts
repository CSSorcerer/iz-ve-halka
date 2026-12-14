import { Sim, type SimConfig } from '../game/sim';
import { STEP } from '../core/loop';
import { WEAPONS } from '../content';

/**
 * Basit bot: daire çizerek halka kapatır (yarıçap ~96), çok yakın düşmandan kaçar. Girdi [-1,1].
 * Çember yönü 8 sn'de bir değişir (farklı halka biçimleri denensin).
 */
export function botInput(sim: Sim, t: number): [number, number] {
  const e = sim.p.enemies, c = e.c, px = sim.player.x, py = sim.player.y;
  const dir = Math.floor(t / 480) % 2 ? -1 : 1;
  const a = t * 0.045 * dir;
  let fx = Math.cos(a), fy = Math.sin(a);
  let ax = 0, ay = 0;
  for (let i = 0; i < e.count; i++) {
    const dx = px - c.x[i], dy = py - c.y[i];
    const d2 = dx * dx + dy * dy;
    if (d2 < 70 * 70 && d2 > 1) { const w = 1 / d2; ax += dx * w; ay += dy * w; }
  }
  const al = Math.hypot(ax, ay);
  if (al > 0) { fx += (ax / al) * 0.6; fy += (ay / al) * 0.6; }
  const m = Math.hypot(fx, fy) || 1;
  return [fx / m, fy / m];
}

export interface BotReport {
  seed: number | string;
  ticks: number;
  simSeconds: number;
  avgTickMs: number;
  p95TickMs: number;
  maxTickMs: number;
  /** Tick süresinden türetilen tahmini en düşük FPS (yalnız sim, çizim hariç). */
  worstSimFps: number;
  kills: number;
  /** Kapanan halka sayısı ve tek halkada en çok yakalanan. */
  rings: number;
  bestRing: number;
  /** En uzun halka zinciri ve elemente göre halka sayısı (element adı → adet). */
  bestCombo: number;
  ringsByElem: Record<string, number>;
  level: number;
  /** Alınan kart sayısı ve yükseltme seviyeleri (id → seviye). */
  picks: number;
  upgrades: Record<string, number>;
  gems: number;
  crits: number;
  /** Kaynağa göre hasar (silah adı → toplam). */
  dmgBy: Record<string, number>;
  /** Dalga yöneticisi: son dalga saati, evre, çağrılan formasyon, oluşan elite. */
  wave: { t: number; phase: number; formations: number; elites: number } | null;
  /** Boss: çıkan/yenilen sayı, final yenildi mi, boss'a dönük savaş süresi ve oyuncunun aldığı vuruş. */
  boss: { spawned: number; killed: number; finalKilled: boolean; fightSec: number; hits: number };
  peak: { enemies: number; bullets: number; particles: number };
  rejected: { enemies: number; bullets: number; particles: number };
  errors: string[];
  checksum: number;
}

export function runBot(seconds: number, cfg: Partial<SimConfig> = {}, sampleEvery = 1): BotReport {
  const sim = new Sim({ seed: 1, enemies: 400, bulletsPerSec: 500, trails: true, weapons: WEAPONS.filter((w) => w.behavior !== 'loadtest' && !w.evolvedFrom).map((w) => w.id), cards: true, ...cfg });
  const ticks = Math.round(seconds / STEP);
  const times: number[] = [];
  const errors: string[] = [];
  const p = sim.p;
  for (let t = 0; t < ticks; t++) {
    if (sim.offer) sim.pickCard(sim.offer[0]); // kartlar açıksa ilkini al (deterministik)
    const [ix, iy] = botInput(sim, t);
    const t0 = performance.now();
    sim.step(STEP, ix, iy);
    if (t % sampleEvery === 0) times.push(performance.now() - t0);
    if (t % 60 === 0) {
      if (!Number.isFinite(sim.player.x) || !Number.isFinite(sim.player.y)) { errors.push(`tick ${t}: oyuncu konumu NaN`); break; }
      if (!Number.isFinite(sim.xp)) errors.push(`tick ${t}: tecrübe NaN`);
      for (const [n, pool] of [['enemies', p.enemies], ['bullets', p.bullets], ['particles', p.particles], ['gems', p.gems]] as const) {
        if (pool.count > pool.cap) errors.push(`tick ${t}: ${n} kapasiteyi aştı`);
      }
    }
  }
  times.sort((a, b) => a - b);
  const q = (f: number) => times[Math.min(times.length - 1, Math.floor(times.length * f))] ?? 0;
  const avg = times.reduce((s, v) => s + v, 0) / (times.length || 1);
  const max = times[times.length - 1] ?? 0;
  return {
    seed: sim.cfg.seed, ticks, simSeconds: seconds,
    avgTickMs: +avg.toFixed(4), p95TickMs: +q(0.95).toFixed(4), maxTickMs: +max.toFixed(4),
    worstSimFps: Math.round(1000 / Math.max(max, 0.001)),
    kills: sim.kills, rings: sim.rings, bestRing: sim.bestRing, bestCombo: sim.bestCombo,
    ringsByElem: Object.fromEntries(sim.cfg.content.ring.elements.map((e, k) => [e.label, sim.ringsByElem[k]])),
    level: sim.level, picks: sim.picks, upgrades: Object.fromEntries(sim.upLv),
    gems: sim.gemsCollected, crits: sim.crits,
    dmgBy: Object.fromEntries([...sim.cfg.content.weapons.map((w) => w.name), 'Halka', 'Arazi'].map((n, k) => [n, Math.round(sim.dmgBy[k])]).filter(([, v]) => (v as number) > 0)),
    wave: sim.cfg.waves ? { t: +sim.wave.t.toFixed(1), phase: sim.wave.phase + 1, formations: sim.wave.formations, elites: sim.wave.elites } : null,
    boss: { spawned: sim.boss.spawned, killed: sim.boss.killed, finalKilled: sim.boss.finalKilled, fightSec: +sim.boss.fightT.toFixed(1), hits: sim.hits },
    peak: { enemies: p.enemies.peak, bullets: p.bullets.peak, particles: p.particles.peak },
    rejected: { enemies: p.enemies.rejected, bullets: p.bullets.rejected, particles: p.particles.rejected },
    errors, checksum: sim.checksum(),
  };
}

export function reportMarkdown(r: BotReport): string {
  return [
    `### Bot oyuncu raporu (tohum ${r.seed}, ${r.simSeconds} sn = ${r.ticks} tick)`,
    `| Ölçü | Değer |`, `|---|---|`,
    `| Tick süresi ort / p95 / maks | ${r.avgTickMs} / ${r.p95TickMs} / ${r.maxTickMs} ms |`,
    `| Sim en kötü FPS (çizimsiz) | ${r.worstSimFps} |`,
    `| Öldürme | ${r.kills} |`,
    `| Halka (en iyi yakalama) | ${r.rings} (×${r.bestRing}) |`,
    `| En uzun zincir / elemente göre halka | ×${r.bestCombo} / ${Object.entries(r.ringsByElem).map(([k, v]) => `${k} ${v}`).join(', ')} |`,
    `| Seviye / toplanan taş / kritik | ${r.level} / ${r.gems} / ${r.crits} |`,
    `| Alınan kart / yükseltmeler | ${r.picks} / ${Object.entries(r.upgrades).map(([k, v]) => `${k} ${v}`).join(', ') || '-'} |`,
    `| Hasar dağılımı | ${Object.entries(r.dmgBy).map(([k, v]) => `${k} ${v}`).join(', ') || '-'} |`,
    ...(r.wave ? [`| Dalga (evre / formasyon / elite) | ${r.wave.phase} / ${r.wave.formations} / ${r.wave.elites} |`] : []),
    `| Boss (çıkan / yenilen / savaş sn / alınan vuruş) | ${r.boss.spawned} / ${r.boss.killed} / ${r.boss.fightSec} / ${r.boss.hits} |`,
    `| Tepe düşman / mermi / partikül | ${r.peak.enemies} / ${r.peak.bullets} / ${r.peak.particles} |`,
    `| Reddedilen (havuz dolu) | ${r.rejected.enemies} / ${r.rejected.bullets} / ${r.rejected.particles} |`,
    `| Hata | ${r.errors.length ? r.errors.join('; ') : 'yok'} |`,
    `| Durum özeti | ${r.checksum} |`,
  ].join('\n');
}

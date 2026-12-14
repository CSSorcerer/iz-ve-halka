/**
 * Denge ölçümü (S14): gerçek oyun ayarlarıyla (dalga, kart, ölümlü kip, tek başlangıç silahı) farklı oyuncu
 * tiplerini taklit eden botlar koşar ve run'ın gidişatını ölçer. Sonuçlar denge hedefleriyle (`BALANCE_TARGETS`) karşılaştırılır.
 *
 * Oyuncu tipleri:
 * - `halkaci`: dikkatli halka oyuncusu. Kaçar, 1,5 sn'de bir kovalayan kalabalığın yanında tam tur atar; boss varsa
 *   boss'un çevresinde döner. İleriye bakarak (oyuncu eylemsizliği dahil) düşmana değmemeye çalışır, boss uyarı
 *   bölgesinden turu bozmadan çıkabiliyorsa çıkar, değilse kaçar; kartları öncelik listesiyle seçer.
 * - `orta`: ortalama oyuncu. 5–9 sn daire çizer, 5–9 sn kaçar; çok kısa ileriye bakar, bölgeden geç tepkiyle çıkar;
 *   kartı rastgele seçer.
 * - `kacan`: halkayı hiç kullanmayan oyuncu. Halka ustası kadar iyi kaçar ve bölgelerden çıkar; kartı rastgele seçer.
 *
 * Hepsi deterministik (aynı tohum = aynı sonuç). Bot yalnız girdi üretir; Sim'e dokunmaz (kart seçimi hariç).
 * Botlar insandan kötü oynar (özellikle kalabalıkta halka atarken): sonuçlar mutlak değil, göreli ve kötümser okunmalı.
 */
import { Sim, PLAYER_R, PLAYER_HURT_R, type SimConfig } from '../game/sim';
import { STEP } from '../core/loop';
import { Rng } from '../core/rng';
import { ZONE_ERASE, ZONE_MIRROR, ZONE_NOVA, ZONE_SLAM } from '../game/boss';
import { CONTENT, type Content } from '../content';

/** Ölümsüz ölçüm için içerik (can çok büyük): alınan hasarı ve final savaşını ölümden bağımsız ölçer. */
export function immortalContent(base: Content = CONTENT): Content {
  return { ...base, progression: { ...base.progression, playerHp: 1e6 } };
}

export type BotStyle = 'halkaci' | 'orta' | 'kacan';
export const BOT_STYLES: readonly BotStyle[] = ['halkaci', 'orta', 'kacan'];

/** Halka ustasının kart önceliği (önce gelen önce alınır; listede olmayan en sona). */
const PRIORITY = ['halkagucu', 'ciftelement', 'kor', 'simsek', 'guc', 'yanki', 'simya', 'halkasifa', 'yayilim', 'can', 'avci', 'zincirguc', 'cevik', 'uzuniz', 'ayaz',
  'kivilcim', 'zincirsure', 'bosluk', 'cift', 'keskin', 'menzil', 'miknatis', 'agir', 'bilgelik', 'ayak', 'kenet'];

/**
 * Bot ayarları. r: tur yarıçapı (iz 2,8 sn × 260 hızla en çok ~115), gap: turlar arası kaçış (sn), w/m: tehlike ağırlığı
 * ve payı (dikkatli oyuncu), bw/bm: boss savaşında (daireyi bozmamak için daha cesur), ang: tur çapasının kaçış
 * yönüne açısı (−90° = yanda; S14 ölçümünde en az vuruş alan seçenek).
 */
/** Daire yarıçapı: iz bir turu taşıyabilsin (kısa izli karakterlerde küçülür). */
function botR(sim: Sim): number { return Math.min(BOT_TUNE.r, (sim.trail.prm.life * 260 * sim.mods.move * 0.85) / (2 * Math.PI)); }

export const BOT_TUNE = { r: 96, gap: 1.5, w: 3, m: 14, bw: 2, bm: 8, ang: -Math.PI / 2 };

interface BotState {
  style: BotStyle; rng: Rng;
  /** orta: 0 = daire, 1 = kaç; sıradaki geçiş tick'i. */
  mode: number; modeT: number;
  /** Kaçış yönünün yavaş dönen yan bileşeni. */
  kiteA: number;
  /** Tur: çapa, açı, kalan açı (0 = tur yok), dönüş yönü, sıradaki tur tick'i. */
  ax: number; ay: number; th: number; loop: number; dir: number; nextLoop: number;
}

export function newState(style: BotStyle, seed: number | string): BotState {
  return { style, rng: new Rng(`bot-${seed}`), mode: 0, modeT: 0, kiteA: 0, ax: 0, ay: 0, th: 0, loop: 0, dir: 1, nextLoop: 60 };
}

/**
 * Boss bölgesinden kaçış vektörü (gerekmiyorsa 0). `react` = uyarı süresinin ne kadarı geçince tepki verilir (0–1).
 * `at(sn)` = şimdiki hareket sürerse oyuncunun o andaki tahmini konumu: o konum bölge dışındaysa kaçmaya gerek yok
 * (daireyi bozmadan bölgeden çıkılır).
 */
function dodge(sim: Sim, react: number, at: (sec: number) => [number, number]): [number, number] {
  const pl = sim.player;
  let ax = 0, ay = 0;
  for (const z of sim.boss.zones) {
    if (!z.kind || z.fired || (z.kind !== ZONE_SLAM && z.kind !== ZONE_NOVA && z.kind !== ZONE_ERASE && z.kind !== ZONE_MIRROR)) continue;
    if ((sim.tick - z.t0) < react * (z.t1 - z.t0)) continue;
    const dx = pl.x - z.x, dy = pl.y - z.y, d = Math.hypot(dx, dy), safe = z.r + PLAYER_R + 18;
    if (d > safe) continue;
    const [fx, fy] = at((z.t1 - sim.tick) / 60);
    if (Math.hypot(fx - z.x, fy - z.y) > safe + 10) continue;
    const w = 1 + (z.r - d) / z.r;
    if (d < 1) { ax += w; continue; }
    ax += (dx / d) * w; ay += (dy / d) * w;
  }
  // Sonsuz Yılan gövdesi (S30): yakın parçalardan uzaklaş (sersemken zararsız)
  const bd = sim.boss, br = bd.def?.body?.r ?? 0;
  if (bd.stunT <= 0) for (let m = 0; m < bd.bodyN; m++) {
    const dx = pl.x - bd.bodyX[m], dy = pl.y - bd.bodyY[m], d = Math.hypot(dx, dy), safe = br + PLAYER_R + 14;
    if (d > safe || d < 1) continue;
    const w = 1.5 * (1 + (safe - d) / safe);
    ax += (dx / d) * w; ay += (dy / d) * w;
  }
  return [ax, ay];
}

/** Kalabalıktan uzaklaşma yönü (400 birim içindeki düşmanlar, yakın olan ağır). */
function away(sim: Sim): [number, number] {
  const e = sim.p.enemies, c = e.c, px = sim.player.x, py = sim.player.y;
  let gx = 0, gy = 0;
  for (let i = 0; i < e.count; i++) {
    const dx = px - c.x[i], dy = py - c.y[i], d2 = dx * dx + dy * dy;
    if (d2 < 1 || d2 > 400 * 400) continue;
    const w = 1 / Math.sqrt(d2);
    gx += dx * w; gy += dy * w;
  }
  return norm(gx, gy);
}

function norm(x: number, y: number): [number, number] {
  const m = Math.hypot(x, y);
  return m > 1e-6 ? [x / m, y / m] : [0, 0];
}

/** Çapa çevresinde daireyi izleyen yön (teğet + daireye çekme). */
function circleDir(sim: Sim, st: BotState, R: number): [number, number] {
  const pl = sim.player;
  const tx = -Math.sin(st.th) * st.dir, ty = Math.cos(st.th) * st.dir;
  const px = st.ax + Math.cos(st.th) * R, py = st.ay + Math.sin(st.th) * R;
  return norm(tx + (px - pl.x) / 25, ty + (py - pl.y) / 25);
}

/**
 * Halka ustası hareketi. Boss varsa boss'un çevresinde döner (halka boss'u yakalar). Yoksa: kaç, arada bir arkadaki
 * kalabalığa doğru kıvrılan tam tur at (kovalayanlar halkanın içinde kalır), sonra yine kaç.
 */
function ringerDir(sim: Sim, st: BotState, t: number, kite: [number, number], g: [number, number]): [number, number] {
  const pl = sim.player, bi = sim.boss.index, c = sim.p.enemies.c;
  if (bi >= 0) {
    const er = sim.boss.eraseR, R = er > 0 ? Math.min(botR(sim), Math.max(c.r[bi] + 38, er + 26)) : Math.min(100, c.r[bi] + 38), d = Math.hypot(c.x[bi] - pl.x, c.y[bi] - pl.y);
    st.ax = c.x[bi]; st.ay = c.y[bi]; st.loop = 0;
    st.th = Math.atan2(pl.y - st.ay, pl.x - st.ax) + (d < R * 1.5 ? 0.35 * st.dir : 0); // biraz önden: daireye otur
    return circleDir(sim, st, R);
  }
  const R = botR(sim);
  if (st.loop <= 0) {
    if (t < st.nextLoop) return kite;
    st.dir = st.rng.chance(0.5) ? 1 : -1;
    // Çapa: kaçış yönünden `ang` kadar dönük (180° = tam kalabalığa, 90° = yana); dönüş yönü kalabalığa kıvrılır
    const a = Math.atan2(g[1], g[0]) + BOT_TUNE.ang * st.dir;
    st.ax = pl.x + Math.cos(a) * R; st.ay = pl.y + Math.sin(a) * R;
    st.th = Math.atan2(pl.y - st.ay, pl.x - st.ax);
    st.loop = Math.PI * 2 + 0.5;
  }
  const w = 260 * sim.mods.move / 60 / R;
  st.th += w * st.dir; st.loop -= w;
  if (st.loop <= 0) st.nextLoop = t + Math.round(BOT_TUNE.gap * 60);
  return circleDir(sim, st, R);
}

/** Ortalama oyuncu dairesi: kendi çevresinde sürekli döner, çapa kalabalıktan yavaşça uzaklaşır. */
function orbitDir(sim: Sim, st: BotState, t: number, g: [number, number]): [number, number] {
  const pl = sim.player, R = botR(sim);
  if (Math.hypot(pl.x - st.ax, pl.y - st.ay) > 200 || t === 0) {
    st.ax = pl.x - g[0] * R; st.ay = pl.y - g[1] * R; st.th = Math.atan2(pl.y - st.ay, pl.x - st.ax);
  }
  st.dir = Math.floor(t / 600) % 2 ? -1 : 1;
  st.th += (260 * sim.mods.move / 60 / R) * st.dir;
  st.ax += g[0] * 0.3; st.ay += g[1] * 0.3; // ~18 birim/sn
  return circleDir(sim, st, R);
}

const DIRS = 16;
const nearBuf = new Int32Array(512);
const tmpP = { x: 0, y: 0 };

/**
 * İstenen yöne en yakın güvenli yön: 16 yön + istenen yön denenir; her biri için kısa ileriye bakışta (oyuncunun
 * eylemsizliği ve düşmanların oyuncuya koştuğu varsayılarak) değilecek düşmanlar cezalandırılır.
 */
function steer(sim: Sim, want: [number, number], look: readonly number[], margin: number, w = BOT_TUNE.w): [number, number] {
  const pl = sim.player, e = sim.p.enemies, c = e.c, sp = 260 * sim.mods.move;
  // Yakındakiler (ızgara tick başında kurulur, sonra indeksler kayar: tam tarama)
  const R = 60 + sp * look[look.length - 1];
  let m = 0;
  for (let i = 0; i < e.count && m < nearBuf.length; i++) {
    const dx = c.x[i] - pl.x, dy = c.y[i] - pl.y;
    if (dx * dx + dy * dy < (R + c.r[i]) * (R + c.r[i])) nearBuf[m++] = i;
  }
  const sh = sim.p.shots, sc = sh.c, ter = sim.terrain, lava = ter.pools?.kind === 'lava';
  if (m === 0 && sh.count === 0 && !ter.any && !lava) return want;
  const po = ter.pools, acc = po?.kind === 'ice' && sim.onPool ? po.accel ?? 14 : 14; // buzda kayar
  let bx = want[0], by = want[1], best = -Infinity;
  for (let k = 0; k <= DIRS; k++) {
    const ux = k === DIRS ? want[0] : Math.cos((k / DIRS) * Math.PI * 2), uy = k === DIRS ? want[1] : Math.sin((k / DIRS) * Math.PI * 2);
    let danger = 0;
    for (const tau of look) {
      // Oyuncu hızı yumuşak döner (sim: hedef hıza exp(-14t) ile yaklaşır): mevcut hız + yeni yön
      const a = (1 - Math.exp(-acc * tau)) / acc;
      const qx = pl.x + pl.vx * a + ux * sp * (tau - a), qy = pl.y + pl.vy * a + uy * sp * (tau - a);
      for (let q = 0; q < m; q++) {
        const j = nearBuf[q];
        if (c.hp[j] <= 0) continue;
        const ex = c.x[j], ey = c.y[j], dx = pl.x - ex, dy = pl.y - ey, d = Math.hypot(dx, dy) || 1;
        const v = c.stunT[j] > 0 ? 0 : c.speed[j] * (c.slowT[j] > 0 ? 1 - c.slow[j] : 1);
        const fx = ex + (dx / d) * v * tau, fy = ey + (dy / d) * v * tau;
        const L = c.r[j] + PLAYER_HURT_R + margin, dd = Math.hypot(qx - fx, qy - fy);
        if (dd < L) danger += (L - dd) / L / tau;
      }
      // Sütunlar (S27): çarpacağı yönü cezalandır
      if (ter.any && ter.pushOut(qx, qy, PLAYER_HURT_R + 10, tmpP)) danger += 0.6 / tau;
      if (lava && ter.inPool(qx, qy)) danger += 0.5 / tau; // lavdan kaçın (S28)
      // Düşman mermileri (S22): düz uçuş varsayımı
      for (let q = 0; q < sh.count; q++) {
        const fx = sc.x[q] + sc.vx[q] * tau, fy = sc.y[q] + sc.vy[q] * tau;
        const L = sc.r[q] + PLAYER_HURT_R + margin, dd = Math.hypot(qx - fx, qy - fy);
        if (dd < L) danger += (L - dd) / L / tau;
      }
    }
    const score = ux * want[0] + uy * want[1] - danger * w;
    if (score > best) { best = score; bx = ux; by = uy; }
  }
  return [bx, by];
}

/** Daire üzerinde `sec` sn sonraki konum (çapa sabit varsayılır). */
function onCircle(sim: Sim, st: BotState, R: number, sec: number): [number, number] {
  const th = st.th + (260 * sim.mods.move / R) * sec * st.dir;
  return [st.ax + Math.cos(th) * R, st.ay + Math.sin(th) * R];
}

/** Bir tick'lik joystick girdisi. */
export function input(sim: Sim, st: BotState, t: number): [number, number] {
  if (st.style === 'orta' && t >= st.modeT) { st.mode ^= 1; st.modeT = t + Math.round(st.rng.range(300, 540)); } // 5–9 sn'de bir daire ↔ kaç
  const g = away(sim);
  st.kiteA += 0.004;
  const kite = norm(g[0] + Math.cos(st.kiteA) * 0.6, g[1] + Math.sin(st.kiteA) * 0.6);
  let want: [number, number], circling = false;
  if (st.style === 'halkaci') { want = ringerDir(sim, st, t, kite, g); circling = st.loop > 0 || sim.boss.index >= 0; }
  else if (st.style === 'orta' && st.mode === 0) { want = orbitDir(sim, st, t, g); circling = true; }
  else want = kite;
  const pl = sim.player, bi = sim.boss.index;
  const R = st.style === 'halkaci' && bi >= 0 ? Math.min(100, sim.p.enemies.c.r[bi] + 38) : botR(sim);
  const at = (sec: number): [number, number] => (circling && st.style !== 'orta'
    ? onCircle(sim, st, R, sec)
    : [pl.x + want[0] * 260 * sec, pl.y + want[1] * 260 * sec]);
  const [dx, dy] = dodge(sim, st.style === 'orta' ? 0.55 : 0.15, at);
  if (dx || dy) { st.loop = 0; return norm(dx, dy); }
  if (st.style === 'orta') return steer(sim, want, [0.12], 2);
  if (bi >= 0) return steer(sim, want, [0.1, 0.2], BOT_TUNE.bm, BOT_TUNE.bw); // boss savaşında daireyi bozmamak için daha cesur
  return steer(sim, want, [0.1, 0.2, 0.35], BOT_TUNE.m);
}

export function pick(sim: Sim, st: BotState) {
  const offer = sim.offer!;
  if (st.style === 'halkaci') {
    const rank = (id: string) => { if (id.startsWith('evo_')) return -1; const k = PRIORITY.indexOf(id); return k < 0 ? 99 : k; };
    sim.pickCard([...offer].sort((a, b) => rank(a) - rank(b))[0]);
  } else {
    sim.pickCard(offer[st.rng.int(0, offer.length - 1)]);
  }
}

export interface BalanceRun {
  style: BotStyle;
  seed: number | string;
  result: 'dead' | 'won' | 'timeout';
  /** Run süresi (dalga saati, sn). */
  endT: number;
  /** Dakika sonlarındaki seviye / can / canlı düşman (index 0 = 1. dk). */
  levelAt: number[];
  /** Dakika sonlarında toplam kazanılan tecrübe. */
  xpAt: number[];
  hpAt: number[];
  aliveAt: number[];
  /** İlk seviye atlamaların zamanı (sn): 2., 5., 10., 15., 20. seviye. */
  levelT: Record<number, number>;
  boss: { spawnT: number; killT: number }[];
  /** Run sonunda yaşayan boss'un can oranı (yoksa 0; S29: yenilemeyen final ne kadar yaklaştı). */
  bossHpEnd: number;
  kills: number;
  rings: number;
  ringShare: number;
  dmgTaken: number;
  healed: number;
  hits: number;
  level: number;
  picks: string[];
}

/** Run başından beri kazanılan toplam tecrübe. */
function totalXp(sim: Sim): number {
  let s = sim.xp;
  for (let L = 1; L < sim.level; L++) s += sim.xpFor(L);
  return s;
}

export function runBalance(style: BotStyle, seed: number | string, maxSec = 660, cfg: Partial<SimConfig> = {}): BalanceRun {
  const sim = new Sim({ seed, enemies: 0, bulletsPerSec: 0, trails: false, waves: true, cards: true, mortal: true, ...cfg });
  const st = newState(style, seed);
  const ticks = Math.round(maxSec / STEP);
  const levelAt: number[] = [], xpAt: number[] = [], hpAt: number[] = [], aliveAt: number[] = [];
  const levelT: Record<number, number> = {};
  const boss: { spawnT: number; killT: number }[] = [];
  let lastSpawned = 0, lastKilled = 0, lastLevel = 1;
  for (let t = 0; t < ticks && !sim.ended; t++) {
    while (sim.openCards()) { const before = sim.picks; pick(sim, st); if (sim.picks === before) break; }
    const [ix, iy] = input(sim, st, t);
    sim.step(STEP, ix, iy);
    const wt = sim.wave.t;
    if (sim.level !== lastLevel) { for (let L = lastLevel + 1; L <= sim.level; L++) if (levelT[L] === undefined) levelT[L] = +wt.toFixed(1); lastLevel = sim.level; }
    if (sim.boss.spawned !== lastSpawned) { boss.push({ spawnT: +wt.toFixed(1), killT: -1 }); lastSpawned = sim.boss.spawned; }
    if (sim.boss.killed !== lastKilled) { const b = boss[boss.length - 1]; if (b) b.killT = +wt.toFixed(1); lastKilled = sim.boss.killed; }
    if (sim.tick % 3600 === 0) { levelAt.push(sim.level); xpAt.push(Math.round(totalXp(sim))); hpAt.push(Math.round(sim.hp)); aliveAt.push(sim.p.enemies.count); }
  }
  const rep = sim.damageReport();
  const ring = rep.find((r) => r.name === 'Halka');
  const fus = rep.find((r) => r.name === 'Birleşim');
  return {
    style, seed,
    result: sim.ended ?? 'timeout',
    endT: +sim.wave.t.toFixed(1),
    levelAt, xpAt, hpAt, aliveAt, levelT, boss, bossHpEnd: +sim.boss.hpFrac.toFixed(2),
    kills: sim.kills, rings: sim.rings, ringShare: +((ring?.frac ?? 0) + (fus?.frac ?? 0)).toFixed(3),
    dmgTaken: Math.round(sim.dmgTaken), healed: Math.round(sim.healed), hits: sim.hits, level: sim.level,
    picks: [...sim.upLv.entries()].map(([k, v]) => `${k}${v}`).concat(sim.weapons.map((w) => `${sim.cfg.content.weapons[w.idx].id}${w.level}`)),
  };
}

/**
 * Denge hedefleri (S14 kararı). Bot kötümser bir vekildir: hedefler "halka oynamak gerekli ve ödüllü" ilkesini denetler.
 * `balance.test.ts` (BALANCE=1) bunları birkaç tohumla sınar; ayar değişip hedef dışına çıkılırsa test kırılır.
 */
export const BALANCE_TARGETS = {
  /** 2. seviyeye çıkış (sn, halkacı ortalaması): oyun hemen ödül versin ama kart yağmuru olmasın. */
  level2: [6, 20] as const,
  /** 5. dakika sonundaki seviye (halkacı ortalaması). */
  levelAt5: [10, 18] as const,
  /** Halkacıda halkanın hasar payı en az. */
  ringShare: 0.35,
  /** Ara boss savaşı (sn, halkacı ortalaması) ve halkacının ara boss'u yenme oranı. */
  midBossFight: [15, 75] as const,
  midBossKill: 0.8,
  /** Halkasız oyuncu boss'u yenemez (boss yalnız halkayla tam hasar alır). */
  kiterMidKill: 0,
  /** Beceri farkı: halkacı ortalamada ortadan en az bu kadar sn uzun yaşar. */
  skillGap: 120,
  /** Ölümsüz halkacı final boss'u en az bu oranda yener ve savaş bu aralıkta sürer (bot boss çevresinde kalabalıkta
   *  zorlanır: S14 ölçümünde 6 tohumun 3'ü, 4 tohumun 1'i; insan için daha kolay olmalı). */
  finalKillImmortal: 0.25,
  finalBossFight: [35, 140] as const,
};

export function summarize(runs: BalanceRun[]) {
  const n = runs.length || 1;
  const won = runs.filter((r) => r.result === 'won').length;
  const avg = (f: (r: BalanceRun) => number) => runs.reduce((s, r) => s + f(r), 0) / n;
  const fights = (k: number) => runs.map((r) => r.boss[k]).filter((b) => b && b.killT >= 0).map((b) => b.killT - b.spawnT);
  const mean = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
  return {
    runs: runs.length,
    winRate: won / n,
    avgEndT: avg((r) => r.endT),
    avgLevel2: avg((r) => r.levelT[2] ?? 999),
    avgLevel5: mean(runs.map((r) => r.levelAt[4]).filter((v) => v !== undefined)),
    avgLevel10: mean(runs.map((r) => r.levelAt[9]).filter((v) => v !== undefined)),
    ringShare: avg((r) => r.ringShare),
    midFight: mean(fights(0)),
    finalFight: mean(fights(1)),
    finalKilled: fights(1).length / n,
    midKilled: fights(0).length / n,
    dmgTaken: avg((r) => r.dmgTaken),
    healed: avg((r) => r.healed),
  };
}

export function balanceMarkdown(all: Record<string, BalanceRun[]>): string {
  const rows = Object.entries(all).map(([style, runs]) => {
    const s = summarize(runs);
    const f = (v: number, d = 0) => (Number.isFinite(v) ? v.toFixed(d) : '-');
    return `| ${style} | ${s.runs} | %${f(s.winRate * 100)} | ${f(s.avgEndT)} | ${f(s.avgLevel2, 1)} | ${f(s.avgLevel5, 1)} / ${f(s.avgLevel10, 1)} | %${f(s.ringShare * 100)} | ${f(s.midFight)} (%${f(s.midKilled * 100)}) | ${f(s.finalFight)} (%${f(s.finalKilled * 100)}) | ${f(s.dmgTaken)} / ${f(s.healed)} |`;
  });
  const detail = Object.values(all).flat().map((r) =>
    `| ${r.style} | ${r.seed} | ${r.result} ${r.endT} | ${r.levelAt.join(' ')} | ${r.hpAt.join(' ')} | ${r.aliveAt.join(' ')} | ${r.boss.map((b) => `${b.spawnT}→${b.killT}`).join(', ')} | ${r.kills} | ${r.rings} | %${Math.round(r.ringShare * 100)} |`);
  return [
    '### Denge raporu',
    '| Tip | Run | Kazanma | Ort. süre sn | Sv2 sn | Sv @5 / @10 dk | Halka payı | Ara boss sn (yenilen) | Final sn (yenilen) | Alınan / iyileşen |',
    '|---|---|---|---|---|---|---|---|---|---|',
    ...rows,
    '',
    '| Tip | Tohum | Sonuç | Seviye/dk | Can/dk | Düşman/dk | Boss çıkış→ölüm | Öldürme | Halka | Halka payı |',
    '|---|---|---|---|---|---|---|---|---|---|',
    ...detail,
  ].join('\n');
}

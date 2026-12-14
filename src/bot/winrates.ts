/**
 * Kazanma oranı ölçümü (S47): karakter × harita ve başlangıç silahı için bot koşuları, özet ve uyarılar.
 * İş listesi deterministik; `scripts/kazanma.ts` işleri çekirdeklere böler, sonuçları burada birleştirir.
 */
import type { Content } from '../content';
import type { SimConfig } from '../game/sim';
import type { BalanceRun, BotStyle } from './balance';

export interface WinJob { group: 'karakter' | 'harita' | 'silah' | 'oyuncu'; key: string; style: BotStyle; seed: number; cfg: Partial<SimConfig> }
export interface WinResult { job: WinJob; run: BalanceRun }

/** Taban silahlar: evrim değil, yük testi değil. */
export function baseWeapons(c: Content): string[] {
  return c.weapons.filter((w) => !w.evolvedFrom && w.behavior !== 'loadtest').map((w) => w.id);
}

export function winJobs(c: Content, seeds = 3): WinJob[] {
  const jobs: WinJob[] = [];
  const S = Array.from({ length: seeds }, (_, k) => k + 1);
  // Her karakter her haritada (aynı işler hem karakter hem harita tablosuna girer)
  for (const ch of c.characters) for (const m of c.maps) for (const seed of S)
    jobs.push({ group: 'karakter', key: ch.id, style: 'halkaci', seed, cfg: { character: ch.id, map: m.id } });
  // Başlangıç silahı: Gezgin, Gece Bozkırı, silah zorlanır (sonra bot başka silah da alabilir)
  for (const w of baseWeapons(c)) for (const seed of [...S, seeds + 1])
    jobs.push({ group: 'silah', key: w, style: 'halkaci', seed, cfg: { character: 'gezgin', map: 'gece-bozkiri', weapons: [w] } });
  // Daha zayıf oyuncu ("orta" bot) karakter sıralamasını değiştiriyor mu?
  for (const ch of c.characters) for (const seed of S.slice(0, 2))
    jobs.push({ group: 'oyuncu', key: ch.id, style: 'orta', seed, cfg: { character: ch.id, map: 'gece-bozkiri' } });
  return jobs;
}

export interface WinRow { key: string; n: number; win: number; meanT: number; medT: number; reachFinal: number; level: number; ring: number }

export function winRow(key: string, runs: BalanceRun[]): WinRow {
  const n = runs.length || 1;
  const ts = runs.map((r) => r.endT).sort((a, b) => a - b);
  return {
    key, n: runs.length,
    win: runs.filter((r) => r.result === 'won').length / n,
    meanT: ts.reduce((s, v) => s + v, 0) / n,
    medT: ts.length ? (ts[(ts.length - 1) >> 1] + ts[ts.length >> 1]) / 2 : 0,
    reachFinal: runs.filter((r) => r.boss.length >= 2).length / n,
    level: runs.reduce((s, r) => s + r.level, 0) / n,
    ring: runs.reduce((s, r) => s + r.ringShare, 0) / n,
  };
}

/** Uyarı: ortalama süre grubun ortalamasından ±%12'den, kazanma oranı ±25 puandan fazla saparsa. */
export const OUTLIER = { time: 0.12, win: 0.25 };
export function outliers(rows: WinRow[]): Map<string, string> {
  const out = new Map<string, string>();
  if (rows.length < 2) return out;
  const mt = rows.reduce((s, r) => s + r.meanT, 0) / rows.length, mw = rows.reduce((s, r) => s + r.win, 0) / rows.length;
  for (const r of rows) {
    const dt = (r.meanT - mt) / mt, dw = r.win - mw;
    if (dt > OUTLIER.time || dw > OUTLIER.win) out.set(r.key, 'güçlü');
    else if (dt < -OUTLIER.time || dw < -OUTLIER.win) out.set(r.key, 'zayıf');
  }
  return out;
}

export function groupRows(results: WinResult[], group: WinJob['group'], by: (j: WinJob) => string = (j) => j.key): WinRow[] {
  const m = new Map<string, BalanceRun[]>();
  for (const r of results) if (r.job.group === group) { const k = by(r.job); if (!m.has(k)) m.set(k, []); m.get(k)!.push(r.run); }
  return [...m].map(([k, runs]) => winRow(k, runs));
}

const fmtT = (sec: number) => { const s = Math.round(sec); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const pct = (v: number) => `%${Math.round(v * 100)}`;

export function winTable(title: string, rows: WinRow[], names: (k: string) => string): string {
  const flag = outliers(rows);
  const sorted = [...rows].sort((a, b) => b.meanT - a.meanT || b.win - a.win);
  return [`### ${title}`, '', '| | Koşu | Kazanma | Ort. süre | Medyan | Finale ulaşma | Seviye | Halka payı | Not |', '|---|---|---|---|---|---|---|---|---|',
    ...sorted.map((r) => `| ${names(r.key)} | ${r.n} | ${pct(r.win)} | ${fmtT(r.meanT)} | ${fmtT(r.medT)} | ${pct(r.reachFinal)} | ${r.level.toFixed(1)} | ${pct(r.ring)} | ${flag.get(r.key) === 'güçlü' ? '⚠ güçlü' : flag.get(r.key) === 'zayıf' ? '⚠ zayıf' : ''} |`), ''].join('\n');
}

/** Tüm rapor (markdown). */
export function winReport(c: Content, results: WinResult[], meta: string): string {
  const nm = (k: string) => c.characters.find((x) => x.id === k)?.name ?? c.maps.find((x) => x.id === k)?.name ?? c.weapons.find((x) => x.id === k)?.name ?? k;
  const all = winRow('hepsi', results.filter((r) => r.job.group === 'karakter').map((r) => r.run));
  const chars = groupRows(results, 'karakter');
  const maps = groupRows(results, 'karakter', (j) => String(j.cfg.map));
  const weapons = groupRows(results, 'silah');
  const weaker = groupRows(results, 'oyuncu');
  // karakter × harita ortalama süre ızgarası
  const grid = [`### Karakter × harita (ortalama süre, kazanma)`, '', `| | ${c.maps.map((m) => m.name).join(' | ')} |`, `|---|${c.maps.map(() => '---').join('|')}|`,
    ...c.characters.map((ch) => `| ${ch.name} | ${c.maps.map((m) => {
      const runs = results.filter((r) => r.job.group === 'karakter' && r.job.key === ch.id && r.job.cfg.map === m.id).map((r) => r.run);
      const w = winRow('', runs);
      return runs.length ? `${fmtT(w.meanT)} · ${pct(w.win)}` : '–';
    }).join(' | ')} |`), ''].join('\n');
  return [`# Kazanma oranları (S47, S48)`, '', meta, '',
    `Tüm karakter koşuları: ${all.n} koşu, kazanma ${pct(all.win)}, ortalama süre ${fmtT(all.meanT)}, finale ulaşma ${pct(all.reachFinal)}.`, '',
    `⚠: ortalama süre grup ortalamasından ±%${OUTLIER.time * 100}'den ya da kazanma ±${OUTLIER.win * 100} puandan fazla sapıyor.`, '',
    winTable('Karakterler (halkacı bot, 4 harita)', chars, nm), winTable('Haritalar (tüm karakterler)', maps, nm), grid,
    winTable('Başlangıç silahı (Gezgin, Gece Bozkırı)', weapons, nm), winTable('Karakterler, zayıf oyuncu ("orta" bot, Gece Bozkırı)', weaker, nm)].join('\n');
}

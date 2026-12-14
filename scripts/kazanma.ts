/**
 * Kazanma oranı ölçümü (S47): `npm run kazanma` ya da `npm run kazanma -- <tohum> <çekirdek>`.
 * İşleri çekirdek sayısı kadar alt sürece böler (`--part k/n`), sonuçları birleştirip `KAZANMA_ORANLARI.md`ye yazar.
 */
import { writeFileSync, readFileSync, mkdirSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { CONTENT } from '../src/content';
import { runBalance } from '../src/bot/balance';
import { winJobs, winReport, type WinResult } from '../src/bot/winrates';

const args = process.argv.slice(2);
const partArg = args.indexOf('--part');
const seeds = Number(args.find((a) => /^\d+$/.test(a)) ?? 3);
const jobs = winJobs(CONTENT, seeds);
const TMP = '.kazanma';

if (partArg >= 0) {
  const [k, n] = args[partArg + 1].split('/').map(Number);
  const out: WinResult[] = [];
  jobs.forEach((job, i) => {
    if (i % n !== k) return;
    out.push({ job, run: runBalance(job.style, job.seed, 660, job.cfg) });
    process.stdout.write('.');
  });
  writeFileSync(`${TMP}/part${k}.json`, JSON.stringify(out));
} else {
  const n = Number(args.filter((a) => /^\d+$/.test(a))[1] ?? cpus().length);
  mkdirSync(TMP, { recursive: true });
  const t0 = Date.now();
  console.log(`${jobs.length} koşu, ${n} süreç`);
  await Promise.all(Array.from({ length: n }, (_, k) => new Promise<void>((res, rej) => {
    const p = spawn('npx', ['vite-node', 'scripts/kazanma.ts', String(seeds), '--part', `${k}/${n}`], { stdio: ['ignore', 'inherit', 'inherit'] });
    p.on('exit', (code) => (code === 0 ? res() : rej(new Error(`süreç ${k} çıkış ${code}`))));
  })));
  const results: WinResult[] = Array.from({ length: n }, (_, k) => JSON.parse(readFileSync(`${TMP}/part${k}.json`, 'utf8')) as WinResult[]).flat();
  rmSync(TMP, { recursive: true, force: true });
  const md = winReport(CONTENT, results, `Bot ölçümü: ${results.length} koşu, ${seeds} tohum (silahlarda ${seeds + 1}), mühürsüz, ruh ağacı yok, en çok 11 dk. Süre ${Math.round((Date.now() - t0) / 1000)} sn.`);
  writeFileSync('KAZANMA_ORANLARI.md', md + '\n');
  console.log('\n' + md);
}

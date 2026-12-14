/**
 * Hızlı kip ölçümü (S52): `npm run hizli` ya da `npm run hizli -- <tohum> <çekirdek>`.
 * Aynı karakter × harita × tohum işlerini normal ve hızlı kipte koşturur; kazanma, süre (final boss'a göre oran) ve seviyeyi karşılaştırır.
 */
import { writeFileSync, readFileSync, mkdirSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { CONTENT, QUICK_SCALE } from '../src/content';
import { runBalance, type BalanceRun } from '../src/bot/balance';

const args = process.argv.slice(2);
const partArg = args.indexOf('--part');
const seeds = Number(args.find((a) => /^\d+$/.test(a)) ?? 1);
const TMP = '.hizli';
interface Job { quick: boolean; character: string; map: string; seed: number }
const jobs: Job[] = [];
for (const quick of [false, true]) for (const ch of CONTENT.characters) for (const m of CONTENT.maps) for (let s = 1; s <= seeds; s++)
  jobs.push({ quick, character: ch.id, map: m.id, seed: s });

if (partArg >= 0) {
  const [k, n] = args[partArg + 1].split('/').map(Number);
  const out: { job: Job; run: BalanceRun }[] = [];
  jobs.forEach((job, i) => {
    if (i % n !== k) return;
    const maxSec = job.quick ? 660 * QUICK_SCALE + 60 : 660; // finalden sonra eşit savaş payı
    out.push({ job, run: runBalance('halkaci', job.seed, maxSec, { character: job.character, map: job.map, quick: job.quick }) });
    process.stdout.write('.');
  });
  writeFileSync(`${TMP}/part${k}.json`, JSON.stringify(out));
} else {
  const n = Number(args.filter((a) => /^\d+$/.test(a))[1] ?? cpus().length);
  mkdirSync(TMP, { recursive: true });
  const t0 = Date.now();
  console.log(`${jobs.length} koşu, ${n} süreç`);
  await Promise.all(Array.from({ length: n }, (_, k) => new Promise<void>((res, rej) => {
    const p = spawn('npx', ['vite-node', 'scripts/hizli.ts', String(seeds), '--part', `${k}/${n}`], { stdio: ['ignore', 'inherit', 'inherit'] });
    p.on('exit', (code) => (code === 0 ? res() : rej(new Error(`süreç ${k} çıkış ${code}`))));
  })));
  const all = Array.from({ length: n }, (_, k) => JSON.parse(readFileSync(`${TMP}/part${k}.json`, 'utf8')) as { job: Job; run: BalanceRun }[]).flat();
  rmSync(TMP, { recursive: true, force: true });
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  const row = (label: string, rs: BalanceRun[], fin: number) => {
    const n = rs.length || 1, mean = (f: (r: BalanceRun) => number) => rs.reduce((s, r) => s + f(r), 0) / n;
    const won = rs.filter((r) => r.result === 'won');
    const fight = won.length ? won.reduce((s, r) => s + (r.boss[1]?.killT ?? 0) - (r.boss[1]?.spawnT ?? 0), 0) / won.length : 0;
    return `| ${label} | ${rs.length} | %${Math.round(won.length / n * 100)} | ${fmt(mean((r) => r.endT))} | %${Math.round(mean((r) => r.endT) / fin * 100)} | %${Math.round(rs.filter((r) => r.boss.length >= 2).length / n * 100)} | ${Math.round(fight)} sn | ${mean((r) => r.level).toFixed(1)} | ${Math.round(mean((r) => r.kills))} |`;
  };
  const lines = ['| | Koşu | Kazanma | Ort. süre | Süre / final saati | Finale ulaşma | Final savaşı | Seviye | Öldürme |', '|---|---|---|---|---|---|---|---|---|'];
  const fin = (q: boolean) => 540 * (q ? QUICK_SCALE : 1);
  for (const q of [false, true]) lines.push(row(q ? 'Hızlı' : 'Normal', all.filter((r) => r.job.quick === q).map((r) => r.run), fin(q)));
  for (const ch of CONTENT.characters) for (const q of [false, true])
    lines.push(row(`${ch.name} ${q ? 'hızlı' : 'normal'}`, all.filter((r) => r.job.quick === q && r.job.character === ch.id).map((r) => r.run), fin(q)));
  for (const m of CONTENT.maps) for (const q of [false, true])
    lines.push(row(`${m.name} ${q ? 'hızlı' : 'normal'}`, all.filter((r) => r.job.quick === q && r.job.map === m.id).map((r) => r.run), fin(q)));
  const md = `# Hızlı kip ölçümü (S52)\n\nBot (halkacı), ${seeds} tohum, 6 karakter × 4 harita, mühürsüz. Süre ${Math.round((Date.now() - t0) / 1000)} sn.\n\n${lines.join('\n')}\n`;
  writeFileSync('HIZLI_KIP.md', md);
  console.log('\n' + md);
}

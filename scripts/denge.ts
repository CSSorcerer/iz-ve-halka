/**
 * Denge raporu (S14): `npm run denge` ya da `npm run denge -- <tohumSayısı> [tip]`.
 * Her oyuncu tipi için N tohumla tam run koşar; ayrıca ölümsüz halkacıyla final savaşını ölçer. Tablo `denge-raporu.md`ye yazılır.
 */
import { writeFileSync } from 'node:fs';
import { runBalance, balanceMarkdown, immortalContent, BOT_STYLES, type BalanceRun } from '../src/bot/balance';

const n = Number(process.argv[2] ?? 6);
const only = process.argv[3];
const all: Record<string, BalanceRun[]> = {};
for (const style of BOT_STYLES) {
  if (only && style !== only) continue;
  all[style] = [];
  for (let s = 1; s <= n; s++) all[style].push(runBalance(style, s));
}
if (!only || only === 'olumsuz') {
  all['halkaci (ölümsüz)'] = [];
  for (let s = 1; s <= n; s++) all['halkaci (ölümsüz)'].push(runBalance('halkaci', s, 780, { content: immortalContent() }));
}
const md = balanceMarkdown(all);
writeFileSync('denge-raporu.md', md + '\n');
console.log(md);

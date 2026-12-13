import { describe, it, expect } from 'vitest';
import { writeFileSync } from 'node:fs';
import { runBot, reportMarkdown } from './bot';

describe('bot oyuncu', () => {
  it('30 sn: hatasız, deterministik', () => {
    const a = runBot(30), b = runBot(30);
    expect(a.errors).toEqual([]);
    expect(a.checksum).toBe(b.checksum);
    expect(a.kills).toBeGreaterThan(0);
    expect(a.rings).toBeGreaterThan(5);
    expect(a.level).toBeGreaterThan(1);
    expect(a.gems).toBeGreaterThan(0);
    expect(a.avgTickMs).toBeLessThan(8);
  });
  // Tam 10 dk run: CI'da BOT_FULL=1 ile çalışır, rapor dosyaya yazılır.
  it.skipIf(!process.env.BOT_FULL)('10 dk run + rapor', () => {
    const r = runBot(600, { seed: 7, waves: true });
    writeFileSync('bot-report.json', JSON.stringify(r, null, 2));
    writeFileSync('bot-report.md', reportMarkdown(r));
    console.log(reportMarkdown(r));
    expect(r.errors).toEqual([]);
    expect(r.rejected.enemies).toBe(0);
    expect(r.rings).toBeGreaterThan(50);
    expect(r.avgTickMs).toBeLessThan(8);
  }, 300000);
});

// Telefon performans ölçümü (Playwright + CDP CPU kısma). Önce: npm run build && npx vite preview --port 4173
// Yazılım WebGL kullanır: GPU süreleri gerçek telefonu temsil ETMEZ; JS (sim + çizim hazırlığı) ve kalite basamağı davranışı içindir.
// Kullanım: node scripts/telefon-perf.cjs [kısma=1,4,6] [düşman=450]
const { chromium } = require('playwright');
const throttles = (process.argv[2] || '1,4,6').split(',').map(Number);
const N = Number(process.argv[3] || 450);
const configs = [
  { ad: 'yüksek', quality: 'high', fps: 60 },
  { ad: 'otomatik', quality: 'auto', fps: 60 },
  { ad: 'düşük', quality: 'low', fps: 60 },
  { ad: 'düşük+30fps', quality: 'low', fps: 30 },
];
(async () => {
  const b = await chromium.launch();
  const rows = [];
  for (const th of throttles) for (const c of configs) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    const p = await ctx.newPage();
    const url = `http://localhost:4173/?menu=0&seed=1&n=${N}&b=200&debug=2&mortal=0`;
    await p.goto(url); await p.waitForFunction(() => window.__sim);
    await p.evaluate(([q, f]) => { __save.data.settings.quality = q; __save.data.settings.fps = f; __save.save(); }, [c.quality, c.fps]);
    await p.goto(url); await p.waitForFunction(() => window.__sim);
    const cdp = await ctx.newCDPSession(p);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: th });
    await p.waitForTimeout(c.quality === 'auto' ? 20000 : 6000); // otomatik kalite otursun
    const r = await p.evaluate(() => new Promise((res) => {
      let n = 0; const t0 = performance.now();
      const loop = () => { n++; if (performance.now() - t0 < 5000) requestAnimationFrame(loop); else res({ fps: n / ((performance.now() - t0) / 1000), st: __perf.frameStats(), top: __perf.top(2) }); };
      requestAnimationFrame(loop);
    }));
    const dpr = await p.evaluate(() => __app.renderer.resolution);
    rows.push(`| ${th}x | ${c.ad} | ${r.fps.toFixed(1)} | ${r.st.avg.toFixed(1)} | ${r.st.p95.toFixed(0)} | ${r.st.hitches} | ${dpr} | ${r.top} |`);
    console.log(rows[rows.length - 1]);
    await ctx.close();
  }
  console.log('\n| CPU kısma | profil | rAF FPS | ort ms | %95 ms | takılma | çözünürlük | en pahalı aşamalar |\n|---|---|---|---|---|---|---|---|\n' + rows.join('\n'));
  await b.close();
})();

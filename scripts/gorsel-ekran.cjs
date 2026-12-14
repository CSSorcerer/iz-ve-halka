// Görsel önce/sonra ekran görüntüsü (Playwright). Önce: npm run build && npx vite preview --port 4173
// Kullanım: node scripts/gorsel-ekran.cjs <çıktı klasörü> [etiket=once] [haritalar=gece-bozkiri,...] [boss evresi: yok | 0 | 1 | 2]
// Boss evresi verilirse haritanın ilk boss'u oyuncunun yakınına çıkarılır ve o evreye alınır (yalnız görüntü için, debug).
// Her harita için 390×844 (dikey) ve 844×390 (yatay), DPR 2; sabit tohum, ~20 sn oyun (4x hız), oyuncu daire çizer, oyuncu sağa-aşağı yürür, sonra duraklatılır.
const { chromium } = require('playwright');
const [, , out = '.', tag = 'once', mapsArg, bossPhase] = process.argv;
const maps = (mapsArg || 'gece-bozkiri,sutunlar-tapinagi,lav-ovasi,buz-golu').split(',');
const sizes = { dikey: { width: 390, height: 844 }, yatay: { width: 844, height: 390 } };
(async () => {
  const b = await chromium.launch();
  for (const map of maps) for (const [ad, vp] of Object.entries(sizes)) {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const p = await ctx.newPage();
    const errs = [];
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:4173/?menu=0&seed=5&debug=0&mortal=0&cards=0&quick=0&ghost=0&map=${map}`);
    await p.waitForFunction(() => window.__sim);
    await p.evaluate(() => { __time.speed = 4; });
    await p.waitForTimeout(3000); // düşmanlar birikir
    for (let lap = 0; lap < 2; lap++) for (const [k1, k2] of [['d', null], ['d', 's'], ['s', null], ['s', 'a'], ['a', null], ['a', 'w'], ['w', null], ['w', 'd']]) { // daire çiz: halka kapanır
      await p.keyboard.down(k1); if (k2) await p.keyboard.down(k2);
      await p.waitForTimeout(110);
      await p.keyboard.up(k1); if (k2) await p.keyboard.up(k2);
    }
    await p.keyboard.down('d'); await p.waitForTimeout(250); await p.keyboard.up('d');
    if (bossPhase !== undefined && bossPhase !== '') {
      await p.evaluate((ph) => {
        const s = __sim, k = s.cfg.content.bosses.findIndex((b) => s.map.bosses?.includes(b.id));
        s.boss.spawn(Math.max(0, k));
        const i = s.boss.index, c = s.p.enemies.c;
        c.x[i] = c.px[i] = s.player.x + 170; c.y[i] = c.py[i] = s.player.y - 120;
        s.boss.phase = Number(ph);
      }, bossPhase);
      await p.waitForTimeout(600);
    }
    await p.evaluate(() => { __time.paused = true; });
    await p.waitForTimeout(300);
    const file = `${out}/${tag}-${map}-${ad}.png`;
    await p.screenshot({ path: file });
    const n = await p.evaluate(() => __sim.p.enemies.count);
    console.log(file, 'düşman', n, errs.length ? 'HATA ' + errs.join(' | ') : 'hata yok');
    await ctx.close();
  }
  await b.close();
})();

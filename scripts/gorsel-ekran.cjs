// Görsel önce/sonra ekran görüntüsü (Playwright). Önce: npm run build && npx vite preview --port 4173
// Kullanım: node scripts/gorsel-ekran.cjs <çıktı klasörü> [etiket=once] [haritalar=gece-bozkiri,...] [boss evresi: yok | 0 | 1 | 2]
// KALITE=high|low|auto ortam değişkeni kaliteyi sabitler.
// BUYU=<sn>: duraklatınca dört elementin halka kapanışını <sn> yaşında gösterir (büyü efekti karşılaştırması).
// HALKA=<ms> ortam değişkeni: halka kapanışından <ms> sonra duraklatır (büyü efektleri için).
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
    if (process.env.KALITE) { // KALITE=high|low|auto: kaydedip yeniden yükle (yazılım GPU'da otomatik kip hemen düşer)
      await p.evaluate((q) => { __save.data.settings.quality = q; __save.save(); }, process.env.KALITE);
      await p.reload(); await p.waitForFunction(() => window.__sim);
    }
    await p.evaluate(() => { __time.speed = 4; });
    await p.waitForTimeout(3000); // düşmanlar birikir
    for (let lap = 0; lap < 2; lap++) for (const [k1, k2] of [['d', null], ['d', 's'], ['s', null], ['s', 'a'], ['a', null], ['a', 'w'], ['w', null], ['w', 'd']]) { // daire çiz: halka kapanır
      await p.keyboard.down(k1); if (k2) await p.keyboard.down(k2);
      await p.waitForTimeout(110);
      await p.keyboard.up(k1); if (k2) await p.keyboard.up(k2);
    }
    await p.keyboard.down('d'); await p.waitForTimeout(250); await p.keyboard.up('d');
    if (process.env.HALKA) { // halka kapanış anını yakala: gerçek hızda bir tur daha, kapanınca kısa süre sonra duraklat
      await p.evaluate(() => { __time.speed = 1; });
      const r0 = await p.evaluate(() => __sim.rings);
      for (let lap = 0; lap < 6; lap++) {
        for (const [k1, k2] of [['d', null], ['d', 's'], ['s', null], ['s', 'a'], ['a', null], ['a', 'w'], ['w', null], ['w', 'd']]) {
          await p.keyboard.down(k1); if (k2) await p.keyboard.down(k2);
          await p.waitForTimeout(300);
          await p.keyboard.up(k1); if (k2) await p.keyboard.up(k2);
          if (await p.evaluate((r) => __sim.rings > r, r0)) break;
        }
        if (await p.evaluate((r) => __sim.rings > r, r0)) break;
      }
      await p.waitForTimeout(Number(process.env.HALKA) || 180);
    }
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
    if (process.env.BUYU) { // BUYU=<sn>: duraklatılmış sahneye 4 elementten birer halka kapanışı yaz (yalnız görüntü; sim ilerlemez)
      await p.evaluate((ageS) => {
        const s = __sim, els = s.cfg.content.ring.elements, pl = s.player, slots = s.ringFx.length;
        const spots = [[-150, -150], [150, -150], [-150, 150], [150, 150]];
        els.slice(0, 4).forEach((el, k) => {
          const ev = s.ringFx[(s.rings + k) % slots], R = 85, n = 24;
          ev.tick = s.tick - Math.round(ageS * 60); ev.n = n; ev.cx = pl.x + spots[k][0]; ev.cy = pl.y + spots[k][1]; ev.r = R;
          ev.caught = 12; ev.elem = k; ev.color = el.color;
          for (let q = 0; q < n; q++) { ev.xs[q] = ev.cx + Math.cos(q / n * Math.PI * 2) * R; ev.ys[q] = ev.cy + Math.sin(q / n * Math.PI * 2) * R; }
        });
      }, Number(process.env.BUYU) || 0.2);
    }
    await p.waitForTimeout(300);
    const file = `${out}/${tag}-${map}-${ad}.png`;
    await p.screenshot({ path: file });
    const n = await p.evaluate(() => __sim.p.enemies.count);
    console.log(file, 'düşman', n, errs.length ? 'HATA ' + errs.join(' | ') : 'hata yok');
    await ctx.close();
  }
  await b.close();
})();

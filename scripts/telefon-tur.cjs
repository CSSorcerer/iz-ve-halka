// Telefon boyutunda tam run turu (Playwright). Önce: npm run build && npx vite preview --port 4173
// Kullanım: node scripts/telefon-tur.cjs [dikey|yatay] [olum|zafer]
const { chromium, devices } = require('playwright');
const [, , orient = 'dikey', mode = 'zafer'] = process.argv;
const size = orient === 'yatay' ? { width: 844, height: 390 } : { width: 390, height: 844 };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: size, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  const errs = [], log = (...a) => console.log(`[${orient}/${mode}]`, ...a);
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push('pageerror ' + e.message));
  await p.goto('http://localhost:4173/?menu=0&seed=3&quick=1&debug=2');
  await p.waitForFunction(() => window.__sim, null, { timeout: 15000 });
  const overflow = async (what) => {
    const bad = await p.evaluate(() => [...document.querySelectorAll('.rn.open, #cards.open, #cards[style*="flex"], #cards')].map((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return cs.display === 'none' || r.width === 0 ? null : { id: e.id || e.className, top: r.top, bottom: r.bottom, h: innerHeight, scroll: e.scrollHeight > e.clientHeight, ov: cs.overflowY }; }).filter(Boolean));
    for (const x of bad) if (x.top < -1 || (x.bottom > x.h + 1 && x.ov === 'visible')) errs.push(`taşma ${what}: ${JSON.stringify(x)}`);
  };
  await p.evaluate((m) => { __sim.god = m === 'zafer'; __time.speed = 8; }, mode);
  let picks = 0, boss = false, ended = null, tries = 0;
  const seen = new Set();
  while (!ended && tries++ < 4000) {
    const s = await p.evaluate(() => ({ offer: !!__sim.offer, ended: __sim.ended, t: __sim.wave?.t ?? 0, bosses: __sim.p.enemies.count, lvl: __sim.level }));
    if (s.ended) { ended = s.ended; break; }
    if (s.offer) {
      await overflow('kart');
      const c = p.locator('#cards .card').first();
      if (picks === 0) await p.screenshot({ path: `/tmp/claude-0/s/967894027492/scratchpad/kart-${orient}.png` });
      await c.click({ timeout: 3000 }).catch((e) => errs.push('kart tıklanamadı ' + e.message.split('\n')[0]));
      picks++;
    }
    if (mode === 'zafer') { // oyuncuyu hareket ettir
      await p.keyboard.down('d'); await p.waitForTimeout(150); await p.keyboard.up('d');
      await p.keyboard.down('s'); await p.waitForTimeout(150); await p.keyboard.up('s');
    } else await p.waitForTimeout(150);
    if (tries % 40 === 0) log('t', await p.evaluate(() => ({ t: Math.round(__sim.wave.t), lvl: __sim.level, hp: Math.round(__sim.hp), en: __sim.p.enemies.count })));
    const bs = await p.evaluate(() => { try { return __sim.boss.spawned > 0 ? 1 : 0; } catch { return 0; } });
    if (mode === 'zafer' && await p.evaluate(() => __sim.wave.t > 175 && __sim.boss.active >= 0 && (__sim.tick % 7 === 0 || true))) { // boss'u öldür (pasif oyuncu yenemez); akışı test eder
      await p.waitForTimeout(1500);
      await p.evaluate(() => { const e = __sim.p.enemies, i = __sim.boss.index; if (i >= 0) { e.kill(i); e.flush(); __sim.boss.onDeath(); } });
    }
    if (bs && !boss) { boss = true; log('boss göründü'); }
    if (picks === 5 && !seen.has('pause')) { // duraklatma + devam
      seen.add('pause');
      await p.keyboard.press('p'); await p.waitForTimeout(300);
      await overflow('duraklatma'); await p.screenshot({ path: `/tmp/claude-0/s/967894027492/scratchpad/pause-${orient}.png` });
      const t0 = await p.evaluate(() => __sim.tick); await p.waitForTimeout(500);
      const t1 = await p.evaluate(() => __sim.tick);
      if (t1 !== t0) errs.push('duraklatmada sim ilerledi');
      await p.locator('.rn.open button.main').click();
      await p.waitForTimeout(300);
      if (await p.evaluate(() => __time.paused)) errs.push('devamda zaman hâlâ durmuş');
    }
    if (picks === 8 && !seen.has('save')) { // kayıt + yeniden yükle
      seen.add('save');
      await p.keyboard.press('p'); await p.waitForTimeout(200);
      await p.getByText('Kaydet', { exact: false }).first().click().catch(() => {});
      await p.waitForTimeout(300);
      const lv = await p.evaluate(() => __sim.level);
      await p.reload();
      const asking = await p.getByText('Devam et').first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
      log('kayıttan devam sorusu görünüyor:', asking, 'önceki seviye', lv);
      if (!asking) errs.push('kayıtlı run sorusu çıkmadı');
      else { await p.getByText('Devam et').first().click(); await p.waitForFunction(() => window.__sim, null, { timeout: 15000 }); await p.waitForTimeout(500); const lv2 = await p.evaluate(() => __sim.level); log('devam sonrası seviye', lv2); if (lv2 !== lv) errs.push(`devamda seviye ${lv} → ${lv2}`); }
      await p.evaluate((m) => { __sim.god = m === 'zafer'; __time.speed = 8; }, mode);
    }
  }
  log('bitti:', ended, 'kart', picks, 'boss', boss);
  await p.waitForTimeout(800);
  await overflow('son ekran');
  await p.screenshot({ path: `/tmp/claude-0/s/967894027492/scratchpad/son-${orient}-${mode}.png` });
  if (!ended) errs.push('run bitmedi');
  console.log(errs.length ? 'HATALAR:\n' + [...new Set(errs)].join('\n') : 'hata yok');
  await b.close();
})();

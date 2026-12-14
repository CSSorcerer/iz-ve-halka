import { describe, it, expect } from 'vitest';
import { AutoQuality, AQ, QUALITY_LEVELS, resolveQuality, lowBattery, SAVER_LEVEL, LOW_LEVEL, startLevel } from './quality';
import { sanitizeSettings, defaultSave } from './save';

/** `sec` saniye boyunca `ms` aralıklı kare besler; değişim sayısını döndürür. */
const run = (q: AutoQuality, clock: { t: number }, sec: number, ms: number, work = 2) => {
  let changes = 0;
  for (const end = clock.t + sec * 1000; clock.t < end; clock.t += ms) if (q.feed(clock.t, ms, work)) changes++;
  return changes;
};

describe('S45 otomatik kalite', () => {
  it('basamaklar sırayla ucuzlar', () => {
    for (let k = 1; k < QUALITY_LEVELS.length; k++) {
      const a = QUALITY_LEVELS[k - 1], b = QUALITY_LEVELS[k];
      expect(b.res <= a.res && b.fx <= a.fx && b.fps <= a.fps).toBe(true);
      expect(b.res < a.res || b.fx < a.fx || b.fps < a.fps).toBe(true);
    }
  });
  it('hedef tutuyorsa değişmez; ısınma süresinde ölçmez', () => {
    const q = new AutoQuality(), c = { t: 0 };
    q.hold(0);
    expect(run(q, c, 2.5, 40)).toBe(0); // ısınmada yavaş kareler sayılmaz
    expect(run(q, c, 30, 16.7)).toBe(0);
    expect(q.level).toBe(0);
  });
  it('yetişemeyince adım adım düşer, en sonda 30 FPS', () => {
    const q = new AutoQuality(), c = { t: 0 };
    run(q, c, 2 * AQ.window * AQ.downAfter / 1000 + 0.5, 25);
    expect(q.level).toBe(1);
    run(q, c, 60, 25);
    expect(q.level).toBe(QUALITY_LEVELS.length - 1);
    expect(q.current.fps).toBe(30);
  });
  it('tek takılma (sekme dönüşü gibi uzun kare) düşürmez', () => {
    const q = new AutoQuality(), c = { t: 0 };
    for (let k = 0; k < 600; k++) { c.t += k % 100 === 50 ? 400 : 16.7; q.feed(c.t, k % 100 === 50 ? 400 : 16.7, 2); }
    expect(q.level).toBe(0);
  });
  it('rahatlayınca yükselir; iki kez tutmayan basamak bir daha denenmez (gidip gelme yok)', () => {
    const q = new AutoQuality(), c = { t: 0 };
    run(q, c, 6, 25); expect(q.level).toBe(1);
    run(q, c, 25, 16); expect(q.level).toBe(0); // rahat: geri çıktı
    run(q, c, 6, 25); expect(q.level).toBe(1); // yine tutmadı (2. başarısızlık)
    run(q, c, 60, 16); expect(q.level).toBe(1); // artık denemez
  });
  it('30 → 60 denemesi JS iş yükü düşükse yapılır', () => {
    const q = new AutoQuality(SAVER_LEVEL), c = { t: 0 };
    run(q, c, 40, 33.4, 10); expect(q.level).toBe(SAVER_LEVEL);
    let first = -1; // 60'a çıkış denendi; 33 ms kare 60 FPS'e yetmiyorsa hemen geri dönmesi de doğru
    for (const end = c.t + 40000; c.t < end; c.t += 33.4) if (q.feed(c.t, 33.4, 3) && first < 0) first = q.level;
    expect(first).toBe(LOW_LEVEL);
  });
  it('pil tasarrufu tabanı: düşük pilde 30 FPS, yukarı çıkılmaz', () => {
    const q = new AutoQuality(), c = { t: 0 };
    q.setFloor(SAVER_LEVEL);
    expect(q.current.fps).toBe(30);
    run(q, c, 60, 33.4, 1);
    expect(q.level).toBe(SAVER_LEVEL);
    expect(lowBattery({ level: 0.15, charging: false })).toBe(true);
    expect(lowBattery({ level: 0.15, charging: true })).toBe(false);
    expect(lowBattery({ level: 0.5, charging: false })).toBe(false);
    expect(lowBattery(null)).toBe(false);
  });
  it('ayar çözümü: yüksek/düşük sabit, 30 FPS ayarı her kipte geçerli, cihaz yoğunluğu aşılmaz', () => {
    expect(resolveQuality('high', 3, 60, 1, 3)).toEqual({ level: 0, res: 2, fx: 1, fps: 60 });
    expect(resolveQuality('low', 0, 60, 1, 3)).toMatchObject({ level: LOW_LEVEL, res: 1, fx: 0.3 });
    expect(resolveQuality('auto', 1, 30, 0.65, 3)).toMatchObject({ res: 1.5, fx: 0.65, fps: 30 });
    expect(resolveQuality('auto', 0, 60, 1, 1).res).toBe(1);
    expect(defaultSave().settings.quality).toBe('auto');
    expect(sanitizeSettings({ ...defaultSave().settings, quality: 'x' as never }).quality).toBe('auto');
  });
});

describe('telefon performansı: başlangıç ve çok yavaş kare', () => {
  it('çok yavaş kareler (≥1,8× hedef) tek pencerede basamak düşürür', () => {
    const q = new AutoQuality(), c = { t: 0 };
    run(q, c, AQ.warmup / 1000 + AQ.window / 1000 * 2 + 0.5, 50); // ~20 FPS
    expect(q.level).toBeGreaterThanOrEqual(1);
  });
  it('hafif yavaş kareler eski kuralı korur (iki pencere gerekir)', () => {
    const q = new AutoQuality(), c = { t: 0 };
    q.hold(0, 0);
    run(q, c, AQ.window / 1000 * 1.2, 21); // ~1,26× hedef, tek pencere
    expect(q.level).toBe(0);
  });
  it('başlangıç basamağı cihaz ipuçlarına göre', () => {
    expect(startLevel(2, 8, 8)).toBe(0);
    expect(startLevel(3, 8, 8)).toBe(1);
    expect(startLevel(2, 4, undefined)).toBe(1);
    expect(startLevel(3, 2, 4)).toBe(2);
    expect(startLevel(1, undefined, undefined)).toBe(0);
    expect(startLevel(2, 8, 1)).toBe(2);
  });
  it('başlangıç basamağı çözünürlüğü düşürür, kullanıcı "yüksek"i seçerse etkilemez', () => {
    expect(resolveQuality('auto', startLevel(3, 8, 8), 60, 1, 3).res).toBe(1.5);
    expect(resolveQuality('high', startLevel(3, 8, 8), 60, 1, 3).res).toBe(2);
  });
});

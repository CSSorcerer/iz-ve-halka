import { describe, expect, it } from 'vitest';
import { FOG, MAX_HALF_H, TILT, bandSort, fogAlpha, screenAngle, screenDirToWorld, standY, tiltedScale, viewBounds } from './depth';

describe('Y1 sahte 3D derinlik', () => {
  it('eğim 0,75–0,8 aralığında', () => {
    expect(TILT).toBeGreaterThanOrEqual(0.75);
    expect(TILT).toBeLessThanOrEqual(0.8);
  });

  it('ölçek: yatayda kısa kenar kuralı aynı; dikeyde görünen yarı yükseklik sınırı aşılmaz', () => {
    expect(tiltedScale(844, 390, 640)).toBeCloseTo(390 / 640);
    for (const [w, h] of [[390, 844], [360, 800], [412, 915], [844, 390], [1280, 720]]) {
      const s = tiltedScale(w, h, 640);
      expect(s).toBeGreaterThanOrEqual(Math.min(w, h) / 640 - 1e-9); // kısa kenar en çok 640 birim
      const vb = viewBounds(0, 0, w, h, s);
      expect(vb.y1).toBeLessThanOrEqual(MAX_HALF_H + 1e-6);
    }
  });

  it('görünen alan dikeyde eğimle büyür', () => {
    const vb = viewBounds(100, 50, 400, 400, 1, 0);
    expect(vb.x1 - vb.x0).toBeCloseTo(400);
    expect(vb.y1 - vb.y0).toBeCloseTo(400 / TILT);
    expect((vb.y0 + vb.y1) / 2).toBeCloseTo(50);
  });

  it('girdi: büyüklük korunur, dünya yönü ekranda itilen yöne düşer', () => {
    for (const [x, y] of [[1, 0], [0, -1], [0.6, 0.8], [-0.3, 0.2], [0.7071, -0.7071]]) {
      const [wx, wy] = screenDirToWorld(x, y);
      expect(Math.hypot(wx, wy)).toBeCloseTo(Math.hypot(x, y));
      expect(screenAngle(wx, wy)).toBeCloseTo(Math.atan2(y, x)); // ekrana geri izdüşüm aynı açı
    }
    expect(screenDirToWorld(0, 0)).toEqual([0, 0]);
  });

  it('dik kat konumu: ayak noktası sıkışır, yükseklik ekranda yukarı', () => {
    expect(standY(100, 0)).toBeCloseTo(100 * TILT);
    expect(standY(100, 10)).toBeCloseTo(100 * TILT - 10);
  });

  it('bant sıralaması: artan y, tüm indeksler bir kez, bant içinde kararlı', () => {
    const ys = new Float32Array([50, -20, 300, 51, -20.5, 900, 0]);
    const order = new Int32Array(ys.length), counts = new Int32Array(400);
    bandSort(ys, ys.length, order, counts, 8);
    expect([...order].sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
    for (let j = 1; j < order.length; j++) expect(Math.floor((ys[order[j]] + 20.5) / 8)).toBeGreaterThanOrEqual(Math.floor((ys[order[j - 1]] + 20.5) / 8));
    expect(order.indexOf(0)).toBeLessThan(order.indexOf(3)); // 50 ve 51 aynı bant: havuz sırası
  });

  it('bant sıralaması 450 düşmanda doğru ve uç değerde taşmaz', () => {
    const n = 450, ys = new Float32Array(n);
    for (let i = 0; i < n; i++) ys[i] = Math.sin(i * 12.9898) * 5000; // bant sayısını aşar
    const order = new Int32Array(n), counts = new Int32Array(400);
    bandSort(ys, n, order, counts);
    expect(new Set(order).size).toBe(n);
  });

  it('uzaklık sisi: yakında tam, uzakta en az, arada azalan', () => {
    expect(fogAlpha(0, 0)).toBe(1);
    expect(fogAlpha(FOG.near, 0)).toBe(1);
    expect(fogAlpha(0, FOG.far + 50)).toBe(FOG.min);
    const mid = fogAlpha((FOG.near + FOG.far) / 2, 0);
    expect(mid).toBeLessThan(1); expect(mid).toBeGreaterThan(FOG.min);
  });
});

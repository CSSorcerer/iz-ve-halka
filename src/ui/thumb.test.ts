import { describe, it, expect } from 'vitest';
import { pauseButtonRect, THUMB_ZONE, PAUSE_SIZE } from './thumb';
import { readFileSync } from 'node:fs';

const ins = { top: 0, right: 0, bottom: 0, left: 0 };
describe('tek elle düzen', () => {
  it('duraklat düğmesi telefonda alt kısımda ve yeterince büyük', () => {
    for (const [w, h] of [[360, 640], [390, 844], [430, 932]]) {
      const r = pauseButtonRect(w, h, false, ins);
      expect(r.y).toBeGreaterThan(h * (1 - THUMB_ZONE));
      expect(r.y + r.size).toBeLessThanOrEqual(h);
      expect(r.size).toBeGreaterThanOrEqual(48);
    }
  });
  it('sağ elde sol altta, sol elde sağ altta; ekran dışına taşmaz', () => {
    const a = pauseButtonRect(390, 844, false, ins), b = pauseButtonRect(390, 844, true, ins);
    expect(a.x).toBeLessThan(195); expect(b.x).toBeGreaterThan(195);
    expect(b.x + PAUSE_SIZE).toBeLessThanOrEqual(390);
  });
  it('çentik boşluğu hesaba katılır', () => {
    const r = pauseButtonRect(390, 844, false, { top: 47, right: 0, bottom: 34, left: 10 });
    expect(r.y + r.size).toBeLessThanOrEqual(844 - 34);
    expect(r.x).toBeGreaterThanOrEqual(10);
  });
  it('kart ve duraklatma panelleri dikeyde alta yaslanır', () => {
    expect(readFileSync('src/ui/cards.ts', 'utf8')).toMatch(/orientation:portrait\)\{#cards\{justify-content:flex-end/);
    expect(readFileSync('src/ui/runui.ts', 'utf8')).toMatch(/\.rn\.thumb\{justify-content:flex-end/);
  });
});

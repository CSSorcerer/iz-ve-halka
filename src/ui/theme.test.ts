import { describe, it, expect } from 'vitest';
import { UI, PAL, contrast, luminance, themeCss } from './theme';
import { CONTENT } from '../content';
import { readFileSync } from 'node:fs';

describe('S36 tasarım sistemi', () => {
  it('kontrast hesabı WCAG ile uyumlu', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 1);
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 1);
    expect(luminance(0xffffff)).toBeCloseTo(1, 6);
  });
  it('metin rolleri tüm yüzeylerde okunur (≥ 4,5; sessiz yazı ≥ 3)', () => {
    for (const bg of [UI.bg, UI.surface, UI.surface2]) {
      for (const fg of [UI.text, UI.textSoft, UI.textDim]) expect(contrast(fg, bg), `${fg} / ${bg}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(UI.textMute, bg), `mute / ${bg}`).toBeGreaterThanOrEqual(3);
      for (const fg of [UI.ember, UI.info, UI.gold, UI.good, UI.bad, UI.violet]) expect(contrast(fg, bg), `${fg} / ${bg}`).toBeGreaterThanOrEqual(3);
    }
    expect(contrast(UI.onEmber, UI.ember)).toBeGreaterThanOrEqual(4.5);
  });
  it('oyun alanı: element, karakter ve tehlike renkleri her harita zemininde seçilir (≥ 3)', () => {
    for (const m of CONTENT.maps) {
      for (const e of CONTENT.ring.elements) { expect(contrast(e.color, m.background), `${e.id}/${m.id}`).toBeGreaterThanOrEqual(3); expect(contrast(e.cbColor, m.background)).toBeGreaterThanOrEqual(3); }
      for (const c of CONTENT.characters) expect(contrast(c.color, m.background), `${c.id}/${m.id}`).toBeGreaterThanOrEqual(3);
      expect(contrast(PAL.danger, m.background)).toBeGreaterThanOrEqual(3);
      // ızgara zeminden ayrılır ama dikkat çekmez
      const gc = contrast(m.grid, m.background);
      expect(gc).toBeGreaterThan(1.2); expect(gc).toBeLessThan(2.5);
    }
  });
  it('elementler birbirinden ayrılır (renk farkı)', () => {
    const rgb = (n: number) => [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    const els = CONTENT.ring.elements;
    for (let a = 0; a < els.length; a++) for (let b = a + 1; b < els.length; b++) {
      for (const k of ['color', 'cbColor'] as const) {
        const [p, q] = [rgb(els[a][k]), rgb(els[b][k])];
        expect(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), `${els[a].id}-${els[b].id} ${k}`).toBeGreaterThan(90);
      }
    }
  });
  it('CSS değişkenleri tüm rolleri içerir; arayüz dosyalarında palet dışı ham renk az', () => {
    const css = themeCss();
    for (const k of Object.keys(UI)) expect(css).toContain(`--${k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}:`);
    const raw = ['menu', 'runui', 'cards', 'tutorial', 'debug'].map((f) => readFileSync(`src/ui/${f}.ts`, 'utf8').match(/#[0-9a-fA-F]{6}\b/g) ?? []).flat();
    expect(raw.length).toBeLessThanOrEqual(12);
  });
  it('arayüzde kullanılan her CSS değişkeni tanımlı', () => {
    const css = themeCss();
    const defined = new Set([...css.matchAll(/--([a-z0-9-]+):/g)].map((m) => m[1]).concat(['uiz']));
    for (const f of ['menu', 'runui', 'cards', 'tutorial', 'debug', 'styleguide', 'theme']) {
      for (const m of readFileSync(`src/ui/${f}.ts`, 'utf8').matchAll(/var\(--([a-z0-9-]+)/g)) expect(defined.has(m[1]), `${f}: --${m[1]}`).toBe(true);
    }
  });
});

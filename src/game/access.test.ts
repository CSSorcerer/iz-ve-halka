import { describe, it, expect } from 'vitest';
import { Sim } from './sim';
import { CONTENT, validateContent, ELEMENT_SHAPES } from '../content';
import { defaultSave, sanitizeSettings, upgrade, TEXT_SCALES } from '../core/save';

describe('S17 erişilebilirlik', () => {
  it('her elementin şekli, sembolü ve renk körü rengi farklı', () => {
    const els = CONTENT.ring.elements;
    expect(new Set(els.map((e) => e.shape)).size).toBe(els.length);
    expect(new Set(els.map((e) => e.symbol)).size).toBe(els.length);
    expect(new Set(els.map((e) => e.cbColor)).size).toBe(els.length);
    for (const e of els) expect(ELEMENT_SHAPES).toContain(e.shape);
    expect(validateContent()).toEqual([]);
  });

  it('aynı şekli iki elemente vermek içerik hatası', () => {
    const els = CONTENT.ring.elements.map((e) => ({ ...e, shape: 'circle' as const }));
    const bad = { ...CONTENT, ring: { ...CONTENT.ring, elements: els } };
    expect(validateContent(bad).some((m) => m.includes('şekil'))).toBe(true);
  });

  it('renk körlüğü paleti yalnız görünümü değiştirir (determinizm aynı)', () => {
    const a = new Sim({ seed: 7, waves: true });
    const b = new Sim({ seed: 7, waves: true });
    b.elemColors = CONTENT.ring.elements.map((e) => e.cbColor);
    for (let i = 0; i < 600; i++) {
      const ang = i * 0.05;
      a.step(1 / 60, Math.cos(ang), Math.sin(ang));
      b.step(1 / 60, Math.cos(ang), Math.sin(ang));
    }
    expect(a.checksum()).toBe(b.checksum());
    expect(b.trailColor).toBe(CONTENT.ring.elements[b.ringElem].cbColor);
    expect(a.trailColor).toBe(CONTENT.ring.elements[a.ringElem].color);
  });

  it('yeni ayarlar varsayılanla gelir ve bozuk değer düzeltilir', () => {
    const d = defaultSave();
    expect(d.settings.colorBlind).toBe(false);
    expect(d.settings.leftHand).toBe(false);
    expect(d.settings.textSize).toBe(0);
    const old = upgrade({ version: 1, settings: { sound: 0.5 } })!;
    expect(old.settings.colorBlind).toBe(false);
    expect(old.settings.textSize).toBe(0);
    const s = sanitizeSettings({ ...d.settings, colorBlind: 'evet' as never, leftHand: true, textSize: 9 as never });
    expect(s.colorBlind).toBe(false);
    expect(s.leftHand).toBe(true);
    expect(s.textSize).toBe(0);
    expect(TEXT_SCALES[2]).toBeGreaterThan(TEXT_SCALES[0]);
  });
});

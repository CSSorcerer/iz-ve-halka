import { describe, it, expect } from 'vitest';
import { AMBIENCE, ambienceFor } from './ambience';
import { CONTENT } from '../content';

const inp = (o = {}) => ({ map: 'gece-bozkiri' as string | null, paused: false, ended: false, ...o });

describe('S54 ortam sesi', () => {
  it('her haritanın kendi ortam tanımı var ve hepsi birbirinden farklı', () => {
    for (const m of CONTENT.maps) expect(AMBIENCE[m.id], m.id).toBeDefined();
    const kinds = CONTENT.maps.map((m) => AMBIENCE[m.id].event.kind);
    expect(new Set(kinds).size).toBe(CONTENT.maps.length);
    expect(new Set(CONTENT.maps.map((m) => JSON.stringify(AMBIENCE[m.id].bed))).size).toBe(CONTENT.maps.length);
  });
  it('kısık ve makul: kazançlar küçük', () => {
    for (const d of Object.values(AMBIENCE)) { expect(d.bed.gain).toBeLessThanOrEqual(0.08); expect(d.event.gain).toBeLessThanOrEqual(0.06); expect(d.event.rate).toBeLessThanOrEqual(2); }
  });
  it('harita başına kendi tanımı seçilir', () => {
    for (const m of CONTENT.maps) expect(ambienceFor(inp({ map: m.id }), 1)).toBe(m.id);
  });
  it('ses kapalıyken, menüde, duraklatmada ve run bitince çalmaz', () => {
    expect(ambienceFor(inp(), 0)).toBeNull();
    expect(ambienceFor(inp({ map: null }), 1)).toBeNull();
    expect(ambienceFor(inp({ paused: true }), 1)).toBeNull();
    expect(ambienceFor(inp({ ended: true }), 1)).toBeNull();
    expect(ambienceFor(inp({ map: 'yok' }), 1)).toBeNull();
  });
});

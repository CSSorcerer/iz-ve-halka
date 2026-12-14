import { describe, it, expect } from 'vitest';
import { devStatsVisible } from './devstats';
import { defaultSave, sanitizeSettings } from './save';

describe('devStatsVisible', () => {
  it('varsayılan kapalı', () => {
    expect(defaultSave().settings.showFps).toBe(false);
    expect(devStatsVisible(defaultSave().settings.showFps, '')).toBe(false);
    expect(devStatsVisible(false, '?menu=0&seed=1')).toBe(false);
  });
  it('ayar açıksa görünür', () => expect(devStatsVisible(true, '')).toBe(true));
  it('?debug=1 açar, ?debug=0 kapatır', () => {
    expect(devStatsVisible(false, '?debug=1')).toBe(true);
    expect(devStatsVisible(false, '?debug')).toBe(true);
    expect(devStatsVisible(true, '?debug=0')).toBe(false);
  });
  it('eski kayıtta alan yoksa kapalı kalır', () => {
    const s = { ...defaultSave().settings } as Record<string, unknown>;
    delete s.showFps;
    expect(sanitizeSettings(s as never).showFps).toBe(false);
  });
});

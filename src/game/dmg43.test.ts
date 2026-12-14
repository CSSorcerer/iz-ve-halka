import { describe, it, expect } from 'vitest';
import { Sim, DMG_FX } from './sim';
import { STEP } from '../core/loop';
import { DmgNumbers, MAX_LABELS, MERGE_WINDOW, labelSize, fmtDmg } from './dmgView';
import { sanitizeSettings, defaultSave } from '../core/save';

const mk = () => new Sim({ seed: 43, waves: false, enemies: 0, bulletsPerSec: 0, cards: false });
const hit = (s: Sim, key: number, v: number, flags = 0, x = 0) => {
  const f = s.dmgFx, k = s.dmgN++ & (DMG_FX - 1);
  f.x[k] = x; f.y[k] = 0; f.v[k] = v; f.key[k] = key; f.flags[k] = flags;
};

describe('S43 hasar sayıları', () => {
  it('sim vuruşları kaydeder ve kaydı simülasyonu değiştirmez', () => {
    const a = mk(), b = mk();
    a.debugSpawn(30, 0); b.debugSpawn(30, 0);
    for (let i = 0; i < 600; i++) { a.step(STEP, 0.4, 0); b.step(STEP, 0.4, 0); }
    expect(a.dmgN).toBeGreaterThan(0);
    expect(a.checksum()).toBe(b.checksum());
  });
  it('aynı düşmana kısa sürede gelen vuruşlar birleşir; pencere geçince yeni sayı', () => {
    const s = mk(), d = new DmgNumbers();
    d.reset(s);
    hit(s, 7, 10); hit(s, 7, 5); d.update(s, 0.05, true);
    hit(s, 7, 3); d.update(s, 0.1, true);
    const act = () => d.labels.filter((l) => l.active);
    expect(act().length).toBe(1);
    expect(act()[0].v).toBe(18);
    d.update(s, MERGE_WINDOW + 0.01, true);
    hit(s, 7, 4); d.update(s, 0.01, true);
    expect(act().length).toBe(2);
  });
  it('"az" kipinde yalnız kritik ve boss; kritik birleşince sayı kritik olur', () => {
    const s = mk(), d = new DmgNumbers();
    d.reset(s);
    hit(s, 1, 10); hit(s, 2, 10, 1); hit(s, 3, 10, 4); hit(s, 4, 10, 2);
    d.update(s, 0.01, false);
    expect(d.labels.filter((l) => l.active).map((l) => l.kind).sort()).toEqual(['boss', 'crit']);
    hit(s, 5, 10); d.update(s, 0.01, true); hit(s, 5, 30, 1); d.update(s, 0.01, true);
    expect(d.labels.find((l) => l.active && l.key === 5)!.kind).toBe('crit');
  });
  it('halka vuruşları tek tek değil, halka ortasında toplam', () => {
    const s = mk(), d = new DmgNumbers();
    d.reset(s);
    for (let k = 0; k < 20; k++) hit(s, 100 + k, 50, 2);
    const ev = s.ringFx[s.rings % s.ringFx.length];
    ev.dmg = 1000; ev.cx = 50; ev.cy = 60; ev.color = 0xabcdef; s.rings++;
    d.update(s, 0.01, true);
    const act = d.labels.filter((l) => l.active);
    expect(act.length).toBe(1);
    expect(act[0]).toMatchObject({ kind: 'ring', v: 1000, x: 50, y: 60, color: 0xabcdef });
  });
  it('havuz taşınca halka sayısı korunur, sayılar zamanla söner', () => {
    const s = mk(), d = new DmgNumbers();
    d.reset(s);
    const ev = s.ringFx[s.rings % s.ringFx.length]; ev.dmg = 500; s.rings++;
    for (let k = 0; k < MAX_LABELS * 3; k++) hit(s, k, 5);
    d.update(s, 0.01, true);
    expect(d.labels.filter((l) => l.active).length).toBe(MAX_LABELS);
    expect(d.labels.some((l) => l.active && l.kind === 'ring')).toBe(true);
    for (let k = 0; k < 20; k++) d.update(s, 0.1, true);
    expect(d.labels.some((l) => l.active)).toBe(false);
  });
  it('boyut hasarla büyür, sınırlı; biçim kısa', () => {
    expect(labelSize({ v: 1000, kind: 'hit' })).toBeGreaterThan(labelSize({ v: 10, kind: 'hit' }));
    expect(labelSize({ v: 10, kind: 'crit' })).toBeGreaterThan(labelSize({ v: 10, kind: 'hit' }));
    expect(labelSize({ v: 1e9, kind: 'ring' })).toBeLessThanOrEqual(56);
    expect(fmtDmg(0.3)).toBe('1'); expect(fmtDmg(842.6)).toBe('843'); expect(fmtDmg(1530)).toBe('1,5B'); expect(fmtDmg(25300)).toBe('25B');
  });
  it('ayar: varsayılan "az", geçersiz değer düzelir', () => {
    expect(defaultSave().settings.dmgNumbers).toBe(1);
    expect(sanitizeSettings({ ...defaultSave().settings, dmgNumbers: 7 as never }).dmgNumbers).toBe(1);
    expect(sanitizeSettings({ ...defaultSave().settings, dmgNumbers: 0 }).dmgNumbers).toBe(0);
  });
});

import { describe, it, expect } from 'vitest';
import { Sim, RING_FX_SLOTS } from './sim';
import { FxView } from './fxView';
import { CONTENT } from '../content';

const mk = () => new Sim({ seed: 40, waves: false, enemies: 0, bulletsPerSec: 0, cards: false });
const ring = (s: Sim, caught: number, elem: number) => {
  const ev = s.ringFx[0];
  ev.tick = s.tick; ev.n = 12; ev.caught = caught; ev.elem = elem; ev.color = 0xffffff; ev.cx = 0; ev.cy = 0; ev.r = 80;
  for (let k = 0; k < 12; k++) { ev.xs[k] = Math.cos(k / 2) * 80; ev.ys[k] = Math.sin(k / 2) * 80; }
};

describe('S40 efektler', () => {
  it('büyük halkada kısa flaş; küçük halkada yok; ≤ 0,3 ve 120 ms içinde söner', () => {
    const s = mk(), fx = new FxView();
    ring(s, 12, 0);
    expect(fx.flash(s, 0)).toBeCloseTo(0.3, 5);
    s.tick += 6; // 100 ms
    expect(fx.flash(s, 0)).toBeGreaterThan(0);
    s.tick += 2;
    expect(fx.flash(s, 0)).toBe(0);
    const t = mk(); ring(t, 4, 0);
    expect(fx.flash(t, 0)).toBe(0);
    expect(RING_FX_SLOTS).toBeGreaterThan(0);
  });
  it('donma kristalleri yalnız güçlü yavaşlamada ve yoğunlukla sınırlı', () => {
    const s = mk(), fx = new FxView();
    s.debugSpawn(120, 0);
    const c = s.p.enemies.c;
    for (let i = 0; i < 120; i++) { c.slowT[i] = 1; c.slow[i] = i < 100 ? 0.8 : 0.2; }
    fx.sync(s, 0);
    const full = fx.over.context.instructions.length;
    fx.density = 0.3; fx.sync(s, 0);
    expect(fx.over.context.instructions.length).toBeLessThan(full);
    for (let i = 0; i < 120; i++) c.slow[i] = 0.2;
    fx.density = 1; fx.sync(s, 0);
    expect(fx.over.context.instructions.length).toBe(0);
  });
  it('boşluk halkası ve boşluklu birleşim alanı bükülme çizer, diğerleri çizmez', () => {
    const s = mk(), fx = new FxView();
    const vi = CONTENT.ring.elements.findIndex((e) => e.id === 'bosluk');
    ring(s, 3, vi); s.tick += 3;
    fx.sync(s, 0);
    const withVoid = (fx.under.children[0] as import('pixi.js').Graphics).context.instructions.length;
    expect(withVoid).toBeGreaterThan(0);
    const t = mk(); ring(t, 3, 0); t.tick += 3; fx.sync(t, 0);
    expect((fx.under.children[0] as import('pixi.js').Graphics).context.instructions.length).toBe(0);
    const u = mk(), fi = CONTENT.ring.fusions.findIndex((f) => f.a === 'bosluk' || f.b === 'bosluk');
    u.fusion.trigger(fi, 0, 0, 80, 10);
    fx.sync(u, 0);
    expect((fx.under.children[0] as import('pixi.js').Graphics).context.instructions.length).toBeGreaterThan(0);
  });
});

import { describe, it, expect } from 'vitest';
import { TimeScale } from './timescale';

const run = (t: TimeScale, n: number) => { let s = 0; for (let i = 0; i < n; i++) s += t.steps(); return s; };

describe('TimeScale', () => {
  it('1x: her adımda 1', () => expect(run(new TimeScale(), 60)).toBe(60));
  it('4x: 4 kat', () => { const t = new TimeScale(); t.speed = 4; expect(run(t, 60)).toBe(240); });
  it('0.25x: dörtte bir, birikimle', () => { const t = new TimeScale(); t.speed = 0.25; expect(run(t, 60)).toBe(15); });
  it('duraklatma: 0', () => { const t = new TimeScale(); t.paused = true; expect(run(t, 10)).toBe(0); });
  it('tek adım', () => { const t = new TimeScale(); t.paused = true; t.requestStep(); expect(t.steps()).toBe(1); expect(t.steps()).toBe(0); });
});

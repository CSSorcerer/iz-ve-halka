import { describe, it, expect } from 'vitest';
import { STEP, Stepper, MAX_STEPS } from './loop';
describe('loop', () => {
  it('adım 60 Hz', () => { expect(STEP).toBeCloseTo(1 / 60); });
  it('120 Hz ekranda iki karede bir adım', () => {
    const s = new Stepper();
    let total = 0;
    for (let i = 0; i < 120; i++) total += s.advance(1 / 120).steps;
    expect(total).toBeGreaterThanOrEqual(59);
    expect(total).toBeLessThanOrEqual(60);
  });
  it('uzun karede adım sayısı sınırlı', () => {
    const s = new Stepper();
    expect(s.advance(5).steps).toBeLessThanOrEqual(MAX_STEPS);
  });
  it('alpha 0-1 arasında', () => {
    const s = new Stepper();
    const r = s.advance(STEP * 1.5);
    expect(r.alpha).toBeGreaterThanOrEqual(0);
    expect(r.alpha).toBeLessThan(1);
  });
});

import { describe, it, expect } from 'vitest';
import { Camera } from './camera';
describe('camera', () => {
  it('hedefe yaklaşır', () => {
    const c = new Camera(); c.snap(0, 0);
    for (let i = 0; i < 120; i++) c.update(1 / 60, 100, 50);
    expect(c.x).toBeCloseTo(100, 0); expect(c.y).toBeCloseTo(50, 0);
  });
  it('sarsıntı kapalıyken etkisiz', () => {
    const c = new Camera(); c.shakeEnabled = false; c.addShake(5);
    expect(c.shake).toBe(0);
  });
});

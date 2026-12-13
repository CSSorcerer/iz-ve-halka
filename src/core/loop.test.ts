import { describe, it, expect } from 'vitest';
import { STEP } from './loop';
describe('loop', () => {
  it('adım 60 Hz', () => { expect(STEP).toBeCloseTo(1 / 60); });
});

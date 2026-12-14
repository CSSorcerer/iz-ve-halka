import { describe, it, expect } from 'vitest';
import { Joystick } from './joystick';
describe('joystick', () => {
  it('ölü bölgede çıkış sıfır', () => {
    const j = new Joystick(); j.down(1, 100, 100); j.move(1, 103, 100);
    expect(j.x).toBe(0);
  });
  it('tam sapmada uzunluk 1', () => {
    const j = new Joystick(); j.down(1, 100, 100); j.move(1, 400, 100);
    expect(Math.hypot(j.x, j.y)).toBeCloseTo(1);
    expect(j.knobX).toBeCloseTo(170);
  });
  it('başka parmak yok sayılır, bırakınca sıfırlanır', () => {
    const j = new Joystick(); j.down(1, 0, 0); j.move(2, 100, 0);
    expect(j.x).toBe(0);
    j.move(1, 70, 0); expect(j.x).toBeGreaterThan(0.9);
    j.up(1); expect(j.active).toBe(false); expect(j.x).toBe(0);
  });
});

describe('joystick release', () => {
  it('kimliğe bakmadan bırakır', () => {
    const j = new Joystick();
    j.down(7, 100, 100); j.move(7, 160, 100);
    expect(j.active).toBe(true);
    j.release();
    expect(j.active).toBe(false);
    expect(j.x).toBe(0);
  });
  it('sabit tipte merkez sabit kalır, dokunuş yönü belirler', () => {
    const j = new Joystick();
    j.fixedAt = { x: 100, y: 500 };
    j.down(1, 170, 500);
    expect(j.baseX).toBe(100);
    expect(j.x).toBeGreaterThan(0.9);
  });
});

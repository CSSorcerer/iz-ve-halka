import { describe, it, expect } from 'vitest';
import { Sim } from './sim';
import { Tutorial, TUTORIAL_STEPS, DONE_SHOW_SEC } from './tutorial';
import { STEP } from '../core/loop';
import { defaultSave, upgrade } from '../core/save';
import { t, missingKeys } from '../content/strings';
import { botInput } from '../bot/bot';

const mk = () => new Sim({ seed: 3, waves: true, enemies: 0, bulletsPerSec: 0, trails: true, mortal: true, cards: false });

describe('ilk açılış eğitimi', () => {
  it('her adımın metni var, toplam süre ~60 sn', () => {
    expect(missingKeys()).toEqual([]);
    for (const s of TUTORIAL_STEPS) expect(t(s.key)).not.toBe(s.key);
    const total = TUTORIAL_STEPS.reduce((a, s) => a + s.maxSec, 0);
    expect(total).toBeGreaterThanOrEqual(45);
    expect(total).toBeLessThanOrEqual(70);
  });
  it('yürüyünce ilk adım geçer', () => {
    const s = mk(); const tu = new Tutorial(s);
    for (let i = 0; i < 60 * 6 && tu.step === 0; i++) { s.step(STEP, 1, 0); tu.update(s, STEP); }
    expect(tu.step).toBe(1);
  });
  it('hiç dokunmasa da süreyle ilerler ve biter (takılmaz)', () => {
    const s = mk(); s.god = true; const tu = new Tutorial(s);
    const max = TUTORIAL_STEPS.reduce((a, x) => a + x.maxSec, 0) + DONE_SHOW_SEC + 2;
    for (let i = 0; i < max * 60 && !tu.finished; i++) { s.step(STEP, 0, 0); tu.update(s, STEP); }
    expect(tu.finished).toBe(true);
    expect(tu.key).toBeNull();
  });
  it('bot oynarken gerçek koşulla (halka, seviye) adımlar geçer', () => {
    const s = mk(); s.god = true; const tu = new Tutorial(s);
    for (let i = 0; i < 90 * 60 && !tu.finished; i++) { const [x, y] = botInput(s, i); s.step(STEP, x, y); tu.update(s, STEP); }
    expect(tu.finished).toBe(true);
  });
  it('geç düğmesi hemen bitirir', () => {
    const tu = new Tutorial(mk()); tu.skip();
    expect(tu.finished).toBe(true);
  });
  it('kayıtta tutorialDone varsayılan false, eski kayıtta da false, true korunur', () => {
    expect(defaultSave().tutorialDone).toBe(false);
    const old: any = defaultSave(); delete old.tutorialDone;
    expect(upgrade(old)!.tutorialDone).toBe(false);
    expect(upgrade({ ...defaultSave(), tutorialDone: true })!.tutorialDone).toBe(true);
  });
});

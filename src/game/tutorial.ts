/**
 * İlk açılış eğitimi (S16): sim'e dokunmayan, yalnız okuyan bir adım makinesi (~60 sn).
 * Adımlar: yürü → halka kapat → zincir → seviye atla. Her adımın azami süresi var (takılırsa ilerler).
 * Eğitim sırasında oyuncu ölümsüzdür (UI tarafı `sim.god` ile bağlar).
 */
import type { Sim } from './sim';
import type { StringKey } from '../content/strings';

export const TUTORIAL_STEPS: { key: StringKey; maxSec: number }[] = [
  { key: 'tut.move', maxSec: 12 },
  { key: 'tut.ring', maxSec: 20 },
  { key: 'tut.chain', maxSec: 16 },
  { key: 'tut.xp', maxSec: 12 },
];
/** Yürüme adımı için gereken yol (dünya birimi) ve bitiş mesajı süresi. */
export const MOVE_GOAL = 260;
export const DONE_SHOW_SEC = 3;

export class Tutorial {
  step = 0;
  /** Bu adımda geçen süre (sn). */
  stepT = 0;
  doneT = 0;
  finished = false;
  private moved = 0;
  private lastX = NaN; private lastY = NaN;
  private baseRings = 0; private baseLevel = 0;

  constructor(sim: Sim) { this.baseRings = sim.rings; this.baseLevel = sim.level; }

  get total() { return TUTORIAL_STEPS.length; }
  get key(): StringKey | null { return this.finished ? null : this.step >= this.total ? 'tut.done' : TUTORIAL_STEPS[this.step].key; }

  /** Her sim adımından sonra çağrılır. */
  update(sim: Sim, dt: number) {
    if (this.finished) return;
    if (this.step >= this.total) { this.doneT += dt; if (this.doneT >= DONE_SHOW_SEC) this.finished = true; return; }
    if (!Number.isNaN(this.lastX)) this.moved += Math.hypot(sim.player.x - this.lastX, sim.player.y - this.lastY);
    this.lastX = sim.player.x; this.lastY = sim.player.y;
    this.stepT += dt;
    let ok = false;
    switch (this.step) {
      case 0: ok = this.moved >= MOVE_GOAL; break;
      case 1: ok = sim.rings >= this.baseRings + 1; break;
      case 2: ok = sim.combo >= 2 || sim.rings >= this.baseRings + 3; break;
      case 3: ok = sim.level > this.baseLevel; break;
    }
    if (ok || this.stepT >= TUTORIAL_STEPS[this.step].maxSec) this.advance();
  }

  private advance() { this.step++; this.stepT = 0; }

  /** Eğitimi geç. */
  skip() { this.finished = true; }
}

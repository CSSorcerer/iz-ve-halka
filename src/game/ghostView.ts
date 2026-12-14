/** Yankı hayaletinin çizimi (S35): yarı saydam, kenarı titreşen beden; ruh oku çizgisi; yankı halkası dalgası. Sim'i yalnız okur. */
import { Graphics } from 'pixi.js';
import type { Sim } from './sim';
import { GHOST } from './ghost';

export class GhostView {
  readonly g = new Graphics();

  sync(sim: Sim, a: number) {
    const g = this.g, gh = sim.ghost;
    g.clear();
    if (!gh) return;
    const t = sim.tick;
    if (!gh.alive) { // sönüş: genişleyen soluk halka
      const age = (t - gh.fadeTick) / 60;
      if (gh.fadeTick >= 0 && age < 0.8) g.circle(gh.x, gh.y, 14 + age * 60).stroke({ width: 3, color: gh.color, alpha: 0.6 * (1 - age / 0.8) });
      return;
    }
    const x = gh.px + (gh.x - gh.px) * a, y = gh.py + (gh.y - gh.py) * a;
    const fade = Math.min(1, gh.life / 5); // son 5 sn solar
    const ec = sim.elemColor(gh.ei);
    // yankı halkası dalgası
    const ra = (t - gh.ringTick) / 60;
    if (ra < 0.5) g.circle(x, y, GHOST.ringR * (0.6 + ra * 0.8)).fill({ color: ec, alpha: 0.12 * (1 - ra / 0.5) }).circle(x, y, GHOST.ringR * (0.6 + ra * 0.8)).stroke({ width: 3, color: ec, alpha: 0.8 * (1 - ra / 0.5) });
    // ruh oku
    const ba = (t - gh.boltTick) / 60;
    if (ba < 0.15) g.moveTo(x, y).lineTo(gh.boltX, gh.boltY).stroke({ width: 2.5, color: 0xffffff, alpha: 0.75 * (1 - ba / 0.15) * fade });
    // beden: titreşen kontur, iç nokta, element halkası
    const n = 12, pts: number[] = [];
    for (let k = 0; k < n; k++) {
      const an = (k / n) * Math.PI * 2, r = 13 + 2 * Math.sin(t * 0.15 + k * 1.7);
      pts.push(x + Math.cos(an) * r, y + Math.sin(an) * r);
    }
    g.poly(pts).fill({ color: gh.color, alpha: 0.22 * fade }).stroke({ width: 2, color: gh.color, alpha: 0.7 * fade });
    g.circle(x, y, 4).fill({ color: 0xffffff, alpha: 0.6 * fade });
    // kalan ömür yayı
    const f = gh.life / gh.lifeMax;
    if (f < 1) g.arc(x, y, 19, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f).stroke({ width: 2, color: ec, alpha: 0.6 * fade });
  }
}

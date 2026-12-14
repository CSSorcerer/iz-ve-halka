/** Yankı hayaletinin çizimi (S35): yarı saydam, kenarı titreşen beden; ruh oku çizgisi; yankı halkası dalgası. Sim'i yalnız okur. */
import { Graphics } from 'pixi.js';
import type { Sim } from './sim';
import { GHOST } from './ghost';
import { drawCharacter, pixiPen } from './charArt';
import { PAL } from '../ui/theme';
import { lw } from './look';
import { UPRIGHT_SY } from './depth';

export class GhostView {
  readonly g = new Graphics();
  /** Hayaletin bedeni (ayrı katman: konumlandırılır). */
  readonly body = new Graphics();
  private readonly pen = pixiPen(this.body);
  private dir = 0;

  sync(sim: Sim, a: number) {
    const g = this.g, gh = sim.ghost;
    g.clear(); this.body.clear();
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
    if (ba < 0.15) g.moveTo(x, y).lineTo(gh.boltX, gh.boltY).stroke({ width: lw(2.5), color: PAL.white, alpha: 0.75 * (1 - ba / 0.15) * fade });
    // beden: önceki run'ın karakteri, soluk (S37 çizimi)
    const sp = Math.hypot(gh.x - gh.px, gh.y - gh.py) * 60;
    if (sp > 20) this.dir = Math.atan2(gh.y - gh.py, gh.x - gh.px);
    this.body.clear();
    drawCharacter(this.pen, gh.def.char, gh.color, { dir: this.dir, speed: Math.min(1, sp / 300), t: t / 60, body: PAL.ghost, alpha: 0.38 * fade });
    this.body.position.set(x, y - 14 * UPRIGHT_SY); // Y1: dik durur (eğik bakış), yerden yüksekte
    this.body.scale.set(1, UPRIGHT_SY);
    // kalan ömür yayı
    const f = gh.life / gh.lifeMax;
    if (f < 1) g.arc(x, y, 19, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f).stroke({ width: lw(2), color: ec, alpha: 0.6 * fade });
  }
}

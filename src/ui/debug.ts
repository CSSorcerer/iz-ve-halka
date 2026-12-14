/**
 * Debug paneli (DOM). Açma: ?debug=1, sol üstteki FPS yazısına 3 kez hızlı dokunma,
 * sağ üstteki küçük "DBG" düğmesi ya da klavyede ` (backtick) tuşu.
 * Oyun mantığına yalnızca Sim'in debug kancaları ve TimeScale üzerinden dokunur.
 */
import { installTheme } from './theme';
import type { Sim } from '../game/sim';
import type { TimeScale } from '../core/timescale';

const SPEEDS = [0.25, 0.5, 1, 2, 4, 8];
const CSS = `
body.lefthand #dbg-btn{right:auto;left:calc(56px + env(safe-area-inset-left))}
#dbg-btn{position:fixed;z-index:20;right:calc(56px + env(safe-area-inset-right));top:calc(58px + env(safe-area-inset-top));
  font:600 12px var(--font);color:var(--text-dim);background:rgba(14,12,26,.7);border:1px solid var(--line);border-radius:8px;padding:8px 10px;touch-action:manipulation}
#dbg{position:fixed;z-index:21;left:0;right:0;bottom:0;max-height:62vh;overflow:auto;box-sizing:border-box;
  padding:10px calc(12px + env(safe-area-inset-right)) calc(12px + env(safe-area-inset-bottom)) calc(12px + env(safe-area-inset-left));
  background:rgba(14,12,26,.94);border-top:1px solid var(--line);color:var(--text);font:13px var(--font);display:none;touch-action:pan-y}
#dbg.open{display:block}
#dbg .row{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0;align-items:center}
#dbg .lbl{width:100%;font-size:11px;color:var(--text-mute);text-transform:uppercase;letter-spacing:.06em}
#dbg button{font:inherit;color:var(--text);background:var(--surface2);border:1px solid var(--line);border-radius:8px;padding:10px 12px;min-height:40px;touch-action:manipulation}
#dbg button.on{background:var(--ember);border-color:var(--ember);color:var(--on-ember)}
#dbg .stat{font:12px ui-monospace,monospace;color:var(--text-dim);white-space:pre-wrap}
`;

export class DebugPanel {
  readonly el: HTMLDivElement;
  private readonly stat: HTMLDivElement;
  private readonly godBtn: HTMLButtonElement;
  private readonly pauseBtn: HTMLButtonElement;
  private readonly speedBtns: HTMLButtonElement[] = [];
  private lastTap = [0, 0];

  private readonly toggles: Array<() => void> = [];

  constructor(private sim: Sim, private time: TimeScale, opts: { onResetCamera?: () => void; ring?: { hint: boolean; simple: boolean } } = {}) {
    const st = document.createElement('style');
    installTheme();
    st.textContent = CSS;
    document.head.appendChild(st);

    const btn = document.createElement('button');
    btn.id = 'dbg-btn';
    btn.textContent = 'DBG';
    btn.addEventListener('click', () => this.toggle());
    document.body.appendChild(btn);

    this.el = document.createElement('div');
    this.el.id = 'dbg';
    this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
    document.body.appendChild(this.el);

    this.stat = document.createElement('div');
    this.stat.className = 'stat';
    this.el.appendChild(this.stat);

    const mk = (label: string, fn: () => void, parent: HTMLElement) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.addEventListener('click', fn);
      parent.appendChild(b);
      return b;
    };
    const row = (title: string) => {
      const r = document.createElement('div');
      r.className = 'row';
      const l = document.createElement('div');
      l.className = 'lbl';
      l.textContent = title;
      r.appendChild(l);
      this.el.appendChild(r);
      return r;
    };

    const r1 = row('Oyuncu');
    this.godBtn = mk('Ölümsüz: kapalı', () => { sim.god = !sim.god; this.refresh(); }, r1);
    mk('Seviye atlat', () => { sim.debugLevelUp(); this.refresh(); }, r1);
    mk('Öl (run sonu)', () => { const g = sim.god; sim.god = false; sim.iframes = 0; sim.hurtPlayer(1e9); sim.god = g; this.refresh(); }, r1);
    mk('Merkeze dön', () => { sim.player.x = sim.player.px = 0; sim.player.y = sim.player.py = 0; opts.onResetCamera?.(); }, r1);

    const r2 = row('Düşman çağır');
    for (const n of [10, 50, 100]) mk(`+${n}`, () => { sim.debugSpawn(n); this.refresh(); }, r2);
    mk('Hızlı +20', () => sim.debugSpawn(20, 1), r2);
    mk('Tank +10', () => sim.debugSpawn(10, 2), r2);
    mk('Sürü +30', () => sim.debugSpawn(30, 3), r2);
    mk('Hepsini sil', () => { sim.debugClearEnemies(); this.refresh(); }, r2);
    const r2b = row('Özel düşman +5');
    sim.cfg.content.enemies.forEach((d, k) => { if (d.ai) mk(d.name, () => { sim.debugSpawn(5, k); this.refresh(); }, r2b); });
    mk('Elit Tank', () => { if (sim.debugSpawn(1, 2)) sim.wave.makeElite(sim.p.enemies.count - 1); this.refresh(); }, r2b);

    const r3 = row('Hedef düşman sayısı');
    for (const n of [0, 100, 200, 400, 512]) mk(String(n), () => { sim.cfg.enemies = n; sim.cfg.waves = false; this.refresh(); }, r3);

    const rv = row('Dalga yöneticisi');
    const wb = mk('', () => { sim.cfg.waves = !sim.cfg.waves; this.refresh(); }, rv);
    this.toggles.push(() => { wb.textContent = `Dalga: ${sim.cfg.waves ? 'açık' : 'kapalı'}`; wb.classList.toggle('on', sim.cfg.waves); });
    for (const s of [30, 60, 120]) mk(`+${s} sn`, () => { sim.wave.t += s; this.refresh(); }, rv);
    mk('Sıfırla', () => { sim.wave.t = 0; this.refresh(); }, rv);

    const rb = row('Boss');
    sim.cfg.content.bosses.forEach((b, k) => mk(b.name, () => { sim.debugSpawnBoss(k); this.refresh(); }, rb));
    mk('Can %50', () => sim.boss.debugHpFrac(0.5), rb);
    mk('Can %5', () => sim.boss.debugHpFrac(0.05), rb);
    mk('Boss\'u sil', () => { sim.boss.debugRemove(); this.refresh(); }, rb);
    mk('Boss zamanı +30', () => { sim.wave.t += 30; this.refresh(); }, rb);

    const r4 = row('Zaman');
    this.pauseBtn = mk('Duraklat', () => { time.paused = !time.paused; this.refresh(); }, r4);
    mk('1 adım', () => { time.paused = true; time.requestStep(); this.refresh(); }, r4);
    for (const s of SPEEDS) {
      const b = mk(`${s}x`, () => { time.speed = s; this.refresh(); }, r4);
      this.speedBtns.push(b);
    }

    const rh = row('Halka');
    const tog = (label: string, get: () => boolean, set: (v: boolean) => void) => {
      const b = mk('', () => { set(!get()); this.refresh(); }, rh);
      this.toggles.push(() => { b.textContent = `${label}: ${get() ? 'açık' : 'kapalı'}`; b.classList.toggle('on', get()); });
    };
    const ring = opts.ring;
    if (ring) {
      tog('İpucu çizgisi', () => ring.hint, (v) => { ring.hint = v; });
      tog('Basit halka', () => ring.simple, (v) => { ring.simple = v; });
    }
    const re = row('Halka elementi');
    const oto = mk('Oto', () => { sim.setRingAuto(); this.refresh(); }, re);
    this.toggles.push(() => oto.classList.toggle('on', sim.ringAuto));
    sim.cfg.content.ring.elements.forEach((el, k) => {
      const b = mk(el.label, () => { sim.setRingElement(k); this.refresh(); }, re);
      this.toggles.push(() => b.classList.toggle('on', !sim.ringAuto && sim.ringElem === k));
    });
    mk('Zinciri sıfırla', () => { sim.combo = 0; sim.comboT = 0; this.refresh(); }, re);
    const rf = row('Birleşim (oyuncunun üstünde)');
    sim.cfg.content.ring.fusions.forEach((f, k) => {
      mk(f.label, () => { sim.fusion.trigger(k, sim.player.x, sim.player.y, 110, sim.ringBase() * 2); this.refresh(); }, rf);
    });

    let fireRate = sim.cfg.bulletsPerSec || 500;
    tog('Yük testi ateşi', () => sim.cfg.bulletsPerSec > 0, (v) => {
      if (!v) fireRate = sim.cfg.bulletsPerSec;
      sim.cfg.bulletsPerSec = v ? fireRate : 0;
    });

    const rw = row('Silahlar');
    for (const w of sim.cfg.content.weapons) {
      if (w.behavior === 'loadtest') continue;
      const b = mk('', () => { if (sim.hasWeapon(w.id)) sim.removeWeapon(w.id); else sim.addWeapon(w.id); this.refresh(); }, rw);
      this.toggles.push(() => { const on = sim.hasWeapon(w.id); b.textContent = `${w.name}: ${on ? 'açık' : 'kapalı'}`; b.classList.toggle('on', on); });
    }
    mk('Seviye +1 (hepsi)', () => { for (const s of sim.weapons) sim.addWeapon(sim.cfg.content.weapons[s.idx].id); this.refresh(); }, rw);

    const r5 = row('Kapat');
    mk('Paneli kapat', () => this.toggle(false), r5);

    window.addEventListener('keydown', (e) => { if (e.key === '`') this.toggle(); });
    if (new URLSearchParams(location.search).get('debug') === '1') this.toggle(true);
    this.refresh();
  }

  get isOpen() { return this.el.classList.contains('open'); }
  toggle(force?: boolean) {
    this.el.classList.toggle('open', force ?? !this.isOpen);
    this.refresh();
  }

  /** Sol üstteki yazıya üç hızlı dokunma paneli açar. */
  registerTap(now = performance.now()) {
    const t = this.lastTap;
    if (now - t[0] < 700) this.toggle();
    t[0] = t[1]; t[1] = now;
  }

  /** Düğme durumlarını ve canlı sayıları yeniler (panel açıkken saniyede birkaç kez). */
  refresh(extra = '') {
    const { sim, time } = this;
    this.godBtn.textContent = `Ölümsüz: ${sim.god ? 'açık' : 'kapalı'}`;
    this.godBtn.classList.toggle('on', sim.god);
    this.pauseBtn.textContent = time.paused ? 'Devam' : 'Duraklat';
    this.pauseBtn.classList.toggle('on', time.paused);
    SPEEDS.forEach((s, i) => this.speedBtns[i].classList.toggle('on', s === time.speed));
    for (const f of this.toggles) f();
    if (this.isOpen) {
      const p = sim.p;
      this.stat.textContent =
        `düşman ${p.enemies.count}/${p.enemies.cap} (hedef ${sim.cfg.waves ? Math.round(sim.wave.targetNow()) + ' dalga' : sim.cfg.enemies}) · mermi ${p.bullets.count} · partikül ${p.particles.count}\n` +
        `seviye ${sim.level} (bekleyen kart ${sim.pendingLevelUps}) · öldürme ${sim.kills} · tick ${sim.tick}\n` +
        `halka ${sim.rings} · en iyi ×${sim.bestRing} · zincir ${sim.combo} (en iyi ${sim.bestCombo}) · iz ${sim.trail.length} nokta\n` +
        `silah ${sim.weapons.map((s) => `${sim.cfg.content.weapons[s.idx].name} ${s.level}`).join(', ') || 'yok'} · tecrübe ${sim.xp}/${sim.xpNeed} · taş ${p.gems.count}${extra ? '\n' + extra : ''}`;
    }
  }
}

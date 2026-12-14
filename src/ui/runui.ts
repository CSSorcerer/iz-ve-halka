/**
 * Run arayüzü (S13, DOM): duraklatma menüsü, açılışta "kayıtlı run" sorusu ve run sonu ekranı (ölüm/zafer, istatistik, hasar dağılımı).
 * Tüm paneller joystick'e dokunuş geçirmez. Dikey ekranda büyük, başparmak bölgesinde düğmeler.
 */
import { installTheme } from './theme';
import type { Sim } from '../game/sim';
import { t } from '../content/strings';
import type { RunRuleDef } from '../content';

const CSS = `
.rn{position:fixed;inset:0;z-index:40;display:none;flex-direction:column;justify-content:center;align-items:center;gap:12px;box-sizing:border-box;
  padding:calc(16px + env(safe-area-inset-top)) calc(16px + env(safe-area-inset-right)) calc(16px + env(safe-area-inset-bottom)) calc(16px + env(safe-area-inset-left));
  background:rgba(8,6,20,.88);color:var(--text);font-family:var(--font);touch-action:manipulation;overflow:auto}
.rn.open{display:flex}
.rn>*{zoom:var(--uiz,1)}
body.lefthand #pausebtn{right:auto;left:calc(50px + env(safe-area-inset-left))}
.rn h2{margin:0;font-size:30px;font-weight:900;letter-spacing:.06em}
.rn h2.won{color:var(--gold)}.rn h2.dead{color:var(--bad)}
.rn .sub{font-size:14px;color:var(--text-dim);text-align:center;max-width:380px}
.rn .stats{display:grid;grid-template-columns:1fr 1fr;gap:6px 18px;width:min(380px,100%);font-size:15px}
.rn .stats b{float:right;color:var(--info)}
.rn .dmg{width:min(380px,100%);display:flex;flex-direction:column;gap:6px;font-size:14px}
.rn .dmg .r{display:grid;grid-template-columns:96px 1fr 54px;gap:8px;align-items:center}
.rn .dmg .bar{height:10px;background:var(--surface);border-radius:5px;overflow:hidden}
.rn .dmg .bar i{display:block;height:100%;background:var(--ember);border-radius:5px}
.rn .dmg .v{text-align:right;color:var(--text-dim);font-size:12px}
.rn .btns{display:flex;flex-direction:column;gap:10px;width:min(380px,100%);margin-top:6px}
.rn button{font:700 17px var(--font);color:var(--text);background:var(--surface2);border:2px solid var(--line);border-radius:14px;padding:15px 12px;min-height:54px}
.rn button.main{background:var(--ember);border-color:var(--ember-hi);color:var(--on-ember)}
.rn button:active{transform:scale(.98)}
.rn .rule{display:flex;flex-direction:column;gap:4px;text-align:left;font-weight:400;font-size:14px;width:min(380px,100%)}
.rn .rule b{font-size:19px}
.rn .rule .p{color:var(--good)}.rn .rule .m{color:var(--bad-soft)}
#pausebtn{position:fixed;z-index:20;top:calc(8px + env(safe-area-inset-top));right:calc(50px + env(safe-area-inset-right));width:44px;height:44px;border:0;border-radius:12px;background:rgba(20,16,42,.55);color:var(--text-dim);font:700 20px var(--font);touch-action:manipulation}
`;

export interface RunUiHooks {
  onResume(): void;
  onSave(): void;
  onRestart(): void;
  onSettings?(): void;
}

const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export class RunUi {
  private readonly pause: HTMLDivElement;
  private readonly start: HTMLDivElement;
  private readonly rules: HTMLDivElement;
  private readonly end: HTMLDivElement;
  private readonly note: HTMLDivElement;
  readonly pauseBtn: HTMLButtonElement;
  private endShown = false;
  private asked: ((resume: boolean) => void) | null = null;

  constructor(private readonly hooks: RunUiHooks) {
    const st = document.createElement('style');
    installTheme();
    st.textContent = CSS;
    document.head.appendChild(st);
    const panel = (): HTMLDivElement => {
      const d = document.createElement('div');
      d.className = 'rn';
      for (const ev of ['pointerdown', 'pointermove', 'pointerup']) d.addEventListener(ev, (e) => e.stopPropagation());
      document.body.appendChild(d);
      return d;
    };
    const btn = (parent: HTMLElement, label: string, fn: () => void, main = false) => {
      const b = document.createElement('button');
      b.textContent = label;
      if (main) b.className = 'main';
      b.addEventListener('click', fn);
      parent.appendChild(b);
      return b;
    };
    this.pause = panel();
    this.pause.innerHTML = `<h2>${t('pause.title')}</h2>`;
    this.note = document.createElement('div');
    this.note.className = 'sub';
    this.pause.appendChild(this.note);
    const pb = document.createElement('div');
    pb.className = 'btns';
    btn(pb, t('pause.resume'), () => { this.closePause(); hooks.onResume(); }, true);
    btn(pb, t('pause.save'), () => { hooks.onSave(); this.note.textContent = t('pause.saved'); });
    if (hooks.onSettings) btn(pb, t('menu.settings'), () => hooks.onSettings!());
    btn(pb, t('pause.restart'), () => { if (confirm(t('pause.restartAsk'))) hooks.onRestart(); });
    this.pause.appendChild(pb);

    this.start = panel();
    this.rules = panel();
    this.start.innerHTML = '<h2>KAYITLI RUN</h2><div class="sub">Yarım kalan bir run var. Sahadaki düşmanlar sıfırlanır, 2 sn dokunulmazlık verilir.</div>';
    const sb = document.createElement('div');
    sb.className = 'btns';
    btn(sb, 'Devam et', () => this.answer(true), true);
    btn(sb, 'Yeni run', () => this.answer(false));
    this.start.appendChild(sb);

    this.end = panel();

    this.pauseBtn = document.createElement('button');
    this.pauseBtn.id = 'pausebtn';
    this.pauseBtn.textContent = '⏸';
    this.pauseBtn.setAttribute('aria-label', 'Duraklat');
    for (const ev of ['pointerdown', 'pointerup']) this.pauseBtn.addEventListener(ev, (e) => e.stopPropagation());
    this.pauseBtn.addEventListener('click', () => this.togglePause());
    document.body.appendChild(this.pauseBtn);
  }

  /** Duraklatma açık mı. */
  get paused() { return this.pause.classList.contains('open'); }
  /** Açılışta kayıt sorusu açık mı (oyun beklemeli). */
  get asking() { return this.start.classList.contains('open'); }
  /** Sim ilerlemeli mi? */
  get blocking() { return this.paused || this.asking || this.endShown; }

  openPause() {
    if (this.blocking) return;
    this.note.textContent = '';
    this.pause.classList.add('open');
  }
  closePause() { this.pause.classList.remove('open'); }
  togglePause() { if (this.paused) { this.closePause(); this.hooks.onResume(); } else this.openPause(); }
  /** Açılışta kayıtlı run sorusu: true = devam et, false = yeni run. */
  /** Run kuralı seçimi (S33): üç kural kartı + "Kuralsız". Seçilen kuralın kimliği ya da undefined. */
  chooseRule(rules: readonly RunRuleDef[]): Promise<string | undefined> {
    const p = this.rules;
    p.textContent = '';
    const h = document.createElement('h2'); h.textContent = t('rules.title');
    const sub = document.createElement('div'); sub.className = 'sub'; sub.textContent = t('rules.sub');
    p.append(h, sub);
    return new Promise((res) => {
      const done = (id?: string) => { p.classList.remove('open'); res(id); };
      for (const r of rules) {
        const b = document.createElement('button');
        b.className = 'rule';
        const nm = document.createElement('b'); nm.textContent = r.name;
        const pl = document.createElement('span'); pl.className = 'p'; pl.textContent = `+ ${r.plus}`;
        const mi = document.createElement('span'); mi.className = 'm'; mi.textContent = `− ${r.minus}`;
        b.append(nm, pl, mi);
        b.addEventListener('click', () => done(r.id));
        p.appendChild(b);
      }
      const bs = document.createElement('div'); bs.className = 'btns';
      const none = document.createElement('button'); none.textContent = t('rules.none');
      none.addEventListener('click', () => done(undefined));
      bs.appendChild(none);
      p.appendChild(bs);
      p.classList.add('open');
    });
  }

  askSaved(): Promise<boolean> {
    this.start.classList.add('open');
    return new Promise((res) => { this.asked = res; });
  }
  private answer(resume: boolean) {
    this.start.classList.remove('open');
    const f = this.asked; this.asked = null;
    f?.(resume);
  }

  /** Run bitince bir kez çağrılır: sonuç ekranını kurar ve açar. */
  showEnd(sim: Sim, onAgain: () => void, notes: string[] = []) {
    if (this.endShown) return;
    this.endShown = true;
    this.pauseBtn.style.display = 'none';
    const won = sim.ended === 'won';
    const rep = sim.damageReport();
    const top = rep[0]?.dmg || 1;
    const stats: [string, string][] = [
      ['Süre', fmtTime(sim.time)], ['Seviye', String(sim.level)],
      ['Öldürülen', String(sim.kills)], ['Halka', String(sim.rings)],
      ['En iyi halka', `×${sim.bestRing}`], ['En uzun zincir', `×${sim.bestCombo}`],
      ['Kritik', String(sim.crits)], ['Alınan hasar', String(Math.round(sim.dmgTaken))],
      ['Birleşim', String(sim.fusion.count)], ['İyileşme', String(Math.round(sim.healed))],
      ['Karakter', sim.char.name], ['Sandık', String(sim.wave.chestsOpened)],
    ];
    this.end.innerHTML = `<h2 class="${won ? 'won' : 'dead'}">${won ? 'KAZANDIN' : 'YENİLDİN'}</h2>` +
      `<div class="sub">${won ? 'Kadim Mühür Bekçisi yenildi.' : 'Canın bitti.'}</div>` +
      notes.map((n) => `<div class="sub" style="color:var(--gold);font-weight:800">${n}</div>`).join('') +
      `<div class="stats">${stats.map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join('')}</div>` +
      `<div class="sub">Hasar dağılımı</div><div class="dmg">${rep.map((r) =>
        `<div class="r"><span>${r.name}</span><span class="bar"><i style="width:${Math.max(2, (r.dmg / top) * 100).toFixed(0)}%"></i></span><span class="v">${Math.round(r.dmg)} · %${Math.round(r.frac * 100)}</span></div>`).join('') || '<div class="sub">Hasar verilmedi</div>'}</div>`;
    const bt = document.createElement('div');
    bt.className = 'btns';
    const b = document.createElement('button');
    b.className = 'main';
    b.textContent = 'Yeniden oyna';
    b.addEventListener('click', onAgain);
    bt.appendChild(b);
    this.end.appendChild(bt);
    this.pause.classList.remove('open');
    this.end.classList.add('open');
  }
}

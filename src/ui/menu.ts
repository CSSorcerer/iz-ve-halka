/**
 * Ana menü ve ayarlar paneli (S15, DOM). Ayarlar `SaveData.settings` üzerinde çalışır; her değişiklikte `onChange` çağrılır.
 * Tüm metinler content/strings.ts'ten.
 */
import { t, type StringKey } from '../content/strings';
import type { SaveData } from '../core/save';

const CSS = `
.mn{position:fixed;inset:0;z-index:50;display:none;flex-direction:column;justify-content:center;align-items:center;gap:12px;box-sizing:border-box;
  padding:calc(16px + env(safe-area-inset-top)) calc(16px + env(safe-area-inset-right)) calc(16px + env(safe-area-inset-bottom)) calc(16px + env(safe-area-inset-left));
  background:radial-gradient(ellipse at 50% 30%,#1c1640,#0a0818);color:#f6f3ff;font-family:system-ui,sans-serif;touch-action:manipulation;overflow:auto}
.mn.open{display:flex}
.mn>*{zoom:var(--uiz,1)}
.mn h1{margin:0;font-size:38px;font-weight:900;letter-spacing:.1em;color:#ff6b35;text-align:center}
.mn h2{margin:0;font-size:26px;font-weight:900;letter-spacing:.08em}
.mn .sub{font-size:14px;color:#b9b1d8;text-align:center;max-width:380px}
.mn .btns{display:flex;flex-direction:column;gap:10px;width:min(380px,100%);margin-top:8px}
.mn button{font:700 18px system-ui,sans-serif;color:#f6f3ff;background:#2a2450;border:2px solid #4a4280;border-radius:14px;padding:15px 12px;min-height:54px}
.mn button.main{background:#ff6b35;border-color:#ff9a6b;color:#1a0f08}
.mn button:disabled{opacity:.4}
.mn button:active:not(:disabled){transform:scale(.98)}
.mn .set{display:flex;flex-direction:column;gap:10px;width:min(420px,100%)}
.mn .row{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:48px;font-size:16px}
.mn .row .seg{display:flex;gap:6px}
.mn .row .seg button{font-size:14px;min-height:44px;padding:8px 12px}
.mn .row .seg button.on{background:#5ad1ff;border-color:#9be3ff;color:#06222e}
.mn input[type=range]{flex:1;max-width:200px;height:36px;accent-color:#ff6b35}
.mn .danger{border-color:#7a2a3a;color:#ff9a9a}
`;

type BoolKey = 'vibration' | 'shake' | 'ringHint' | 'simpleRing' | 'colorBlind' | 'leftHand';

export interface MenuHooks {
  onPlay(): void;
  onSettingsChanged(): void;
  onResetSave(): void;
}

const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export class MenuUi {
  private readonly main: HTMLDivElement;
  private readonly settings: HTMLDivElement;
  private readonly setBody: HTMLDivElement;
  private back: () => void = () => {};
  private statLine!: HTMLDivElement;

  constructor(private readonly data: () => SaveData, private readonly hooks: MenuHooks) {
    const st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);
    const panel = () => {
      const d = document.createElement('div');
      d.className = 'mn';
      for (const ev of ['pointerdown', 'pointermove', 'pointerup']) d.addEventListener(ev, (e) => e.stopPropagation());
      document.body.appendChild(d);
      return d;
    };
    this.main = panel();
    this.settings = panel();
    this.setBody = document.createElement('div');
    this.buildMain();
    this.buildSettings();
  }

  private btn(parent: HTMLElement, key: StringKey, fn: () => void, cls = ''): HTMLButtonElement {
    const b = document.createElement('button');
    b.textContent = t(key);
    if (cls) b.className = cls;
    b.addEventListener('click', fn);
    parent.appendChild(b);
    return b;
  }

  private buildMain() {
    this.main.innerHTML = `<h1>${t('game.title')}</h1><div class="sub">${t('game.tagline')}</div>`;
    const bs = document.createElement('div');
    bs.className = 'btns';
    this.btn(bs, 'menu.play', () => { this.main.classList.remove('open'); this.hooks.onPlay(); }, 'main');
    for (const k of ['menu.characters', 'menu.souls', 'menu.codex'] as const) {
      const b = this.btn(bs, k, () => {});
      b.disabled = true;
      b.title = t('menu.soon');
    }
    this.btn(bs, 'menu.settings', () => this.openSettings(() => this.openMain()));
    this.main.appendChild(bs);
    this.statLine = document.createElement('div');
    this.statLine.className = 'sub';
    this.main.appendChild(this.statLine);
  }

  private buildSettings() {
    this.settings.innerHTML = `<h2>${t('settings.title')}</h2>`;
    this.setBody.className = 'set';
    this.settings.appendChild(this.setBody);
    const bs = document.createElement('div');
    bs.className = 'btns';
    this.btn(bs, 'menu.back', () => { this.settings.classList.remove('open'); this.back(); }, 'main');
    this.settings.appendChild(bs);
  }

  openMain() {
    const d = this.data();
    this.statLine.textContent = t('menu.stats', { runs: d.stats.runs, wins: d.stats.wins, best: fmtTime(d.stats.bestTime) });
    this.settings.classList.remove('open');
    this.main.classList.add('open');
  }

  get isOpen() { return this.main.classList.contains('open') || this.settings.classList.contains('open'); }

  /** Ayarları açar; Geri'ye basınca `back` çağrılır (menüden ya da duraklatmadan). */
  openSettings(back: () => void) {
    this.back = back;
    this.main.classList.remove('open');
    this.renderSettings();
    this.settings.classList.add('open');
  }

  private changed() { this.hooks.onSettingsChanged(); this.renderSettings(); }

  private renderSettings() {
    const s = this.data().settings;
    const body = this.setBody;
    body.textContent = '';
    const row = (label: string) => {
      const r = document.createElement('div');
      r.className = 'row';
      const l = document.createElement('span');
      l.textContent = label;
      r.appendChild(l);
      body.appendChild(r);
      return r;
    };
    const slider = (key: StringKey, field: 'sound' | 'music') => {
      const r = row(t(key));
      const i = document.createElement('input');
      i.type = 'range'; i.min = '0'; i.max = '100'; i.value = String(Math.round(s[field] * 100));
      i.addEventListener('input', () => { s[field] = Number(i.value) / 100; this.hooks.onSettingsChanged(); });
      r.appendChild(i);
    };
    const seg = <T extends string | number>(key: StringKey, opts: [T, StringKey][], get: () => T, set: (v: T) => void) => {
      const r = row(t(key));
      const g = document.createElement('div');
      g.className = 'seg';
      for (const [v, lk] of opts) {
        const b = document.createElement('button');
        b.textContent = t(lk);
        if (get() === v) b.className = 'on';
        b.addEventListener('click', () => { set(v); this.changed(); });
        g.appendChild(b);
      }
      r.appendChild(g);
    };
    const toggle = (key: StringKey, field: BoolKey) =>
      seg<string>(key, [['1', 'settings.on'], ['0', 'settings.off']], () => (s[field] ? '1' : '0'), (v) => { s[field] = v === '1'; });

    slider('settings.sound', 'sound');
    slider('settings.music', 'music');
    const note = document.createElement('div');
    note.className = 'sub';
    note.textContent = t('settings.audioNote');
    body.appendChild(note);
    toggle('settings.vibration', 'vibration');
    toggle('settings.shake', 'shake');
    seg<number>('settings.fps', [[60, 'settings.fps60'], [30, 'settings.fps30']], () => s.fps, (v) => { s.fps = v as 30 | 60; });
    seg<string>('settings.joystick', [['floating', 'settings.joyFloating'], ['fixed', 'settings.joyFixed']], () => s.joystick, (v) => { s.joystick = v as 'floating' | 'fixed'; });
    seg<number>('settings.effects', [[0, 'settings.fxLow'], [1, 'settings.fxMid'], [2, 'settings.fxHigh']], () => s.effects, (v) => { s.effects = v as 0 | 1 | 2; });
    toggle('settings.ringHint', 'ringHint');
    toggle('settings.simpleRing', 'simpleRing');
    const hd = document.createElement('div');
    hd.className = 'sub';
    hd.style.cssText = 'font-weight:800;color:#f6f3ff;margin-top:6px';
    hd.textContent = t('settings.access');
    body.appendChild(hd);
    toggle('settings.colorBlind', 'colorBlind');
    toggle('settings.leftHand', 'leftHand');
    seg<number>('settings.textSize', [[0, 'settings.txtNormal'], [1, 'settings.txtBig'], [2, 'settings.txtHuge']], () => s.textSize, (v) => { s.textSize = v as 0 | 1 | 2; });
    const rb = document.createElement('button');
    rb.className = 'danger';
    rb.textContent = t('settings.reset');
    rb.addEventListener('click', () => { if (confirm(t('settings.resetAsk'))) { this.hooks.onResetSave(); this.renderSettings(); } });
    body.appendChild(rb);
  }
}

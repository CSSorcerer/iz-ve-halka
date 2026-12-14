/** Eğitim ipucu şeridi (DOM, S16): üstte kısa metin + adım sayacı + "Geç" düğmesi. Dokunuşları oyuna geçirir (yalnız düğme tutar). */
import { installTheme } from './theme';
import { t } from '../content/strings';
import type { Tutorial } from '../game/tutorial';

const CSS = `
.tut{position:fixed;left:50%;transform:translateX(-50%);top:calc(86px + env(safe-area-inset-top));z-index:20;width:min(440px,calc(100% - 24px));
  box-sizing:border-box;padding:12px 14px;border-radius:14px;background:rgba(20,16,42,.9);border:2px solid var(--info);color:var(--text);
  font:700 calc(16px * var(--uiz,1))/1.35 var(--font);display:none;pointer-events:none;text-align:center}
.tut.open{display:block}
.tut small{display:block;color:var(--text-dim);font-weight:600;font-size:calc(12px * var(--uiz,1));margin-top:4px}
.tut button{pointer-events:auto;margin-top:8px;font:700 13px var(--font);color:var(--text-dim);background:var(--surface2);border:2px solid var(--line);border-radius:10px;padding:8px 14px;min-height:40px}
`;

export class TutorialUi {
  private readonly el = document.createElement('div');
  private readonly txt = document.createElement('div');
  private readonly cnt = document.createElement('small');
  private shown = '';

  constructor(private readonly tut: Tutorial, onSkip: () => void) {
    const st = document.createElement('style');
    installTheme();
    st.textContent = CSS;
    document.head.appendChild(st);
    this.el.className = 'tut';
    const b = document.createElement('button');
    b.textContent = t('tut.skip');
    b.addEventListener('click', onSkip);
    this.el.append(this.txt, this.cnt, b);
    document.body.appendChild(this.el);
  }

  /** Her karede çağrılır; yalnız metin değişince DOM'a yazar. */
  sync() {
    const k = this.tut.key;
    if (!k) { this.el.classList.remove('open'); return; }
    const s = `${k}${this.tut.step}`;
    if (s !== this.shown) {
      this.shown = s;
      this.txt.textContent = t(k);
      this.cnt.textContent = this.tut.step < this.tut.total ? t('tut.step', { n: this.tut.step + 1, total: this.tut.total }) : '';
      this.el.classList.add('open');
    }
  }

  destroy() { this.el.remove(); }
}

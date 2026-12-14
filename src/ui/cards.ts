/**
 * Seviye atlama kartları (DOM). Sim'de `offer` doluyken görünür; dokunma joystick'e geçmez.
 * Yanlış dokunmaya karşı kısa kilit: kartlar açıldıktan `cardLockMs` boyunca soluk ve basılamaz.
 * Dikey ekranda kartlar alt alta (büyük, başparmak bölgesinde), yatayda yan yana.
 */
import { installTheme } from './theme';
import type { Sim } from '../game/sim';

/** Kartın evrim sinerjisi satırları: [metin, eş elde mi]. */
function synergy(sim: Sim, a: { id: string; kind: string; weapon?: string; evolution?: string }): [string, boolean][] {
  const ct = sim.cfg.content, out: [string, boolean][] = [];
  const name = (id: string) => ct.abilities.find((x) => x.id === id)?.name ?? id;
  for (const ev of ct.evolutions) {
    if (a.kind === 'weapon' && ev.weapon === a.weapon) {
      const pas = ct.abilities.find((x) => x.id === ev.passive)!;
      const have = (sim.upLv.get(pas.id) ?? 0) > 0;
      out.push([`Evrim: ${name(ev.passive)} son seviye → ${ev.name}`, have]);
    } else if (a.kind === 'passive' && ev.passive === a.id) {
      const have = sim.hasWeapon(ev.weapon);
      out.push([`Evrim: ${ct.weapons.find((w) => w.id === ev.weapon)?.name} → ${ev.name}`, have]);
    }
  }
  return out;
}

const CSS = `
#cards{position:fixed;inset:0;z-index:30;display:none;flex-direction:column;justify-content:safe center;align-items:center;gap:12px;box-sizing:border-box;
  padding:calc(14px + env(safe-area-inset-top)) calc(14px + env(safe-area-inset-right)) calc(14px + env(safe-area-inset-bottom)) calc(14px + env(safe-area-inset-left));
  background:rgba(8,6,20,.82);color:var(--text);font-family:var(--font);touch-action:manipulation;overflow:auto}
#cards.open{display:flex}
@media (orientation:portrait){#cards{justify-content:flex-end;padding-bottom:calc(24px + env(safe-area-inset-bottom))}#cards h2{margin-top:auto}}
#cards>*{zoom:var(--uiz,1)}
body.lefthand #cards .ban{right:auto;left:10px}
body.lefthand #cards .card .tag{right:auto;left:14px;top:auto;bottom:12px}
#cards h2{margin:0;font-size:22px;font-weight:800;letter-spacing:.04em}
#cards .sub{font-size:13px;color:var(--text-dim);margin-top:-6px}
#cards .row{display:flex;flex-direction:column;gap:10px;width:min(440px,100%)}
@media (orientation:landscape) and (max-height:520px){#cards .row{flex-direction:row;width:min(900px,100%)}#cards .card{flex:1}}
#cards .card{position:relative;text-align:left;font:inherit;color:inherit;background:var(--surface);border:2px solid var(--line);border-radius:16px;padding:14px 16px;min-height:88px;
  display:flex;flex-direction:column;gap:4px;transition:opacity .15s,transform .1s}
#cards .card .name{font-size:20px;font-weight:800}
#cards .card .lv{font-size:12px;font-weight:700;color:var(--info);letter-spacing:.05em}
#cards .card .lv.new{color:var(--gold)}
#cards .card .desc{font-size:15px;color:var(--text-soft);line-height:1.3}
#cards .card .tag{position:absolute;top:12px;right:14px;font-size:11px;color:var(--text-mute);text-transform:uppercase;letter-spacing:.06em}
#cards .card.evolution{border-color:var(--gold);background:linear-gradient(160deg,#3a2c08,var(--surface) 70%);box-shadow:0 0 18px rgba(255,211,77,.35)}
#cards .card .syn{font-size:12px;color:var(--text-mute);margin-top:4px}
#cards .card .syn.on{color:var(--gold);font-weight:700}
#cards .card.weapon{border-color:var(--ember)}#cards .card.ring{border-color:var(--info)}#cards .card.passive{border-color:var(--violet)}
#cards .card:active:not(:disabled){transform:scale(.98)}
#cards.locked .card{opacity:.45}
#cards .ban{position:absolute;right:10px;bottom:10px;font:700 12px var(--font);color:#ffb3b3;background:#2a1626;border:1px solid #6b3a4a;border-radius:8px;padding:7px 10px;min-height:32px}
#cards .tools{display:flex;gap:10px;width:min(440px,100%)}
#cards .tools button{flex:1;font:700 15px var(--font);color:var(--text);background:var(--surface2);border:1px solid var(--line);border-radius:12px;padding:14px 10px;min-height:48px}
#cards button:disabled{opacity:.4}
#cards .lock{height:3px;width:min(440px,100%);background:var(--surface2);border-radius:2px;overflow:hidden}
#cards .lock i{display:block;height:100%;background:var(--info);width:0}
`;

export class CardsUi {
  private readonly el: HTMLDivElement;
  private readonly row: HTMLDivElement;
  private readonly title: HTMLDivElement;
  private readonly sub: HTMLDivElement;
  private readonly rerollBtn: HTMLButtonElement;
  private readonly bar: HTMLElement;
  private shown: string[] | null = null;
  private openedAt = 0;
  private banishMode = false;
  private readonly banishBtn: HTMLButtonElement;

  constructor(private sim: Sim, private onChange: () => void = () => {}) {
    const st = document.createElement('style');
    installTheme();
    st.textContent = CSS;
    document.head.appendChild(st);
    this.el = document.createElement('div');
    this.el.id = 'cards';
    for (const ev of ['pointerdown', 'pointermove', 'pointerup']) this.el.addEventListener(ev, (e) => e.stopPropagation());
    this.title = document.createElement('h2');
    this.sub = document.createElement('div');
    this.sub.className = 'sub';
    this.row = document.createElement('div');
    this.row.className = 'row';
    const lock = document.createElement('div');
    lock.className = 'lock';
    this.bar = document.createElement('i');
    lock.appendChild(this.bar);
    const tools = document.createElement('div');
    tools.className = 'tools';
    this.rerollBtn = document.createElement('button');
    this.rerollBtn.addEventListener('click', () => { if (this.locked()) return; if (sim.rerollCards()) this.render(); });
    this.banishBtn = document.createElement('button');
    this.banishBtn.addEventListener('click', () => { if (this.locked() || sim.banishesLeft <= 0) return; this.banishMode = !this.banishMode; this.render(); });
    tools.append(this.rerollBtn, this.banishBtn);
    this.el.append(this.title, this.sub, lock, this.row, tools);
    document.body.appendChild(this.el);
  }

  private locked() { return performance.now() - this.openedAt < this.sim.cfg.content.progression.cardLockMs; }

  /** Her karede çağrılır: sim'deki açık seçime göre göster/gizle. */
  sync() {
    const offer = this.sim.offer;
    if (offer && offer !== this.shown) { this.openedAt = performance.now(); this.banishMode = false; this.shown = offer; this.render(); this.el.classList.add('open'); }
    else if (!offer && this.shown) { this.shown = null; this.el.classList.remove('open'); this.onChange(); }
    if (this.shown) {
      const lockMs = this.sim.cfg.content.progression.cardLockMs;
      const f = Math.min(1, (performance.now() - this.openedAt) / Math.max(1, lockMs));
      this.bar.style.width = `${f * 100}%`;
      const lk = f < 1;
      if (this.el.classList.contains('locked') !== lk) this.el.classList.toggle('locked', lk);
    }
  }

  private render() {
    const sim = this.sim, offer = sim.offer;
    if (!offer) return;
    this.shown = offer;
    const defs = sim.cfg.content.abilities;
    this.title.textContent = sim.startCards > 0 ? 'BAŞLANGIÇ' : sim.chestCards > 0 ? 'SANDIK' : `SEVİYE ${sim.level}`;
    this.sub.textContent = this.banishMode ? 'Havuzdan kaldırmak istediğin karta dokun' : sim.pendingLevelUps > 1 ? `Bir kart seç (${sim.pendingLevelUps} seçim bekliyor)` : 'Bir kart seç';
    this.row.textContent = '';
    for (const id of offer) {
      const a = defs.find((x) => x.id === id)!;
      const lv = sim.abilityLevel(id);
      const b = document.createElement('button');
      b.className = `card ${a.kind}`;
      b.innerHTML = '';
      const mk = (cls: string, text: string) => { const d = document.createElement('div'); d.className = cls; d.textContent = text; b.appendChild(d); };
      mk('name', a.name);
      if (a.kind === 'evolution') mk('lv new', 'EVRİM');
      else mk('lv' + (lv === 0 ? ' new' : ''), lv === 0 ? 'YENİ' : `SEVİYE ${lv} → ${lv + 1}`);
      mk('desc', a.desc);
      if (a.tag) mk('tag', a.tag);
      // Sinerji (S21): bu kartın evrim eşi; eş elde ise vurgulu
      for (const [txt, on] of synergy(sim, a)) { mk('syn' + (on ? ' on' : ''), txt); }
      b.addEventListener('click', () => {
        if (this.locked()) return;
        if (this.banishMode) { sim.banishCard(id); this.banishMode = false; this.render(); return; }
        sim.pickCard(id);
        this.sync();
      });
      this.row.appendChild(b);
    }
    this.rerollBtn.textContent = `Yeniden çek (${sim.rerollsLeft})`;
    this.rerollBtn.disabled = sim.rerollsLeft <= 0 || this.banishMode;
    this.banishBtn.textContent = this.banishMode ? 'Vazgeç' : `Kaldır (${sim.banishesLeft})`;
    this.banishBtn.disabled = sim.banishesLeft <= 0 && !this.banishMode;
  }
}

/**
 * Ana menü ve ayarlar paneli (S15, DOM). Ayarlar `SaveData.settings` üzerinde çalışır; her değişiklikte `onChange` çağrılır.
 * Tüm metinler content/strings.ts'ten.
 */
import { installTheme } from './theme';
import { drawPortrait } from '../game/charArt';
import { t, type StringKey } from '../content/strings';
import type { SaveData } from '../core/save';
import { CONTENT } from '../content';
import { isCharacterUnlocked, selectedCharacter, unlockProgress, isMapUnlocked, selectedMap, progressOf } from '../game/unlocks';
import { buyNode, nodeState, perkOf, resetTree, spentSouls } from '../game/soulTree';
import { SOUL_BRANCHES, CODEX_KINDS } from '../content';
import { achProgress, dailyKey, dailySetup, isSeen } from '../game/meta34';

const CSS = `
.mn{position:fixed;inset:0;z-index:50;display:none;flex-direction:column;justify-content:safe center;align-items:center;gap:12px;box-sizing:border-box;
  padding:calc(16px + env(safe-area-inset-top)) calc(16px + env(safe-area-inset-right)) calc(16px + env(safe-area-inset-bottom)) calc(16px + env(safe-area-inset-left));
  background:radial-gradient(ellipse at 50% 30%,#1c1640,#0a0818);color:var(--text);font-family:var(--font);touch-action:manipulation;overflow:auto}
.mn.open{display:flex;animation:ui-fade .2s ease-out}
.mn.open>*{animation:ui-rise .26s cubic-bezier(.2,.8,.3,1) both}
.mn.open>*:nth-child(2){animation-delay:.03s}.mn.open>*:nth-child(3){animation-delay:.06s}.mn.open>*:nth-child(n+4){animation-delay:.09s}
.mn>*{zoom:var(--uiz,1)}
.mn h1{margin:0;font-size:38px;font-weight:900;letter-spacing:.1em;color:var(--ember);text-align:center}
.mn h2{margin:0;font-size:26px;font-weight:900;letter-spacing:.08em}
.mn .sub{font-size:14px;color:var(--text-dim);text-align:center;max-width:380px}
.mn .btns{display:flex;flex-direction:column;gap:10px;width:min(380px,100%);margin-top:8px}
@media (orientation:landscape) and (max-height:520px){.mn .btns{display:grid;grid-template-columns:1fr 1fr;width:min(640px,100%);gap:8px}.mn .btns .main,.mn .btns>:not(button){grid-column:1/-1}.mn h1{font-size:30px}}
.mn button{font:700 18px var(--font);color:var(--text);background:var(--surface2);border:2px solid var(--line);border-radius:14px;padding:15px 12px;min-height:54px}
.mn button.main{background:var(--ember);border-color:var(--ember-hi);color:var(--on-ember)}
.mn button:disabled{opacity:.4}
.mn button:active:not(:disabled){transform:scale(.98)}
.mn .set{display:flex;flex-direction:column;gap:10px;width:min(420px,100%)}
.mn .row{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:48px;font-size:16px}
.mn .row .seg{display:flex;gap:6px}
.mn .row .seg button{font-size:14px;min-height:44px;padding:8px 12px}
.mn .row .seg button.on{background:var(--info);border-color:var(--info-hi);color:#06222e}
.mn input[type=range]{flex:1;max-width:200px;height:36px;accent-color:var(--ember)}
.mn .danger{border-color:#7a2a3a;color:var(--bad-soft)}
.mn .chars{display:flex;flex-direction:column;gap:10px;width:min(420px,100%)}
.mn .ch{display:flex;gap:12px;align-items:flex-start;text-align:left;font-weight:400;font-size:14px;padding:12px;border-radius:14px}
.mn .ch .dot{flex:none;width:34px;height:34px;border-radius:50%;border:3px solid #fff;margin-top:2px}
.mn .ch b{font-size:18px}
.mn .ch .tt{font-size:12px;letter-spacing:.06em;color:var(--text-dim);text-transform:uppercase;margin-left:6px}
.mn .ch .ps{color:var(--gold);margin-top:4px}
.mn .ch .sw{color:var(--text-dim);margin-top:2px;font-size:13px}
.mn .ch.sel{border-color:var(--ember-hi);background:#3a2a50}
.mn .ch.lock{opacity:.55}
.mn .ch.lock .dot{filter:grayscale(1)}
.mn .ch .pt{flex:none;width:52px;height:52px;margin:-4px 0}
.mn .souls{font-size:22px;font-weight:900;color:var(--gold)}
.mn .br{font-size:13px;letter-spacing:.1em;text-transform:uppercase;color:var(--text-dim);margin:10px 0 2px;font-weight:800}
.mn .nd{display:flex;flex-direction:column;gap:2px;text-align:left;font-weight:400;font-size:13px;padding:10px 12px;border-radius:12px;min-height:0}
.mn .nd .hd{display:flex;justify-content:space-between;gap:8px;font-size:16px}
.mn .nd .hd span{font-weight:800;color:var(--gold);white-space:nowrap}
.mn .nd .rq{color:var(--text-dim);font-size:12px}
.mn .nd.owned{background:#203a32;border-color:#5ee6a8}
.mn .nd.owned .hd span{color:var(--good)}
.mn .nd.open{border-color:var(--gold)}
.mn .nd.poor{opacity:.7}
.mn .nd.locked{opacity:.4}
.mn .cx{display:flex;flex-direction:column;gap:3px;text-align:left;font-size:13px;padding:10px 12px;border-radius:12px;background:#221d44;border:2px solid var(--line)}
.mn .cx b{font-size:16px}
.mn .cx .lo{color:var(--text-soft);font-style:italic}
.mn .cx .tp{color:var(--gold)}
.mn .cx.unk{opacity:.5}
.mn .day{display:flex;flex-direction:column;gap:6px;width:min(420px,100%);text-align:center;font-size:16px}
.mn .day b{font-size:20px;color:var(--gold)}
.mn .tier{display:inline-block;min-width:18px;font-size:11px;color:var(--text-dim);margin-right:4px}
`;

type BoolKey = 'vibration' | 'shake' | 'ringHint' | 'simpleRing' | 'colorBlind' | 'leftHand' | 'ghost' | 'showFps' | 'reduceMotion';

export interface MenuHooks {
  onPlay(): void;
  /** Günlük mücadeleyi başlat (S34). */
  onDaily(): void;
  onSettingsChanged(): void;
  onResetSave(): void;
}

const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export class MenuUi {
  private readonly main: HTMLDivElement;
  private readonly settings: HTMLDivElement;
  private readonly chars: HTMLDivElement;
  private readonly maps: HTMLDivElement;
  private readonly tree: HTMLDivElement;
  private readonly seals: HTMLDivElement;
  private readonly daily: HTMLDivElement;
  private readonly ach: HTMLDivElement;
  private readonly codex: HTMLDivElement;
  private sealBtn!: HTMLButtonElement;
  private dailyBtn!: HTMLButtonElement;
  private modeBtn!: HTMLButtonElement;
  private charLine!: HTMLDivElement;
  private readonly setBody: HTMLDivElement;
  private back: () => void = () => {};
  private statLine!: HTMLDivElement;

  constructor(private readonly data: () => SaveData, private readonly hooks: MenuHooks) {
    const st = document.createElement('style');
    installTheme();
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
    this.chars = panel();
    this.maps = panel();
    this.tree = panel();
    this.seals = panel();
    this.daily = panel();
    this.ach = panel();
    this.codex = panel();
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
    // S52: run kipi (normal 10 dk / hızlı 5 dk); dokununca değişir, kayıtta kalır
    this.modeBtn = this.btn(bs, 'mode.normal', () => {
      const d = this.data();
      d.mode = d.mode === 'quick' ? 'normal' : 'quick';
      this.hooks.onSettingsChanged();
      this.openMain();
    });
    this.dailyBtn = this.btn(bs, 'daily.menu', () => this.openDaily());
    this.charLine = document.createElement('div');
    this.charLine.className = 'sub';
    bs.appendChild(this.charLine);
    this.btn(bs, 'menu.characters', () => this.openChars());
    this.btn(bs, 'menu.maps', () => this.openMaps());
    this.sealBtn = this.btn(bs, 'menu.maps', () => this.openSeals());
    this.btn(bs, 'menu.souls', () => this.openTree());
    this.btn(bs, 'ach.menu', () => this.openAch());
    this.btn(bs, 'menu.codex', () => this.openCodex());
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
    this.statLine.textContent = t('menu.stats', { runs: d.stats.runs, wins: d.stats.wins, best: fmtTime(d.stats.bestTime) }) +
      (d.stats.quickBest > 0 ? `\n${t('menu.statsQuick', { wins: d.stats.quickWins, best: fmtTime(d.stats.quickBest) })}` : '');
    this.statLine.style.whiteSpace = 'pre-line';
    this.modeBtn.textContent = t(d.mode === 'quick' ? 'mode.quick' : 'mode.normal');
    this.modeBtn.style.display = d.tutorialDone ? '' : 'none'; // ilk run (eğitim) normal kipte
    this.charLine.textContent = t('menu.charLine', { name: selectedCharacter(CONTENT.characters, d).name, map: selectedMap(CONTENT.maps, d).name });
    this.settings.classList.remove('open');
    this.chars.classList.remove('open');
    this.maps.classList.remove('open');
    this.tree.classList.remove('open');
    this.seals.classList.remove('open');
    this.daily.classList.remove('open');
    this.ach.classList.remove('open');
    this.codex.classList.remove('open');
    this.dailyBtn.style.display = d.tutorialDone ? '' : 'none'; // eğitimden sonra açılır
    this.sealBtn.textContent = t('seal.menu', { n: d.seal > 0 ? d.seal : t('seal.none') });
    this.sealBtn.style.display = d.meta.sealMax > 0 ? '' : 'none'; // ilk zafere kadar gizli
    this.main.classList.add('open');
  }

  /** Mühür seviyesi seçimi (S33): 0–10, kurallar birikir; açılmamışlar kilitli. */
  openSeals() {
    this.main.classList.remove('open');
    this.renderSeals();
    this.seals.classList.add('open');
  }

  private renderSeals() {
    const d = this.data(), p = this.seals;
    p.innerHTML = `<h2>${t('seal.title')}</h2>`;
    p.style.justifyContent = 'flex-start';
    const sub = document.createElement('div'); sub.className = 'sub'; sub.textContent = t('seal.sub');
    p.appendChild(sub);
    const list = document.createElement('div');
    list.className = 'chars';
    for (let lv = 0; lv <= CONTENT.seals.length; lv++) {
      const open = lv <= d.meta.sealMax, b = document.createElement('button');
      b.className = `nd ${lv === d.seal ? 'owned' : open ? 'open' : 'locked'}`;
      const hd = document.createElement('div'); hd.className = 'hd';
      const nm = document.createElement('b'); nm.textContent = lv === 0 ? t('seal.none') : t('seal.level', { n: lv });
      const m = document.createElement('span'); m.textContent = t('seal.soul', { m: (1 + 0.1 * lv).toFixed(1).replace('.', ',') });
      hd.append(nm, m);
      const ds = document.createElement('div');
      ds.textContent = lv === 0 ? t('seal.noneDesc') : `+ ${CONTENT.seals[lv - 1].rule}`;
      b.append(hd, ds);
      if (!open) { const r = document.createElement('div'); r.className = 'rq'; r.textContent = t('seal.locked', { n: lv - 1 }); b.appendChild(r); }
      b.addEventListener('click', () => { if (!open) return; d.seal = lv; this.hooks.onSettingsChanged(); this.renderSeals(); });
      list.appendChild(b);
    }
    p.appendChild(list);
    const bs = document.createElement('div');
    bs.className = 'btns';
    this.btn(bs, 'menu.back', () => this.openMain(), 'main');
    p.appendChild(bs);
  }

  /** Günlük mücadele (S34): günün kurulumu, rekor ve bonus durumu. */
  openDaily() {
    this.main.classList.remove('open');
    const d = this.data(), p = this.daily, key = dailyKey(), ds = dailySetup(CONTENT, key);
    const today = d.daily.key === key ? d.daily : { best: 0, bonus: false, runs: 0 };
    p.innerHTML = `<h2>${t('daily.title')}</h2>`;
    const sub = document.createElement('div'); sub.className = 'sub'; sub.textContent = t('daily.sub'); p.appendChild(sub);
    const box = document.createElement('div'); box.className = 'day';
    const line = (text: string, tag = 'div') => { const e = document.createElement(tag); e.textContent = text; box.appendChild(e); };
    line(t('daily.date', { key }));
    line(t('daily.setup', { char: CONTENT.characters.find((c) => c.id === ds.character)?.name ?? ds.character, map: CONTENT.maps.find((m) => m.id === ds.map)?.name ?? ds.map }), 'b');
    const rule = CONTENT.runRules.find((r) => r.id === ds.rule);
    if (rule) line(`${t('daily.rule', { rule: rule.name })} — ${rule.plus} / ${rule.minus}`);
    line(today.runs > 0 ? t('daily.best', { best: fmtTime(today.best), runs: today.runs }) : t('daily.noBest'));
    line(today.bonus ? t('daily.bonusUsed') : t('daily.bonus'));
    p.appendChild(box);
    const bs = document.createElement('div'); bs.className = 'btns';
    this.btn(bs, 'daily.start', () => { p.classList.remove('open'); this.hooks.onDaily(); }, 'main');
    this.btn(bs, 'menu.back', () => this.openMain());
    p.appendChild(bs);
    p.classList.add('open');
  }

  /** Başarımlar (S34): kazanılanlar yeşil, toplam koşullarda ilerleme. */
  openAch() {
    this.main.classList.remove('open');
    const d = this.data(), p = this.ach;
    p.innerHTML = `<h2>${t('ach.title')}</h2>`;
    p.style.justifyContent = 'flex-start';
    const sub = document.createElement('div'); sub.className = 'sub';
    sub.textContent = t('ach.count', { have: d.meta.ach.length, all: CONTENT.achievements.length });
    p.appendChild(sub);
    const list = document.createElement('div'); list.className = 'chars';
    for (const a of CONTENT.achievements) {
      const done = d.meta.ach.includes(a.id), b = document.createElement('div');
      b.className = `nd ${done ? 'owned' : 'open'}`;
      b.style.cssText = 'border:2px solid;background:var(--surface2)';
      const hd = document.createElement('div'); hd.className = 'hd';
      const nm = document.createElement('b'); nm.textContent = a.name;
      const r = document.createElement('span'); r.textContent = done ? t('ach.done') : t('ach.reward', { n: a.souls });
      hd.append(nm, r);
      const ds = document.createElement('div'); ds.textContent = a.desc;
      b.append(hd, ds);
      const [have, need] = achProgress(a, d);
      if (!done && have > 0) { const q = document.createElement('div'); q.className = 'rq'; q.textContent = t('ach.progress', { have, need }); b.appendChild(q); }
      list.appendChild(b);
    }
    p.appendChild(list);
    const bs = document.createElement('div'); bs.className = 'btns';
    this.btn(bs, 'menu.back', () => this.openMain(), 'main');
    p.appendChild(bs);
    p.classList.add('open');
  }

  /** Kodeks (S34): karşılaşılan girdiler açık (ad, açıklama, öykü, ipucu), diğerleri "???". */
  openCodex() {
    this.main.classList.remove('open');
    const d = this.data(), p = this.codex;
    p.innerHTML = `<h2>${t('codex.title')}</h2>`;
    p.style.justifyContent = 'flex-start';
    const have = CONTENT.codex.filter((e) => isSeen(d, e.kind, e.id)).length;
    const sub = document.createElement('div'); sub.className = 'sub';
    sub.textContent = `${t('codex.count', { have, all: CONTENT.codex.length })} · ${t('codex.sub')}`;
    p.appendChild(sub);
    const list = document.createElement('div'); list.className = 'chars';
    const info = (kind: string, id: string): [string, string] => {
      const f = (arr: readonly { id: string; name?: string; label?: string; desc?: string }[]) => {
        const x = arr.find((v) => v.id === id); return [x?.name ?? x?.label ?? id, x?.desc ?? ''] as [string, string];
      };
      switch (kind) {
        case 'enemy': return f(CONTENT.enemies);
        case 'boss': return f(CONTENT.bosses);
        case 'weapon': return f(CONTENT.weapons);
        case 'evolution': return f(CONTENT.evolutions);
        case 'element': return f(CONTENT.ring.elements);
        default: return f(CONTENT.ring.fusions);
      }
    };
    for (const kind of CODEX_KINDS) {
      const es = CONTENT.codex.filter((e) => e.kind === kind);
      const hd = document.createElement('div'); hd.className = 'br';
      hd.textContent = `${t(`codex.kind.${kind}` as StringKey)} · ${es.filter((e) => isSeen(d, kind, e.id)).length}/${es.length}`;
      list.appendChild(hd);
      for (const e of es) {
        const seen = isSeen(d, kind, e.id), b = document.createElement('div');
        b.className = `cx${seen ? '' : ' unk'}`;
        const add = (cls: string, text: string, tag = 'div') => { const x = document.createElement(tag); if (cls) x.className = cls; x.textContent = text; b.appendChild(x); };
        if (seen) {
          const [name, desc] = info(kind, e.id);
          add('', name, 'b');
          if (desc) add('', desc);
          add('lo', e.lore);
          add('tp', t('codex.tip', { tip: e.tip }));
        } else { add('', t('codex.unknown'), 'b'); add('', t('codex.unknownDesc')); }
        list.appendChild(b);
      }
    }
    p.appendChild(list);
    const bs = document.createElement('div'); bs.className = 'btns';
    this.btn(bs, 'menu.back', () => this.openMain(), 'main');
    p.appendChild(bs);
    p.classList.add('open');
  }

  get isOpen() { return [this.main, this.settings, this.chars, this.maps, this.tree, this.seals, this.daily, this.ach, this.codex].some((p) => p.classList.contains('open')); }

  /** Ruh Ağacı (S32): dallara göre düğümler; dokununca alınır, sıfırlama tam iade. */
  openTree() {
    this.main.classList.remove('open');
    this.renderTree();
    this.tree.classList.add('open');
  }

  private renderTree() {
    const d = this.data(), p = this.tree, keep = p.scrollTop;
    p.innerHTML = `<h2>${t('souls.title')}</h2>`;
    p.style.justifyContent = 'flex-start';
    const line = (cls: string, text: string, parent: HTMLElement = p) => { const e = document.createElement('div'); e.className = cls; e.textContent = text; parent.appendChild(e); return e; };
    line('souls', t('souls.have', { n: d.meta.souls }));
    line('sub', t('souls.sub'));
    const list = document.createElement('div');
    list.className = 'chars';
    // Element Ustası: başlangıç elementi seçimi
    if (perkOf(CONTENT, d, 'elemChoice') > 0) {
      const r = document.createElement('div');
      r.className = 'row';
      const l = document.createElement('span'); l.textContent = t('souls.elem');
      const g = document.createElement('div'); g.className = 'seg'; g.style.flexWrap = 'wrap';
      for (const [id, label] of [['', t('souls.elemChar')], ...CONTENT.ring.elements.map((e) => [e.id, e.label] as const)]) {
        const b = document.createElement('button');
        b.textContent = label;
        if (d.meta.elem === id) b.className = 'on';
        b.addEventListener('click', () => { d.meta.elem = id; this.hooks.onSettingsChanged(); this.renderTree(); });
        g.appendChild(b);
      }
      r.append(l, g);
      list.appendChild(r);
    }
    for (const br of SOUL_BRANCHES) {
      line('br', t(`souls.br.${br}` as StringKey), list);
      for (const n of CONTENT.soulTree.filter((x) => x.branch === br).sort((a, b) => a.tier - b.tier)) {
        const st = nodeState(n, d), b = document.createElement('button');
        b.className = `nd ${st}`;
        const hd = document.createElement('div'); hd.className = 'hd';
        const nm = document.createElement('b');
        const tier = document.createElement('i'); tier.className = 'tier'; tier.textContent = 'I II III IV'.split(' ')[n.tier - 1];
        nm.append(tier, n.name);
        const cost = document.createElement('span'); cost.textContent = st === 'owned' ? t('souls.owned') : t('souls.cost', { n: n.cost });
        hd.append(nm, cost);
        b.append(hd);
        line('', n.desc, b);
        if (st === 'locked') line('rq', t('souls.need', { list: (n.req ?? []).map((r) => CONTENT.soulTree.find((x) => x.id === r)?.name ?? r).join(', ') }), b);
        b.addEventListener('click', () => { if (buyNode(CONTENT, d, n.id)) { this.hooks.onSettingsChanged(); this.renderTree(); } });
        list.appendChild(b);
      }
    }
    p.appendChild(list);
    const bs = document.createElement('div');
    bs.className = 'btns';
    const spent = spentSouls(CONTENT, d);
    const rb = this.btn(bs, 'souls.reset', () => {
      if (confirm(t('souls.resetAsk', { n: spent }))) { resetTree(CONTENT, d); this.hooks.onSettingsChanged(); this.renderTree(); }
    }, 'danger');
    rb.disabled = spent <= 0;
    this.btn(bs, 'menu.back', () => this.openMain(), 'main');
    p.appendChild(bs);
    p.scrollTop = keep;
  }

  /** Harita seçimi (S27). */
  openMaps() {
    this.main.classList.remove('open');
    this.renderMaps();
    this.maps.classList.add('open');
  }

  private renderMaps() {
    const d = this.data(), p = this.maps, sel = selectedMap(CONTENT.maps, d);
    p.innerHTML = `<h2>${t('maps.title')}</h2>`;
    const list = document.createElement('div');
    list.className = 'chars';
    for (const m of CONTENT.maps) {
      const open = isMapUnlocked(m, d), b = document.createElement('button');
      b.className = `ch${m.id === sel.id ? ' sel' : ''}${open ? '' : ' lock'}`;
      const dot = document.createElement('div');
      dot.className = 'dot';
      dot.style.background = `#${m.background.toString(16).padStart(6, '0')}`;
      dot.style.borderColor = `#${m.grid.toString(16).padStart(6, '0')}`;
      const txt = document.createElement('div');
      const line = (cls: string, text: string) => { const e = document.createElement('div'); if (cls) e.className = cls; e.textContent = text; return e; };
      const head = document.createElement('div');
      const nm = document.createElement('b'); nm.textContent = m.name;
      const tt = document.createElement('span'); tt.className = 'tt'; tt.textContent = m.id === sel.id ? t('chars.selected') : '';
      head.append(nm, tt);
      const names = (m.enemies ?? []).map((id) => CONTENT.enemies.find((e) => e.id === id)?.name ?? id).join(', ');
      const [have, need] = progressOf(m, d);
      txt.append(head, line('', m.desc), line('ps', t('maps.special', { list: names })));
      if (!open) txt.append(line('sw', t('chars.locked', { text: m.unlock!.text, have, need })));
      b.append(dot, txt);
      b.addEventListener('click', () => { if (!open) return; d.map = m.id; this.hooks.onSettingsChanged(); this.renderMaps(); });
      list.appendChild(b);
    }
    p.appendChild(list);
    const bs = document.createElement('div');
    bs.className = 'btns';
    this.btn(bs, 'menu.back', () => this.openMain(), 'main');
    p.appendChild(bs);
  }

  /** Karakter seçimi (S25): açık karaktere dokununca seçilir ve kaydedilir; kilitliler koşulunu gösterir. */
  openChars() {
    this.main.classList.remove('open');
    this.renderChars();
    this.chars.classList.add('open');
  }

  private renderChars() {
    const d = this.data(), p = this.chars, sel = selectedCharacter(CONTENT.characters, d);
    p.innerHTML = `<h2>${t('chars.title')}</h2>`;
    const list = document.createElement('div');
    list.className = 'chars';
    for (const ch of CONTENT.characters) {
      const open = isCharacterUnlocked(ch, d), b = document.createElement('button');
      b.className = `ch${ch.id === sel.id ? ' sel' : ''}${open ? '' : ' lock'}`;
      const dot = document.createElement('canvas'); // S37 portre
      dot.className = 'pt';
      dot.width = dot.height = 104;
      drawPortrait(dot, ch.id, ch.color, 0.4, !open);
      const txt = document.createElement('div');
      const w = CONTENT.weapons.find((x) => x.id === ch.startWeapon)?.name ?? ch.startWeapon;
      const [have, need] = unlockProgress(ch, d);
      const fmt = (v: number) => (ch.unlock?.stat === 'bestTime' ? fmtTime(v) : String(v));
      const line = (cls: string, text: string) => { const e = document.createElement('div'); if (cls) e.className = cls; e.textContent = text; return e; };
      const head = document.createElement('div');
      const nm = document.createElement('b'); nm.textContent = ch.name;
      const tt = document.createElement('span'); tt.className = 'tt'; tt.textContent = ch.id === sel.id ? `${ch.title} · ${t('chars.selected')}` : ch.title;
      head.append(nm, tt);
      txt.append(head, line('', ch.desc), line('ps', `${ch.passive.name}: ${ch.passive.desc}`),
        line('sw', open ? t('chars.start', { weapon: w }) : t('chars.locked', { text: ch.unlock!.text, have: fmt(have), need: fmt(need) })));
      b.append(dot, txt);
      b.disabled = false;
      b.addEventListener('click', () => {
        if (!open) return;
        d.character = ch.id;
        this.hooks.onSettingsChanged();
        this.renderChars();
      });
      list.appendChild(b);
    }
    p.appendChild(list);
    const bs = document.createElement('div');
    bs.className = 'btns';
    this.btn(bs, 'menu.back', () => this.openMain(), 'main');
    p.appendChild(bs);
  }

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
    seg<string>('settings.quality', [['auto', 'settings.qAuto'], ['high', 'settings.qHigh'], ['low', 'settings.qLow']], () => s.quality, (v) => { s.quality = v as 'auto' | 'high' | 'low'; });
    { const qn = document.createElement('div'); qn.className = 'sub'; qn.textContent = t('settings.qualityNote'); body.appendChild(qn); }
    seg<string>('settings.joystick', [['floating', 'settings.joyFloating'], ['fixed', 'settings.joyFixed']], () => s.joystick, (v) => { s.joystick = v as 'floating' | 'fixed'; });
    seg<number>('settings.effects', [[0, 'settings.fxLow'], [1, 'settings.fxMid'], [2, 'settings.fxHigh']], () => s.effects, (v) => { s.effects = v as 0 | 1 | 2; });
    toggle('settings.ringHint', 'ringHint');
    toggle('settings.simpleRing', 'simpleRing');
    toggle('settings.ghost', 'ghost');
    toggle('settings.showFps', 'showFps');
    seg<number>('settings.dmgNumbers', [[0, 'settings.dmgOff'], [1, 'settings.dmgFew'], [2, 'settings.dmgAll']], () => s.dmgNumbers, (v) => { s.dmgNumbers = v as 0 | 1 | 2; });
    const hd = document.createElement('div');
    hd.className = 'sub';
    hd.style.cssText = 'font-weight:800;color:var(--text);margin-top:6px';
    hd.textContent = t('settings.access');
    body.appendChild(hd);
    toggle('settings.colorBlind', 'colorBlind');
    toggle('settings.leftHand', 'leftHand');
    toggle('settings.reduceMotion', 'reduceMotion');
    seg<number>('settings.textSize', [[0, 'settings.txtNormal'], [1, 'settings.txtBig'], [2, 'settings.txtHuge']], () => s.textSize, (v) => { s.textSize = v as 0 | 1 | 2; });
    const rb = document.createElement('button');
    rb.className = 'danger';
    rb.textContent = t('settings.reset');
    rb.addEventListener('click', () => { if (confirm(t('settings.resetAsk'))) { this.hooks.onResetSave(); this.renderSettings(); } });
    body.appendChild(rb);
  }
}

/**
 * UI tasarım sistemi (S36): renk, yazı ve ölçü değişkenleri, ortak bileşen sınıfları. Kural ve gerekçeler SANAT_YONU.md'de.
 * DOM arayüzleri renkleri `var(--…)` ile okur; Pixi çizimleri sayısal `PAL`ı kullanır. Yeni renk eklemeden önce buraya bak.
 */

/** Arayüz paleti (rol → renk). Değer değişirse hem CSS hem Pixi birlikte değişir. */
export const UI = {
  /** Zemin (Y5 karanlık fantastik): mor-kömür, neredeyse siyah. Oyun alanı ve tam ekran paneller. */
  bg: '#0c0a12',
  /** Yüzey: kartlar, çubuk zeminleri (koyu, hafif sıcak mor). */
  surface: '#1b1624',
  /** Yüzey 2: düğmeler, seçilebilir öğeler. */
  surface2: '#282034',
  /** Kontur ve ayraç (sönük bronz-mor). */
  line: '#4d4058',
  /** Ana yazı: parşömen beyazı (sıcak). */
  text: '#f5efe4',
  /** Yumuşak yazı: açıklama gövdesi. */
  textSoft: '#ddd3c4',
  /** İkincil yazı: alt başlık, etiket. */
  textDim: '#bcb0a0',
  /** Sessiz yazı: küçük etiket, ipucu (yalnız 12 px üstü kalın yazıda). */
  textMute: '#94887a',
  /** Kor (vurgu/birincil eylem): Oyna, Başla, seçili. Oyunun imza rengi. */
  ember: '#ff6b35',
  emberHi: '#ff9a6b',
  /** Kor düğme üstündeki yazı. */
  onEmber: '#1a0f08',
  /** Gök (bilgi, ilerleme, halka): tecrübe, seviye, açık durumlar. */
  info: '#5ad1ff',
  infoHi: '#9be3ff',
  /** Altın (ödül, evrim, ruh, zafer). */
  gold: '#ffd27a',
  /** Yeşil (alındı, iyileşme, artı). */
  good: '#7dff8a',
  /** Kırmızı (tehlike, ölüm, eksi, silme). */
  bad: '#ff6b6b',
  badSoft: '#ff9a9a',
  /** Mor (pasif yetenek kartı). */
  violet: '#9b8cff',
} as const;
export type UiColor = keyof typeof UI;

/** Pixi için sayısal palet (UI ile aynı değerler + oyun alanı rolleri). */
export const PAL = {
  ...(Object.fromEntries(Object.entries(UI).map(([k, v]) => [k, parseInt(v.slice(1), 16)])) as Record<UiColor, number>),
  /** Can çubuğu: dolu / orta / kritik. */
  hpHigh: 0x5ee6a8, hpMid: 0xffb347, hpLow: 0xff4a4a,
  /** Düşman tehlike konturu ve boss saldırı uyarısı. */
  danger: 0xff3b5c, warn: 0xffb347,
  // ---- Oyun alanı rolleri (G1/S57): çizim dosyalarında sabit renk yok, buradan okunur ----
  /** Nötr: beyaz vurgu/flaş, koyu kontur (= zemin), en koyu çekirdek (bükülme, boşluk). */
  white: 0xffffff, outline: 0x0c0a12, abyss: 0x07040c, ink: 0x0a0810,
  /** HUD: can/tecrübe çubuğu zemini, element çipi zemini, joystick; Y5: çubuk/çip çerçevesi (eski bronz). */
  track: 0x1c1624, chipBg: 0x130f1a, hudEdge: 0x7a6548,
  /** Oyuncu: vurulunca beden rengi. */
  playerHurt: 0xff6a6a,
  /** Tehlike ailesi (kırmızı/turuncu): düşman mermisi (düz / güdümlü), patlama uyarısı, boss alanı, ısınma. */
  shot: 0xff3b5c, shotHoming: 0xff8a3d, blast: 0xff5a1f, bossZone: 0xff3b3b, bossHit: 0xff2a2a, bossNova: 0xffb0b0, heat: 0xff5a3a, haste: 0xff8c3a,
  /** Boss: silme ve ayna saldırıları (tehlike ama "soğuk" mekanik), sersemlemiş gövde, gövde iç dolgusu. */
  bossErase: 0xe8e8ff, bossMirror: 0x9fd4ff, bossStun: 0x6b5a3a, bossStunFill: 0x2a2418, bossFill: 0x24140e, bossDownText: 0x7dff8a, bossWarnText: 0xff5a5a,
  /** Ödül: sandık gövdesi/şeridi, krem vurgu (elit, kilit), oyuncu silah mermisi halesi, dost hedef işareti (göktaşı). */
  chest: 0xc8862a, chestHi: 0xffd34d, cream: 0xfff3b0, bulletGlow: 0xffe9a8, friendly: 0xffd27a,
  /** Tecrübe taşları (küçükten büyüğe). */
  gem1: 0x7fb8ff, gem3: 0x5ad1ff, gem5: 0x7dff8a, gem20: 0xff6bd6,
  /** Durum: donma kristali ve halkası, kalkan, yankı (hayalet) bedeni. */
  frost: 0xbff4ff, frostRing: 0x9fe8ff, shield: 0xdde6ff, ghost: 0xd8d2f2,
} as const;

/** Durum etkisi renkleri (düşman rengine karışır): [donma, yanma, sersemleme, zayıflama]; renk körlüğü modu Okabe-Ito. */
export const STATUS_TINTS = [0x9fe8ff, 0xff8a3d, 0xfff36b, 0xc08bff] as const;
export const STATUS_TINTS_CB = [0x56b4e9, 0xe69f00, 0xf0e442, 0xcc79a7] as const;

/** Yazı ölçeği (px, `--uiz` ile büyür). Tek yazı ailesi: sistem fontu (indirme yok, çevrimdışı çalışır). */
export const TYPE = {
  family: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  display: { size: 38, weight: 900, track: '.1em' },
  h2: { size: 26, weight: 900, track: '.08em' },
  title: { size: 20, weight: 800, track: '0' },
  body: { size: 16, weight: 400, track: '0' },
  button: { size: 18, weight: 700, track: '0' },
  small: { size: 13, weight: 400, track: '0' },
  micro: { size: 11, weight: 800, track: '.08em' },
} as const;

/** Ölçüler: dokunma hedefi en az 48 px (birincil 54), köşe yarıçapları, aralık birimi 4 px. */
export const SIZE = { touch: 48, touchMain: 54, radius: 14, radiusSm: 10, radiusLg: 16, gap: 4 } as const;

const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);

/** :root değişkenleri ve ortak bileşen sınıfları. */
export function themeCss(): string {
  const vars = Object.entries(UI).map(([k, v]) => `--${kebab(k)}:${v}`).join(';');
  return `:root{${vars};--font:${TYPE.family};--touch:${SIZE.touch}px;--touch-main:${SIZE.touchMain}px;--r:${SIZE.radius}px;--r-sm:${SIZE.radiusSm}px;--r-lg:${SIZE.radiusLg}px}
.ui-h1{margin:0;font:${TYPE.display.weight} ${TYPE.display.size}px var(--font);letter-spacing:${TYPE.display.track};color:var(--ember);text-align:center}
.ui-h2{margin:0;font:${TYPE.h2.weight} ${TYPE.h2.size}px var(--font);letter-spacing:${TYPE.h2.track};color:var(--text)}
.ui-sub{font:${TYPE.small.size + 1}px var(--font);color:var(--text-dim)}
.ui-micro{font:${TYPE.micro.weight} ${TYPE.micro.size}px var(--font);letter-spacing:${TYPE.micro.track};text-transform:uppercase;color:var(--text-dim)}
.ui-btn{font:${TYPE.button.weight} ${TYPE.button.size}px var(--font);color:var(--text);background:var(--surface2);border:2px solid var(--line);border-radius:var(--r);padding:14px 12px;min-height:var(--touch-main);touch-action:manipulation}
.ui-btn.main{background:var(--ember);border-color:var(--ember-hi);color:var(--on-ember)}
.ui-btn.danger{border-color:#7a2a3a;color:var(--bad-soft)}
.ui-btn.small{font-size:14px;min-height:var(--touch);padding:8px 12px;border-radius:var(--r-sm)}
.ui-btn.on{background:var(--info);border-color:var(--info-hi);color:#06222e}
.ui-btn:disabled{opacity:.4}
.ui-btn:active:not(:disabled){transform:scale(.98)}
.ui-card{position:relative;text-align:left;font:${TYPE.body.size}px var(--font);color:var(--text);background:var(--surface);border:2px solid var(--line);border-radius:var(--r-lg);padding:14px 16px;display:flex;flex-direction:column;gap:4px}
.ui-card b{font-size:${TYPE.title.size}px;font-weight:${TYPE.title.weight}}
.ui-card .d{color:var(--text-soft);font-size:15px;line-height:1.3}
.ui-card.weapon{border-color:var(--ember)}.ui-card.ring{border-color:var(--info)}.ui-card.passive{border-color:var(--violet)}
.ui-card.gold{border-color:var(--gold);background:linear-gradient(160deg,#3a2c08,var(--surface) 70%);box-shadow:0 0 18px rgba(255,211,77,.35)}
.ui-card.owned{border-color:#5ee6a8;background:#203a32}
.ui-chip{display:inline-flex;align-items:center;gap:6px;font:800 13px var(--font);color:var(--text);background:rgba(20,16,42,.82);border:2px solid var(--line);border-radius:var(--r-sm);padding:5px 12px}
.ui-panel{background:rgba(8,6,20,.88);color:var(--text);font-family:var(--font)}
.ui-bar{height:10px;background:var(--surface);border-radius:5px;overflow:hidden}.ui-bar i{display:block;height:100%;background:var(--ember);border-radius:5px}
.ui-plus{color:var(--good)}.ui-minus{color:var(--bad-soft)}.ui-gold{color:var(--gold)}.ui-info{color:var(--info)}
@keyframes ui-fade{from{opacity:0}to{opacity:1}}
@keyframes ui-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
#ui-veil{position:fixed;inset:0;z-index:90;background:var(--bg);pointer-events:none;opacity:0;transition:opacity .35s ease}
#ui-veil.on{opacity:1;pointer-events:auto}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
`;
}

let installed = false;
/** Değişkenleri ve bileşenleri bir kez sayfaya ekler (her arayüz kurucusu çağırabilir). */
export function installTheme() {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  const st = document.createElement('style');
  st.id = 'theme';
  st.textContent = themeCss();
  document.head.prepend(st);
}

/** Bağıl parlaklık (WCAG 2.1). */
export function luminance(hex: string | number): number {
  const n = typeof hex === 'number' ? hex : parseInt(hex.replace('#', ''), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/** Kontrast oranı (1–21). Metin için hedef ≥ 4,5; büyük/kalın yazı ve simge ≥ 3. */
export function contrast(a: string | number, b: string | number): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Ekran geçişi (S43): tam ekran örtü. `veil(true)` kararır (söz 350 ms sonra çözülür), `veil(false)` açılır. */
export function veil(on: boolean, instant = false): Promise<void> {
  installTheme();
  let v = document.getElementById('ui-veil');
  if (!v) { v = document.createElement('div'); v.id = 'ui-veil'; document.body.appendChild(v); }
  const el = v;
  if (instant) { el.style.transition = 'none'; el.classList.toggle('on', on); void el.offsetWidth; el.style.transition = ''; return Promise.resolve(); }
  if (on) { el.classList.add('on'); } else { void el.offsetWidth; el.classList.remove('on'); }
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return new Promise((res) => setTimeout(res, reduce ? 0 : 350));
}

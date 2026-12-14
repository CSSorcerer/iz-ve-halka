/**
 * Stil rehberi sayfası (S36): `?rehber=1`. Paletler, yazı ölçeği, düğmeler, kartlar, çipler, element/karakter/harita renkleri
 * ve kontrast değerleri tek sayfada. Oyun kurulmaz. Tasarım kararlarını onaylamak ve sonraki görsel oturumlarda kıyas için.
 */
import { installTheme, UI, TYPE, PAL, contrast, type UiColor } from './theme';
import { CONTENT } from '../content';

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

export function renderStyleGuide() {
  installTheme();
  const root = document.createElement('div');
  root.style.cssText = 'position:fixed;inset:0;overflow:auto;touch-action:pan-y;user-select:text;background:var(--bg);color:var(--text);font-family:var(--font);padding:20px 16px 60px;box-sizing:border-box';
  document.body.appendChild(root);
  const el = (tag: string, cls = '', text = '', parent: HTMLElement = root) => {
    const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; parent.appendChild(e); return e;
  };
  const section = (title: string) => {
    el('div', 'ui-micro', title).style.margin = '28px 0 10px';
    const box = el('div'); box.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;max-width:760px';
    return box;
  };
  const swatch = (parent: HTMLElement, name: string, color: string, note = '') => {
    const s = el('div', '', '', parent);
    s.style.cssText = 'width:112px;font-size:12px;color:var(--text-dim)';
    const c = el('div', '', '', s);
    c.style.cssText = `height:44px;border-radius:10px;background:${color};border:1px solid rgba(255,255,255,.12);margin-bottom:4px`;
    el('div', '', name, s).style.color = 'var(--text)';
    el('div', '', `${color}${note ? ` · ${note}` : ''}`, s);
  };

  el('h1', 'ui-h1', 'İZ VE HALKA');
  el('div', 'ui-sub', 'Stil rehberi (S36) · neon gece vektör stili · ayrıntı: SANAT_YONU.md').style.textAlign = 'center';

  let box = section('Arayüz paleti (rol · renk · zemin üstünde kontrast)');
  for (const [k, v] of Object.entries(UI) as [UiColor, string][]) swatch(box, k, v, `${contrast(v, UI.bg).toFixed(1)}:1`);

  box = section('Oyun alanı rolleri');
  for (const k of ['hpHigh', 'hpMid', 'hpLow', 'danger', 'warn'] as const) swatch(box, k, hex(PAL[k]));

  box = section('Halka elementleri (normal · renk körü) ve birleşimler');
  for (const e of CONTENT.ring.elements) { swatch(box, `${e.symbol} ${e.label}`, hex(e.color)); swatch(box, `${e.symbol} ${e.label} (rk)`, hex(e.cbColor)); }
  for (const f of CONTENT.ring.fusions) swatch(box, `${f.symbol} ${f.label}`, hex(f.color));

  box = section('Karakterler');
  for (const c of CONTENT.characters) swatch(box, c.name, hex(c.color));

  box = section('Haritalar (zemin · ızgara)');
  for (const m of CONTENT.maps) { swatch(box, m.name, hex(m.background)); swatch(box, `${m.name} ızgara`, hex(m.grid)); }

  box = section('Yazı ölçeği');
  box.style.flexDirection = 'column';
  for (const [k, v] of Object.entries(TYPE)) {
    if (typeof v === 'string') continue;
    const s = el('div', '', `${k} · ${v.size}px / ${v.weight} — Çiz, kapat, patlat. ĞÜŞİÖÇ ğüşıöç 0123`, box);
    s.style.cssText = `font:${v.weight} ${v.size}px var(--font);letter-spacing:${v.track}`;
  }

  box = section('Düğmeler');
  box.style.cssText += ';flex-direction:column;max-width:380px';
  el('button', 'ui-btn main', 'Oyna (birincil)', box);
  el('button', 'ui-btn', 'Karakterler (normal)', box);
  el('button', 'ui-btn danger', 'Ağacı sıfırla (tehlikeli)', box);
  (el('button', 'ui-btn', 'Kodeks (pasif)', box) as HTMLButtonElement).disabled = true;
  const seg = el('div', '', '', box); seg.style.cssText = 'display:flex;gap:6px';
  el('button', 'ui-btn small on', 'Açık', seg); el('button', 'ui-btn small', 'Kapalı', seg);

  box = section('Kartlar');
  box.style.cssText += ';flex-direction:column;max-width:440px';
  const card = (cls: string, name: string, tag: string, d: string) => {
    const c = el('div', `ui-card ${cls}`, '', box);
    el('div', 'ui-micro', tag, c);
    el('b', '', name, c);
    el('div', 'd', d, c);
  };
  card('weapon', 'Kor Topu', 'Silah · Sv 2', 'Delip geçen yanan top; yanma süresince hasar verir.');
  card('ring', 'Yankı', 'Halka · Yeni', 'Halka kapandıktan kısa süre sonra aynı yerde yeniden vurur.');
  card('passive', 'Keskin Göz', 'Pasif · Sv 3', 'Kritik şansı +%5.');
  card('gold', 'Yıldız Kıvılcımı', 'Evrim', 'Üç ışık, üç ölüm.');
  card('owned', 'Kalkan Refleksi', 'Ruh Ağacı · alındı', 'Dokunulmazlık +0,15 sn.');

  box = section('Çipler, çubuklar, artı/eksi');
  el('span', 'ui-chip', '▲ ATEŞ', box).style.borderColor = hex(CONTENT.ring.elements[0].color);
  el('span', 'ui-chip', 'ZİNCİR ×3 +%30', box).style.borderColor = 'var(--gold)';
  const bar = el('div', 'ui-bar', '', box); bar.style.width = '200px'; el('i', '', '', bar).style.width = '62%';
  el('span', 'ui-plus', '+ Halka hasarı +%30', box);
  el('span', 'ui-minus', '− Can −%40', box);
  el('span', 'ui-gold', '+120 ruh', box);
  el('span', 'ui-info', 'Sv 12', box);

  box = section('Okunaklılık: tehlike konturlu, oyuncu efekti yarı saydam (örnek)');
  const cv = document.createElement('canvas');
  cv.width = 360; cv.height = 140; box.appendChild(cv);
  const g = cv.getContext('2d')!;
  g.fillStyle = UI.bg; g.fillRect(0, 0, 360, 140);
  g.globalAlpha = 0.25; g.fillStyle = hex(CONTENT.ring.elements[1].color); g.beginPath(); g.arc(90, 70, 52, 0, 7); g.fill();
  g.globalAlpha = 0.9; g.strokeStyle = hex(CONTENT.ring.elements[1].color); g.lineWidth = 3; g.stroke();
  g.globalAlpha = 1; g.fillStyle = UI.text; g.beginPath(); g.arc(90, 70, 10, 0, 7); g.fill();
  for (const [x, y] of [[230, 50], [270, 90], [310, 55]]) {
    g.fillStyle = '#2a0f1a'; g.strokeStyle = hex(PAL.danger); g.lineWidth = 3;
    g.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2, r = k % 2 ? 9 : 15; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke();
  }
  g.fillStyle = UI.textDim; g.font = '12px system-ui'; g.fillText('oyuncu + halka', 50, 135); g.fillText('düşmanlar', 245, 135);
}

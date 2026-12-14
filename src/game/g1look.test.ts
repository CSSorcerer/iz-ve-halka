/** G1/S57: görsel temel ve okunabilirlik (palet, parlaklık hiyerarşisi, mermi ayrımı, ışıma, çizgi, vinyet, düşük can, kamera). */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PAL, contrast, luminance } from '../ui/theme';
import { CONTENT } from '../content';
import { decorPalette, DECOR_ALPHA } from './mapArt';
import { LOOK, glowLevel, lw, minLineWorld, setLook, MIN_LINE_PX } from './look';
import { LOW_HP, heartInterval, heartPulse, lowHpDepth } from './lowHp';
import { edgeFx, FLASH_LIFE, HURT_LIFE } from './screenFx';
import { Camera, LEAD, REDUCED_SHAKE, SHAKE } from '../core/camera';
import { Sim } from './sim';
import { STEP } from '../core/loop';
import { SfxWatch } from './sfxWatch';
import { sanitizeSettings, defaultSave } from '../core/save';

/** Çizim dosyaları: renkler yalnız `ui/theme.ts`ten. (İçerik verisi ve harita/karakter malzeme çizimleri hariç.) */
const RENDER_FILES = ['main.ts', 'game/view.ts', 'game/playerView.ts', 'game/fxView.ts', 'game/bossView.ts', 'game/ringView.ts',
  'game/fusionView.ts', 'game/ghostView.ts', 'game/dmgView.ts', 'game/shapes.ts', 'game/charView.ts', 'game/screenFx.ts'];

const rgb = (c: number) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
/** Kırmızı/turuncu ailesi: kırmızı baskın, mavi düşük. */
const warmDanger = (c: number) => { const [r, g, b] = rgb(c); return r >= 200 && b <= 110 && r > g; };

describe('G1 palet denetimi', () => {
  it('çizim dosyalarında sabit renk yok (hepsi PAL/UI rolünden)', () => {
    for (const f of RENDER_FILES) {
      const src = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
      const hits = src.match(/0x[0-9a-fA-F]{6}\b|['"]#[0-9a-fA-F]{3,6}['"]/g) ?? [];
      expect(hits, f).toEqual([]);
    }
  });
  it('düşman mermisi tehlike ailesinde (kırmızı/turuncu) ve her harita zemininde belirgin', () => {
    for (const c of [PAL.shot, PAL.shotHoming, PAL.blast, PAL.danger]) {
      expect(warmDanger(c)).toBe(true);
      for (const m of CONTENT.maps) expect(contrast(c, m.background)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('düşman mermisi oyuncu mermisi hale rengiyle karışmaz; dost göktaşı işareti tehlike ailesinde değil', () => {
    expect(PAL.shot).not.toBe(PAL.bulletGlow);
    expect(warmDanger(PAL.friendly)).toBe(false);
    const [, g] = rgb(PAL.friendly);
    expect(g).toBeGreaterThan(180); // altın: yeşil kanal yüksek
  });
});

describe('G1 parlaklık hiyerarşisi', () => {
  it('zemin dekorunun en parlak rengi (sönük alfa ile) her düşman renginden belirgin koyu', () => {
    for (const m of CONTENT.maps) {
      const bright = decorPalette(m).bright, bg = luminance(m.background);
      const decorL = bg + (luminance(bright) - bg) * DECOR_ALPHA; // alfa karışımı (yaklaşık)
      for (const e of CONTENT.enemies) expect(luminance(e.color), `${m.id}/${e.id}`).toBeGreaterThan(decorL * 2);
    }
  });
  it('her düşman rengi her harita zemininde ≥ 3:1', () => {
    for (const m of CONTENT.maps) for (const e of CONTENT.enemies) expect(contrast(e.color, m.background), `${m.id}/${e.id}`).toBeGreaterThanOrEqual(3);
  });
});

describe('G1 ışıma ve çizgi kalınlığı', () => {
  it('ışıma kademesi efekt yoğunluğuna bağlı; düşük kademede kapalı', () => {
    expect(glowLevel(1)).toBe(2);
    expect(glowLevel(0.65)).toBe(1);
    expect(glowLevel(0.3)).toBe(0);
    setLook(0.3, 1, 1); expect(LOOK.glowK).toBe(0);
    setLook(1, 1, 1); expect(LOOK.glowK).toBe(1);
  });
  it('3x telefonda düşük çözünürlükte ince çizgi en az MIN_LINE_PX cihaz pikseli', () => {
    const scale = 390 / 640; // dikey telefon: kısa kenar 640 birim
    for (const res of [1, 1.25, 1.5, 2]) {
      setLook(1, scale, res);
      expect(lw(1) * scale * res).toBeGreaterThanOrEqual(MIN_LINE_PX - 1e-9);
      expect(lw(6)).toBe(6); // kalın çizgiye dokunmaz
    }
    expect(minLineWorld(2, 2)).toBeLessThan(1); // geniş ekranda alt sınır etkisiz
    setLook(1, 1, 1);
  });
});

describe('G1 vurulma ve düşük can', () => {
  it('düşük can derinliği ve kalp atışı hızlanması', () => {
    expect(lowHpDepth(1)).toBe(0);
    expect(lowHpDepth(LOW_HP)).toBe(0);
    expect(lowHpDepth(0)).toBe(1);
    expect(heartInterval(0.05)).toBeLessThan(heartInterval(0.29));
    expect(heartPulse(0.04)).toBeCloseTo(1, 1);
    expect(heartPulse(0.6)).toBeLessThan(0.05);
  });
  it('vurulma: kenar vinyeti söner, renk flaşı yalnız ilk 80 ms; azaltılmış harekette flaş yok', () => {
    const base = { hpFrac: 1, live: true, t: 0, reduced: false };
    const a = edgeFx({ ...base, hurtAge: 0 }), b = edgeFx({ ...base, hurtAge: FLASH_LIFE + 0.01 }), c = edgeFx({ ...base, hurtAge: HURT_LIFE });
    expect(a.edge).toBeGreaterThan(0.4);
    expect(a.flash).toBeGreaterThan(0);
    expect(b.flash).toBe(0);
    expect(b.edge).toBeGreaterThan(0);
    expect(c.edge).toBe(0);
    const r = edgeFx({ ...base, hurtAge: 0, reduced: true });
    expect(r.flash).toBe(0);
    expect(r.edge).toBeLessThan(a.edge);
  });
  it('düşük canda kenar nabız atar; azaltılmış harekette sabit; run bitince yok', () => {
    const at = (t: number, reduced = false, live = true) => edgeFx({ hurtAge: 1e9, hpFrac: 0.1, live, t, reduced }).edge;
    const vals = Array.from({ length: 40 }, (_, k) => at(k * 0.025));
    expect(Math.max(...vals) - Math.min(...vals)).toBeGreaterThan(0.1);
    const red = Array.from({ length: 40 }, (_, k) => at(k * 0.025, true));
    expect(Math.max(...red) - Math.min(...red)).toBe(0);
    expect(at(0, false, false)).toBe(0);
    expect(edgeFx({ hurtAge: 1e9, hpFrac: 0.5, live: true, t: 0, reduced: false }).edge).toBe(0);
  });
  it('kalp atışı sesi: düşük canda aralıklı, sağlıkta ve ölümsüzde yok', () => {
    const s = new Sim({ seed: 57, waves: false, enemies: 0, bulletsPerSec: 0, cards: false, mortal: true }), w = new SfxWatch();
    w.reset(s);
    const beats = (sec: number) => { let n = 0; for (let i = 0; i < sec * 60; i++) { s.step(STEP, 0, 0); s.hp = Math.min(s.hp, s.hpMax * 0.1); n += w.poll(s).filter((e) => e.kind === 'heartbeat').length; } return n; };
    expect(w.poll(s).some((e) => e.kind === 'heartbeat')).toBe(false);
    s.hp = s.hpMax * 0.1;
    const n = beats(3);
    expect(n).toBeGreaterThanOrEqual(3);
    expect(n).toBeLessThanOrEqual(Math.ceil(3 / heartInterval(0.1)) + 1);
    s.god = true;
    expect(beats(1)).toBe(0);
  });
});

describe('G1 kamera ve sarsıntı standardı', () => {
  it('sarsıntı sırası: halka < vuruş < boss evresi ≤ ölüm; süre içinde söner', () => {
    expect(SHAKE.ringSmall.amp).toBeLessThan(SHAKE.hit.amp);
    expect(SHAKE.hit.amp).toBeLessThan(SHAKE.bossPhase.amp);
    expect(SHAKE.bossPhase.amp).toBeLessThanOrEqual(SHAKE.death.amp);
    const c = new Camera(); c.snap(0, 0);
    c.addShake('death');
    expect(c.shake).toBe(SHAKE.death.amp);
    for (let i = 0; i < Math.ceil(SHAKE.death.dur * 60) + 1; i++) c.update(1 / 60, 0, 0);
    expect(c.shake).toBe(0);
  });
  it('azaltılmış hareket sarsıntıyı kısar; kapalı ayar hepsini keser', () => {
    const c = new Camera(); c.reduced = true; c.addShake('hit');
    expect(c.shake).toBeCloseTo(SHAKE.hit.amp * REDUCED_SHAKE, 5);
    const d = new Camera(); d.shakeEnabled = false; d.addShake('death');
    expect(d.shake).toBe(0);
  });
  it('önden bakış yumuşak ve sınırlı; yön ani dönünce kamera sıçramaz', () => {
    const c = new Camera(); c.snap(0, 0);
    for (let i = 0; i < 600; i++) c.follow(1 / 60, 0, 0, 2000, 0);
    expect(c.leadX).toBeCloseTo(LEAD.max, 0);
    const before = c.leadX;
    c.follow(1 / 60, 0, 0, -2000, 0);
    expect(before - c.leadX).toBeLessThan(LEAD.max * 0.1);
    for (let i = 0; i < 600; i++) c.follow(1 / 60, 100, 0, 0, 0);
    expect(c.x).toBeCloseTo(100, 0);
  });
});

describe('G1 ayar', () => {
  it('azaltılmış hareket varsayılan kapalı, bozuk değer düzelir', () => {
    expect(defaultSave().settings.reduceMotion).toBe(false);
    expect(sanitizeSettings({ ...defaultSave().settings, reduceMotion: 'x' as unknown as boolean }).reduceMotion).toBe(false);
    expect(sanitizeSettings({ ...defaultSave().settings, reduceMotion: true }).reduceMotion).toBe(true);
  });
});

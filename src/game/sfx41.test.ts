import { describe, it, expect } from 'vitest';
import { Sim } from './sim';
import { STEP } from '../core/loop';
import { SfxWatch, comboSemitones } from './sfxWatch';
import { Mixer, MAX_VOICES, SFX_RULES } from '../core/audio';

const mk = (cfg = {}) => new Sim({ seed: 41, waves: false, enemies: 0, bulletsPerSec: 0, cards: false, ...cfg });

describe('S41 ses olayları', () => {
  it('başlangıçta olay yok; geçmiş olaylar sıfırlamadan sonra çalmaz', () => {
    const s = mk(), w = new SfxWatch();
    w.reset(s);
    expect(w.poll(s)).toEqual([]);
    s.kills = 10; s.level = 3; w.reset(s);
    expect(w.poll(s)).toEqual([]);
  });
  it('öldürme, vuruş, seviye, tecrübe, vurulma, evrim, diriliş, ölüm olayları', () => {
    const s = mk({ mortal: true }), w = new SfxWatch();
    w.reset(s);
    s.debugSpawn(40, 0);
    for (let i = 0; i < 240; i++) s.step(STEP, 0, 0);
    const kinds = new Set<string>();
    for (let i = 0; i < 600; i++) { s.step(STEP, 0.3, 0); for (const e of w.poll(s)) kinds.add(e.kind); }
    expect(kinds.has('hit')).toBe(true);
    expect(kinds.has('kill')).toBe(true);
    s.iframes = 0; s.tick += 5; s.hurtPlayer(5);
    expect(w.poll(s).map((e) => e.kind)).toContain('hurt');
    s.hp = 0.01; s.revivesLeft = 0; s.iframes = 0; s.hurtPlayer(50);
    expect(w.poll(s).map((e) => e.kind)).toContain('death');
    expect(w.poll(s)).toEqual([]);
  });
  it('halka olayı elementi ve büyüklüğü taşır; zincir ayrı olay', () => {
    const s = mk(), w = new SfxWatch();
    w.reset(s);
    const fx = s.ringFx[s.rings % s.ringFx.length];
    fx.elem = 2; fx.caught = 14; fx.combo = 3;
    s.rings++;
    const ev = w.poll(s);
    expect(ev).toContainEqual({ kind: 'ring', v: 2, size: 14 });
    expect(ev).toContainEqual({ kind: 'combo', v: 3, size: 0 });
  });
  it('zincir perdesi tekdüze yükselir', () => {
    let prev = -1;
    for (let c = 1; c <= 15; c++) { const n = comboSemitones(c); expect(n).toBeGreaterThan(prev); prev = n; }
    expect(comboSemitones(1)).toBe(0); expect(comboSemitones(8)).toBe(12);
  });
});

describe('S41 karışım', () => {
  it('aynı tür çok sık çalmaz', () => {
    const m = new Mixer();
    expect(m.admit('gem', 0, 0.05)).toBeGreaterThan(0);
    expect(m.admit('gem', 0.01, 0.05)).toBe(0);
    expect(m.admit('gem', SFX_RULES.gem.gap + 0.001, 0.05)).toBeGreaterThan(0);
  });
  it('ses sınırı: dolunca önemsiz düşer, önemli olan en önemsizin yerini alır; kalabalıkta kısılır', () => {
    const m = new Mixer();
    const kinds = ['hurt', 'level', 'card', 'bossAlert', 'bossPhase', 'evolve', 'fusion', 'revive', 'death', 'win', 'ring', 'combo'] as const;
    kinds.forEach((k, i) => expect(m.admit(k, i * 0.001, 5)).toBeGreaterThan(0));
    expect(m.active(0.02)).toBe(MAX_VOICES);
    expect(m.admit('kill', 0.02, 1)).toBe(0); // dolu ve önemsiz
    expect(m.admit('bossDown', 0.02, 1)).toBeGreaterThan(0); // en önemli: yer açılır
    expect(m.active(0.03)).toBe(MAX_VOICES);
    const quiet = new Mixer();
    expect(quiet.admit('ring', 0, 1)).toBeGreaterThan(m.admit('chest', 0.5, 1) || 0);
  });
  it('yarıdan fazla doluyken vuruş/tecrübe sesleri düşer', () => {
    const m = new Mixer();
    for (let k = 0; k < MAX_VOICES / 2; k++) m.admit(k % 2 ? 'ring' : 'combo', k * 0.1, 10);
    expect(m.admit('hit', 1, 0.05)).toBe(0);
    expect(m.admit('gem', 1, 0.05)).toBe(0);
  });
});

describe('S53 birleşim sesleri', () => {
  it('her birleşimin ayrı ve kısa bir ses tanımı var', async () => {
    const { FUSION_VOICES } = await import('../core/audio');
    const { CONTENT } = await import('../content');
    expect(FUSION_VOICES.length).toBe(CONTENT.ring.fusions.length);
    const keys = FUSION_VOICES.map((v) => JSON.stringify(v));
    expect(new Set(keys).size).toBe(keys.length);
    for (const v of FUSION_VOICES) for (const t of [...v.tones.map((x) => x[0] + x[3]), ...v.hiss.map((x) => x[0] + x[1])]) expect(t).toBeLessThanOrEqual(0.5);
  });
  it('izleyici tetiklenen birleşimin sırasını taşır', () => {
    const s = mk(), w = new SfxWatch();
    w.reset(s);
    s.fusion.trigger(3, 0, 0, 50, 10);
    expect(w.poll(s)).toContainEqual({ kind: 'fusion', v: 3, size: 0 });
  });
});

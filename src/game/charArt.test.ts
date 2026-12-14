import { describe, it, expect } from 'vitest';
import { drawCharacter, BODY, CORE_R, type Pen, type Pose } from './charArt';
import { CONTENT } from '../content';

type Op = [string, ...number[]];
const N = (o: Op, k: number) => o[k] as number;
const rec = () => {
  const ops: Op[] = [];
  const pen: Pen = {
    circle: (x, y, r, c, a = 1) => { ops.push(['circle', x, y, r, c, a]); },
    ring: (x, y, r, w, c, a = 1) => { ops.push(['ring', x, y, r, w, c, a]); },
    poly: (pts, c, a = 1) => { ops.push(['poly', ...pts, c, a]); },
    line: (pts, w, c, a = 1, cl = false) => { ops.push(['line', ...pts, w, c, a, cl ? 1 : 0]); },
  };
  return { ops, pen };
};
const pose = (o: Partial<Pose> = {}): Pose => ({ dir: 0, speed: 0.5, t: 1.3, body: BODY, alpha: 1, ...o });
const draw = (id: string, o: Partial<Pose> = {}) => { const r = rec(); drawCharacter(r.pen, id, 0xff6b35, pose(o)); return r.ops; };
const sig = (ops: Op[]) => ops.map((o) => `${o[0]}:${o.length}`).join(',');

describe('S37 karakter çizimleri', () => {
  it('her karakter beden ve iç nokta çizer; sayılar geçerli', () => {
    for (const ch of CONTENT.characters) {
      const ops = draw(ch.id);
      expect(ops.some((o) => o[0] === 'circle' && o[3] === CORE_R && o[4] === BODY), ch.id).toBe(true);
      expect(ops.some((o) => o[0] === 'circle' && o[3] === 6), ch.id).toBe(true);
      for (const o of ops) for (const v of o.slice(1)) expect(Number.isFinite(v), ch.id).toBe(true);
    }
  });
  it('6 karakterin silueti (çizim yapısı) birbirinden farklı', () => {
    const sigs = CONTENT.characters.map((c) => sig(draw(c.id)));
    expect(new Set(sigs).size).toBe(CONTENT.characters.length);
  });
  it('bilinmeyen karakter Gezgin gibi çizilir; saydamlık ve beden rengi geçer', () => {
    expect(sig(draw('yok'))).toBe(sig(draw('gezgin')));
    const faded = draw('korrahibe', { alpha: 0.3, body: 0xff0000 });
    const body = faded.find((o) => o[0] === 'circle' && o[3] === CORE_R)!;
    expect(body[4]).toBe(0xff0000); expect(N(body, 5)).toBeCloseTo(0.3, 6);
  });
  it('animasyon: zaman ve hız çizimi değiştirir, yön döndürür', () => {
    for (const id of ['gezgin', 'korrahibe', 'buzcizeri', 'suratruhu', 'muhurcu', 'ciftgolge']) {
      expect(JSON.stringify(draw(id, { t: 0 })), id).not.toBe(JSON.stringify(draw(id, { t: 0.5 })));
    }
    // Sürat Ruhu'nun kopyaları yönün tersinde
    const copies = (ops: Op[]) => ops.filter((o) => o[0] === 'circle' && N(o, 3) < CORE_R && N(o, 3) > 6 && N(o, 4) === 0xff6b35 && N(o, 5) < 0.3);
    const a = copies(draw('suratruhu', { dir: 0, speed: 1 }));
    expect(a.length).toBe(2);
    expect(a.every((o) => N(o, 1) < 0)).toBe(true);
    const b = copies(draw('suratruhu', { dir: Math.PI, speed: 1 }));
    expect(b.every((o) => N(o, 1) > 0)).toBe(true);
  });
  it('aksesuar boyutu sınırlı (halka göstergesiyle çakışmaz, r ≤ 36)', () => {
    for (const c of CONTENT.characters) for (const t of [0, 0.3, 0.7, 1.1]) {
      for (const o of draw(c.id, { t, speed: 1 })) {
        if (o[0] === 'poly' || o[0] === 'line') { const n = o[0] === 'poly' ? o.length - 3 : o.length - 5; for (let k = 1; k < 1 + n; k += 2) expect(Math.hypot(N(o, k), N(o, k + 1)), c.id).toBeLessThanOrEqual(36); }
        else expect(Math.hypot(N(o, 1), N(o, 2)) + N(o, 3), c.id).toBeLessThanOrEqual(36);
      }
    }
  });
});

describe('Y3 dik figür', () => {
  it('sola bakınca ayna görüntü (x işareti döner, y aynı)', () => {
    for (const c of CONTENT.characters) {
      const r = draw(c.id, { dir: 0, t: 0.25 }), l = draw(c.id, { dir: Math.PI, t: 0.25 });
      expect(l.length, c.id).toBe(r.length);
      const body = (ops: Op[]) => ops.find((o) => o[0] === 'circle' && N(o, 3) === 6)!;
      expect(N(body(l), 1), c.id).toBeCloseTo(-N(body(r), 1), 6);
      expect(N(body(l), 2), c.id).toBeCloseTo(N(body(r), 2), 6);
    }
  });
  it('dik duruş: başlık üstte, ayaklar altta (eğik bakışta yerde durur)', () => {
    for (const c of CONTENT.characters) {
      const ops = draw(c.id);
      const hood = ops.find((o) => o[0] === 'circle' && N(o, 3) === CORE_R && o[4] === BODY)!;
      const feet = ops.filter((o) => o[0] === 'circle' && N(o, 2) >= 17);
      expect(feet.length, c.id).toBe(2);
      expect(N(hood, 2), c.id).toBeLessThan(0);
    }
  });
  it('yürüyüşte ayaklar adım atar (hıza bağlı)', () => {
    const feetX = (o: Partial<Pose>) => draw('gezgin', o).filter((q) => q[0] === 'circle' && N(q, 2) >= 17).map((q) => N(q, 1));
    expect(feetX({ speed: 0, t: 0.1 })).toEqual(feetX({ speed: 0, t: 0.2 }));
    expect(feetX({ speed: 1, t: 0.1 })).not.toEqual(feetX({ speed: 1, t: 0.2 }));
  });
});

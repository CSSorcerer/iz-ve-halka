/**
 * Haritaya özel ortam sesi (S54): kodla üretilen, sürekli ve kısık katman. Müzikten bağımsız (müziğe dokunmaz).
 * Her harita: süzülmüş gürültü yatağı (yavaş LFO ile dalgalanır) + isteğe bağlı alçak uğultu + seyrek tekil olaylar
 * (cırcır, fokurtu, çatırtı, yankılı damla). Süregelen düğüm sayısı sabit ve az; olaylar 250 ms'lik zamanlayıcıyla seyrek üretilir.
 * Karar (tanım, çalsın mı) saf ve test edilir; çalma `AmbiencePlayer` (Web Audio) içinde.
 */
export type AmbientEvent = 'chirp' | 'bubble' | 'crack' | 'drip';

export interface AmbienceDef {
  /** Gürültü yatağı: süzgeç türü, frekans (Hz), Q, kazanç, LFO hızı (Hz) ve derinliği (0–1, frekansı ne kadar oynatır). */
  bed: { type: BiquadFilterType; freq: number; q: number; gain: number; lfoHz: number; lfoDepth: number };
  /** Alçak uğultu (isteğe bağlı): frekans, dalga, kazanç. */
  drone: { freq: number; type: OscillatorType; gain: number } | null;
  /** Seyrek olay: tür ve saniyedeki ortalama sayı. */
  event: { kind: AmbientEvent; rate: number; gain: number };
}

export const AMBIENCE: Record<string, AmbienceDef> = {
  // bozkır: rüzgâr (bant geçiren, yavaş esip diner) + cırcır
  'gece-bozkiri': { bed: { type: 'bandpass', freq: 500, q: 0.7, gain: 0.05, lfoHz: 0.12, lfoDepth: 0.5 }, drone: null, event: { kind: 'chirp', rate: 1.6, gain: 0.014 } },
  // tapınak: boşlukta alçak uğultu (iki detunlu), yankılı damla
  'sutunlar-tapinagi': { bed: { type: 'lowpass', freq: 220, q: 0.5, gain: 0.05, lfoHz: 0.07, lfoDepth: 0.3 }, drone: { freq: 55, type: 'sine', gain: 0.03 }, event: { kind: 'drip', rate: 0.25, gain: 0.03 } },
  // lav: kalın kızgın hışırtı + fokurtu
  'lav-ovasi': { bed: { type: 'lowpass', freq: 340, q: 1.2, gain: 0.055, lfoHz: 0.3, lfoDepth: 0.4 }, drone: { freq: 41, type: 'triangle', gain: 0.025 }, event: { kind: 'bubble', rate: 1.2, gain: 0.04 } },
  // buz: ince tiz ıslık + çatırtı
  'buz-golu': { bed: { type: 'highpass', freq: 2600, q: 0.9, gain: 0.025, lfoHz: 0.18, lfoDepth: 0.35 }, drone: null, event: { kind: 'crack', rate: 0.35, gain: 0.045 } },
};

export interface AmbienceInput { map: string | null; paused: boolean; ended: boolean }

/** Hangi harita için çalınsın? null = çalma (menü, duraklatma, run bitti, bilinmeyen harita, ses kapalı). */
export function ambienceFor(i: AmbienceInput, volume: number): string | null {
  if (volume <= 0 || i.map === null || i.paused || i.ended) return null;
  return i.map in AMBIENCE ? i.map : null;
}

type Ctx = { ctx: AudioContext; out: AudioNode; noise: AudioBuffer };

export class AmbiencePlayer {
  private nodes: { id: string; gain: GainNode; stop: () => void } | null = null;
  private timer = 0;
  volume = 1;

  constructor(private readonly getCtx: () => Ctx | null, private readonly input: () => AmbienceInput) {}

  start() { if (!this.timer) this.timer = window.setInterval(() => this.tick(), 250); }
  setVolume(v: number) { this.volume = v; }

  private tick() {
    const a = this.getCtx();
    if (!a || a.ctx.state !== 'running') return; // sekme gizli/askıda: hiçbir şey kurma (S46)
    const want = ambienceFor(this.input(), this.volume);
    if (this.nodes && this.nodes.id !== want) this.fadeOut(a.ctx);
    if (!want) return;
    if (!this.nodes) this.build(a, want);
    const n = this.nodes!, t = a.ctx.currentTime;
    n.gain.gain.setTargetAtTime(this.volume, t, 0.3);
    const ev = AMBIENCE[want].event;
    if (Math.random() < ev.rate * 0.25) this.event(a, n.gain, ev.kind, ev.gain, t + Math.random() * 0.2);
  }

  private fadeOut(ctx: AudioContext) {
    const n = this.nodes!;
    this.nodes = null;
    n.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
    setTimeout(n.stop, 2500);
  }

  private build(a: Ctx, id: string) {
    const { ctx } = a, d = AMBIENCE[id];
    const gain = ctx.createGain(); gain.gain.value = 0; gain.connect(a.out);
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), bg = ctx.createGain();
    src.buffer = a.noise; src.loop = true; f.type = d.bed.type; f.frequency.value = d.bed.freq; f.Q.value = d.bed.q; bg.gain.value = d.bed.gain;
    src.connect(f).connect(bg).connect(gain);
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = d.bed.lfoHz; lg.gain.value = d.bed.freq * d.bed.lfoDepth;
    lfo.connect(lg).connect(f.frequency);
    const srcs: AudioScheduledSourceNode[] = [src, lfo];
    src.start(); lfo.start();
    if (d.drone) {
      for (const det of [-6, 6]) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = d.drone.type; o.frequency.value = d.drone.freq; o.detune.value = det; g.gain.value = d.drone.gain / 2;
        o.connect(g).connect(gain); o.start(); srcs.push(o);
      }
    }
    this.nodes = { id, gain, stop: () => { for (const s of srcs) { try { s.stop(); } catch { /* yoksay */ } } gain.disconnect(); } };
  }

  private event(a: Ctx, out: AudioNode, kind: AmbientEvent, gn: number, at: number) {
    const ctx = a.ctx;
    const env = (g: GainNode, dur: number, peak: number) => { g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); };
    const tone = (f0: number, f1: number, dur: number, type: OscillatorType = 'sine') => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, at); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, at + dur);
      env(g, dur, gn); o.connect(g).connect(out); o.start(at); o.stop(at + dur + 0.02);
    };
    switch (kind) {
      case 'chirp': { const f = 3800 + Math.random() * 600; for (let k = 0; k < 3; k++) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.0001, at + k * 0.07); g.gain.exponentialRampToValueAtTime(gn, at + k * 0.07 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + k * 0.07 + 0.05); o.connect(g).connect(out); o.start(at + k * 0.07); o.stop(at + k * 0.07 + 0.06); } break; }
      case 'bubble': { const f = 120 + Math.random() * 160; tone(f, f * 2.2, 0.12); break; }
      case 'drip': { const f = 900 + Math.random() * 500; tone(f, f * 0.7, 0.25); tone(f * 0.5, f * 0.35, 0.6); break; } // ikinci ses: yankı
      case 'crack': { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = a.noise; fl.type = 'bandpass'; fl.frequency.value = 3000 + Math.random() * 2500; fl.Q.value = 3; env(g, 0.07, gn); s.connect(fl).connect(g).connect(out); s.start(at, Math.random() * 0.4); s.stop(at + 0.08); break; }
    }
  }
}

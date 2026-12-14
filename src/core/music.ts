/**
 * Müzik (S42): kodla üretilen döngüler (dosya yok, çevrimdışı, lisans derdi yok).
 * Her parça: tempo, kök nota, dizi, 4 ölçülük akor yürüyüşü ve 16'lık desenler. Katmanlar sürü yoğunluğuna göre açılır:
 * 1 pad (hep) · 2 bas · 3 arpej · 4 davul + melodi. Katman değişimi ölçü başında olur (kulak yorulmasın).
 * Karar ve nota üretimi saf (test edilir); çalma `MusicPlayer` (Web Audio) içinde.
 */
export type TrackId = 'menu' | 'gece-bozkiri' | 'sutunlar-tapinagi' | 'lav-ovasi' | 'buz-golu' | 'boss' | 'final' | 'win' | 'lose';
export type MusicVoice = 'pad' | 'bass' | 'arp' | 'lead' | 'kick' | 'hat';

export interface Track {
  bpm: number;
  /** Kök nota (MIDI). */
  root: number;
  /** Dizi (kökten yarım ses). */
  scale: readonly number[];
  /** Ölçü başına akor kökü (dizi derecesi). */
  prog: readonly number[];
  /** Pad dalga tipi ve parlaklık (Hz, alçak geçiren). */
  pad: OscillatorType; padCut: number;
  /** Arpej / melodi dalga tipi. */
  arp: OscillatorType; lead: OscillatorType;
  /** 16'lık adımlar: arpejde akor tonu sırası (-1 sus); melodide derece (null sus). */
  arpPat: readonly number[];
  leadPat: readonly (number | null)[];
  bassPat: readonly number[];
  kickPat: readonly number[];
  hatPat: readonly number[];
  /** Döngü mü (zafer/yenilgi tek sefer). */
  loop: boolean;
  /** En az katman (zafer/yenilgi hep tam çalar). */
  minLayers?: number;
}

const MINOR = [0, 2, 3, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10], PHRYG = [0, 1, 3, 5, 7, 8, 10];
const HARM = [0, 2, 3, 5, 7, 8, 11], LYD = [0, 2, 4, 6, 7, 9, 11], MAJOR = [0, 2, 4, 5, 7, 9, 11];
const x = 1, _ = 0, N = null;

export const TRACKS: Record<TrackId, Track> = {
  menu: { bpm: 72, root: 48, scale: LYD, prog: [0, 4, 5, 3], pad: 'triangle', padCut: 1400, arp: 'sine', lead: 'sine',
    arpPat: [0, -1, 1, -1, 2, -1, 1, -1, 0, -1, 1, -1, 2, -1, 3, -1], leadPat: [N, N, N, N, 4, N, N, N, 2, N, N, N, N, N, N, N],
    bassPat: [x, _, _, _, _, _, _, _, x, _, _, _, _, _, _, _], kickPat: [], hatPat: [], loop: true, minLayers: 3 },
  'gece-bozkiri': { bpm: 92, root: 45, scale: DORIAN, prog: [0, 6, 3, 4], pad: 'sawtooth', padCut: 900, arp: 'triangle', lead: 'triangle',
    arpPat: [0, 1, 2, 1, 0, 1, 2, 3, 0, 1, 2, 1, 0, 2, 3, 2], leadPat: [4, N, N, 3, N, N, 2, N, 0, N, N, N, 2, N, 4, N],
    bassPat: [x, _, _, x, _, _, x, _, x, _, _, x, _, _, x, _], kickPat: [x, _, _, _, x, _, _, _, x, _, _, _, x, _, _, _], hatPat: [_, _, x, _, _, _, x, _, _, _, x, _, _, _, x, x], loop: true },
  'sutunlar-tapinagi': { bpm: 84, root: 50, scale: HARM, prog: [0, 5, 3, 4], pad: 'triangle', padCut: 1100, arp: 'sine', lead: 'triangle',
    arpPat: [0, -1, 2, -1, 1, -1, 2, -1, 0, -1, 2, -1, 3, -1, 2, -1], leadPat: [N, N, 6, N, 7, N, N, N, 4, N, 3, N, 2, N, N, N],
    bassPat: [x, _, _, _, x, _, _, _, x, _, _, _, x, _, x, _], kickPat: [x, _, _, _, _, _, x, _, x, _, _, _, _, _, _, _], hatPat: [_, _, _, _, x, _, _, _, _, _, _, _, x, _, _, _], loop: true },
  'lav-ovasi': { bpm: 108, root: 40, scale: PHRYG, prog: [0, 1, 0, 6], pad: 'sawtooth', padCut: 700, arp: 'square', lead: 'sawtooth',
    arpPat: [0, 0, 1, 0, 2, 0, 1, 0, 0, 0, 1, 0, 3, 0, 2, 1], leadPat: [0, N, 1, N, 0, N, N, N, 4, N, 3, N, 1, N, N, N],
    bassPat: [x, _, x, _, _, x, _, _, x, _, x, _, _, x, _, x], kickPat: [x, _, _, x, _, _, x, _, x, _, _, x, _, _, x, _], hatPat: [_, x, _, x, _, x, _, x, _, x, _, x, _, x, _, x], loop: true },
  'buz-golu': { bpm: 76, root: 54, scale: MINOR, prog: [0, 5, 2, 6], pad: 'sine', padCut: 2200, arp: 'sine', lead: 'sine',
    arpPat: [0, 2, 3, 2, -1, 2, 1, -1, 0, 2, 3, 2, -1, 3, 2, -1], leadPat: [7, N, N, N, 6, N, 4, N, N, N, 2, N, 4, N, N, N],
    bassPat: [x, _, _, _, _, _, _, _, x, _, _, _, _, _, x, _], kickPat: [x, _, _, _, _, _, _, _, x, _, _, _, _, _, _, _], hatPat: [_, _, x, _, _, _, x, _, _, _, x, _, _, _, x, _], loop: true },
  boss: { bpm: 128, root: 43, scale: MINOR, prog: [0, 0, 5, 6], pad: 'sawtooth', padCut: 1200, arp: 'square', lead: 'sawtooth',
    arpPat: [0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 3, 2, 1, 0], leadPat: [0, N, 0, N, 2, N, 3, N, 4, N, 3, N, 2, N, 1, N],
    bassPat: [x, x, _, x, x, _, x, x, x, x, _, x, x, _, x, x], kickPat: [x, _, _, _, x, _, _, _, x, _, _, _, x, _, x, _], hatPat: [x, x, x, x, x, x, x, x, x, x, x, x, x, x, x, x], loop: true, minLayers: 3 },
  final: { bpm: 140, root: 42, scale: HARM, prog: [0, 5, 6, 4], pad: 'sawtooth', padCut: 1500, arp: 'square', lead: 'sawtooth',
    arpPat: [0, 2, 1, 3, 0, 2, 1, 3, 0, 2, 1, 3, 2, 3, 2, 1], leadPat: [7, N, 6, N, 4, N, 6, N, 7, N, 8, N, 9, N, 6, N],
    bassPat: [x, x, x, _, x, x, x, _, x, x, x, _, x, x, x, x], kickPat: [x, _, x, _, x, _, x, _, x, _, x, _, x, _, x, x], hatPat: [_, x, _, x, _, x, _, x, _, x, _, x, _, x, x, x], loop: true, minLayers: 4 },
  win: { bpm: 100, root: 55, scale: MAJOR, prog: [0, 3, 4, 0], pad: 'triangle', padCut: 2400, arp: 'triangle', lead: 'triangle',
    arpPat: [0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3], leadPat: [0, N, 2, N, 4, N, N, N, 2, N, 4, N, 7, N, N, N],
    bassPat: [x, _, _, _, x, _, _, _, x, _, _, _, x, _, _, _], kickPat: [x, _, _, _, x, _, _, _, x, _, _, _, x, _, _, _], hatPat: [], loop: false, minLayers: 4 },
  lose: { bpm: 66, root: 45, scale: MINOR, prog: [0, 5, 3, 0], pad: 'sine', padCut: 900, arp: 'sine', lead: 'triangle',
    arpPat: [3, -1, 2, -1, 1, -1, 0, -1, 3, -1, 2, -1, 1, -1, 0, -1], leadPat: [4, N, N, N, 3, N, N, N, 2, N, N, N, 0, N, N, N],
    bassPat: [x, _, _, _, _, _, _, _, x, _, _, _, _, _, _, _], kickPat: [], hatPat: [], loop: false, minLayers: 3 },
};

export const STEPS_PER_BAR = 16;
export const BARS = 4;

/** Dizi derecesi → MIDI (dereceler diziyi aşınca oktav atlar). */
export function degreeToMidi(t: Track, d: number): number {
  const n = t.scale.length, o = Math.floor(d / n), i = ((d % n) + n) % n;
  return t.root + t.scale[i] + 12 * o;
}

export function midiToHz(m: number): number { return 440 * Math.pow(2, (m - 69) / 12); }

export interface MusicNote { voice: MusicVoice; midi: number; steps: number; vel: number }

/** Bir 16'lık adımda çalacak notalar. `step` parçanın başından mutlak adım; `layers` 1–4. */
export function stepNotes(t: Track, step: number, layers: number): MusicNote[] {
  const out: MusicNote[] = [];
  const s = step % STEPS_PER_BAR, bar = Math.floor(step / STEPS_PER_BAR) % BARS;
  if (!t.loop && step >= STEPS_PER_BAR * BARS) return out;
  const L = Math.max(layers, t.minLayers ?? 1);
  const chord = t.prog[bar];
  const tone = (k: number) => degreeToMidi(t, chord + 2 * k); // akor: 1-3-5-7
  if (s === 0) for (let k = 0; k < 3; k++) out.push({ voice: 'pad', midi: tone(k) + 12, steps: STEPS_PER_BAR, vel: 0.5 });
  if (L >= 2 && t.bassPat[s]) out.push({ voice: 'bass', midi: degreeToMidi(t, chord) - 12, steps: 2, vel: s % 4 === 0 ? 1 : 0.7 });
  if (L >= 3 && (t.arpPat[s] ?? -1) >= 0) out.push({ voice: 'arp', midi: tone(t.arpPat[s]) + 24, steps: 1, vel: s % 4 === 0 ? 0.9 : 0.6 });
  if (L >= 4) {
    const ld = t.leadPat[s];
    if (ld !== null && ld !== undefined) out.push({ voice: 'lead', midi: degreeToMidi(t, ld) + 24, steps: 3, vel: 0.8 });
    if (t.kickPat[s]) out.push({ voice: 'kick', midi: 0, steps: 1, vel: 1 });
    if (t.hatPat[s]) out.push({ voice: 'hat', midi: 0, steps: 1, vel: s % 2 ? 0.5 : 0.8 });
  }
  return out;
}

/** Oyun durumu: müzik bunu görür (sim'e bağımlı değil; main doldurur). */
export interface MusicInput {
  /** null = menü. */
  map: string | null;
  enemies: number;
  boss: 'none' | 'boss' | 'final';
  ended: 'won' | 'dead' | null;
  paused: boolean;
}

/** Yoğunluk eşikleri (düşman sayısı → 0–1). */
export const CROWD_FULL = 260;
const LAYER_UP = [0, 0.12, 0.35, 0.62], LAYER_DOWN = [0, 0.06, 0.26, 0.5];

/** Parça ve katman kararı: yumuşatılmış yoğunluk, eşiklerde histerezis (katman zıp zıp açılıp kapanmaz). */
export class MusicDirector {
  intensity = 0;
  layers = 1;

  trackFor(i: MusicInput): TrackId {
    if (i.ended) return i.ended === 'won' ? 'win' : 'lose';
    if (i.map === null) return 'menu';
    if (i.boss !== 'none') return i.boss;
    return (i.map in TRACKS ? i.map : 'gece-bozkiri') as TrackId;
  }

  /** `dt` sn ilerletir; hedef katmanı günceller. */
  update(i: MusicInput, dt: number): { track: TrackId; layers: number } {
    const target = i.paused ? 0 : i.boss !== 'none' ? 1 : Math.min(1, i.enemies / CROWD_FULL);
    const k = 1 - Math.exp(-dt / (target > this.intensity ? 2 : 5)); // yükselişte hızlı, inişte yavaş
    this.intensity += (target - this.intensity) * k;
    while (this.layers < 4 && this.intensity >= LAYER_UP[this.layers]) this.layers++;
    while (this.layers > 1 && this.intensity < LAYER_DOWN[this.layers - 1]) this.layers--;
    return { track: this.trackFor(i), layers: this.layers };
  }
}

/** Web Audio çalar: ileriye bakan zamanlayıcı (25 ms'de bir, 0,2 sn ileri). Parça değişince çapraz geçiş. */
export class MusicPlayer {
  private bus: GainNode | null = null;
  private cur: { id: TrackId; gain: GainNode; step: number; next: number } | null = null;
  private timer = 0;
  private lastT = 0;
  readonly director = new MusicDirector();
  volume = 0.7;

  constructor(private readonly getCtx: () => { ctx: AudioContext; out: AudioNode; noise: AudioBuffer } | null, private readonly input: () => MusicInput) {}

  start() {
    if (this.timer) return;
    this.timer = window.setInterval(() => this.tick(), 25);
  }

  setVolume(v: number) {
    this.volume = v;
    const a = this.getCtx();
    if (a && this.bus) this.bus.gain.setTargetAtTime(0.5 * v, a.ctx.currentTime, 0.1);
  }

  /** Büyük ses olaylarında müziği kısa süre kıs (ses efekti öne çıksın). */
  duck(amount = 0.5, dur = 0.4) {
    const a = this.getCtx();
    if (!a || !this.bus) return;
    const t = a.ctx.currentTime, g = 0.5 * this.volume;
    this.bus.gain.cancelScheduledValues(t);
    this.bus.gain.setValueAtTime(g * amount, t);
    this.bus.gain.linearRampToValueAtTime(g, t + dur);
  }

  private tick() {
    const a = this.getCtx();
    if (!a || a.ctx.state !== 'running') return;
    const { ctx } = a;
    if (!this.bus) { this.bus = ctx.createGain(); this.bus.gain.value = 0.5 * this.volume; this.bus.connect(a.out); }
    const now = ctx.currentTime, dt = this.lastT ? Math.min(0.5, now - this.lastT) : 0;
    this.lastT = now;
    const { track, layers } = this.director.update(this.input(), dt);
    if (!this.cur || this.cur.id !== track) this.switchTo(track, now);
    const c = this.cur!, t = TRACKS[c.id], stepDur = 60 / t.bpm / 4;
    if (this.volume <= 0) { c.next = Math.max(c.next, now); return; }
    while (c.next < now + 0.2) {
      // katman ölçü başında değişir: ölçü içinde son kararı tut
      for (const n of stepNotes(t, c.step, layers)) this.voice(a, c.gain, t, n, c.next, stepDur);
      c.step++; c.next += stepDur;
    }
  }

  private switchTo(id: TrackId, now: number) {
    const ctx = this.getCtx()!.ctx;
    if (this.cur) {
      const old = this.cur.gain;
      old.gain.cancelScheduledValues(now);
      old.gain.setValueAtTime(old.gain.value, now);
      old.gain.linearRampToValueAtTime(0, now + 1.2);
      setTimeout(() => old.disconnect(), 1500);
    }
    const g = ctx.createGain();
    const oneShot = !TRACKS[id].loop;
    g.gain.setValueAtTime(oneShot ? 1 : 0, now);
    if (!oneShot) g.gain.linearRampToValueAtTime(1, now + 1.5);
    g.connect(this.bus!);
    this.cur = { id, gain: g, step: 0, next: now + (oneShot ? 0.5 : 0.05) };
  }

  private voice(a: { ctx: AudioContext; noise: AudioBuffer }, out: AudioNode, t: Track, n: MusicNote, at: number, stepDur: number) {
    const ctx = a.ctx, len = n.steps * stepDur;
    const env = (g: GainNode, peak: number, atk: number, rel: number) => {
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(peak, at + atk);
      g.gain.setValueAtTime(peak, Math.max(at + atk, at + len - rel));
      g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    };
    if (n.voice === 'kick') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(120, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.15);
      g.gain.setValueAtTime(0.5 * n.vel, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.25);
      o.connect(g).connect(out); o.start(at); o.stop(at + 0.3);
      return;
    }
    if (n.voice === 'hat') {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = a.noise; f.type = 'highpass'; f.frequency.value = 7000;
      g.gain.setValueAtTime(0.06 * n.vel, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
      s.connect(f).connect(g).connect(out); s.start(at, Math.random() * 0.4); s.stop(at + 0.06);
      return;
    }
    const f = midiToHz(n.midi), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    const oscs: OscillatorNode[] = [];
    const add = (type: OscillatorType, det: number) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(lp); oscs.push(o); };
    switch (n.voice) {
      case 'pad': add(t.pad, -7); add(t.pad, 7); lp.frequency.value = t.padCut; env(g, 0.045 * n.vel, len * 0.3, len * 0.3); break;
      case 'bass': add('triangle', 0); add('square', 0); lp.frequency.value = 420; env(g, 0.12 * n.vel, 0.01, len * 0.5); break;
      case 'arp': add(t.arp, 0); lp.frequency.value = 2600; env(g, 0.05 * n.vel, 0.005, len * 0.8); break;
      case 'lead': add(t.lead, 0); add(t.lead, 5); lp.frequency.value = 3000; env(g, 0.05 * n.vel, 0.02, len * 0.5); break;
    }
    lp.connect(g).connect(out);
    for (const o of oscs) { o.start(at); o.stop(at + len + 0.05); }
  }
}

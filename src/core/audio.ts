/**
 * Ses motoru (S41): Web Audio ile kodla üretilen sesler (dosya yok, çevrimdışı). İlk dokunuşta açılır (tarayıcı kuralı).
 * Karışım: en çok `MAX_VOICES` ses aynı anda; her olay türünün en kısa tekrar aralığı ve önceliği var; yoğunlukta düşük
 * öncelikli sesler düşer, çalanların ses düzeyi otomatik kısılır (ducking).
 */
import { comboSemitones, type SfxEvent, type SfxKind } from '../game/sfxWatch';

export const MAX_VOICES = 12;

interface Rule { gap: number; prio: number }
/** Tür başına en kısa aralık (sn) ve öncelik (yüksek = önemli). */
export const SFX_RULES: Record<SfxKind, Rule> = {
  ring: { gap: 0.05, prio: 9 }, combo: { gap: 0.05, prio: 8 }, fusion: { gap: 0.15, prio: 8 },
  hit: { gap: 0.07, prio: 1 }, crit: { gap: 0.12, prio: 2 }, kill: { gap: 0.06, prio: 2 }, gem: { gap: 0.05, prio: 1 },
  hurt: { gap: 0.25, prio: 7 }, level: { gap: 0.3, prio: 6 }, card: { gap: 0.1, prio: 5 }, evolve: { gap: 0.5, prio: 9 },
  bossAlert: { gap: 1, prio: 9 }, bossPhase: { gap: 1, prio: 9 }, bossDown: { gap: 1, prio: 10 }, revive: { gap: 1, prio: 10 },
  death: { gap: 1, prio: 10 }, win: { gap: 1, prio: 10 }, chest: { gap: 0.3, prio: 6 }, heartbeat: { gap: 0.4, prio: 7 },
};

/** Karar mantığı (Web Audio'dan bağımsız, test edilir): çalınsın mı? */
export class Mixer {
  private last = new Map<SfxKind, number>();
  /** Çalan seslerin bitiş zamanı ve önceliği. */
  private voices: { end: number; prio: number }[] = [];

  active(now: number) { this.voices = this.voices.filter((v) => v.end > now); return this.voices.length; }

  /** `dur` sn sürecek bir ses için izin; verilirse kaydeder. Ses düzeyi çarpanını döndürür (0 = çalma). */
  admit(kind: SfxKind, now: number, dur: number): number {
    const r = SFX_RULES[kind];
    const l = this.last.get(kind);
    if (l !== undefined && now - l < r.gap) return 0;
    const n = this.active(now);
    if (n >= MAX_VOICES) {
      // dolu: en düşük öncelikli çalanın yerine yalnız daha önemli ses girer
      let lo = 0;
      for (let k = 1; k < n; k++) if (this.voices[k].prio < this.voices[lo].prio) lo = k;
      if (this.voices[lo].prio >= r.prio) return 0;
      this.voices.splice(lo, 1);
    } else if (r.prio <= 2 && n >= MAX_VOICES / 2) return 0; // yoğunlukta önemsiz sesler düşer
    this.last.set(kind, now);
    this.voices.push({ end: now + dur, prio: r.prio });
    // ducking: kalabalıkta herkes biraz kısılır, önemli sesler daha az
    const busy = this.voices.length / MAX_VOICES;
    return r.prio >= 8 ? 1 - 0.2 * busy : 1 - 0.5 * busy;
  }
}

type Ctx = AudioContext;

export class AudioEngine {
  private ctx: Ctx | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  /** Ortak çıkış (sıkıştırıcı): müzik de buraya bağlanır (S42). */
  private out: AudioNode | null = null;
  /** Büyük olaylarda müziği kısmak için (S42). */
  onDuck: ((amount: number, dur: number) => void) | null = null;
  private readonly mixer = new Mixer();
  /** 0–1, ayarlardan. */
  volume = 1;

  /** Kullanıcı hareketinde çağrılır (pointerdown/keydown): bağlamı kurar ya da sürdürür. */
  unlock() {
    try {
      if (!this.ctx) {
        const AC = (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        const comp = this.ctx.createDynamicsCompressor(); // tepe sınırlayıcı: üst üste binen sesler patlamasın
        comp.threshold.value = -14; comp.ratio.value = 6;
        this.master.connect(comp).connect(this.ctx.destination);
        this.out = comp;
        const len = this.ctx.sampleRate * 0.5, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
        let s = 12345;
        for (let i = 0; i < len; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = (s / 0x3fffffff) - 1; }
        this.noise = buf;
      }
      if (this.ctx.state !== 'running' && this.ctx.state !== 'closed') void this.ctx.resume();
    } catch { this.ctx = null; }
  }

  /** Müzik çaları için bağlam (açılmadıysa null). */
  context(): { ctx: AudioContext; out: AudioNode; noise: AudioBuffer } | null {
    return this.ctx && this.out && this.noise ? { ctx: this.ctx, out: this.out, noise: this.noise } : null;
  }

  /** Sekme gizlenince sesi tamamen durdur (pil; arka planda müzik çalmasın), dönünce sürdür (S46). */
  setHidden(hidden: boolean) {
    const c = this.ctx;
    if (!c) return;
    try { if (hidden) { if (c.state === 'running') void c.suspend(); } else if (c.state !== 'running' && c.state !== 'closed') void c.resume(); } catch { /* yoksay */ } // iOS: arama sonrası durum 'interrupted' olabilir
  }

  setVolume(v: number) { this.volume = v; if (this.master) this.master.gain.value = 0.6 * v; }

  play(e: SfxEvent) {
    const c = this.ctx;
    if (!c || !this.master || this.volume <= 0 || c.state !== 'running') return;
    const t = c.currentTime;
    const dur = DUR[e.kind] ?? 0.2;
    const g = this.mixer.admit(e.kind, t, dur);
    if (g <= 0) return;
    this.synth(e, t, g);
    const d = DUCK[e.kind];
    if (d && (e.kind !== 'ring' || e.size >= 8)) this.onDuck?.(d[0], d[1]);
  }

  private tone(t: number, f0: number, f1: number, dur: number, gain: number, type: OscillatorType = 'sine', attack = 0.005) {
    const c = this.ctx!, o = c.createOscillator(), a = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    a.gain.setValueAtTime(0.0001, t);
    a.gain.exponentialRampToValueAtTime(gain, t + attack);
    a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(a).connect(this.master!);
    o.start(t); o.stop(t + dur + 0.02);
  }

  private hiss(t: number, dur: number, gain: number, freq: number, q = 1, type: BiquadFilterType = 'bandpass') {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    a.gain.setValueAtTime(gain, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(a).connect(this.master!);
    s.start(t); s.stop(t + dur + 0.02);
  }

  private synth(e: SfxEvent, t: number, g: number) {
    const st = (n: number) => Math.pow(2, n / 12);
    switch (e.kind) {
      case 'ring': { // element rengi: ateş testere, buz cam, şimşek kare, boşluk derin sinüs; büyüklükle dolgunlaşır
        const big = Math.min(1, e.size / 15), base = [392, 523, 659, 196][e.v] ?? 440;
        const type: OscillatorType = (['sawtooth', 'triangle', 'square', 'sine'] as const)[e.v] ?? 'sine';
        this.tone(t, base, base * 1.5, 0.22, 0.16 * g, type);
        this.tone(t, base * 2, base * 2.02, 0.35 + big * 0.2, 0.08 * g * (0.5 + big), 'sine');
        if (e.v === 0) this.hiss(t, 0.25, 0.12 * g, 1200, 0.7);
        if (e.v === 1) this.tone(t + 0.03, base * 3, base * 3, 0.25, 0.05 * g, 'sine');
        if (e.v === 2) this.hiss(t, 0.08, 0.15 * g, 4000, 2, 'highpass');
        if (e.v === 3) this.tone(t, base / 2, base / 4, 0.5, 0.12 * g, 'sine', 0.03);
        if (big > 0.6) this.tone(t, 80, 50, 0.35, 0.2 * g, 'sine');
        break;
      }
      case 'combo': { const f = 660 * st(comboSemitones(e.v)); this.tone(t + 0.04, f, f, 0.18, 0.1 * g, 'triangle'); this.tone(t + 0.09, f * 1.5, f * 1.5, 0.22, 0.07 * g, 'sine'); break; }
      case 'fusion': { // S53: her birleşimin kendi sesi (FUSION_VOICES)
        const v = FUSION_VOICES[e.v % FUSION_VOICES.length];
        v.tones.forEach(([dt, f0, f1, dur, gn, type]) => this.tone(t + dt, f0, f1, dur, gn * g, type));
        v.hiss.forEach(([dt, dur, gn, f, q, type]) => this.hiss(t + dt, dur, gn * g, f, q, type));
        break;
      }
      case 'hit': this.hiss(t, 0.04, 0.05 * g, 2500, 1.5); break;
      case 'crit': this.tone(t, 1400, 900, 0.06, 0.05 * g, 'square'); break;
      case 'kill': this.tone(t, 300 + Math.min(e.v, 8) * 30, 120, 0.07, 0.06 * g, 'triangle'); break;
      case 'gem': { const f = 1200 + ((t * 7) % 1) * 300; this.tone(t, f, f * 1.2, 0.05, 0.035 * g, 'sine'); break; }
      case 'hurt': this.tone(t, 180, 70, 0.22, 0.22 * g, 'sawtooth'); this.hiss(t, 0.15, 0.1 * g, 400, 0.8); break;
      case 'level': [0, 4, 7, 12].forEach((n, k) => this.tone(t + k * 0.06, 523 * st(n), 523 * st(n), 0.16, 0.09 * g, 'triangle')); break;
      case 'card': this.tone(t, 880, 1320, 0.07, 0.07 * g, 'sine'); break;
      case 'evolve': [0, 7, 12, 16, 19].forEach((n, k) => this.tone(t + k * 0.07, 392 * st(n), 392 * st(n), 0.3, 0.09 * g, 'triangle')); this.hiss(t, 0.6, 0.06 * g, 6000, 0.5, 'highpass'); break;
      case 'bossAlert': this.tone(t, 110, 110, 0.6, 0.18 * g, 'sawtooth', 0.08); this.tone(t + 0.6, 104, 104, 0.6, 0.18 * g, 'sawtooth', 0.08); break;
      case 'bossPhase': this.tone(t, 150, 90, 0.5, 0.2 * g, 'square'); this.hiss(t, 0.4, 0.12 * g, 300, 0.6); break;
      case 'bossDown': this.tone(t, 90, 40, 0.9, 0.25 * g, 'sine'); this.hiss(t, 0.9, 0.18 * g, 500, 0.4); [0, 4, 7].forEach((n, k) => this.tone(t + 0.3 + k * 0.1, 392 * st(n), 392 * st(n), 0.4, 0.08 * g, 'triangle')); break;
      case 'revive': [12, 7, 4, 0, 12].forEach((n, k) => this.tone(t + k * 0.08, 440 * st(n), 440 * st(n), 0.25, 0.09 * g, 'sine')); break;
      case 'death': this.tone(t, 330, 60, 1.1, 0.2 * g, 'triangle', 0.02); this.hiss(t, 0.8, 0.08 * g, 300, 0.5); break;
      case 'win': [0, 4, 7, 12, 16, 19, 24].forEach((n, k) => this.tone(t + k * 0.09, 392 * st(n), 392 * st(n), 0.45, 0.08 * g, 'triangle')); break;
      case 'chest': this.tone(t, 660, 990, 0.12, 0.08 * g, 'square'); break;
      case 'heartbeat': { // G1/S57 düşük can: alçak "lub-dub"; can azaldıkça biraz yükselir
        const k = 0.7 + 0.3 * Math.min(1, e.v / 100);
        this.tone(t, 62, 44, 0.13, 0.32 * g * k, 'sine', 0.01);
        this.tone(t + 0.17, 56, 40, 0.11, 0.2 * g * k, 'sine', 0.01);
        break;
      }
    }
  }
}

/** Birleşim sesleri (S53), content ring.fusions sırasıyla: buhar, plazma, kara güneş, kristal, mutlak sıfır, fırtına gözü.
 *  tone: [gecikme, f0, f1, süre, kazanç, dalga]; hiss: [gecikme, süre, kazanç, frekans, Q, süzgeç]. Hepsi ≤0.5 sn. */
export interface FusionVoice { tones: [number, number, number, number, number, OscillatorType][]; hiss: [number, number, number, number, number, BiquadFilterType][] }
export const FUSION_VOICES: readonly FusionVoice[] = [
  { tones: [[0, 300, 700, 0.3, 0.07, 'sawtooth']], hiss: [[0, 0.5, 0.16, 3500, 0.8, 'highpass']] }, // buhar: tıslama
  { tones: [[0, 180, 360, 0.3, 0.1, 'sawtooth'], [0.04, 1400, 1000, 0.15, 0.05, 'square']], hiss: [[0, 0.08, 0.14, 5000, 2, 'highpass']] }, // plazma: cızırtı
  { tones: [[0, 220, 55, 0.5, 0.16, 'sine'], [0.05, 110, 70, 0.4, 0.08, 'sawtooth']], hiss: [[0, 0.3, 0.07, 250, 0.6, 'lowpass']] }, // kara güneş: derin çekim
  { tones: [[0, 1568, 1568, 0.35, 0.06, 'sine'], [0.05, 2093, 2093, 0.3, 0.05, 'sine'], [0.1, 2637, 2637, 0.25, 0.04, 'sine']], hiss: [] }, // kristal: cam çınlaması
  { tones: [[0, 880, 110, 0.5, 0.09, 'triangle'], [0, 440, 55, 0.5, 0.07, 'sine']], hiss: [[0, 0.4, 0.06, 6000, 0.5, 'highpass']] }, // mutlak sıfır: düşen don
  { tones: [[0, 120, 480, 0.35, 0.1, 'triangle'], [0.15, 480, 120, 0.3, 0.07, 'triangle']], hiss: [[0, 0.35, 0.1, 1200, 1.5, 'bandpass']] }, // fırtına gözü: girdap
];

/** Olay türlerinin yaklaşık süresi (karışım sayımı için). */
const DUR: Partial<Record<SfxKind, number>> = { ring: 0.5, combo: 0.3, fusion: 0.5, hit: 0.05, crit: 0.08, kill: 0.08, gem: 0.06, hurt: 0.25, level: 0.4, card: 0.08, evolve: 0.7, bossAlert: 1.2, bossPhase: 0.5, bossDown: 1, revive: 0.6, death: 1.1, win: 1, chest: 0.15, heartbeat: 0.3 };

/** Müziği kısan olaylar: [kalan düzey, toparlanma sn] (S42). */
const DUCK: Partial<Record<SfxKind, [number, number]>> = { ring: [0.6, 0.5], fusion: [0.55, 0.6], evolve: [0.4, 1], bossAlert: [0.35, 1.5], bossDown: [0.3, 1.5], level: [0.7, 0.5], hurt: [0.7, 0.4], heartbeat: [0.8, 0.5] };

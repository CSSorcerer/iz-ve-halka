/**
 * Otomatik kalite (S45): kare süresi hedefi tutmazsa kaliteyi adım adım düşürür, rahatlarsa geri yükseltir.
 * Basamaklar: çözünürlük (piksel yoğunluğu) → efekt yoğunluğu → son çare 30 FPS. Pixi'den bağımsız, test edilir.
 * Isınma/pil: düşük pilde (≤ %20, şarj olmuyor) otomatik kip 30 FPS basamağına iner.
 */
export interface QualityLevel {
  /** En yüksek piksel yoğunluğu (cihazınkini aşmaz). */
  res: number;
  /** Efekt yoğunluğu üst sınırı (ayardaki değerle en küçüğü alınır). */
  fx: number;
  /** Hedef kare hızı. */
  fps: 30 | 60;
}

export const QUALITY_LEVELS: readonly QualityLevel[] = [
  { res: 2, fx: 1, fps: 60 },
  { res: 1.5, fx: 1, fps: 60 },
  { res: 1.25, fx: 0.65, fps: 60 },
  { res: 1, fx: 0.3, fps: 60 },
  { res: 1, fx: 0.3, fps: 30 },
];
export const LOW_LEVEL = 3;
export const SAVER_LEVEL = 4;

/** Ölçüm penceresi (ms) ve kararlar. */
export const AQ = {
  window: 2000,
  /** Açılış/dönüşte ilk bu kadar ms ölçülmez (yükleme, derleme). */
  warmup: 3000,
  /** Değişimden sonra bekleme. */
  cooldown: 3000,
  /** Pencere ortalaması hedefin bu katını aşarsa "yetişemedi". */
  slow: 1.2,
  /** Pencere ortalaması hedefin bu katını aşarsa (çok yavaş) tek pencere yeter: kötü kareler 30 sn sürmesin. */
  severe: 1.8,
  /** Arka arkaya bu kadar yetişemeyen pencere → bir basamak aşağı. */
  downAfter: 2,
  /** Arka arkaya bu kadar rahat pencere → bir basamak yukarı dene. */
  upAfter: 8,
  /** Rahat: ortalama hedefin bu katının altında. */
  easy: 1.05,
  /** 30 → 60 denemesi için JS iş süresi bu kadar ms'nin altında olmalı. */
  upWork: 6,
  /** Bir basamak iki kez başarısız olursa bir daha denenmez. */
  maxFails: 2,
  /** Bundan uzun kare (sekme değişimi, duraklatma) ölçüme girmez. */
  spike: 250,
};

export class AutoQuality {
  level = 0;
  private sum = 0;
  private work = 0;
  private n = 0;
  private winStart = -1;
  private holdUntil = 0;
  private slowWins = 0;
  private easyWins = 0;
  private readonly fails = new Array(QUALITY_LEVELS.length).fill(0);
  /** Taban (pil tasarrufu); otomatik kip bunun altına (daha iyiye) çıkmaz. */
  floor = 0;

  constructor(start = 0) { this.level = start; }

  get current(): QualityLevel { return QUALITY_LEVELS[this.level]; }

  /** Ölçümü sıfırla ve bir süre bekle (sekme dönüşü, duraklatma bitişi). */
  hold(now: number, ms = AQ.warmup) { this.holdUntil = now + ms; this.winStart = -1; this.slowWins = this.easyWins = 0; }

  setFloor(f: number) { this.floor = f; if (this.level < f) this.level = f; }

  /** Bir kare: aralık (ms) ve JS iş süresi (ms). Basamak değişirse true. */
  feed(now: number, frameMs: number, workMs: number): boolean {
    if (now < this.holdUntil || frameMs > AQ.spike) return false;
    if (this.winStart < 0) { this.winStart = now; this.sum = this.work = this.n = 0; return false; }
    this.sum += frameMs; this.work += workMs; this.n++;
    if (now - this.winStart < AQ.window || this.n < 10) return false;
    const avg = this.sum / this.n, work = this.work / this.n, target = 1000 / this.current.fps;
    this.winStart = now; this.sum = this.work = this.n = 0;
    if (avg > target * AQ.slow) { this.slowWins += avg > target * AQ.severe ? AQ.downAfter : 1; this.easyWins = 0; } else if (avg < target * AQ.easy) { this.easyWins++; this.slowWins = 0; } else { this.slowWins = this.easyWins = 0; }
    if (this.slowWins >= AQ.downAfter && this.level < QUALITY_LEVELS.length - 1) return this.change(this.level + 1, now);
    if (this.easyWins >= AQ.upAfter && this.level > this.floor) {
      const up = this.level - 1;
      if (this.fails[up] >= AQ.maxFails) { this.easyWins = 0; return false; }
      if (QUALITY_LEVELS[up].fps > this.current.fps && work > AQ.upWork) { this.easyWins = 0; return false; }
      return this.change(up, now);
    }
    return false;
  }

  private change(to: number, now: number): boolean {
    if (to > this.level) this.fails[to - 1]++; // yukarıdaki basamak tutmadı
    this.level = to;
    this.hold(now, AQ.cooldown);
    return true;
  }
}

/**
 * Otomatik kipte başlangıç basamağı (cihaz ipuçlarıyla; ölçüm bunu zaten düzeltir, amaç ilk ~30 sn'lik kötü kareleri önlemek).
 * 3x ekranlı telefon 2x çözünürlükte piksel yükünü ~2,2 kat artırır; az çekirdek/bellek zayıf cihaz demektir.
 */
export function startLevel(dpr: number, cores?: number, memoryGb?: number): number {
  const weak = (cores !== undefined && cores <= 4) || (memoryGb !== undefined && memoryGb <= 2);
  const veryWeak = (cores !== undefined && cores <= 2) || (memoryGb !== undefined && memoryGb <= 1);
  if (veryWeak) return 2;
  if (weak || dpr >= 3) return 1;
  return 0;
}

/** Ayar + otomatik basamak → uygulanacak değerler. */
export function resolveQuality(mode: 'auto' | 'high' | 'low', autoLevel: number, fpsSetting: 30 | 60, effects: number, dpr: number): { res: number; fx: number; fps: 30 | 60; level: number } {
  const level = mode === 'high' ? 0 : mode === 'low' ? LOW_LEVEL : autoLevel;
  const q = QUALITY_LEVELS[level];
  return { level, res: Math.max(1, Math.min(q.res, dpr || 1)), fx: Math.min(q.fx, effects), fps: fpsSetting === 30 ? 30 : q.fps };
}

/** Düşük pil: ≤ %20 ve şarj olmuyor. */
export function lowBattery(b: { level: number; charging: boolean } | null): boolean {
  return !!b && !b.charging && b.level <= 0.2;
}

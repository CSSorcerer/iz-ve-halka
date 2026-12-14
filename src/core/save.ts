/**
 * Kayıt sistemi: sürüm numaralı JSON, tarayıcı yerel depolaması.
 * Eski sürümler `migrations` zinciriyle yükseltilir; bozuk veri sessizce varsayılana döner (oyun açılmalı).
 */

import { sanitizeGhost, type GhostDef } from '../game/ghost';
import type { RunMode } from '../content/quick';

export const SAVE_VERSION = 1;
export const SAVE_KEY = 'iz-ve-halka:kayit';

export interface SaveData {
  version: number;
  /** Kalıcı kaynaklar (S32): ruh, açılanlar (`char:`/`map:`), alınmış Ruh Ağacı düğümleri, Element Ustası seçimi, toplam kazanılan ruh. */
  meta: { souls: number; unlocked: string[]; tree: string[]; elem: string; soulsEarned: number;
    /** S33: açılmış en yüksek Mühür seviyesi (0 = yalnız normal; seviye L'de zafer → L+1 açılır). */
    sealMax: number;
    /** S34: kodekste açılan girdiler (`tür:id`) ve kazanılan başarımlar. */
    seen: string[]; ach: string[] };
  settings: {
    sound: number; music: number; vibration: boolean; shake: boolean; fps: 30 | 60;
    /** Halka kapatma ipucu çizgisi. */
    ringHint: boolean;
    /** Basit halka modu (geniş kapatma yardımı). */
    simpleRing: boolean;
    /** Joystick tipi: yüzen (dokunulan yer merkez) ya da ekranın altında sabit. */
    joystick: 'floating' | 'fixed';
    /** Efekt yoğunluğu (partikül çizim oranı): 0 düşük, 1 orta, 2 yüksek. */
    effects: 0 | 1 | 2;
    /** Renk körlüğü modu (S17): elementler renk körü dostu palet + şekil işaretleriyle. */
    colorBlind: boolean;
    /** Sol el modu (S17): sabit joystick ve köşe düğmeleri ayna konumda. */
    leftHand: boolean;
    /** Yazı boyutu (S17): 0 normal, 1 büyük, 2 çok büyük. */
    textSize: 0 | 1 | 2;
    /** Yankı (S35): önceki run'ın hayaleti müttefik olarak gelsin. */
    ghost: boolean;
    /** Hasar sayıları (S43): 0 kapalı, 1 az (kritik/boss/halka), 2 hepsi. */
    dmgNumbers: 0 | 1 | 2;
    /** Geliştirici istatistik yazısı (FPS, sim/çizim ms, sayılar). Varsayılan kapalı; `?debug=1` da açar. */
    showFps: boolean;
    /** G1/S57: azaltılmış hareket (sarsıntı kısık, flaş yok, nabız sabit). Sistemin `prefers-reduced-motion` tercihi de açar. */
    reduceMotion: boolean;
    /** Görüntü kalitesi (S45): otomatik (kare hızına göre düşer/yükselir), yüksek, düşük. */
    quality: 'auto' | 'high' | 'low';
  };
  /** `runs`/`wins` iki kipin toplamı; `bestTime` yalnız normal kip (açılışlar buna bakar). S52: hızlı kipin ayrı en iyi süresi ve zaferleri. */
  stats: { runs: number; kills: number; bestTime: number; wins: number; quickBest: number; quickWins: number };
  /** Kaydedilmiş yarım run (game/snapshot.ts RunSnapshot) ya da null. Eski kayıtta yoksa null. */
  run: unknown | null;
  /** İlk açılış eğitimi tamamlandı ya da atlandı (S16). Eski kayıtta yoksa false. */
  tutorialDone: boolean;
  /** Seçili karakter (S25, CharacterDef.id). Eski kayıtta yoksa Gezgin. */
  character: string;
  /** Seçili harita (S27, MapDef.id). Eski kayıtta yoksa Gece Bozkırı. */
  map: string;
  /** Seçili Mühür seviyesi (S33, 0–meta.sealMax). */
  seal: number;
  /** Günlük mücadele (S34): günün anahtarı, en iyi süre, ruh bonusu alındı mı, o gün oynanan run. */
  daily: { key: string; best: number; bonus: boolean; runs: number };
  /** Yankı (S35): son biten ölümlü run'ın hayaleti (game/ghost.ts GhostDef) ya da null. */
  ghost: GhostDef | null;
  /** Seçili run kipi (S52): normal (10 dk) ya da hızlı (5 dk). Eski kayıtta yoksa normal. */
  mode: RunMode;
}

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    meta: { souls: 0, unlocked: [], tree: [], elem: '', soulsEarned: 0, sealMax: 0, seen: [], ach: [] },
    settings: { sound: 1, music: 0.7, vibration: true, shake: true, fps: 60, ringHint: true, simpleRing: false, joystick: 'floating', effects: 2, colorBlind: false, leftHand: false, textSize: 0, ghost: true, dmgNumbers: 1, quality: 'auto', showFps: false, reduceMotion: false },
    stats: { runs: 0, kills: 0, bestTime: 0, wins: 0, quickBest: 0, quickWins: 0 },
    run: null,
    tutorialDone: false,
    character: 'gezgin',
    map: 'gece-bozkiri',
    seal: 0,
    daily: { key: '', best: 0, bonus: false, runs: 0 },
    ghost: null,
    mode: 'normal',
  };
}

/** migrations[v] = v sürümünü v+1'e çevirir. Yeni şema değişikliğinde SAVE_VERSION artırılıp buraya eklenir. */
export const migrations: Record<number, (d: any) => any> = {};

/** Depolama arayüzü (localStorage uyumlu); testlerde sahte verilir. */
export interface KeyValueStore {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

function isObj(v: unknown): v is Record<string, any> { return typeof v === 'object' && v !== null && !Array.isArray(v); }

/** Ham nesneyi yükseltir ve eksik alanları varsayılanla doldurur. Geçersizse null. */
export function upgrade(raw: unknown): SaveData | null {
  if (!isObj(raw) || typeof raw.version !== 'number' || raw.version < 1) return null;
  if (raw.version > SAVE_VERSION) return null; // gelecekten kayıt: üzerine yazma riskine girme
  let d: any = raw;
  while (d.version < SAVE_VERSION) {
    const m = migrations[d.version];
    if (!m) return null;
    d = m(d);
    d.version = (d.version as number) + 1;
  }
  const def = defaultSave();
  return {
    version: SAVE_VERSION,
    meta: sanitizeMeta({ ...def.meta, ...(isObj(d.meta) ? d.meta : {}) }),
    settings: sanitizeSettings({ ...def.settings, ...(isObj(d.settings) ? d.settings : {}) }),
    stats: { ...def.stats, ...(isObj(d.stats) ? d.stats : {}) },
    run: isObj(d.run) ? d.run : null,
    tutorialDone: d.tutorialDone === true,
    character: typeof d.character === 'string' && d.character ? d.character : def.character,
    map: typeof d.map === 'string' && d.map ? d.map : def.map,
    seal: typeof d.seal === 'number' && Number.isInteger(d.seal) && d.seal >= 0 && d.seal <= 10 ? d.seal : 0,
    daily: sanitizeDaily(d.daily),
    ghost: sanitizeGhost(d.ghost),
    mode: d.mode === 'quick' ? 'quick' : 'normal',
  };
}

/** Bozuk meta alanlarını düzeltir (S32: eski kayıtta `tree` yok → boş). */
export function sanitizeMeta(m: SaveData['meta']): SaveData['meta'] {
  const strs = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : []);
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  return { souls: n(m.souls), unlocked: strs(m.unlocked), tree: strs(m.tree), elem: typeof m.elem === 'string' ? m.elem : '', soulsEarned: n(m.soulsEarned),
    sealMax: Math.min(10, n(m.sealMax)), seen: strs(m.seen), ach: strs(m.ach) };
}

function sanitizeDaily(v: unknown): SaveData['daily'] {
  if (!isObj(v) || typeof v.key !== 'string') return defaultSave().daily;
  const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : 0);
  return { key: v.key, best: n(v.best), bonus: v.bonus === true, runs: Math.floor(n(v.runs)) };
}

/** Bozuk/yanlış tipli ayarları varsayılana çeker. */
export function sanitizeSettings(s: SaveData['settings']): SaveData['settings'] {
  const def = defaultSave().settings;
  const vol = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d);
  const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
  return {
    sound: vol(s.sound, def.sound), music: vol(s.music, def.music),
    vibration: bool(s.vibration, def.vibration), shake: bool(s.shake, def.shake),
    fps: s.fps === 30 ? 30 : 60,
    ringHint: bool(s.ringHint, def.ringHint), simpleRing: bool(s.simpleRing, def.simpleRing),
    joystick: s.joystick === 'fixed' ? 'fixed' : 'floating',
    effects: s.effects === 0 || s.effects === 1 || s.effects === 2 ? s.effects : def.effects,
    colorBlind: bool(s.colorBlind, def.colorBlind), leftHand: bool(s.leftHand, def.leftHand),
    textSize: s.textSize === 1 || s.textSize === 2 ? s.textSize : 0,
    ghost: bool(s.ghost, def.ghost),
    quality: s.quality === 'high' || s.quality === 'low' ? s.quality : 'auto',
    showFps: bool(s.showFps, def.showFps),
    reduceMotion: bool(s.reduceMotion, def.reduceMotion),
    dmgNumbers: s.dmgNumbers === 0 || s.dmgNumbers === 1 || s.dmgNumbers === 2 ? s.dmgNumbers : def.dmgNumbers,
  };
}

/** Yazı boyutu ayarının ölçeği (DOM `zoom` ve Pixi yazıları). */
export const TEXT_SCALES = [1, 1.2, 1.4] as const;

export const BACKUP_KEY = SAVE_KEY + ':yedek';
export const BROKEN_KEY = SAVE_KEY + ':bozuk';
/** Yedek en sık bu aralıkla yenilenir (ms). */
export const BACKUP_EVERY = 60_000;

export class SaveManager {
  data: SaveData = defaultSave();
  /** Son yazma başarısız olduysa true (depolama dolu/kapalı). */
  failed = false;
  /** Yükleme bozuk ana kaydı yedekten kurtardıysa true (S46). */
  recovered = false;
  private lastBackup = -Infinity;
  constructor(private readonly store: KeyValueStore | null = defaultStore(), private readonly now: () => number = () => Date.now()) {}

  load(): SaveData {
    this.recovered = false;
    const read = (key: string): SaveData | null => {
      try { const txt = this.store?.getItem(key); return txt ? upgrade(JSON.parse(txt)) : null; } catch { return null; }
    };
    let txt: string | null = null;
    try { txt = this.store?.getItem(SAVE_KEY) ?? null; } catch { /* depolama kapalı */ }
    const main = txt ? read(SAVE_KEY) : null;
    if (main) { this.data = main; return main; }
    if (txt) try { this.store?.setItem(BROKEN_KEY, txt); } catch { /* yer yok */ } // okunamayan kayıt: incelemek için sakla
    // Ana kayıt yok ya da bozuk: yedekten dön (S46). Yedek de yoksa varsayılan.
    const bak = read(BACKUP_KEY);
    if (bak) { this.data = bak; this.recovered = !!txt; return bak; }
    this.data = defaultSave();
    return this.data;
  }

  save(): boolean {
    if (!this.store) { this.failed = true; return false; }
    const txt = JSON.stringify(this.data);
    const write = () => {
      // Yedek: bir önceki sağlam ana kayıt, en çok dakikada bir (her yazmada iki kat yazmasın)
      if (this.now() - this.lastBackup >= BACKUP_EVERY) {
        const old = this.store!.getItem(SAVE_KEY);
        if (old) { try { if (upgrade(JSON.parse(old))) this.store!.setItem(BACKUP_KEY, old); } catch { /* bozuk ana kayıt yedeklenmez */ } }
        this.lastBackup = this.now();
      }
      this.store!.setItem(SAVE_KEY, txt);
    };
    try { write(); this.failed = false; return true; } catch { /* dolu olabilir */ }
    // Yer aç: yardımcı kopyaları sil, yalnız ana kaydı yazmayı dene
    try { this.store.removeItem(BROKEN_KEY); this.store.removeItem(BACKUP_KEY); this.store.setItem(SAVE_KEY, txt); this.failed = false; return true; } catch { this.failed = true; return false; }
  }

  reset() { this.data = defaultSave(); for (const k of [SAVE_KEY, BACKUP_KEY]) try { this.store?.removeItem(k); } catch { /* yoksay */ } }
}

function defaultStore(): KeyValueStore | null {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
}

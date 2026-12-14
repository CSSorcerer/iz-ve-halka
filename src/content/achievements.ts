import { ACH_STATS, type AchievementDef, type Content } from './types';
import { CODEX } from './codex';

/**
 * Başarımlar (S34). Her biri tek seferlik 10–50 ruh verir (META_TASARIM.md §2). Koşullar run sonunda denetlenir.
 * Sıra menüdeki sıradır: kolaydan zora.
 */
export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'ilk_iz', name: 'İlk İz', desc: 'İlk run\'ını bitir.', souls: 10, stat: 'total.runs', value: 1 },
  { id: 'bes_dakika', name: 'Beş Dakika', desc: 'Bir run\'da 5:00\'a ulaş.', souls: 15, stat: 'run.time', value: 300 },
  { id: 'kalabalik_halka', name: 'Kalabalık Halka', desc: 'Tek halkada 20 düşman yakala.', souls: 15, stat: 'run.bestRing', value: 20 },
  { id: 'zincir', name: 'Zincir', desc: 'Art arda 5 halkalık zincir kur.', souls: 15, stat: 'run.bestCombo', value: 5 },
  { id: 'ilk_evrim', name: 'Başkalaşım', desc: 'Bir silahı evrimleştir.', souls: 15, stat: 'run.evolutions', value: 1 },
  { id: 'birlesim', name: 'Elementler Buluşunca', desc: 'Bir element birleşimi tetikle.', souls: 10, stat: 'run.fusions', value: 1 },
  { id: 'bekci_dustu', name: 'Bekçi Düştü', desc: 'Bir ara bossu yen.', souls: 20, stat: 'run.midBosses', value: 1 },
  { id: 'kirim', name: 'Kırım', desc: 'Bir run\'da 1500 düşman öldür.', souls: 20, stat: 'run.kills', value: 1500 },
  { id: 'seviye_30', name: 'Olgun Gezgin', desc: 'Bir run\'da 30. seviyeye çık.', souls: 20, stat: 'run.level', value: 30 },
  { id: 'gunluk', name: 'Günün Mührü', desc: 'Bir günlük mücadeleyi bitir.', souls: 15, stat: 'run.daily', value: 1 },
  { id: 'on_run', name: 'Yol Arkadaşı', desc: 'Toplam 25 run oyna.', souls: 20, stat: 'total.runs', value: 25 },
  { id: 'kodeks_yarim', name: 'Meraklı', desc: 'Kodeksin 30 girdisini aç.', souls: 20, stat: 'total.codex', value: 30 },
  { id: 'agac_10', name: 'Kök Salmak', desc: 'Ruh Ağacında 10 düğüm al.', souls: 20, stat: 'total.nodes', value: 10 },
  { id: 'dev_halka', name: 'Dev Halka', desc: 'Tek halkada 50 düşman yakala.', souls: 30, stat: 'run.bestRing', value: 50 },
  { id: 'cifte_evrim', name: 'Çifte Evrim', desc: 'Bir run\'da iki silahı evrimleştir.', souls: 30, stat: 'run.evolutions', value: 2 },
  { id: 'uzun_zincir', name: 'Kopmayan Zincir', desc: 'Art arda 10 halkalık zincir kur.', souls: 30, stat: 'run.bestCombo', value: 10 },
  { id: 'on_bin', name: 'On Bin Gölge', desc: 'Toplam 10000 düşman öldür.', souls: 30, stat: 'total.kills', value: 10000 },
  { id: 'sabah', name: 'Sabah Oldu', desc: 'Bir run\'ı kazan.', souls: 40, stat: 'run.won', value: 1 },
  { id: 'tapinak', name: 'Tapınağın Efendisi', desc: 'Sütunlar Tapınağı\'nda kazan.', souls: 40, stat: 'run.won', value: 1, map: 'sutunlar-tapinagi' },
  { id: 'lav', name: 'Ateşten Yürüyen', desc: 'Lav Ovası\'nda kazan.', souls: 50, stat: 'run.won', value: 1, map: 'lav-ovasi' },
  { id: 'buz', name: 'Buzun Sesi', desc: 'Buz Gölü\'nde kazan.', souls: 50, stat: 'run.won', value: 1, map: 'buz-golu' },
  { id: 'muhur_5', name: 'Beşinci Mühür', desc: 'Mühür 5 ya da üstünde kazan.', souls: 50, stat: 'run.sealWon', value: 5 },
  { id: 'kodeks_tam', name: 'Ansiklopedi', desc: 'Kodeksin tüm girdilerini aç.', souls: 50, stat: 'total.codex', value: CODEX.length },
];

export function validateAchievements(c: Pick<Content, 'achievements' | 'maps' | 'codex'>): string[] {
  const errs: string[] = [], ids = new Set<string>();
  for (const a of c.achievements) {
    if (ids.has(a.id)) errs.push(`başarım ${a.id}: tekrar`);
    ids.add(a.id);
    if (!a.name || !a.desc) errs.push(`başarım ${a.id}: ad/açıklama eksik`);
    if (!(Number.isInteger(a.souls) && a.souls >= 10 && a.souls <= 50)) errs.push(`başarım ${a.id}: ruh 10–50 olmalı`);
    if (!ACH_STATS.includes(a.stat)) errs.push(`başarım ${a.id}: bilinmeyen koşul ${a.stat}`);
    if (!(a.value > 0)) errs.push(`başarım ${a.id}: değer > 0 olmalı`);
    if (a.map && !c.maps.some((m) => m.id === a.map)) errs.push(`başarım ${a.id}: bilinmeyen harita ${a.map}`);
    if (a.stat === 'total.codex' && a.value > c.codex.length) errs.push(`başarım ${a.id}: kodeks ${c.codex.length} girdi`);
  }
  return errs;
}

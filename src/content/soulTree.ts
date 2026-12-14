import { MOD_KEYS, SOUL_BRANCHES, SOUL_PERKS, type Content, type ModKey, type SoulNodeDef } from './types';

/**
 * Ruh Ağacı (S31 tasarım belgesi: META_TASARIM.md). 40 düğüm, 4 dal × 10. S32'de arayüz ve koşuya uygulama gelir;
 * şimdilik veri + doğrulama + denge sınırları (test: soulTree.test.ts).
 *
 * İlke: meta ilerleme önce **seçenek** kazandırır (Keşif dalı içerik açar, Hasat dalı kart seçimini genişletir);
 * kalıcı güç küçüktür ve tavanlıdır (SOUL_CAPS). Silah hasarı düğümü yoktur: güç halkadan gelmeli.
 */
export const SOUL_TREE: readonly SoulNodeDef[] = [
  // ---- Halka: halka ustalığı ----
  { id: 'h_keskin1', name: 'Keskin Çizgi', branch: 'halka', tier: 1, cost: 15, desc: 'Halka hasarı +%4.', add: { ring: 0.04 } },
  { id: 'h_soluk1', name: 'Uzun Soluk', branch: 'halka', tier: 1, cost: 15, desc: 'İz %5 daha uzun yaşar.', add: { trail: 0.05 } },
  { id: 'h_keskin2', name: 'Keskin Çizgi II', branch: 'halka', tier: 2, cost: 40, req: ['h_keskin1'], desc: 'Halka hasarı +%4.', add: { ring: 0.04 } },
  { id: 'h_kenet', name: 'Kenet Eli', branch: 'halka', tier: 2, cost: 40, req: ['h_soluk1'], desc: 'Halkayı kapatma yardımı +4 birim.', add: { assist: 4 } },
  { id: 'h_zincir', name: 'Zincir Nefesi', branch: 'halka', tier: 2, cost: 50, req: ['h_keskin1'], desc: 'Halka zinciri +0,25 sn uzun sürer.', add: { comboWindow: 0.25 } },
  { id: 'h_soluk2', name: 'Uzun Soluk II', branch: 'halka', tier: 3, cost: 90, req: ['h_kenet'], desc: 'İz %5 daha uzun yaşar.', add: { trail: 0.05 } },
  { id: 'h_keskin3', name: 'Keskin Çizgi III', branch: 'halka', tier: 3, cost: 100, req: ['h_keskin2'], desc: 'Halka hasarı +%4.', add: { ring: 0.04 } },
  { id: 'h_element', name: 'Element Ustası', branch: 'halka', tier: 3, cost: 120, req: ['h_zincir'], desc: 'Run başında halka elementini sen seçersin.', perk: { kind: 'elemChoice', amount: 1 } },
  { id: 'h_sifa', name: 'Şifalı Çizgi', branch: 'halka', tier: 3, cost: 110, req: ['h_kenet'], desc: 'Halkanın öldürdüğü her düşman +0,05 can verir.', add: { ringHeal: 0.05 } },
  { id: 'h_usta', name: 'Halka Ustası', branch: 'halka', tier: 4, cost: 220, req: ['h_keskin3', 'h_element'], desc: 'Zincir gücü +%2 (her halka bir öncekinden biraz daha sert).', add: { comboStep: 0.02 } },
  // ---- Beden: dayanıklılık ve hareket ----
  { id: 'b_beden1', name: 'Sağlam Beden', branch: 'beden', tier: 1, cost: 15, desc: 'Azami can +5.', add: { hp: 5 } },
  { id: 'b_adim1', name: 'Hafif Adım', branch: 'beden', tier: 1, cost: 15, desc: 'Hareket hızı +%3.', add: { move: 0.03 } },
  { id: 'b_avuc1', name: 'Mıknatıs Avuç', branch: 'beden', tier: 1, cost: 20, desc: 'Taş toplama alanı +%10.', add: { magnet: 0.1 } },
  { id: 'b_beden2', name: 'Sağlam Beden II', branch: 'beden', tier: 2, cost: 40, req: ['b_beden1'], desc: 'Azami can +5.', add: { hp: 5 } },
  { id: 'b_yenilen', name: 'Yenilenme', branch: 'beden', tier: 2, cost: 50, req: ['b_beden1'], desc: 'Saniyede +0,05 can yenilenir.', add: { regen: 0.05 } },
  { id: 'b_adim2', name: 'Hafif Adım II', branch: 'beden', tier: 2, cost: 45, req: ['b_adim1'], desc: 'Hareket hızı +%3.', add: { move: 0.03 } },
  { id: 'b_avuc2', name: 'Mıknatıs Avuç II', branch: 'beden', tier: 2, cost: 45, req: ['b_avuc1'], desc: 'Taş toplama alanı +%10.', add: { magnet: 0.1 } },
  { id: 'b_beden3', name: 'Sağlam Beden III', branch: 'beden', tier: 3, cost: 100, req: ['b_beden2'], desc: 'Azami can +5.', add: { hp: 5 } },
  { id: 'b_refleks', name: 'Kalkan Refleksi', branch: 'beden', tier: 3, cost: 120, req: ['b_yenilen'], desc: 'Vurulunca dokunulmazlık +0,15 sn uzar.', perk: { kind: 'guard', amount: 0.15 } },
  { id: 'b_dirilis', name: 'Diriliş', branch: 'beden', tier: 4, cost: 250, req: ['b_beden3', 'b_refleks'], desc: 'Run başına bir kez, ölünce canının %40\'ıyla dirilirsin.', perk: { kind: 'revive', amount: 1 } },
  // ---- Hasat: tecrübe, kart seçimi, ruh ----
  { id: 's_bilge1', name: 'Bilge Göz', branch: 'hasat', tier: 1, cost: 15, desc: 'Kazanılan tecrübe +%4.', add: { xp: 0.04 } },
  { id: 's_sans1', name: 'İkinci Şans', branch: 'hasat', tier: 1, cost: 25, desc: 'Run başına +1 kart yenileme.', perk: { kind: 'reroll', amount: 1 } },
  { id: 's_ruh1', name: 'Ruh Toplayıcı', branch: 'hasat', tier: 1, cost: 20, desc: 'Run sonunda kazanılan ruh +%10.', perk: { kind: 'soul', amount: 0.1 } },
  { id: 's_bilge2', name: 'Bilge Göz II', branch: 'hasat', tier: 2, cost: 45, req: ['s_bilge1'], desc: 'Kazanılan tecrübe +%4.', add: { xp: 0.04 } },
  { id: 's_yasak', name: 'Yasak Mühür', branch: 'hasat', tier: 2, cost: 50, req: ['s_sans1'], desc: 'Run başına 1 kartı yasaklarsın: o run bir daha çıkmaz.', perk: { kind: 'banish', amount: 1 } },
  { id: 's_ruh2', name: 'Ruh Toplayıcı II', branch: 'hasat', tier: 2, cost: 60, req: ['s_ruh1'], desc: 'Run sonunda kazanılan ruh +%10.', perk: { kind: 'soul', amount: 0.1 } },
  { id: 's_bilge3', name: 'Bilge Göz III', branch: 'hasat', tier: 3, cost: 100, req: ['s_bilge2'], desc: 'Kazanılan tecrübe +%4.', add: { xp: 0.04 } },
  { id: 's_sans2', name: 'İkinci Şans II', branch: 'hasat', tier: 3, cost: 110, req: ['s_yasak'], desc: 'Run başına +1 kart yenileme.', perk: { kind: 'reroll', amount: 1 } },
  { id: 's_sandik', name: 'Sandık Avcısı', branch: 'hasat', tier: 3, cost: 120, req: ['s_ruh2'], desc: 'Elit sandıkları bir kart fazla gösterir.', perk: { kind: 'chestChoice', amount: 1 } },
  { id: 's_dorduncu', name: 'Dördüncü Kart', branch: 'hasat', tier: 4, cost: 260, req: ['s_bilge3', 's_sans2'], desc: 'Seviye atlayınca 3 yerine 4 kart görürsün.', perk: { kind: 'choice', amount: 1 } },
  // ---- Keşif: yeni silah ve yetenekler (seçenek) ----
  { id: 'k_isin', name: 'Güneş Mızrağı', branch: 'kesif', tier: 1, cost: 20, desc: 'Güneş Mızrağı kart havuzuna girer.', unlock: 'isin' },
  { id: 'k_goktasi', name: 'Göktaşı', branch: 'kesif', tier: 1, cost: 20, desc: 'Göktaşı kart havuzuna girer.', unlock: 'goktasi' },
  { id: 'k_sacma', name: 'Buz Saçması', branch: 'kesif', tier: 2, cost: 40, req: ['k_isin'], desc: 'Buz Saçması kart havuzuna girer.', unlock: 'sacma' },
  { id: 'k_sis', name: 'Sis Halesi', branch: 'kesif', tier: 2, cost: 40, req: ['k_goktasi'], desc: 'Sis Halesi kart havuzuna girer.', unlock: 'sis' },
  { id: 'k_mayin', name: 'Yıldırım Mayını', branch: 'kesif', tier: 2, cost: 50, req: ['k_isin'], desc: 'Yıldırım Mayını kart havuzuna girer.', unlock: 'mayin' },
  { id: 'k_yanki', name: 'Yankı Bilgisi', branch: 'kesif', tier: 2, cost: 50, req: ['k_goktasi'], desc: 'Yankı yeteneği kart havuzuna girer.', unlock: 'yanki' },
  { id: 'k_yayilim', name: 'Yayılım Bilgisi', branch: 'kesif', tier: 3, cost: 90, req: ['k_sacma'], desc: 'Yayılım yeteneği kart havuzuna girer.', unlock: 'yayilim' },
  { id: 'k_diken', name: 'Dikenli İz Bilgisi', branch: 'kesif', tier: 3, cost: 90, req: ['k_sis'], desc: 'Dikenli İz yeteneği kart havuzuna girer.', unlock: 'dikenli' },
  { id: 'k_simya', name: 'Simya Bilgisi', branch: 'kesif', tier: 3, cost: 100, req: ['k_mayin', 'k_yanki'], desc: 'Simya yeteneği kart havuzuna girer.', unlock: 'simya' },
  { id: 'k_secim', name: 'Gezginin Seçimi', branch: 'kesif', tier: 4, cost: 200, req: ['k_yayilim', 'k_diken'], desc: 'Run başında üç pasiften birini birinci seviyede seçersin.', perk: { kind: 'startPick', amount: 1 } },
];

/** Ağaç dolu iken kalıcı güç tavanları (add birimiyle). Belge: güç statlarında en çok ~%12,5, toplamda ~%20–25 etkin güç. */
export const SOUL_CAPS: Partial<Record<ModKey, number>> = {
  ring: 0.125, trail: 0.1, move: 0.06, xp: 0.125, hp: 15, regen: 0.05, magnet: 0.2, assist: 4, comboWindow: 0.25, comboStep: 0.02, ringHeal: 0.05, dmg: 0,
};

/** Yeni kayıtta kart havuzunda olmayan içerik (Keşif dalı açar). Karakterin başlangıç silahı her zaman açıktır. */
export const LOCKED_AT_START: readonly string[] = SOUL_TREE.filter((n) => n.unlock).map((n) => n.unlock!);

/**
 * Run sonu ruh (S32'de uygulanır): ⌊süre/10⌋ + ⌊öldürme/50⌋ + 15·ara boss + 40·final, × (1 + 0,1·mühür seviyesi)
 * × (1 + ruh ayrıcalıkları). Ölçümler: halkacı bot ~100, ortalama oyuncu ~30, zafer ~190.
 */
export function soulsForRun(r: { time: number; kills: number; midBosses: number; finals: number; seal?: number; bonus?: number }): number {
  const base = Math.floor(r.time / 10) + Math.floor(r.kills / 50) + 15 * r.midBosses + 40 * r.finals;
  return Math.floor(base * (1 + 0.1 * (r.seal ?? 0)) * (1 + (r.bonus ?? 0)));
}

/** Seçili düğümlerin toplam `add` etkisi. */
export function soulTotals(ids: Iterable<string>, tree: readonly SoulNodeDef[] = SOUL_TREE): Partial<Record<ModKey, number>> {
  const out: Partial<Record<ModKey, number>> = {}, set = new Set(ids);
  for (const n of tree) if (set.has(n.id)) for (const [k, v] of Object.entries(n.add ?? {})) out[k as ModKey] = (out[k as ModKey] ?? 0) + v!;
  return out;
}

/** Ağaç doğrulaması: kimlikler, kademe/önkoşul düzeni, döngü yok, stat tavanları, açılan içerik var. */
export function validateSoulTree(c: Pick<Content, 'weapons' | 'abilities'>, tree: readonly SoulNodeDef[] = SOUL_TREE): string[] {
  const errs: string[] = [], byId = new Map(tree.map((n) => [n.id, n]));
  if (byId.size !== tree.length) errs.push('ruh ağacı: yinelenen kimlik');
  for (const n of tree) {
    if (!(SOUL_BRANCHES as readonly string[]).includes(n.branch)) errs.push(`ruh ${n.id}: bilinmeyen dal`);
    if (!(n.cost > 0) || !n.desc || !n.name) errs.push(`ruh ${n.id}: maliyet/metin geçersiz`);
    const kinds = +!!n.add + +!!n.perk + +!!n.unlock;
    if (kinds !== 1) errs.push(`ruh ${n.id}: tek etki olmalı (add | perk | unlock)`);
    for (const k of Object.keys(n.add ?? {})) if (!(MOD_KEYS as readonly string[]).includes(k)) errs.push(`ruh ${n.id}: geçersiz stat "${k}"`);
    if (n.perk && !((SOUL_PERKS as readonly string[]).includes(n.perk.kind) && n.perk.amount > 0)) errs.push(`ruh ${n.id}: geçersiz ayrıcalık`);
    if (n.unlock && !c.weapons.some((w) => w.id === n.unlock && !w.evolvedFrom) && !c.abilities.some((a) => a.id === n.unlock)) errs.push(`ruh ${n.id}: açılan içerik yok "${n.unlock}"`);
    if (n.tier === 1 && n.req?.length) errs.push(`ruh ${n.id}: 1. kademe önkoşulsuz olmalı`);
    if (n.tier > 1 && !n.req?.length) errs.push(`ruh ${n.id}: önkoşul gerekli`);
    for (const r of n.req ?? []) {
      const p = byId.get(r);
      if (!p) errs.push(`ruh ${n.id}: bilinmeyen önkoşul "${r}"`);
      else if (p.tier >= n.tier || p.branch !== n.branch) errs.push(`ruh ${n.id}: önkoşul aynı dalda ve alt kademede olmalı`);
    }
  }
  const tot = soulTotals(tree.map((n) => n.id), tree);
  for (const [k, v] of Object.entries(tot)) if (v! > (SOUL_CAPS[k as ModKey] ?? 0) + 1e-9) errs.push(`ruh ağacı: ${k} tavanı aşıldı (${v})`);
  return errs;
}

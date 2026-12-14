import { ENEMIES } from './enemies';
import { WEAPONS, START_WEAPONS } from './weapons';
import { PROGRESSION } from './progression';
import { ABILITIES } from './abilities';
import { MAPS } from './maps';
import { CODEX } from './codex';
import { CHARACTERS } from './characters';
import { WAVES } from './waves';
import { BOSSES } from './bosses';
import { SOUL_TREE, validateSoulTree } from './soulTree';
import { SEALS, RUN_RULES, validateRunMods } from './runRules';
import { ACHIEVEMENTS, validateAchievements } from './achievements';

/** Boss gövdesinin en çok parça sayısı (S30; game/boss.ts tamponu). */
export const BODY_MAX = 24;
import { EVOLUTIONS } from './evolutions';
import { RING, RING_ELEMENTS, FUSIONS } from './ring';
import { DAMAGE_TYPES, STATUS_KINDS, MOD_KEYS, FORMATION_KINDS, BOSS_ATTACK_KINDS, ELEMENT_SHAPES, FUSION_KINDS, WEAPON_BEHAVIORS, CODEX_KINDS, type Content, type CodexKind } from './types';

export * from './types';
export { ACHIEVEMENTS, validateAchievements } from './achievements';
export { QUICK_SCALE, QUICK_XP, quickContent, type RunMode } from './quick';
export { SEALS, RUN_RULES, combineMods, runModsFor, validateRunMods } from './runRules';
export { SOUL_TREE, LOCKED_AT_START, SOUL_CAPS, soulsForRun, soulTotals, validateSoulTree } from './soulTree';
export { ENEMIES, BOSSES, WAVES, WEAPONS, START_WEAPONS, ABILITIES, MAPS, RING, RING_ELEMENTS, FUSIONS, PROGRESSION, EVOLUTIONS, CODEX, CHARACTERS };

export const CONTENT: Content = { characters: CHARACTERS, codex: CODEX, evolutions: EVOLUTIONS, bosses: BOSSES, ring: RING, waves: WAVES, progression: PROGRESSION, enemies: ENEMIES, weapons: WEAPONS, abilities: ABILITIES, maps: MAPS, soulTree: SOUL_TREE, seals: SEALS, runRules: RUN_RULES, achievements: ACHIEVEMENTS };

/** Tanımları denetler; hata metinlerini döndürür (boş = geçerli). Test ve açılışta kullanılır. */
export function validateContent(c: Content = CONTENT): string[] {
  const errs: string[] = [];
  const ids = (label: string, list: readonly { id: string }[]) => {
    const seen = new Set<string>();
    if (list.length === 0) errs.push(`${label}: boş`);
    for (const d of list) {
      if (!d.id) errs.push(`${label}: kimliksiz kayıt`);
      else if (seen.has(d.id)) errs.push(`${label}: tekrarlayan id "${d.id}"`);
      seen.add(d.id);
    }
  };
  ids('düşman', c.enemies); ids('silah', c.weapons); ids('yetenek', c.abilities); ids('harita', c.maps);
  if (c.enemies.length > 255) errs.push('düşman: en fazla 255 tür (u8)');
  let totalW = 0;
  for (const e of c.enemies) {
    totalW += e.weight;
    if (!(e.radius > 0 && e.radius <= 16)) errs.push(`düşman ${e.id}: yarıçap 0–16 olmalı`);
    if (!(e.hp > 0)) errs.push(`düşman ${e.id}: hp > 0 olmalı`);
    if (!(e.speedMin > 0 && e.speedMax >= e.speedMin)) errs.push(`düşman ${e.id}: hız aralığı geçersiz`);
    if (!(e.weight >= 0)) errs.push(`düşman ${e.id}: ağırlık < 0`);
  }
  if (c.enemies.length && !(totalW > 0)) errs.push('düşman: toplam ağırlık 0');
  for (const e of c.enemies) {
    if (!((e.armor ?? 0) >= 0)) errs.push(`düşman ${e.id}: zırh < 0`);
    if (!((e.xp ?? 1) >= 0)) errs.push(`düşman ${e.id}: xp < 0`);
    for (const [t, v] of Object.entries(e.resist ?? {})) {
      if (!(DAMAGE_TYPES as readonly string[]).includes(t)) errs.push(`düşman ${e.id}: bilinmeyen direnç "${t}"`);
      if (!(v! <= 0.9 && v! >= -2)) errs.push(`düşman ${e.id}: direnç ${t} -2..0,9 olmalı`);
    }
  }
  for (const e of c.enemies) {
    const ai = e.ai;
    if (!ai) continue;
    const sh = ai.shoot;
    if (sh && !(sh.range > 0 && sh.rate > 0 && sh.speed > 0 && sh.dmg > 0 && sh.r > 0 && sh.life > 0 && (sh.count ?? 1) >= 1)) errs.push(`düşman ${e.id}: ateş alanları > 0 olmalı`);
    if (ai.split && !(c.enemies.some((x) => x.id === ai.split!.into && x.id !== e.id && !x.ai?.split) && ai.split.n >= 1 && ai.split.n <= 6)) errs.push(`düşman ${e.id}: bölünme hedefi/sayısı geçersiz`);
    if (ai.support && !(ai.support.radius > 0 && ((ai.support.heal ?? 0) > 0 || (ai.support.haste ?? 1) > 1))) errs.push(`düşman ${e.id}: destek etkisi geçersiz`);
    if (ai.jump && !(ai.jump.every > 0 && ai.jump.dist > 0 && ai.jump.speed > 0)) errs.push(`düşman ${e.id}: sıçrama alanları > 0 olmalı`);
    if (ai.shield && !(ai.shield.regen > 0)) errs.push(`düşman ${e.id}: kalkan yenilenmesi > 0 olmalı`);
    if (ai.shoot && ai.jump) errs.push(`düşman ${e.id}: ateş ve sıçrama aynı sayacı kullanır`);
    if (ai.flank !== undefined && !(ai.flank > 0 && ai.flank < 1.5)) errs.push(`düşman ${e.id}: flank 0–1,5 rad olmalı`);
    if (ai.dormant && !(ai.dormant.wake > 0 && ai.dormant.sleepMult >= 0 && ai.dormant.wakeMult > 0)) errs.push(`düşman ${e.id}: uyku alanları geçersiz`);
    if (ai.blast && !(ai.blast.r > 0 && ai.blast.dmg > 0 && ai.blast.delay > 0)) errs.push(`düşman ${e.id}: patlama alanları > 0 olmalı`);
    if (ai.drift !== undefined && !(ai.drift > 0)) errs.push(`düşman ${e.id}: drift > 0 olmalı`);
  }
  if (c.weapons.length > 254) errs.push('silah: en fazla 254 tür (u8)');
  for (const w of c.weapons) {
    if (!(w.rate > 0 && w.life > 0 && w.dmg > 0)) errs.push(`silah ${w.id}: sayısal alanlar > 0 olmalı`);
    if ((w.behavior === 'aim' || w.behavior === 'loadtest') && !(w.speed > 0 && w.radius > 0)) errs.push(`silah ${w.id}: hız ve yarıçap > 0 olmalı`);
    if (w.behavior === 'nova' && !(w.radius > 0)) errs.push(`silah ${w.id}: nova yarıçapı > 0 olmalı`);
    if (w.behavior === 'chain' && !((w.chains ?? 0) >= 0 && (w.jump ?? 0) > 0)) errs.push(`silah ${w.id}: zincir sıçrama mesafesi > 0 olmalı`);
    if (!(WEAPON_BEHAVIORS as readonly string[]).includes(w.behavior)) errs.push(`silah ${w.id}: bilinmeyen davranış "${w.behavior}"`);
    if (['aim', 'chain', 'orbit', 'boomerang', 'beam', 'meteor'].includes(w.behavior) && !((w.range ?? 0) > 0)) errs.push(`silah ${w.id}: menzil > 0 olmalı`);
    if ((w.behavior === 'meteor' || w.behavior === 'mine') && !((w.aoe ?? 0) > 0)) errs.push(`silah ${w.id}: patlama yarıçapı (aoe) > 0 olmalı`);
    if ((w.behavior === 'aura' || w.behavior === 'mine') && !(w.radius > 0)) errs.push(`silah ${w.id}: yarıçap > 0 olmalı`);
    if (['orbit', 'meteor', 'mine', 'boomerang'].includes(w.behavior) && !(w.life > 0)) errs.push(`silah ${w.id}: süre (life) > 0 olmalı`);
    if (w.countEvery !== undefined && !(w.countEvery >= 1)) errs.push(`silah ${w.id}: countEvery ≥ 1 olmalı`);
    if (!(w.maxLevel >= 1)) errs.push(`silah ${w.id}: maxLevel >= 1`);
    const cc = w.critChance ?? 0;
    if (!(cc >= 0 && cc <= 1) || !((w.critMult ?? 1) >= 1)) errs.push(`silah ${w.id}: kritik şans 0–1, çarpan >= 1`);
    const st = w.status;
    if (st && (!(STATUS_KINDS as readonly string[]).includes(st.kind) || !(st.chance >= 0 && st.chance <= 1 && st.dur > 0 && st.power >= 0))) errs.push(`silah ${w.id}: durum etkisi geçersiz`);
  }
  const wById = new Set(c.weapons.filter((w) => w.behavior !== 'loadtest').map((w) => w.id));
  for (const id of START_WEAPONS) if (!wById.has(id)) errs.push(`başlangıç silahı bilinmiyor: "${id}"`);
  const pg = c.progression;
  if (!(pg.xpBase > 0 && pg.xpLinear >= 0 && pg.xpQuad >= 0 && pg.magnetR > 0 && pg.gemSpeed > 0 && pg.mergeR >= 0 && pg.mergeAt > 0)) errs.push('ilerleme: sayısal alanlar geçersiz');
  if (!(pg.cardCount >= 1 && pg.cardCount <= 5 && pg.rerolls >= 0 && pg.banishes >= 0 && pg.cardLockMs >= 0)) errs.push('ilerleme: kart ayarları geçersiz');
  if (!(pg.critChance >= 0 && pg.critChance <= 1 && pg.critMult >= 1)) errs.push('ilerleme: kritik değerleri geçersiz');
  if (!(pg.playerHp > 0 && pg.regen >= 0)) errs.push('ilerleme: can değerleri geçersiz');
  const r = c.ring;
  if (!(r.trailLife > 0 && r.pointStep > 0 && r.minArea > 0 && r.assistR >= 0 && r.assistRSimple >= r.assistR && r.hintR >= 0 && r.baseDamage >= 0 && r.perEnemyBonus >= 0 && r.healPerKill >= 0 && r.healMax >= 0 && r.perLevel >= 0)) errs.push('halka: sayısal alanlar geçersiz');
  if (!(r.minLoopPoints >= 3)) errs.push('halka: minLoopPoints >= 3 olmalı');
  if (!(r.assistMinCompact >= 0 && r.assistMinCompact <= 1)) errs.push('halka: assistMinCompact 0–1 olmalı');
  if (r.trailLife * 400 / r.pointStep > 1000) errs.push('halka: iz noktası kapasiteyi aşabilir (trailLife/pointStep)');
  if (!(r.comboWindow > 0 && r.comboStep >= 0 && r.comboMax >= 1)) errs.push('halka: kombo değerleri geçersiz');
  if (r.elements.length < 1 || r.elements.length > 8) errs.push('halka: 1–8 element olmalı');
  ids('halka elementi', r.elements);
  // S17: renk körlüğü modu için şekil ve sembol her elementte farklı olmalı
  if (new Set(r.elements.map((e) => e.shape)).size !== r.elements.length) errs.push('halka: element şekilleri benzersiz olmalı');
  if (new Set(r.elements.map((e) => e.symbol)).size !== r.elements.length) errs.push('halka: element sembolleri benzersiz olmalı');
  for (const el of r.elements) if (!(ELEMENT_SHAPES as readonly string[]).includes(el.shape)) errs.push(`element ${el.id}: bilinmeyen şekil`);
  // S18: birleşimler
  ids('birleşim', r.fusions);
  const pairs = new Set<string>();
  for (const f of r.fusions) {
    const ea = r.elements.find((e) => e.id === f.a), eb = r.elements.find((e) => e.id === f.b);
    if (!ea || !eb || f.a === f.b) errs.push(`birleşim ${f.id}: iki farklı ve var olan element olmalı`);
    const key = [f.a, f.b].sort().join('+');
    if (pairs.has(key)) errs.push(`birleşim ${f.id}: aynı element çifti iki kez`);
    pairs.add(key);
    if (!(FUSION_KINDS as readonly string[]).includes(f.kind)) errs.push(`birleşim ${f.id}: bilinmeyen tür "${f.kind}"`);
    if (!(DAMAGE_TYPES as readonly string[]).includes(f.dmgType)) errs.push(`birleşim ${f.id}: bilinmeyen hasar tipi`);
    if (!(f.radiusMult > 0 && f.dmgMult >= 0 && f.dur >= 0 && f.power >= 0)) errs.push(`birleşim ${f.id}: sayılar geçersiz`);
    const field = f.kind === 'plasma' || f.kind === 'blacksun' || f.kind === 'storm';
    if (field !== f.dur > 0) errs.push(`birleşim ${f.id}: alan türlerinde süre > 0, anlıkta 0 olmalı`);
    for (const st of f.statuses) if (!(STATUS_KINDS as readonly string[]).includes(st.kind) || !(st.chance >= 0 && st.chance <= 1 && st.dur > 0 && st.power >= 0)) errs.push(`birleşim ${f.id}: durum etkisi geçersiz`);
  }
  // S21: evrimler
  ids('evrim', c.evolutions);
  for (const ev of c.evolutions) {
    const base = c.weapons.find((w) => w.id === ev.weapon), into = c.weapons.find((w) => w.id === ev.into);
    const pas = c.abilities.find((a) => a.id === ev.passive);
    if (!base || base.evolvedFrom) errs.push(`evrim ${ev.id}: temel silah yok`);
    if (!into || into.evolvedFrom !== ev.weapon) errs.push(`evrim ${ev.id}: hedef silah yok ya da evolvedFrom yanlış`);
    if (!pas || pas.kind !== 'passive') errs.push(`evrim ${ev.id}: pasif yok`);
    if (!c.abilities.some((a) => a.kind === 'evolution' && a.evolution === ev.id)) errs.push(`evrim ${ev.id}: kartı yok`);
  }
  for (const w of c.weapons) if (w.evolvedFrom && c.abilities.some((a) => a.weapon === w.id)) errs.push(`silah ${w.id}: evrim silahı normal kartta olmamalı`);
  const fr = r.fusion;
  if (!(fr.overlapWindow > 0 && fr.overlapFactor > 0 && fr.maxFields >= 1 && fr.fieldTick > 0 && fr.shardR > 0 && fr.shardPerTick >= 1)) errs.push('birleşim kuralları geçersiz');
  for (const el of r.elements) {
    if (!(DAMAGE_TYPES as readonly string[]).includes(el.dmgType)) errs.push(`element ${el.id}: bilinmeyen hasar tipi`);
    if (!(el.dmgMult > 0)) errs.push(`element ${el.id}: dmgMult > 0 olmalı`);
    for (const st of el.statuses) {
      if (!(STATUS_KINDS as readonly string[]).includes(st.kind) || !(st.chance >= 0 && st.chance <= 1 && st.dur > 0 && st.power >= 0)) errs.push(`element ${el.id}: durum etkisi geçersiz`);
    }
  }
  const w = c.waves, eIds = new Set(c.enemies.map((e) => e.id));
  if (!(w.cap >= 1 && w.cap <= 512 && w.spawnPerSec > 0 && w.hpPerMin >= 0)) errs.push('dalga: cap 1–512, spawnPerSec > 0, hpPerMin >= 0 olmalı');
  if (w.phases.length < 1 || w.phases[0].from !== 0) errs.push('dalga: ilk evre 0. saniyede başlamalı');
  w.phases.forEach((ph, k) => {
    if (k > 0 && !(ph.from > w.phases[k - 1].from)) errs.push(`dalga evre ${k}: from artan olmalı`);
    if (!(ph.target >= 0)) errs.push(`dalga evre ${k}: target >= 0`);
    let tw = 0;
    for (const [id, v] of Object.entries(ph.mix)) {
      if (!eIds.has(id)) errs.push(`dalga evre ${k}: bilinmeyen düşman "${id}"`);
      if (!(v >= 0)) errs.push(`dalga evre ${k}: ağırlık < 0`);
      tw += v;
    }
    if (!(tw > 0)) errs.push(`dalga evre ${k}: toplam ağırlık 0`);
  });
  for (const f of w.formations) {
    if (!(FORMATION_KINDS as readonly string[]).includes(f.kind)) errs.push(`formasyon: bilinmeyen tür "${f.kind}"`);
    if (!eIds.has(f.enemy)) errs.push(`formasyon: bilinmeyen düşman "${f.enemy}"`);
    if (!(f.count >= 1 && f.count <= w.cap && f.every > 0 && f.from >= 0)) errs.push(`formasyon ${f.kind}/${f.enemy}: count 1–cap, every > 0, from >= 0`);
    if (f.guard !== undefined && !eIds.has(f.guard)) errs.push(`formasyon: bilinmeyen muhafız "${f.guard}"`);
  }
  const m = w.merge;
  if (!(m.at > 0 && m.at <= 1 && m.every > 0 && m.perPass >= 1 && m.count >= 2 && m.radius > 0 && m.minDist >= 0 && m.hpKeep > 0 && m.radiusMult >= 1 && m.maxRadius >= 16 && m.maxRadius <= 28 && m.speedMult > 0)) errs.push('elite birleşme: değerler geçersiz (maxRadius 16–28)');
  const el = w.elite;
  if (!(el.hpMult >= 1 && el.radiusMult >= 1 && el.speedMult > 0 && el.xpMult >= 1 && el.chance >= 0 && el.chance <= 1 && el.from >= 0 && el.mergeChest >= 0 && el.mergeChest <= 1 && el.maxChests >= 1 && el.maxChests <= 16 && el.chestR > 0)) errs.push('elit: değerler geçersiz');
  if (!c.maps.length || c.maps[0].unlock) errs.push('harita: ilki baştan açık olmalı');
  for (const mp of c.maps) {
    for (const id of mp.enemies ?? []) if (!eIds.has(id)) errs.push(`harita ${mp.id}: bilinmeyen düşman "${id}"`);
    if (mp.enemies && !(mp.enemies.length >= 3 && mp.enemies.length <= 4)) errs.push(`harita ${mp.id}: 3–4 özel düşman olmalı`);
    for (const [id, v] of Object.entries(mp.extraMix ?? {})) if (!eIds.has(id) || !(v! >= 0)) errs.push(`harita ${mp.id}: karışım "${id}" geçersiz`);
    const po = mp.terrain?.pools;
    if (po && !(po.cell >= 200 && po.chance > 0 && po.chance <= 1 && po.rMin > 0 && po.rMax >= po.rMin && 2 * (po.rMax + 8) < po.cell && po.clear >= 0)) errs.push(`harita ${mp.id}: gölet değerleri geçersiz`);
    if (po?.kind === 'lava' && !((po.dps ?? 0) >= 0 && (po.trailMult ?? 1) >= 1 && (po.enemyDps ?? 0) >= 0)) errs.push(`harita ${mp.id}: lav değerleri geçersiz`);
    if (po?.kind === 'ice' && !((po.accel ?? 14) > 0 && (po.speedMult ?? 1) > 0)) errs.push(`harita ${mp.id}: buz değerleri geçersiz`);
    const p = mp.terrain?.pillars;
    if (p && !(p.cell >= 120 && p.chance > 0 && p.chance <= 1 && p.rMin > 0 && p.rMax >= p.rMin && 2 * (p.rMax + 8) < p.cell && p.clear >= 0 && p.ringBonus >= 0)) errs.push(`harita ${mp.id}: sütun değerleri geçersiz`);
    if (mp.unlock && !(mp.unlock.value > 0 && mp.unlock.text)) errs.push(`harita ${mp.id}: açılma koşulu geçersiz`);
    if (!mp.desc) errs.push(`harita ${mp.id}: açıklama yok`);
    for (const id of mp.bosses ?? []) if (!c.bosses.some((b) => b.id === id)) errs.push(`harita ${mp.id}: bilinmeyen boss "${id}"`);
    if (mp.bosses && new Set(mp.bosses.map((id) => c.bosses.find((b) => b.id === id)?.at)).size !== mp.bosses.length) errs.push(`harita ${mp.id}: iki boss aynı anda çıkamaz`);
  }
  ids('boss', c.bosses);
  errs.push(...validateCodex(c));
  errs.push(...validateSoulTree(c, c.soulTree));
  errs.push(...validateRunMods(c.seals, c.runRules));
  errs.push(...validateAchievements(c));
  ids('karakter', c.characters);
  if (!c.characters.length || c.characters[0].unlock) errs.push('karakter: ilki baştan açık olmalı');
  for (const ch of c.characters) {
    const w = c.weapons.find((x) => x.id === ch.startWeapon);
    if (!w || w.behavior === 'loadtest' || w.evolvedFrom) errs.push(`karakter ${ch.id}: başlangıç silahı geçersiz`);
    if (ch.startElem && !r.elements.some((e) => e.id === ch.startElem)) errs.push(`karakter ${ch.id}: bilinmeyen element`);
    for (const [k, v] of [...Object.entries(ch.mul ?? {}), ...Object.entries(ch.add ?? {})]) {
      if (!(MOD_KEYS as readonly string[]).includes(k) || !Number.isFinite(v)) errs.push(`karakter ${ch.id}: geçersiz değiştirici "${k}"`);
    }
    for (const [k, v] of Object.entries(ch.mul ?? {})) if (!(v! > 0)) errs.push(`karakter ${ch.id}: çarpan ${k} > 0 olmalı`);
    if (ch.trailBurn && !(ch.trailBurn.dpsMult > 0 && ch.trailBurn.dur > 0)) errs.push(`karakter ${ch.id}: yanan iz değerleri > 0 olmalı`);
    if (ch.unlock && !(ch.unlock.value > 0 && ch.unlock.text)) errs.push(`karakter ${ch.id}: açılma koşulu geçersiz`);
    if (ch.seals && !(ch.seals.max >= 1 && ch.seals.max <= 4 && ch.seals.dmgMult > 0 && ch.seals.every > 0 && ch.seals.slow >= 0 && ch.seals.slow < 1)) errs.push(`karakter ${ch.id}: mühür değerleri geçersiz`);
    if (ch.shadow && !(ch.shadow.meetR > 0 && ch.shadow.drift >= 0)) errs.push(`karakter ${ch.id}: gölge değerleri geçersiz`);
  }
  for (const b of c.bosses) {
    if (!(b.hp > 0 && b.radius >= 16 && b.radius <= 80 && b.speed > 0 && b.at >= 0 && b.warnLead >= 0 && b.xp >= 0)) errs.push(`boss ${b.id}: sayısal alanlar geçersiz (yarıçap 16–80)`);
    if (!(b.ringMult > 0 && b.otherMult > 0 && b.crowd >= 0 && b.crowd <= 1 && b.shieldDur >= 0 && (b.scatter ?? 0) >= 0 && (b.scatter ?? 0) <= 1 && (b.crowdFor ?? 1) > 0 && (b.healOnKill ?? 0) >= 0 && (b.healOnKill ?? 0) <= 1)) errs.push(`boss ${b.id}: hasar/kalabalık çarpanları geçersiz`);
    if (!b.phases.length || b.phases[0].hpBelow !== 1) errs.push(`boss ${b.id}: ilk evre hpBelow = 1 olmalı`);
    if (b.stun && !(b.stun.dur > 0 && b.stun.mult > 0 && b.stun.guard >= 0 && b.stun.guard < 1)) errs.push(`boss ${b.id}: sersemleme değerleri geçersiz`);
    if (b.turn !== undefined && !(b.turn > 0)) errs.push(`boss ${b.id}: dönüş hızı > 0 olmalı`);
    if (b.body && !(b.body.n >= 1 && b.body.n <= BODY_MAX && b.body.gap > 0 && b.body.r > 0 && b.body.dmg >= 0)) errs.push(`boss ${b.id}: gövde değerleri geçersiz (1–${BODY_MAX} parça)`);
    b.phases.forEach((ph, k) => {
      if (k > 0 && !(ph.hpBelow < b.phases[k - 1].hpBelow && ph.hpBelow > 0)) errs.push(`boss ${b.id} evre ${k}: hpBelow azalan ve > 0 olmalı`);
      if (!(ph.speedMult > 0 && ph.gap >= 0) || !ph.attacks.length) errs.push(`boss ${b.id} evre ${k}: hız/bekleme/saldırı geçersiz`);
      if (!((ph.eraseR ?? 0) >= 0 && (ph.eraseR ?? 0) <= 200)) errs.push(`boss ${b.id} evre ${k}: silgi halesi 0–200`);
      for (const a of ph.attacks) {
        if (!(BOSS_ATTACK_KINDS as readonly string[]).includes(a.kind)) errs.push(`boss ${b.id}: bilinmeyen saldırı "${a.kind}"`);
        if (!(a.warn >= 1)) errs.push(`boss ${b.id}: uyarı süresi en az 1 sn olmalı (adil olsun)`);
        if ((a.kind === 'slam' || a.kind === 'nova') && !((a.radius ?? 0) > 0)) errs.push(`boss ${b.id}: ${a.kind} yarıçapı > 0 olmalı`);
        if (a.kind === 'slam' && !((a.count ?? 1) >= 1 && (a.count ?? 1) <= 6)) errs.push(`boss ${b.id}: slam sayısı 1–6`);
        if (a.kind === 'erase' && !((a.radius ?? 0) > 0)) errs.push(`boss ${b.id}: erase yarıçapı > 0 olmalı`);
        if (a.kind === 'mirror' && !((a.radius ?? 0) > 0 && (a.count ?? 1) >= 1 && (a.count ?? 1) <= 4 && (a.scale ?? 1) > 0.3 && (a.scale ?? 1) <= 1.5)) errs.push(`boss ${b.id}: mirror değerleri geçersiz (sayı 1–4, ölçek 0,3–1,5)`);
        if (a.kind === 'summon' && !(c.enemies.some((e) => e.id === a.enemy) && (a.count ?? 0) >= 1)) errs.push(`boss ${b.id}: summon düşmanı/sayısı geçersiz`);
      }
    });
  }
  const wIds = new Set(c.weapons.map((w) => w.id));
  for (const a of c.abilities) {
    if (!(a.maxLevel >= 1)) errs.push(`yetenek ${a.id}: maxLevel >= 1`);
    if (!a.name || !a.desc) errs.push(`yetenek ${a.id}: ad ve açıklama gerekli`);
    if (a.kind === 'weapon') {
      if (!(a.weapon && wIds.has(a.weapon))) errs.push(`yetenek ${a.id}: bilinmeyen silah "${a.weapon}"`);
      else if (c.weapons.find((w) => w.id === a.weapon)!.maxLevel !== a.maxLevel) errs.push(`yetenek ${a.id}: maxLevel silahla aynı olmalı`);
    } else if (a.kind === 'evolution') {
      if (!a.evolution || !c.evolutions.some((e) => e.id === a.evolution)) errs.push(`yetenek ${a.id}: bilinmeyen evrim`);
    } else {
      const ef = a.effect;
      if (!ef || !(MOD_KEYS as readonly string[]).includes(ef.stat) || !(ef.add !== undefined || (ef.mul !== undefined && ef.mul > 0))) errs.push(`yetenek ${a.id}: etki geçersiz`);
    }
  }
  return errs;
}

/** Kodeksin kapsadığı kayıtlar: tür → id listesi (yük testi silahı ve evrim silahları hariç; evrimler kendi kaydıyla). */
export function codexTargets(c: Content = CONTENT): Record<CodexKind, string[]> {
  return {
    enemy: c.enemies.map((e) => e.id),
    boss: c.bosses.map((b) => b.id),
    weapon: c.weapons.filter((w) => w.behavior !== 'loadtest' && !w.evolvedFrom).map((w) => w.id),
    evolution: c.evolutions.map((v) => v.id),
    element: c.ring.elements.map((e) => e.id),
    fusion: c.ring.fusions.map((f) => f.id),
  };
}

/** Kodeks: her hedef tam bir kez, metin uzunlukları ve noktalama. */
export function validateCodex(c: Content = CONTENT): string[] {
  const errs: string[] = [], seen = new Set<string>(), t = codexTargets(c);
  for (const e of c.codex) {
    const key = `${e.kind}:${e.id}`;
    if (!(CODEX_KINDS as readonly string[]).includes(e.kind)) errs.push(`kodeks ${key}: bilinmeyen tür`);
    else if (!t[e.kind].includes(e.id)) errs.push(`kodeks ${key}: tanımı yok`);
    if (seen.has(key)) errs.push(`kodeks ${key}: iki kez`);
    seen.add(key);
    for (const [f, v, lo, hi] of [['öykü', e.lore, 40, 240], ['ipucu', e.tip, 20, 140]] as const) {
      if (!(v.length >= lo && v.length <= hi)) errs.push(`kodeks ${key}: ${f} ${lo}–${hi} karakter olmalı (${v.length})`);
      if (!/[.!?]$/.test(v) || /\s{2}|^\s|\s$/.test(v)) errs.push(`kodeks ${key}: ${f} noktalama/boşluk hatası`);
    }
  }
  for (const k of CODEX_KINDS) for (const id of t[k]) if (!seen.has(`${k}:${id}`)) errs.push(`kodeks: ${k}:${id} eksik`);
  return errs;
}

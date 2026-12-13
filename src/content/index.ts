import { ENEMIES } from './enemies';
import { WEAPONS } from './weapons';
import { ABILITIES } from './abilities';
import { MAPS } from './maps';
import { RING } from './ring';
import type { Content } from './types';

export * from './types';
export { ENEMIES, WEAPONS, ABILITIES, MAPS, RING };

export const CONTENT: Content = { ring: RING, enemies: ENEMIES, weapons: WEAPONS, abilities: ABILITIES, maps: MAPS };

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
  for (const w of c.weapons) {
    if (!(w.rate > 0 && w.speed > 0 && w.life > 0 && w.dmg > 0 && w.radius > 0)) errs.push(`silah ${w.id}: sayısal alanlar > 0 olmalı`);
    if (!(w.maxLevel >= 1)) errs.push(`silah ${w.id}: maxLevel >= 1`);
  }
  const r = c.ring;
  if (!(r.trailLife > 0 && r.pointStep > 0 && r.minArea > 0 && r.assistR >= 0 && r.assistRSimple >= r.assistR && r.hintR >= 0 && r.baseDamage >= 0 && r.perEnemyBonus >= 0)) errs.push('halka: sayısal alanlar geçersiz');
  if (!(r.minLoopPoints >= 3)) errs.push('halka: minLoopPoints >= 3 olmalı');
  if (!(r.assistMinCompact >= 0 && r.assistMinCompact <= 1)) errs.push('halka: assistMinCompact 0–1 olmalı');
  if (r.trailLife * 400 / r.pointStep > 1000) errs.push('halka: iz noktası kapasiteyi aşabilir (trailLife/pointStep)');
  const wIds = new Set(c.weapons.map((w) => w.id));
  for (const a of c.abilities) {
    if (!(a.maxLevel >= 1)) errs.push(`yetenek ${a.id}: maxLevel >= 1`);
    if (a.kind === 'weapon' && !(a.weapon && wIds.has(a.weapon))) errs.push(`yetenek ${a.id}: bilinmeyen silah "${a.weapon}"`);
  }
  return errs;
}

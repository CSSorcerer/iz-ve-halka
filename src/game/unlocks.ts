/** Açılma kuralları (S25 karakterler; S32 Ruh Ağacı burayı genişletecek). Kayıt verisine bakar, yan etkisi yok. */
import type { CharacterDef, MapDef, UnlockDef } from '../content';
import type { SaveData } from '../core/save';

/** Koşulun ilerlemesi: [şu an, hedef]. Koşulsuz için [1, 1]. */
export function unlockProgress(ch: CharacterDef, d: Pick<SaveData, 'stats'>): [number, number] {
  if (!ch.unlock) return [1, 1];
  return [Math.min(ch.unlock.value, Math.floor(d.stats[ch.unlock.stat] ?? 0)), ch.unlock.value];
}

export function isCharacterUnlocked(ch: CharacterDef, d: Pick<SaveData, 'stats' | 'meta'>): boolean {
  if (!ch.unlock || d.meta.unlocked.includes(`char:${ch.id}`)) return true;
  const [v, need] = unlockProgress(ch, d);
  return v >= need;
}

/** Kayıttaki seçimi doğrular: kilitli ya da bilinmeyen karakter → ilk karakter. */
export function selectedCharacter(chars: readonly CharacterDef[], d: Pick<SaveData, 'stats' | 'meta' | 'character'>): CharacterDef {
  const ch = chars.find((c) => c.id === d.character);
  return ch && isCharacterUnlocked(ch, d) ? ch : chars[0];
}

/** Run sonunda yeni açılan karakterleri `meta.unlocked`a yazar (bir kez açılan kalıcıdır). Yeni açılanları döndürür. */
export function recordUnlocks(chars: readonly CharacterDef[], d: SaveData): CharacterDef[] {
  const out: CharacterDef[] = [];
  for (const ch of chars) {
    if (!ch.unlock || d.meta.unlocked.includes(`char:${ch.id}`)) continue;
    if (isCharacterUnlocked(ch, d)) { d.meta.unlocked.push(`char:${ch.id}`); out.push(ch); }
  }
  return out;
}

type Lockable = { id: string; unlock?: UnlockDef };

/** Harita/karakter ortak: koşul ilerlemesi ve açık mı (`prefix`: kayıttaki kalıcı açılma anahtarı öneki). */
export function progressOf(def: Lockable, d: Pick<SaveData, 'stats'>): [number, number] {
  if (!def.unlock) return [1, 1];
  return [Math.min(def.unlock.value, Math.floor(d.stats[def.unlock.stat] ?? 0)), def.unlock.value];
}

export function isMapUnlocked(m: MapDef, d: Pick<SaveData, 'stats' | 'meta'>): boolean {
  if (!m.unlock || d.meta.unlocked.includes(`map:${m.id}`)) return true;
  const [v, need] = progressOf(m, d);
  return v >= need;
}

export function selectedMap(maps: readonly MapDef[], d: Pick<SaveData, 'stats' | 'meta' | 'map'>): MapDef {
  const m = maps.find((x) => x.id === d.map);
  return m && isMapUnlocked(m, d) ? m : maps[0];
}

/** Run sonunda yeni açılan haritaları kalıcı yazar. */
export function recordMapUnlocks(maps: readonly MapDef[], d: SaveData): MapDef[] {
  const out: MapDef[] = [];
  for (const m of maps) {
    if (!m.unlock || d.meta.unlocked.includes(`map:${m.id}`)) continue;
    if (isMapUnlocked(m, d)) { d.meta.unlocked.push(`map:${m.id}`); out.push(m); }
  }
  return out;
}

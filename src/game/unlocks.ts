/** Açılma kuralları (S25 karakterler; S32 Ruh Ağacı burayı genişletecek). Kayıt verisine bakar, yan etkisi yok. */
import type { CharacterDef } from '../content';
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

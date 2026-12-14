import type { MapDef } from './types';

export const MAPS: readonly MapDef[] = [
  { id: 'gece-bozkiri', name: 'Gece Bozkırı', background: 0x0e0c1a, enemies: ['kurt', 'okcu', 'sicrayan', 'silgi'] },
];

/**
 * Sonraki haritaların özel düşmanları (S27/S28 haritaları eklenince `MapDef.enemies` alanına taşınır).
 * Her harita: imza düşmanı + o arazide anlamlı 2–3 tür.
 */
export const PLANNED_MAP_ENEMIES: Readonly<Record<string, readonly string[]>> = {
  'sutunlar-tapinagi': ['bekci', 'kalkanli', 'buyucu', 'totem'],
  'lav-ovasi': ['magma', 'bolunen', 'sifaci'],
  'buz-golu': ['kayici', 'kosucu', 'okcu'],
};

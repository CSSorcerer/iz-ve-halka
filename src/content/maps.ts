import type { MapDef } from './types';

export const MAPS: readonly MapDef[] = [
  {
    id: 'gece-bozkiri', name: 'Gece Bozkırı', background: 0x0e0c1a, grid: 0x2d2748,
    desc: 'Açık, engelsiz bozkır. Gölge Kurtları sürüyle dolaşır. Öğretici harita.',
    enemies: ['kurt', 'okcu', 'sicrayan', 'silgi'],
    extraMix: { kurt: 0.5 },
  },
  {
    id: 'sutunlar-tapinagi', name: 'Sütunlar Tapınağı', background: 0x14111f, grid: 0x3a3352,
    desc: 'Taş sütunlar yolu keser ama etrafında dönmek kolaydır: sütunu içine alan halka daha sert vurur. Oklar sütunlara çarpar.',
    enemies: ['bekci', 'kalkanli', 'buyucu', 'totem'],
    extraMix: { bekci: 0.3, kalkanli: 0.1 },
    terrain: { pillars: { cell: 300, chance: 0.55, rMin: 26, rMax: 42, clear: 260, ringBonus: 0.25, color: 0x8a7f6a } },
    unlock: { stat: 'runs', value: 2, text: '2 run oyna.' },
  },
];

/**
 * Sonraki haritaların özel düşmanları (S27/S28 haritaları eklenince `MapDef.enemies` alanına taşınır).
 * Her harita: imza düşmanı + o arazide anlamlı 2–3 tür.
 */
export const PLANNED_MAP_ENEMIES: Readonly<Record<string, readonly string[]>> = {
  'lav-ovasi': ['magma', 'bolunen', 'sifaci'],
  'buz-golu': ['kayici', 'kosucu', 'okcu'],
};

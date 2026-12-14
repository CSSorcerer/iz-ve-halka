import type { BossDef } from './types';

/**
 * Bosslar (S14'te ölçümle dengelendi: `npm run denge`). `at` dalga saatinde (sn) çıkış, çıkıştan `warnLead` sn önce uyarı.
 * Mühür Bekçisi: yalnızca halkayla tam hasar alır (halka ×2,5, diğer silahlar ×0,2). Çıkınca sıradan düşmanlar dağılır (halka düellosu), savaş uzarsa kalabalık döner.
 * Dakika 5 ara boss, dakika 9 final iskeleti; her haritanın kendi bossları S29/S30'da gelir.
 * S29 haritaya özel finaller (`mapOnly`, `MapDef.bosses`): Silgi Kraliçe (Sütunlar Tapınağı) çevresindeki izi siler,
 * halka ondan uzak, geniş çizilmelidir; Ayna (Buz Gölü) son halkanın şeklini oyuncunun üstüne kopyalar.
 */
export const BOSSES: readonly BossDef[] = [
  {
    id: 'muhur_bekcisi', name: 'Mühür Bekçisi', color: 0xff3b5c, radius: 44, hp: 520, speed: 62, xp: 60,
    at: 300, warnLead: 5, final: false, ringMult: 2.5, otherMult: 0.2, crowd: 0.15, crowdFor: 75, scatter: 1, healOnKill: 0.5, shieldDur: 1.6,
    phases: [
      {
        hpBelow: 1, speedMult: 1, gap: 3,
        attacks: [
          { kind: 'slam', warn: 1.4, count: 1, radius: 90 },
          { kind: 'nova', warn: 1.7, radius: 160 },
        ],
      },
      {
        hpBelow: 0.5, speedMult: 1.25, gap: 2.1,
        attacks: [
          { kind: 'slam', warn: 1.3, count: 3, radius: 80 },
          { kind: 'summon', warn: 1, count: 6, enemy: 'suru' },
          { kind: 'nova', warn: 1.5, radius: 170 },
        ],
      },
    ],
  },
  {
    id: 'muhur_bekcisi_kadim', name: 'Kadim Mühür Bekçisi', color: 0xff8a2f, radius: 52, hp: 1000, speed: 66, xp: 150,
    at: 540, warnLead: 6, final: true, ringMult: 2.5, otherMult: 0.2, crowd: 0.15, crowdFor: 120, scatter: 1, shieldDur: 1.8,
    phases: [
      {
        hpBelow: 1, speedMult: 1, gap: 2.4,
        attacks: [
          { kind: 'slam', warn: 1.3, count: 2, radius: 85 },
          { kind: 'nova', warn: 1.6, radius: 170 },
        ],
      },
      {
        hpBelow: 0.66, speedMult: 1.2, gap: 2,
        attacks: [
          { kind: 'slam', warn: 1.3, count: 3, radius: 80 },
          { kind: 'summon', warn: 1, count: 8, enemy: 'suru' },
          { kind: 'nova', warn: 1.5, radius: 180 },
        ],
      },
      {
        hpBelow: 0.33, speedMult: 1.4, gap: 1.7,
        attacks: [
          { kind: 'slam', warn: 1.2, count: 4, radius: 78 },
          { kind: 'nova', warn: 1.4, radius: 185 },
          { kind: 'summon', warn: 1, count: 8, enemy: 'kosucu' },
        ],
      },
    ],
  },
  {
    id: 'silgi_kralice', name: 'Silgi Kraliçe', color: 0xf4f4ff, radius: 46, hp: 760, speed: 44, xp: 150,
    at: 540, warnLead: 6, final: true, mapOnly: true, ringMult: 2.5, otherMult: 0.3, crowd: 0.15, crowdFor: 120, scatter: 1, shieldDur: 1.8,
    phases: [
      {
        hpBelow: 1, speedMult: 1, gap: 2.4, eraseR: 66,
        attacks: [
          { kind: 'erase', warn: 1.5, radius: 120, dmg: 18 },
          { kind: 'slam', warn: 1.3, count: 2, radius: 80 },
        ],
      },
      {
        hpBelow: 0.66, speedMult: 1.15, gap: 2.1, eraseR: 70,
        attacks: [
          { kind: 'erase', warn: 1.4, radius: 140, dmg: 20 },
          { kind: 'summon', warn: 1, count: 3, enemy: 'silgi' },
          { kind: 'slam', warn: 1.3, count: 3, radius: 78 },
        ],
      },
      {
        hpBelow: 0.33, speedMult: 1.3, gap: 1.8, eraseR: 70,
        attacks: [
          { kind: 'erase', warn: 1.3, radius: 160, dmg: 22 },
          { kind: 'nova', warn: 1.5, radius: 175 },
          { kind: 'summon', warn: 1, count: 4, enemy: 'silgi' },
        ],
      },
    ],
  },
  {
    id: 'ayna', name: 'Ayna', color: 0xa9d8ff, radius: 48, hp: 980, speed: 66, xp: 150,
    at: 540, warnLead: 6, final: true, mapOnly: true, ringMult: 2.5, otherMult: 0.2, crowd: 0.15, crowdFor: 120, scatter: 1, shieldDur: 1.8,
    phases: [
      {
        hpBelow: 1, speedMult: 1, gap: 2.4,
        attacks: [
          { kind: 'mirror', warn: 1.6, count: 1, radius: 110, scale: 1, dmg: 22 },
          { kind: 'slam', warn: 1.3, count: 2, radius: 80 },
        ],
      },
      {
        hpBelow: 0.66, speedMult: 1.2, gap: 2.1,
        attacks: [
          { kind: 'mirror', warn: 1.5, count: 2, radius: 110, scale: 0.9, dmg: 22 },
          { kind: 'summon', warn: 1, count: 6, enemy: 'yansima' },
          { kind: 'nova', warn: 1.5, radius: 175 },
        ],
      },
      {
        hpBelow: 0.33, speedMult: 1.35, gap: 1.8,
        attacks: [
          { kind: 'mirror', warn: 1.4, count: 3, radius: 110, scale: 0.85, dmg: 24 },
          { kind: 'slam', warn: 1.2, count: 3, radius: 78 },
          { kind: 'summon', warn: 1, count: 8, enemy: 'yansima' },
        ],
      },
    ],
  },
];

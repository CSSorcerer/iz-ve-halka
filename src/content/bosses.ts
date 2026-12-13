import type { BossDef } from './types';

/**
 * Bosslar (S14'te ölçümle dengelendi: `npm run denge`). `at` dalga saatinde (sn) çıkış, çıkıştan `warnLead` sn önce uyarı.
 * Mühür Bekçisi: yalnızca halkayla tam hasar alır (halka ×2,5, diğer silahlar ×0,2). Çıkınca sıradan düşmanlar dağılır (halka düellosu), savaş uzarsa kalabalık döner.
 * Dakika 5 ara boss, dakika 9 final iskeleti; her haritanın kendi bossları S29/S30'da gelir.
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
];

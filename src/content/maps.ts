import type { MapDef } from './types';

export const MAPS: readonly MapDef[] = [
  {
    id: 'gece-bozkiri', name: 'Gece Bozkırı', background: 0x0c0a12, grid: 0x2b2538,
    light: { ambient: 0xdcdcff, fog: 0x07060d, edge: 0.6 }, // soğuk ay ışığı
    desc: 'Açık, engelsiz bozkır. Gölge Kurtları sürüyle dolaşır. Öğretici harita.',
    enemies: ['kurt', 'okcu', 'sicrayan', 'silgi'],
    extraMix: { kurt: 0.5 },
    bosses: ['muhur_bekcisi', 'muhur_bekcisi_kadim'],
  },
  {
    id: 'sutunlar-tapinagi', name: 'Sütunlar Tapınağı', background: 0x110e18, grid: 0x373045,
    light: { ambient: 0xffecd8, fog: 0x0c0a0e, edge: 0.6 }, // sıcak meşale
    desc: 'Taş sütunlar yolu keser ama etrafında dönmek kolaydır: sütunu içine alan halka daha sert vurur. Oklar sütunlara çarpar.',
    enemies: ['bekci', 'kalkanli', 'buyucu', 'totem'],
    extraMix: { bekci: 0.2 },
    terrain: { pillars: { cell: 300, chance: 0.4, rMin: 26, rMax: 42, clear: 280, ringBonus: 0.4, color: 0x8a7f6a } },
    bosses: ['tas_muhafiz', 'silgi_kralice'],
    unlock: { stat: 'runs', value: 2, text: '2 run oyna.' },
  },
  {
    id: 'lav-ovasi', name: 'Lav Ovası', background: 0x140907, grid: 0x441e14,
    light: { ambient: 0xffe2cc, fog: 0x1a0804, edge: 0.62 }, // kızıl pus
    desc: 'Lav göletleri yakar ama üstünde bıraktığın iz iki kat uzun yaşar. Düşmanları lava çek: onlar da yanar.',
    enemies: ['magma', 'bolunen', 'sifaci'],
    extraMix: { magma: 0.5, bolunen: 0.1 },
    terrain: { pools: { kind: 'lava', cell: 420, chance: 0.5, rMin: 60, rMax: 110, clear: 240, color: 0xff5a1f, dps: 7, trailMult: 2, enemyDps: 6 } },
    bosses: ['magma_ana', 'sonsuz_yilan'],
    unlock: { stat: 'bestTime', value: 420, text: 'Bir run\'da 7. dakikaya ulaş.' },
  },
  {
    id: 'buz-golu', name: 'Buz Gölü', background: 0x08101a, grid: 0x22344a,
    light: { ambient: 0xd8eeff, fog: 0x050c14, edge: 0.6 }, // soğuk mavi
    desc: 'Buz tabakalarında kayarsın: dönmek zor ama hızla geniş halkalar çizersin. Buz Kayıcılar burada evinde.',
    enemies: ['kayici', 'kosucu', 'okcu'],
    extraMix: { kayici: 0.5, kosucu: 0.2 },
    terrain: { pools: { kind: 'ice', cell: 520, chance: 0.7, rMin: 130, rMax: 220, clear: 200, color: 0x9fe8ff, accel: 2.6, speedMult: 1.2 } },
    bosses: ['kiragi_devi', 'ayna'],
    unlock: { stat: 'kills', value: 3000, text: 'Toplam 3000 düşman öldür.' },
  },
];


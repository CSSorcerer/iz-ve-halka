import type { CharacterDef } from './types';

/**
 * Oynanabilir karakterler (S25: ilk üçü; S26: Sürat Ruhu, Mühürcü, Çift Gölge). Sıra = seçim ekranı sırası, ilki varsayılan.
 * `mul`: çarpımsal yükseltme alanları (dmg, cooldown, area, move, magnet, xp, ring, trail…), `add`: toplamsal.
 * Açılma: `unlock` yoksa baştan açık; varsa kayıttaki istatistik eşiği (Ruh Ağacı S32'de başka yollar ekleyebilir).
 */
export const CHARACTERS: readonly CharacterDef[] = [
  {
    id: 'gezgin', name: 'Gezgin', title: 'Dengeli', color: 0xff6b35, startWeapon: 'kivilcim',
    desc: 'Dengeli başlangıç karakteri. Her yolu dener, her halkayı kapatır.',
    passive: { name: 'Yol Bilgisi', desc: 'Run başına +1 yeniden çekme hakkı.' },
    rerolls: 1,
  },
  {
    id: 'korrahibe', name: 'Kor Rahibe', title: 'İzi yanar', color: 0xe69f00, startWeapon: 'kor', startElem: 'ates',
    desc: 'İzi yerde yanar; izine değen düşmanlar tutuşur. Halkası biraz zayıftır.',
    passive: { name: 'Yanan İz', desc: 'İzine değen düşmanlar 2 sn yanar. Halka hasarı −%20.' },
    mul: { ring: 0.8 },
    trailBurn: { dpsMult: 0.35, dur: 2 },
    unlock: { stat: 'kills', value: 500, text: 'Toplam 500 düşman öldür.' },
  },
  {
    id: 'buzcizeri', name: 'Buz Çizeri', title: 'İzi uzun kalır', color: 0x56b4e9, startWeapon: 'ayaz', startElem: 'buz',
    desc: 'İzi çok uzun kalır, dev halkalar çizer; ama yavaş yürür.',
    passive: { name: 'Donmuş İz', desc: 'İz %50 uzun yaşar, kapatma yardımı +10. Hareket −%12.' },
    mul: { trail: 1.5, move: 0.88 },
    add: { assist: 10 },
    unlock: { stat: 'bestTime', value: 300, text: 'Bir run\'da 5. dakikaya ulaş.' },
  },
];

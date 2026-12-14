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
    passive: { name: 'Yol Bilgisi', desc: 'Run başına +1 yeniden çekme hakkı, can +20, saniyede +0,3 can.' },
    rerolls: 1,
    add: { hp: 20, regen: 0.3 },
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
    passive: { name: 'Donmuş İz', desc: 'İz %50 uzun yaşar, kapatma yardımı +10. Hareket −%5, can +15.' },
    mul: { trail: 1.5, move: 0.95 },
    add: { assist: 10, hp: 15 },
    unlock: { stat: 'bestTime', value: 300, text: 'Bir run\'da 5. dakikaya ulaş.' },
  },
  {
    id: 'suratruhu', name: 'Sürat Ruhu', title: 'Çok hızlı', color: 0xf0e442, startWeapon: 'yorunge', startElem: 'simsek',
    desc: 'Rüzgâr gibi koşar; izi kısa, halkaları küçük ama çok sık.',
    passive: { name: 'Rüzgâr', desc: 'Hareket +%35, iz −%20, mıknatıs +%40, halka +%15, can +20, zincir süresi +1 sn, zincir gücü +%3.' },
    mul: { move: 1.35, trail: 0.8, magnet: 1.4, ring: 1.15 },
    add: { comboWindow: 1, comboStep: 0.03, hp: 20 },
    unlock: { stat: 'runs', value: 8, text: '8 run oyna.' },
  },
  {
    id: 'muhurcu', name: 'Mühürcü', title: 'Halkası tuzak olur', color: 0xcc79a7, startWeapon: 'mayin', startElem: 'bosluk',
    desc: 'Kapattığı halkalar yerde mühür olarak kalır; içine giren düşmanlar yanar ve yavaşlar.',
    passive: { name: 'Kalıcı Mühür', desc: 'Son 2 halka tuzağa dönüşür: saniyede 2 kez halka temelinin %25\'i + yavaşlatma. Halka −%15.' },
    mul: { ring: 0.85 },
    seals: { max: 2, dmgMult: 0.25, every: 0.5, slow: 0.35 },
    unlock: { stat: 'wins', value: 1, text: 'Bir run kazan.' },
  },
  {
    id: 'ciftgolge', name: 'Çift Gölge', title: 'İki iz', color: 0x9d7bff, startWeapon: 'hilal', startElem: 'bosluk',
    desc: 'Yanında aynadaki gibi yürüyen bir gölge var. Ayrılıp yeniden buluşunca iki iz tek halka olur.',
    passive: { name: 'Ayna', desc: 'Gölgeden uzaklaş ve geri dön: iki iz birleşip halka kapanır. İz −%25, halka −%30; gölge halkası en sık 10 sn\'de bir.' },
    mul: { trail: 0.75, ring: 0.7 },
    shadow: { meetR: 20, drift: 0.12, split: 90, cd: 10 },
    unlock: { stat: 'bestTime', value: 480, text: 'Bir run\'da 8. dakikaya ulaş.' },
  },
];

/**
 * Metin sistemi (S15): tüm arayüz metinleri burada, anahtarla okunur. Dil eklemek = yeni tablo + `setLang`.
 * Parametreler `{ad}` ile yazılır: t('x', { ad: 5 }).
 */
export type Lang = 'tr';

const TR = {
  'game.title': 'İZ VE HALKA',
  'game.tagline': 'Çiz, kapat, patlat.',
  'menu.play': 'Oyna',
  'menu.continue': 'Devam et',
  'menu.characters': 'Karakterler',
  'menu.souls': 'Ruh Ağacı',
  'menu.codex': 'Kodeks',
  'menu.settings': 'Ayarlar',
  'menu.soon': 'Yakında',
  'menu.stats': 'Run {runs} · Zafer {wins} · En iyi süre {best}',
  'menu.back': 'Geri',
  'menu.charLine': 'Karakter: {name} · Harita: {map}',
  'menu.maps': 'Haritalar',
  'maps.title': 'HARİTALAR',
  'maps.special': 'Özel düşmanlar: {list}',
  'maps.newUnlock': 'Yeni harita açıldı: {name}!',
  'rules.title': 'RUN KURALI',
  'rules.sub': 'Bir kural seç: artısı da eksisi de bu run boyunca geçerli. Kural ruhu +%10 artırır.',
  'rules.none': 'Kuralsız oyna',
  'seal.menu': 'Mühür: {n}',
  'seal.title': 'MÜHÜR SEVİYELERİ',
  'seal.sub': 'Zaferden sonra açılır. Kurallar birikir; her seviye ruhu +%10 artırır.',
  'seal.level': 'Mühür {n}',
  'seal.none': 'Mühürsüz',
  'seal.noneDesc': 'Normal oyun.',
  'seal.soul': 'Ruh ×{m}',
  'seal.locked': 'Kilitli: Mühür {n} ile zafer kazan.',
  'seal.newUnlock': 'Mühür {n} açıldı!',
  'souls.title': 'RUH AĞACI',
  'souls.have': 'Ruh: {n}',
  'souls.sub': 'Ruh her run sonunda kazanılır. Düğümler kalıcıdır; ağacı istediğin an ücretsiz sıfırlayabilirsin.',
  'souls.gained': '+{n} ruh (toplam {total})',
  'souls.revived': 'DİRİLİŞ',
  'souls.reset': 'Ağacı sıfırla',
  'souls.resetAsk': 'Ağaç sıfırlansın mı? Harcanan {n} ruh geri gelir.',
  'souls.owned': 'Alındı',
  'souls.need': 'Önce: {list}',
  'souls.cost': '{n} ruh',
  'souls.elem': 'Başlangıç elementi',
  'souls.elemChar': 'Karakterin',
  'souls.br.halka': 'Halka',
  'souls.br.beden': 'Beden',
  'souls.br.hasat': 'Hasat',
  'souls.br.kesif': 'Keşif',
  'chars.title': 'KARAKTERLER',
  'chars.start': 'Başlangıç silahı: {weapon}',
  'chars.selected': 'Seçili',
  'chars.locked': 'Kilitli: {text} ({have}/{need})',
  'chars.newUnlock': 'Yeni karakter açıldı: {name}!',
  'pause.title': 'DURAKLADI',
  'pause.resume': 'Devam',
  'pause.save': 'Run\'ı kaydet',
  'pause.saved': 'Kaydedildi. Sayfayı kapatsan da kaldığın yerden devam edersin.',
  'pause.restart': 'Baştan başla',
  'pause.restartAsk': 'Bu run silinsin ve baştan başlansın mı?',
  'pause.menu': 'Ana menü',
  'settings.title': 'AYARLAR',
  'settings.sound': 'Ses',
  'settings.music': 'Müzik',
  'settings.audioNote': 'Ses motoru sonraki sürümlerde gelecek; ayar şimdiden kaydedilir.',
  'settings.vibration': 'Titreşim',
  'settings.shake': 'Ekran sarsıntısı',
  'settings.fps': 'Kare hızı',
  'settings.fps60': '60 FPS',
  'settings.fps30': '30 FPS (pil dostu)',
  'settings.joystick': 'Joystick',
  'settings.joyFloating': 'Yüzen',
  'settings.joyFixed': 'Sabit',
  'settings.effects': 'Efekt yoğunluğu',
  'settings.fxLow': 'Düşük',
  'settings.fxMid': 'Orta',
  'settings.fxHigh': 'Yüksek',
  'settings.ringHint': 'Halka ipucu çizgisi',
  'settings.simpleRing': 'Basit halka (geniş kapatma)',
  'settings.access': 'Erişilebilirlik',
  'settings.colorBlind': 'Renk körlüğü modu (şekiller)',
  'settings.leftHand': 'Sol el modu',
  'settings.textSize': 'Yazı boyutu',
  'settings.txtNormal': 'Normal',
  'settings.txtBig': 'Büyük',
  'settings.txtHuge': 'Çok büyük',
  'settings.on': 'Açık',
  'settings.off': 'Kapalı',
  'settings.reset': 'Kaydı sil',
  'settings.resetAsk': 'Tüm kayıt (ayarlar, istatistik, yarım run) silinsin mi?',
  'tut.move': 'Parmağını sürükle: karakter yürür.',
  'tut.ring': 'Bir daire çiz: izin kendi ucuna değince halka kapanır ve içindekiler patlar.',
  'tut.chain': 'Güzel! Kısa sürede art arda halka kapat: ZİNCİR hasarı büyütür.',
  'tut.xp': 'Düşmanlardan düşen mavi taşları topla: seviye atlayınca kart seçersin.',
  'tut.done': 'Hazırsın. İyi şanslar!',
  'tut.skip': 'Eğitimi geç',
  'tut.step': '{n}/{total}',
} as const;

export type StringKey = keyof typeof TR;
const TABLES: Record<Lang, Record<StringKey, string>> = { tr: TR };
let lang: Lang = 'tr';

export function setLang(l: Lang) { lang = l; }

/** Metni getirir; `{ad}` yer tutucularını doldurur. Bilinmeyen anahtar anahtarın kendisini döndürür. */
export function t(key: StringKey, params?: Record<string, string | number>): string {
  const s = TABLES[lang][key] ?? key;
  return params ? s.replace(/\{(\w+)\}/g, (_, k) => String(params[k] ?? `{${k}}`)) : s;
}

/** Tüm dillerde aynı anahtarlar var mı (test için). */
export function missingKeys(): string[] {
  const base = Object.keys(TR);
  const out: string[] = [];
  for (const [l, tab] of Object.entries(TABLES)) for (const k of base) if (!(k in tab)) out.push(`${l}:${k}`);
  return out;
}

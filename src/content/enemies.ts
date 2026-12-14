import type { EnemyDef } from './types';

/** `weight` yalnız yük testi/debug rastgele çağrısı içindir (Sürü: 0, yalnız dalgalarda ve formasyonlarda). Dalga karışımı `waves.ts`'te.
 * Dizideki sıra = `enemies.kind` değeri (debug paneli: 0 Sürüngen, 1 Koşucu, 2 Tank, 3 Sürü). */
export const ENEMIES: readonly EnemyDef[] = [
  { id: 'surungen', name: 'Sürüngen', color: 0xff4f6d, radius: 11, hp: 6, speedMin: 65, speedMax: 100, weight: 1, xp: 1, touch: 4, desc: 'Sana doğru sürünen sıradan yaratık; kalabalıkta tehlikeli.' },
  { id: 'kosucu', name: 'Koşucu', color: 0xffb347, radius: 11, hp: 4, speedMin: 120, speedMax: 150, weight: 1, xp: 1, touch: 3, resist: { ice: -0.25 }, desc: 'Hızlı ama kırılgan; buza karşı zayıf.' },
  { id: 'tank', name: 'Tank', color: 0xb36bff, radius: 16, hp: 12, speedMin: 50, speedMax: 70, weight: 1, xp: 3, touch: 5, armor: 2, resist: { fire: 0.25 }, desc: 'Yavaş, zırhlı; halka zırhı yok sayar.' },
  { id: 'suru', name: 'Sürü', color: 0x5ee6a8, radius: 8, hp: 2, speedMin: 105, speedMax: 135, weight: 0, xp: 1, touch: 2, desc: 'Küçük ve çok sayıda; dalgalar halinde gelir.' },
  // S22: menzilli, halka karşıtları, destekçiler (yalnız dalgalarda; weight 0)
  { id: 'silgi', name: 'Silgi', color: 0xf2f2f2, radius: 12, hp: 8, speedMin: 100, speedMax: 120, weight: 0, xp: 2, touch: 3,
    ai: { erase: true }, desc: 'İzine koşar ve değdiği yerden eskisini siler.' },
  { id: 'okcu', name: 'Okçu', color: 0x4fd1ff, radius: 11, hp: 5, speedMin: 85, speedMax: 100, weight: 0, xp: 2, touch: 2,
    ai: { keep: 260, shoot: { range: 330, rate: 2.4, speed: 260, dmg: 4, r: 5, life: 2 } }, desc: 'Uzaktan ok atar; oklar halkanın içinde kalırsa silinir.' },
  { id: 'buyucu', name: 'Büyücü', color: 0xff5fd2, radius: 12, hp: 9, speedMin: 70, speedMax: 85, weight: 0, xp: 3, touch: 2,
    ai: { keep: 300, shoot: { range: 380, rate: 3.4, speed: 150, dmg: 6, r: 9, life: 4, homing: true } }, desc: 'Sana yönelen yavaş büyü küresi atar.' },
  { id: 'bolunen', name: 'Bölünen', color: 0x9dff4f, radius: 15, hp: 11, speedMin: 60, speedMax: 75, weight: 0, xp: 2, touch: 4,
    ai: { split: { into: 'parca', n: 3 } }, desc: 'Ölünce üç hızlı parçaya bölünür.' },
  { id: 'parca', name: 'Parça', color: 0xc8ff8a, radius: 7, hp: 2, speedMin: 130, speedMax: 155, weight: 0, xp: 0, touch: 2, desc: 'Bölünenden kopan küçük parça.' },
  { id: 'kalkanli', name: 'Kalkan Taşıyıcı', color: 0x8fa8ff, radius: 15, hp: 14, speedMin: 55, speedMax: 70, weight: 0, xp: 3, touch: 5, armor: 1,
    ai: { shield: { regen: 6 } }, desc: 'İlk halka vuruşunu kalkanıyla emer; kalkan 6 sn sonra geri gelir.' },
  { id: 'sicrayan', name: 'Sıçrayan', color: 0xffe14d, radius: 11, hp: 6, speedMin: 70, speedMax: 90, weight: 0, xp: 2, touch: 4,
    ai: { jump: { every: 2.6, dist: 170, speed: 650 } }, desc: 'Aralıklarla sana doğru sıçrar; halkadan kaçabilir.' },
  { id: 'sifaci', name: 'Şifacı', color: 0x7dffb0, radius: 12, hp: 8, speedMin: 75, speedMax: 90, weight: 0, xp: 3, touch: 2,
    ai: { keep: 230, support: { radius: 140, heal: 4 } }, desc: 'Geride durur, çevresindeki düşmanları iyileştirir.' },
  { id: 'totem', name: 'Hızlandırıcı Totem', color: 0xff8c3a, radius: 16, hp: 40, speedMin: 18, speedMax: 24, weight: 0, xp: 6, touch: 0, armor: 2,
    ai: { support: { radius: 170, haste: 1.4 } }, desc: 'Yavaşça süzülür; çevresindeki düşmanları %40 hızlandırır.' },
  // S23: harita düşmanları (her haritanın imza düşmanı; özel listeler `maps.ts`)
  { id: 'kurt', name: 'Gölge Kurt', color: 0x7a86ff, radius: 10, hp: 5, speedMin: 140, speedMax: 160, weight: 0, xp: 2, touch: 3, resist: { void: 0.3 },
    ai: { flank: 0.9 }, desc: 'Sürüyle yandan dolanır, seni kuşatmaya çalışır.' },
  { id: 'bekci', name: 'Taş Bekçi', color: 0xb8a98c, radius: 15, hp: 30, speedMin: 45, speedMax: 55, weight: 0, xp: 5, touch: 6, armor: 3, resist: { physical: 0.3 },
    ai: { dormant: { wake: 230, sleepMult: 0.25, wakeMult: 2.2 } }, desc: 'Heykel gibi bekler; yaklaşırsan uyanıp üstüne atılır.' },
  { id: 'magma', name: 'Magma Böceği', color: 0xff5a1f, radius: 10, hp: 6, speedMin: 85, speedMax: 105, weight: 0, xp: 2, touch: 3, resist: { fire: 0.6, ice: -0.3 },
    ai: { blast: { r: 60, dmg: 7, delay: 0.8 } }, desc: 'Ölünce kısa bir uyarıdan sonra patlar; yakınından uzaklaş.' },
  { id: 'kayici', name: 'Buz Kayıcı', color: 0xa8f0ff, radius: 11, hp: 7, speedMin: 165, speedMax: 185, weight: 0, xp: 2, touch: 4, resist: { ice: 0.6, fire: -0.3 },
    ai: { drift: 1.6 }, desc: 'Buzda kayar; hızlıdır ama dönemez, savrulur.' },
  // S29: Ayna'nın çağırdığı kırıklar (yalnız boss çağırır)
  { id: 'yansima', name: 'Yansıma', color: 0xd8e8ff, radius: 12, hp: 6, speedMin: 150, speedMax: 170, weight: 0, xp: 1, touch: 4,
    desc: 'Ayna\'dan kopan kırık; hızlı ve kırılgandır.' },
];

# Devir notları

## S01 (altyapı iskeleti)
- Vite + TypeScript + PixiJS v8 iskeleti kuruldu. Sabit adımlı döngü (src/core/loop.ts) ve FPS ölçer var.
- Ekranda: nokta ızgarası, nabız gibi atan turuncu halka, FPS sayacı.
- GitHub Actions: test, derleme, Pages yayını (.github/workflows/pages.yml).
- Dikkat: GitHub Pages ücretsiz hesapta sadece public repoda çalışır.
- S01 bitti. Repo public, Pages açık: https://cssorcerer.github.io/iz-ve-halka/ (telefonda doğrulandı).
- Bu ortamda GitHub repo ayarları ve Pages API ile değiştirilemiyor, kullanıcı elle yapıyor.
- Sonraki: S02 (döngü cilası, ekran ölçekleme/safe area, joystick, kamera). Model: Sonnet / medium.

## S02 (döngü, ölçekleme, joystick, kamera)
- Yapıldı: Stepper (adım sınırı, sekme gizlenince durma), yüzen joystick (src/core/joystick.ts, ölü bölge + eğri), yumuşak kamera (camera.ts, sarsıntı altyapısı hazır), safe area + kısa kenar ölçekleme + tam ekran düğmesi, WASD/ok tuşları. 9 birim test geçiyor.
- Eksik: tohumlu RNG (S03'te yapıldı). Sarsıntı henüz hiçbir olaya bağlı değil, ayarlardan kapatma S15'te.
- Dikkat: joystick yarıçapı/eğri ve oyuncu hızı (260) telefonda his testine göre ayarlanmalı. iOS Safari'de tam ekran düğmesi görünmez (destek yok), "Ana ekrana ekle" kullan.
- Oyuncu konumu önceki/şimdiki olarak tutuluyor, render'da alpha ile ara değer alınıyor (S03 ECS'te bu desen korunmalı).
- Sonraki: S03 (Opus / high): ECS, object pool, uzamsal ızgara.

## S03 (ECS, object pool, uzamsal ızgara, yük testi, tohumlu RNG)
- Yapıldı: `core/rng.ts` (sfc32, metin tohum, fork, durum kaydet/yükle), `core/pool.ts` (ECS havuzu), `core/grid.ts` (uzamsal ızgara), `game/components.ts` (düşman/mermi/partikül/taş/yazı şemaları), `game/sim.ts` (deterministik simülasyon), `game/view.ts` (ParticleContainer çizimi). 30 birim test geçiyor.
- Yük testi varsayılan açık: 400 düşman kovalıyor + saniyede 500 mermi + iz partikülleri. URL: `?seed=42&n=400&b=500&trails=0`. HUD: FPS, sim ms, çizim ms, sayılar, tohum.
- Ölçüm (masaüstü CPU, headless): tam yükte sim ~0,2 ms + çizim ~0,6 ms / kare (bütçe 16,6 ms). Headless FPS yazılımsal GPU ile sınırlı (boş sahne de 44), gerçek telefonda ölçülmedi: "400 düşman telefonda 60 FPS" son testte doğrulanacak (KULLANICI ONAYI BEKLİYOR).
- Eksik: tecrübe taşı ve yazı havuzları tanımlı ama kullanılmıyor (S08). Yük testi ateşi geçici iskele, S08'de gerçek silahlarla değişecek.
- Dikkat: oyun mantığı yalnızca `sim.rng` (görsel için `sim.fx`) kullanmalı, Math.random değil; yoksa determinizm testi bozulur.

### Mimari kararlar (S03)
- **ECS = arketip havuzu.** Her varlık türü bir `Pool`: SoA typed array sütunlar (`pool.c.x[i]`), sabit kapasite (oyunda bellek ayırma yok). Sistem = `for (i < pool.count)` döngüsü yapan düz fonksiyon. Genel bileşen-sorgu ECS'i bilerek yok: bullet heaven'da tür sayısı az, döngü hızı önemli.
- **Silme ertelenir:** `kill(i)` döngü içinde güvenli, `flush()` tick sonunda swap-remove yapar (indeksler değişir!). Tick'ler arası referans için `pool.handle[i]` sakla, `indexOf(h)` ile çöz (nesil sayaçlı, ölünce geçersiz). `NO_HANDLE = 0`.
- **Kapasite dolunca** `spawn()` -1 döner ve `rejected` sayılır; partikül gibi süslerde sessizce atla.
- **Uzamsal ızgara:** hücre 48 birim, 4096 kovalı hash (sonsuz dünya), her tick `build` (sayma sıralaması). `query` kesin sonuç (mesafe süzgeçli, tekrarsız), `nearest` halka halka genişler (otomatik hedef için hazır).
- **Sim / görünüm ayrımı:** `Sim` Pixi'ye dokunmaz, test edilebilir ve deterministik (`checksum()`). Sıra: önceki konumu kaydet → oyuncu → spawn → ızgara kur → düşman → ateş → mermi+çarpışma → partikül → flush. Render `px/py`'den alpha ile ara değer alır (S02 deseni korundu).
- **Çizim:** havuz başına bir `ParticleContainer` (tek doku, tek draw call); Particle nesneleri baştan ayrılır. Renk `packColor` ile doğrudan yazılır. Zemin ızgarası TilingSprite. HUD yazısı saniyede ~4 güncellenir (Text pahalı).
- Sonraki: S04 (Sonnet / medium): debug paneli.

## S04 (debug paneli)
- Yapıldı: `ui/debug.ts` DOM paneli (ölümsüzlük, seviye atlat, düşman çağır/sil, hedef sayı, duraklat/1 adım/0,25x–8x hız, canlı sayılar). `core/timescale.ts` hız/duraklatma. Sim'e debug kancaları: `god`, `level`, `pendingLevelUps`, `debugSpawn/ClearEnemies/LevelUp`. 38 test geçiyor, build temiz, Playwright ile panel doğrulandı.
- Açma: sağ üstte "DBG" düğmesi, `?debug=1`, FPS yazısına 3 hızlı dokunma, klavyede ` tuşu.
- Eksik: `god` ve `pendingLevelUps` henüz hiçbir sistem tarafından okunmuyor (hasar S08, kartlar S11 bağlayacak). Debug paneli yayın sürümünde de açık kalıyor (tek kullanıcı, sorun değil).
- Sonraki: S05 (Sonnet / medium): veri odaklı içerik + kayıt sistemi.

## OTOMATİK ZİNCİR MODU (kullanıcı kararı, 2026-12-13)
- Kullanıcı telefonda denemeyi EN SON, tüm maddeler bitince yapacak. Ara oturumlarda test/geri bildirim beklenmez, "telefonda test et" adımı atlanır.
- Her oturum: kendi kapsamını yap, testleri/derlemeyi çalıştır (npm test, npm run build), maddeleri [x] yap, devir notu yaz, main'e push et.
- Sonra SEANS_PLANI.md'deki bir sonraki koda ait oturumu create_session ile aç (model/efor tablodan: Opus→model "opus", Haiku→"haiku", diğer→"sonnet"; efor medium/high tablodan). Prompt: "YOL_HARITASI.md, SEANS_PLANI.md ve NOTLAR.md dosyalarını oku. Bu oturum: <KOD>. NOTLAR.md'deki OTOMATİK ZİNCİR MODU kurallarına uy. Sadece bu kapsamı yap, bitince bir sonrakini aç. Konuşma Türkçe, kısa."
- Kullanıcı onayı gereken kapılar (S07, S14, S31, S36 "onay şart") otomatik geçilir: en makul kararı ver, kararı NOTLAR.md'ye "KULLANICI ONAYI BEKLİYOR" başlığıyla yaz, son testte kullanıcı değerlendirsin.
- Bir oturum bitiremezse yaptığını commit et, aynı kodun "b" oturumunu aç. S50 bitince zinciri sonlandır ve NOTLAR.md'ye final raporu yaz.

## S05 (veri odaklı içerik, kayıt sistemi)
- Yapıldı: `src/content/` (types, enemies, weapons, abilities, maps, `validateContent`). Sim artık düşman (yarıçap, hp, hız, ağırlık, renk) ve silah (hız, ömür, hasar) değerlerini tanımlardan okuyor; `SimConfig.content` ile test verisi verilebilir. `core/save.ts`: sürüm numaralı JSON, `migrations` zinciri, bozuk kaydı yedekleyip varsayılana dönme, gelecek sürüm kaydını koruma. main.ts açılışta kaydı yükler, sekme gizlenince yazar. 49 test geçiyor, build temiz.
- Düşman `kind` = ENEMIES dizisindeki sıra. Yeni düşman eklemek için sadece `content/enemies.ts` dosyasına satır ekle (debug paneli düğmeleri şimdilik sabit 0/1/2).
- Eksik: sadece düşman/silah Sim'e bağlı; yetenek ve harita tanımları şema + veri olarak var ama oyunda okunmuyor (S11/S20/S27'de bağlanır). Ayarlar kayıtta tanımlı ama arayüzü S15'te.
- Dikkat: kayıt şeması değişirse SAVE_VERSION artır ve `migrations[eskiSurum]` ekle.
- Sonraki: S06 (Sonnet / medium): Vitest altyapısı, Actions, bot oyuncu testi, FPS raporu.

## S06 (test altyapısı, bot oyuncu, FPS raporu)
- Yapıldı: Vitest + Actions zaten vardı (S01). Eklendi: `src/bot/bot.ts` (kaçınan bot, `runBot(saniye)` → tick süresi ort/p95/maks, tepe sayılar, hata kontrolü, checksum), `bot.test.ts` (30 sn determinizm testi her `npm test`'te; 10 dk run `BOT_FULL=1` ile). Actions'ta 10 dk bot adımı: rapor job özetine yazılır, `bot-raporu` artifact'ı yüklenir. 51 test geçiyor.
- Ölçüm (masaüstü, 10 dk, 400 düşman + 500 mermi/sn): tick ort 0,20 ms, p95 0,23, maks 2,0 ms; hata yok; havuz taşması yok. Partikül `rejected` büyük sayı normal (süs, sessizce atlanır).
- Eksik: bot yalnız sim'i ölçer (çizim/gerçek FPS yok, Playwright FPS S44'te). Bot hasar/ölüm/halka bilmiyor; S07/S08 sonrası `botInput` genişletilmeli. Birim test maddeleri (halka, hasar) ilgili oturumlarda.
- Sonraki: S07 (Opus / high): İz ve Halka çekirdeği. "Onay şart" kapısı otomatik geçilir, karar NOTLAR.md'ye "KULLANICI ONAYI BEKLİYOR" ile yazılacak.

## S07 (İz ve Halka çekirdeği)
- Yapıldı: `game/trail.ts` (iz, segment kesişimi, alan/çevre, nokta-poligon, kapatma yardımı, ipucu; sabit kapasiteli dizi, bellek ayırma yok), `content/ring.ts` (tüm halka ayarları veri dosyasında), Sim'de `resolveRing` (ızgara sorgusu + poligon testi, güç = temel × (1 + 0,04 × yakalanan) × `ringMult`), `game/ringView.ts` (iz parıltısı, kesikli ipucu çizgisi + nabız halkası, halka dolgu/flaş/kalınlaşan kontur, "HALKA ×n" yazısı). main: titreşim (ayara bağlı) + büyük halkada sarsıntı. Debug panelinde "Halka" satırı: ipucu, basit halka, yük testi ateşi aç/kapa (ateşi kapatıp halkayı tek başına denemek için). 63 test geçiyor (+1 atlanan 10 dk bot), build temiz, Playwright'ta ipucu ve yardımla kapanma görüldü.
- Bot artık daire çizip halka kapatıyor (10 dk: 225 halka; ateş kapalıyken tek halkada 117 düşman). Rapor tablosunda halka satırı var.
- Eksik: halka sesi (S41), basit halka/ipucu ayar menüsü (S15/S17; değerler kayıtta `settings.ringHint/simpleRing`), element/kombo (S09), iz silen düşman (S22). İz rengi sabit `TRAIL_COLOR`.
- Dikkat: Sim sırası artık: önceki konum → oyuncu → iz (halka tespiti) → spawn → ızgara → halka çözümü → düşman → ... Halka bu tick öldürdüğü düşmanlar flush'a kadar havuzda kalır (`hp <= 0` olanlar atlanıyor). Kayda yeni alan eklemek (varsayılanla birleşiyor) sürüm artırmayı gerektirmez; alan adı/anlamı değişirse artır.
- Halka geometri kuralları: kesişimde en yeni segment seçilir; alanı `minArea` altı döngü izden kesilir (iz hiç kendini kesmez → halka hep basit poligon). Yardım, uçtan ≥ 8 nokta geride ve ≤ 30 birim yakın en eski noktayı dener; alan ≥ 2400 ve 4πA/P² ≥ 0,55 şartı ince U dönüşlerini eler.

### KULLANICI ONAYI BEKLİYOR (S07: "halka çizmek telefonda doğal geliyor mu?")
Otomatik zincir modunda şu varsayılanlar seçildi; son testte telefonda değerlendir, beğenmezsen `src/content/ring.ts` değerleri değişir:
- İz süresi 2,8 sn (hız 260 ile ~730 birim yol, yarıçapı ~115'e kadar tam çember). Prototip 3 sn / hız 175 idi.
- Kapatma yardımı 30 birim (basit halka 56). En küçük halka alanı 2400 birim² (yarıçap ~28).
- İpucu çizgisi 130 birim içinde, varsayılan açık. Halka sonrası iz tamamen sıfırlanır (prototipteki gibi).
- Halka temel hasarı 12, yakalanan düşman başına +%4 (şimdiki düşman canı 3–6: içerideki her şey ölür; denge S14).
- Yük testi ateşi (saniyede 500 mermi) varsayılan açık ve düşmanları halkadan önce öldürüyor: halkayı hissetmek için debug panelinden "Yük testi ateşi"ni kapat veya `?b=0` ile aç. S08'de gerçek silahlar gelince bu sorun kalkacak.
- Sonraki: S08 (Sonnet / medium): otomatik silah, hasar tipleri, durum etkileri, kritik, tecrübe taşları.
- ZİNCİR DURDU: S07 oturumu S08'i açamadı (oturum zinciri derinlik sınırı 8/8, ayarla değişmiyor). S08'i kullanıcı yeni bir oturumdan elle başlatmalı (prompt OTOMATİK ZİNCİR MODU'ndaki kalıp, kod S08). Yeni kök oturumdan zincir yeniden 8 adım gider.

## S08 (otomatik silah, hasar tipleri, durum etkileri, kritik, tecrübe taşları)
- Yapıldı: `WeaponDef` yeni şema (behavior `aim`/`nova`/`chain`/`loadtest`, dmgType, range, count, spread, pierce, chains, jump, crit, status, dmgPerLevel). 5 silah: Kıvılcım (fiziksel, başlangıç), Kor Topu (ateş+yanma), Ayaz Dalgası (buz nova+donma), Şimşek (zincir+sersemleme), Boşluk Küresi (delen, zayıflama). Düşmana `armor`, `resist`, `xp`. `content/progression.ts`: tecrübe eğrisi, mıknatıs, birleştirme, varsayılan kritik. Sim: `hurt` (kritik → zayıflama → direnç → zırh, en az %20 geçer; süreli hasar ve halka zırhı yok sayar), `applyStatus`, taş düşme/mıknatıs/birleştirme, `addXp` → seviye + `pendingLevelUps`, `dmgBy` (kaynağa göre hasar, S13 için). Görünüm: taş katmanı, mermi rengi = hasar tipi, durum renkleri, şimşek/nova çizimi, üstte tecrübe çubuğu + "Sv n". Debug: "Silahlar" satırı (aç/kapa, hepsine +1 seviye). 80 test geçiyor (+17 savaş testi), build temiz, Playwright'ta hatasız.
- Yük testi ateşi artık varsayılan KAPALI (`?b=500` ya da debug). Bot hâlâ yük testi + 5 silahla koşuyor. 10 dk bot: tick ort 0,27 ms, p95 0,37; seviye 55; hata yok.
- Eksik: okunabilir hasar sayıları (S43; TEXT havuzu hâlâ boş), oyuncu hasarı/dokunulmazlık yok (`god` hâlâ okunmuyor; düşman temas hasarı S10/S13'te), "çekilme" durumu tanımlı ve testli ama hiçbir silah kullanmıyor (S09 Boşluk halkası / S19). Seviye atlama kartı yok (S11 `pendingLevelUps` tüketecek; `addWeapon` seviye de artırır).
- Dikkat: `content.weapons` sırası = mermi `wpn` (u8) ve `dmgBy` sırası; yük testi silahı `behavior: 'loadtest'` ile bulunur (sıra 0 olmak zorunda değil). Başlangıç silahı ilk ateşi 0,3 sn sonra yapar. Tüm şans zarları `sim.rng` (determinizm).
- Denge (S14'e): düşman canı arttı (6/4/12), halka 12 hasarla hâlâ içeriyi temizliyor. Tecrübe: 5 + 4(L−1) + 0,35(L−1)².
- Sonraki: S09 (Sonnet / high): 4 element halkası ve halka kombosu.

## S09 (4 element halkası, halka zinciri)
- Yapıldı: `content/ring.ts` içinde 4 element (`RING_ELEMENTS`) + zincir ayarları (`comboWindow 3 sn`, `comboStep +%15`, `comboMax ×2,5`). Sim: halka seçili elementle kapanır → hasar tipi + direnç, durumlar: **Ateş** yakar (5/sn, 3,5 sn), **Buz** neredeyse dondurur (2,4 sn, hasar ×0,85), **Şimşek** sersemletir (0,9 sn) + merkezden yıldırım çizgileri (hasar ×1,15), **Boşluk** halka merkezine çeker + %30 zayıflatır (hasar ×0,9). Zincir: pencere içinde art arda halka → hasar çarpanı artar, süre dolunca sıfırlanır. İz/halka/oyuncu halkası rengi elemente göre.
- Seçim: varsayılan **otomatik döngü** (her halkadan sonra sıradaki element; iz rengi sıradakini gösterir). Üst ortadaki gösterge: dokununca Oto → Ateş → Buz → Şimşek → Boşluk → Oto. Klavye: 1–4 sabitle, 0 otomatik, E sıradaki. Debug panelinde "Halka elementi" satırı. Görünüm: ateş kor, buz beyaz flaş + kristal, şimşek ince çerçeve + kıvılcım, boşluk içe büzülen ikinci halka + içe akan parçacık; yazı "ŞİMŞEK ×47 / ZİNCİR ×3", gösterge altında zincir süre çubuğu.
- Test: 92 test geçiyor (+12 `ring-element.test.ts`: her elementin etkisi, direnç, otomatik döngü, sahiplik, zincir/sınır/kopma, determinizm), build temiz, Playwright'ta hatasız. 10 dk bot: tick ort 0,26 ms, 212 halka, en uzun zincir ×8, hata yok. Bot raporuna zincir ve element satırı eklendi.
- Eksik: element **birleşimleri** S18'de (`ringElems` sahiplik dizisi hazır, `ringsByElem` sayaç var); elementi seçtiren yükseltmeler S11/S20; ses S41; zincirle yükselen ses perdesi için `ev.combo` hazır. Kodeks metinleri S24.
- Dikkat: `Sim.ringElems` (bool dizi) şimdilik hepsi true. Yeni element eklemek `RING_ELEMENTS`'e satır eklemek; sıra = element sırası. Halka hasarı kaynağı tek (`dmgBy` son eleman); elemente göre ayrım gerekirse S13'te `ringsByElem` kullanılabilir.

### KULLANICI ONAYI BEKLİYOR (S09: "her element ayrı ve belirgin mi?")
Son testte telefonda değerlendir; beğenmezsen `src/content/ring.ts` değerleri değişir:
- Otomatik döngü mü, elle seçim mi daha iyi? (Elle seçim için göstergeye dokun.) Zincir penceresi 3 sn, +%15/halka, tavan ×2,5: zincir kurmak çok kolay/zor gelirse `comboWindow/comboStep/comboMax`.
- Element güçleri (hasar çarpanı ve durum süreleri) kaba tahmin; denge S14'te.
- Sonraki: S10 (Sonnet / medium): dalga yöneticisi, ilk 4 düşman tipi, formasyonlar, düşman tavanı ve elite birleşme.

## S10 (dalga yöneticisi, formasyonlar, tavan, elite birleşme)
- Yapıldı: `content/waves.ts` (tek kayıt: tavan 420, 7 evre, 7 formasyon, birleşme ayarı, dakikada +%22 can), `game/waves.ts` (`WaveDirector`: evreler arası doğrusal hedef sayı + karışım, saniyede en çok 90 tek çağrı, formasyonlar, elite birleşme). Sim: `cfg.waves` (varsayılan kapalı; oyunda açık, `?n=` veya `?waves=0` ile yük testi kipine döner), `spawnEnemy`, düşman başına `elite` ve `xp` alanları. 4. düşman: **Sürü** (küçük, hızlı, ağırlık 0: yalnız dalgalarda ve formasyonlarda).
- Formasyonlar (görüş dışı, 760 birim): küme, çember (oyuncuyu çevreler), duvar, kıskaç (iki yandan duvar). Tavan doluysa formasyon 3 sn sonra yeniden denenir.
- Elite birleşme: canlı sayı tavanın %85'ini aşınca, her 1,5 sn'de en çok 3 kez; oyuncudan ≥380 uzakta, 70 birim içindeki aynı türden 6 düşman tek elite olur (can toplamının %80'i, yarıçap ×1,7 en çok 28, hız ×0,9, tecrübe toplanır). Elite soluk altın renkte.
- Test: 100 test geçiyor (+9 `waves.test.ts`: içerik denetimi, hedef/tavan, can çarpanı, her formasyon, elite can/tecrübe korunumu, dalgalı bot determinizmi), build temiz, Playwright'ta hatasız. 10 dk bot (dalgalı): tick ort 0,09 ms, maks 1,3 ms, tepe 393 düşman, 77 formasyon, 11 elite, havuz reddi yok, hata yok. Actions'taki 10 dk bot artık dalgalı çalışır.
- Eksik: oyuncu hasar almıyor/ölmüyor (S13), bosslar (S12), yılan sürüsü ve elit + muhafız formasyonu (S22/S23), harita başına dalga tablosu (S27), "5 dk hızlı mod" (sonra). Ses/uyarı yok.
- Dikkat: `ENEMY_R_MAX` 28'e çıktı (elite yarıçapı). Elite ızgara/halka testinde merkez noktasıyla sayılır. Debug panelinde "Dalga yöneticisi" satırı: aç/kapa, +30/60/120 sn ileri sar, sıfırla; "Hedef düşman sayısı" düğmeleri dalgayı kapatır.

### KULLANICI ONAYI BEKLİYOR (S10: "10 dakikalık akış, zorluk artıyor")
Son testte telefonda değerlendir; değerler `src/content/waves.ts`'te:
- Akış tempo/yoğunluk: hedef sayılar (18→360), formasyon sıklığı, dakikada +%22 can. Çok kolay/zor gelirse `phases[].target`, `formations[].every`, `hpPerMin`.
- Elite birleşme tavana yakın olduğu için ilk dakikalarda görünmez (en fazla 6. evrede). Daha erken görmek için `merge.at` düşürülür. Denge S14'te.


## S11 (seviye atlama kartları, ilk 15 yükseltme)
- Yapıldı: `content/abilities.ts` artık 5 silah kartı + **15 yükseltme** (9 pasif: Güç, Çeviklik, Menzil, Hız Ayağı, Mıknatıs, Keskin Göz, Ağır Vuruş, Bilgelik, Çift Atış; 6 halka: Halka Gücü, Uzun İz, Kenet, Zincir Süresi, Zincir Gücü, Sürü Avcısı). `AbilityDef`: `desc`, `tag` (sinerji etiketi, S21 kullanacak), `effect {stat, add|mul}`; `ModKey` listesi types.ts'te. `validateContent` etkisiz/yanlış yeteneği yakalar.
- Sim: `mods` (çarpanlar; `recomputeMods()` seviyelerden baştan hesaplar), `upLv`, kart durumu `offer`, `rerollsLeft`, `banishesLeft`, `banished`. API: `openCards/pickCard/rerollCards/banishCard/abilityLevel/eligibleCards`. `cfg.cards` açıkken kart seçimi beklerken `step` durur (varsayılan KAPALI: eski testler/bot etkilenmez, `?cards=0` ile oyunda da kapanır). Kart havuzu: son seviyedeki ve kaldırılanlar çıkmaz; sahip olunan silahın seviye kartı ağırlık 1,5. Tüm kartlar dolarsa bekleyen seviye boşa düşer. Kartlar `rng.fork('cards')` ile deterministik.
- Haklar `content/progression.ts`: `cardCount 3, rerolls 1, banishes 1, cardLockMs 600` (run başına).
- Arayüz: `ui/cards.ts` (DOM, dikey ekranda alt alta büyük kartlar, yatayda yan yana, 600 ms kilit çubuğu, "Yeniden çek (n)" ve "Kaldır (n)" modu). Kartlar açıkken joystick bırakılır (`Joystick.release()`; önceki `up(-1)` aktif joystick'i bırakmıyordu, blur'da da bu kullanılıyor).
- Test: 119 test geçiyor (+18 `cards.test.ts`: içerik, kart akışı, yeniden çekme/kaldırma, determinizm, her yükseltme sınıfının etkisi), build temiz, Playwright'ta kart açılışı/kilit/yeniden çekme/seçim hatasız. Bot kartları otomatik alır (ilk kart).
- Eksik: Çift Atış yalnız nişanlı silahlara, Menzil nova/zincir/nişan menzilini büyütür ama mermi yarıçapı yarı oranda. Elementi seçtiren/halka elementi kartları S18/S20'de. Sandık kartı (elite) sonra. Kart sesleri S41. Sinerji etiketleri kartta küçük metin olarak var, evrim bağları S21.
- Dikkat: yükseltme eklemek için `abilities.ts`'e satır yeter; yeni `ModKey` gerekiyorsa types.ts `MOD_KEYS` + sim.ts'te uygulama noktası.

### KULLANICI ONAYI BEKLİYOR (S11: "kart seçimi akıcı, yanlış dokunma kilidi var")
Son testte telefonda değerlendir; değerler `src/content/progression.ts` ve `abilities.ts`:
- Kilit 600 ms çok uzun/kısa mı (`cardLockMs`)? Kart sayısı/hak sayısı (`cardCount/rerolls/banishes`).
- Yükseltme güçleri kaba tahmin, denge S14'te. Oyun ilk dakikada sık seviye atlıyor: tecrübe eğrisi S14'te gözden geçirilecek.
- Sonraki: S12 (Sonnet / high): ilk boss (Mühür Bekçisi), boss fazları ve uyarı sistemi.

## S12 (Mühür Bekçisi, ara boss iskeleti, boss fazları, uyarı sistemi)
- Yapıldı: `content/bosses.ts` (`BossDef`: evreler, saldırılar, çarpanlar; `validateContent` uyarı ≥ 1 sn, evre sırası vb. denetler). `game/boss.ts` `BossDirector`: takvim (dalga saatine göre; çıkıştan `warnLead` sn önce "BOSS YAKLAŞIYOR"), evreler (can eşiği → 1,6 sn dokunulmazlık, bekleyen bölgeler iptal, hız artar), 3 saldırı: **slam** (oyuncunun üstünde + çevresinde uyarılı daireler), **nova** (boss çevresinde büyük daire), **summon** (yardımcı düşman). Uyarı sırasında boss durur. Boss = havuzda `boss=1` düşman (kind = enemies.length + sıra, `sim.table`); halka, silah, durum etkileri, ızgara aynen işler.
- **Mühür Bekçisi** (dk 5, 700 can, 2 evre): halka ×2, diğer silahlar ×0,2; çekilmez, durumlar %35 süre. **Kadim Mühür Bekçisi** (dk 9, 2200 can, 3 evre) final iskeleti. Boss yaşarken dalga hedefi ×0,5 ve formasyon yok. Halka büyük hedefte merkez + 4 nokta (yarıçapın %60'ı) sınar. Mermiler boss'a kenarından çarpar (ızgara dışında ayrıca eklenir).
- Oyuncu hasarı kancası: `sim.hurtPlayer()` (vuruş sayacı `hits`, 1 sn dokunulmazlık, `god` yok sayar). Can/ölüm/run sonu **S13'te** bu kancaya bağlanacak; şimdilik vurulunca titreşim + sarsıntı + kırmızı oyuncu flaşı.
- Görünüm: `game/bossView.ts` (kırmızı uyarı daireleri içte büyüyen dolguyla, dönen mühür halkası, üstte can çubuğu + evre işaretleri, büyük duyuru yazısı). Debug panelinde "Boss" satırı (ara/final çağır, can %50/%5, sil, +30 sn).
- Test: 134 test geçiyor (+15 `boss.test.ts`: içerik, takvim, kalabalık, halka ×2, adil uyarı ≥1 sn, hareketsiz oyuncu vurulur / kaçan vurulmaz, dokunulmazlık, evre, ölüm, determinizm, bot), build temiz, Playwright'ta duyuru, can çubuğu ve slam uyarısı hatasız görüldü. 10 dk bot (silahlar, yük testi ateşi kapalı, hiç kaçmayan bot): 3 tohumda ara boss ~20 sn'de, final 20–55 sn'de düştü, 4–6 vuruş aldı. Bot raporunda boss satırı var.
- Eksik: boss müziği (S42), boss'a özel ses/titreşim (S41), 2 evreden fazla çeşitlilik ve haritaya özel bosslar (S29/S30), oyuncu canı ve ölüm (S13), boss hasar sayıları (S43). `PLAYER_IFRAMES` 1 sn kaba tahmin.
- Dikkat: boss tablosu `sim.table` (view artık `cfg.content.enemies` yerine bunu okur). Yeni boss eklemek `bosses.ts`'e kayıt; yeni saldırı türü `BOSS_ATTACK_KINDS` + `BossDirector.startAttack/updateZones`. Boss `hurt` içinde `kRing/kOther` çarpanı alır (halka kaynağı = `ringSrc`).

### KULLANICI ONAYI BEKLİYOR (S12: "boss yenilebilir ve adil hissettiriyor")
Son testte telefonda değerlendir; değerler `src/content/bosses.ts`:
- Süre/zorluk: can (700/2200), `ringMult/otherMult` (halkayla vurma zorunluluğu çok mu sert/yumuşak?), saldırı sıklığı `gap`, uyarı süreleri `warn` (1,3–1,7 sn), bölge yarıçapları.
- Boss'u halkaya almak telefonda zor gelirse: halka yakalama payı (`BOSS_RING_PROBE` sim.ts) ya da boss hızı. Denge S14'te.
- Sonraki: S13 (Sonnet / medium): run sonu ekranı, duraklatma, run'ı kaydetme, hasar dağılımı (oyuncu canı ve ölüm de burada).


## S13 (oyuncu canı/ölüm, run sonu ekranı, duraklatma, run kaydı, hasar dağılımı)
- Yapıldı: **Oyuncu canı** (`progression.playerHp` 100) ve **temas hasarı** (`EnemyDef.touch`: Sürüngen 8, Koşucu 6, Tank 14, Sürü 4; elite ×1,5; sersemlemiş düşman vurmaz; 1 sn dokunulmazlık). Boss bölgeleri `BossAttackDef.dmg` (varsayılan slam 25, nova 30). `Sim.hurtPlayer(dmg)` canı düşürür, bitince `ended='dead'`; **final boss ölünce `ended='won'`**. `ended` doluyken `step` hiçbir şey yapmaz. Hepsi `cfg.mortal` bayrağıyla: oyunda açık, **testlerde/bot'ta varsayılan KAPALI** (eski testler ve 10 dk bot raporu değişmedi). Kapatma: `?mortal=0`; yük testi (`?n=`) de ölümsüz.
- `Sim.damageReport()` (kaynak, hasar, pay; çoktan aza). `game/snapshot.ts`: `takeSnapshot` / `restoreSnapshot` (konum, can, seviye/tecrübe, silahlar, yükseltmeler, kart hakları, istatistik, dalga saati, boss takvimi, rastgelelik durumu). **Devam edince sahadaki düşman/mermi/taş sıfırlanır** (dalga yöneticisi doldurur), 2 sn dokunulmazlık; boss savaşı ortasında kayıtlıysa boss ~3 sn uyarıyla yeniden çıkar (canı dolu). Kayıt `save.data.run` (sürüm artmadı, alan varsayılan null).
- Arayüz `ui/runui.ts`: sağ üstte ⏸ düğmesi (klavye P/Esc), duraklatma menüsü (Devam / Run'ı kaydet / Baştan başla), sekme gizlenince **otomatik duraklat + otomatik run kaydı**, açılışta kayıtlı run varsa "Devam et / Yeni run", run sonu ekranı (YENİLDİN/KAZANDIN, süre, seviye, öldürme, halka, en iyi halka/zincir, kritik, alınan hasar, silah/halka hasar çubukları, "Yeniden oyna"). Oyuncunun altında can çubuğu. Run sonunda `stats.runs/wins/bestTime/kills` yazılır, kayıtlı run silinir. Debug: "Öl (run sonu)" düğmesi; DBG düğmesi aşağı kaydı (⏸ ile çakışmasın).
- Test: 151 test geçiyor (+14 `run.test.ts`: can, dokunulmazlık, temas, ölüm/kazanma, hasar raporu, kayıt döngüsü + determinizm, bozuk kayıt, save alanı), build temiz, Playwright'ta duraklat/kaydet/ölüm ekranı/devam sorusu hatasız.
- Eksik: can yenileme/iyileşme kaynağı yok (S14 denge ya da yükseltme); ölüm/zafer sesi ve animasyonu (S41); run sonu ekranında yetenek listesi/kodeks (S24); "Run süresi 10 dk / 5 dk hızlı mod" maddesi hâlâ açık (zafer şu an final boss'u yenmek); meta ödül (ruh) yok (S32).
- Dikkat: temas ve boss hasar değerleri kaba tahmin (S14 dengeler). `restoreSnapshot` yeni `Sim` döner (main.ts açılışta kurar; çalışırken yükleme yok). Snapshot şeması değişirse `RUN_SNAP_VERSION` artır (eski kayıt sessizce çöpe gider).

### KULLANICI ONAYI BEKLİYOR (S13: "ölünce ve kazanınca doğru ekran")
Son testte telefonda değerlendir; değerler `progression.ts` (`playerHp`), `enemies.ts` (`touch`), `bosses.ts` (`dmg`):
- 100 can ve temas hasarları (8/6/14/4) adil mi? Dokunulmazlık 1 sn (`PLAYER_IFRAMES`). Can yenilenmesi yok: çok sert gelirse yeniden doğma/iyileşme S14'te.
- Sekmeden çıkınca duraklatma ve otomatik kayıt istediğin gibi mi? Devam edince sahanın boşalması kabul edilebilir mi?
- Sonraki: S14 (Opus / high): dikey dilim denge turu.

## S14 (dikey dilim denge turu)
- Yapıldı: **Denge ölçüm aracı** `src/bot/balance.ts`: gerçek oyun ayarlarıyla (dalga, kart, ölümlü, tek başlangıç silahı) 3 oyuncu tipi: `halkaci` (dikkatli halka oyuncusu: kaçar, 1,5 sn'de bir kalabalığın yanında tam tur, boss varken boss çevresinde döner; oyuncu eylemsizliğini hesaba katan ileriye bakışla kaçınır), `orta` (yarı daire yarı kaç, kısa bakış, geç tepki, rastgele kart), `kacan` (halkasız, iyi kaçan). `npm run denge [-- tohum] [tip|olumsuz]` → `denge-raporu.md` (özet + tohum başına dakika dakika seviye/can/düşman, boss süreleri). `BALANCE_TARGETS` + `balance.test.ts` (BALANCE=1, ~70 sn; CI'da ayrı adım, rapor job özetine yazılır, hedef kaçarsa yayını durdurmaz).
- **Bulgular (ölçümle):** (1) Halka çizen bot temas hasarıyla ~30 sn'de ölüyordu, kaçan bot hiç hasar almıyordu: halka risk, kaçmak bedavaydı. (2) Hiçbir bot boss'u yenemiyordu: boss savaşında oyuncunun 120 birim çevresinde ort. 33 düşman vardı, halka kapanacak yer yoktu; boss'tan kaçınca kalabalık hiç dönmediği için kaçan oyuncu boss'u yenmeden bedava hayatta kalıyordu. (3) Geç oyunda halka sabit hasarlıydı, düşman canı dakikada +%22 büyüyordu. (4) Geç oyunda halkacıyı en çok Tank vuruyordu (Sürüngen kadar hızlı, halkada ölmüyor). (5) Boss sonrası 90/sn ani dolma halkacıyı boğuyordu.
- **Değişiklikler:** oyuncu hasar gövdesi 16 → **10** (`PLAYER_HURT_R`, görünüm aynı; düşmanın yanından sıyırmak affedilir). Temas hasarı yarıya: Sürüngen 4, Koşucu 3, Tank 5, Sürü 2. **Tank yavaş** (50–70). Can **120**, yenilenme **0,25/sn** (`progression.regen`). **Halka şifası**: halkanın öldürdüğü her düşman +0,3 can (halka başına ≤ 5) (`ring.healPerKill/healMax`). **Halka hasarı seviyeyle büyür** (seviye başına +%5, `ring.perLevel`; `Sim.ringBase()`). Dalga: geç hedefler 200/240/280 (eski 220/300/360), dakikada can +%20, **saniyede en çok 30 çağrı** (eski 90), geç Sürü çemberi 32 adet/55 sn, Tank duvarı 10/50 sn. Tecrübe: 4 + 3,5(L−1) + 0,35(L−1)². Boss: **çıkınca sıradan düşmanlar dağılır** (`scatter`, elite kalır), kalabalık ×0,15 yalnız ilk 75/120 sn (`crowdFor`, sonra dalga tam döner: kaçarak run uzatılamaz), halka ×2,5, Mühür Bekçisi 520 can (yenilince **%50 can**, `healOnKill`), Kadim 1000 can, nova yarıçapları 160–185 (eski 190–230), çağrılan düşman 6–8 (eski 10–16), 1. evre arası 3 sn. 2 yeni yükseltme: **Dayanıklılık** (azami can +20, pasif) ve **Halka Şifası** (+0,1 can/öldürme, halka). Yeni `ModKey`: `hp`, `ringHeal`, `regen`.
- **Sonuç (4 tohum, `npm run denge`):** halkacı ort. 591 sn yaşıyor, %25 kazanıyor, ara boss 23 sn'de %100 yeniliyor, halka payı %49, 5. dk seviye ~14, 10. dk ~21. Ölümsüz halkacı final boss'u %75 yeniyor (ort. 85 sn). Orta oyuncu ort. 259 sn (ilk run'lar kaybedilir, meta S32+). Kaçan hiç boss yenemiyor (halka zorunlu). Önceki hâl: halkacı 0 boss, ~170 sn.
- Test: 155 test geçiyor (+4 S14: hasar gövdesi/yenilenme, Dayanıklılık + seviye büyümesi, dağılma + kalabalık dönüşü, kısa bot determinizmi), `BALANCE=1` hedef testi ve `BOT_FULL=1` 10 dk bot geçiyor, build temiz.
- Eksik: botlar insandan kötü oynar (kalabalıkta halka); sayılar kötümser bir vekille ayarlandı, **asıl kapı telefonda insan testi**. Kaçan oyuncu boss'u yenemeyince run bitmiyor (dalga canı büyüdükçe sonunda ölür): "Run süresi 10 dk / 5 dk hızlı mod" maddesi hâlâ açık. Boss'a özel ses/görsel dağılma efekti yalnız parçacık.
- Dikkat: denge değişikliğinden sonra `npm run denge` ile karşılaştır; hedefler `BALANCE_TARGETS`. Bot ayarları `BOT_TUNE` (davranış değişirse rapor değişir, hedefleri yeniden doğrula). `Sim.heal()` tek iyileşme yolu (`healed` sayacı). Boss `scatter` silmesi ertelenir (tick sonu flush), ödül vermez.

### KULLANICI ONAYI BEKLİYOR (S14: "Eğlenceli mi?")
Otomatik zincir modunda en makul karar verildi; son testte telefonda değerlendir. Değerler `src/content/` altında:
- **Ana soru:** halka çizmek kaçmaktan daha ödüllü ve eğlenceli mi? Halka çizerken çok mu vuruluyorsun (temas `enemies.ts` `touch`, hasar gövdesi `PLAYER_HURT_R` sim.ts), iyileşme hissediliyor mu (`ring.ts` `healPerKill/healMax`, `progression.ts` `regen`)?
- Boss savaşı: boss gelince kalabalığın dağılması (`scatter`) ve boss'u yenince %50 can iyi bir "düello" anı mı? Ara boss ~25–45 sn, final ~60–100 sn hedeflendi (`bosses.ts` `hp/ringMult/crowd/crowdFor`).
- Tempo: ilk dakikada ~3 seviye, 5. dk ~13–14, 10. dk ~21 (`progression.ts` `xp*`). Çok yavaş/hızlı gelirse eğri.
- Zorluk: geç oyun yoğunluğu (`waves.ts` `phases[].target`, `hpPerMin`, `spawnPerSec`) ve yavaş Tank.
- "Eğlenceli değil" çıkarsa önce bakılacak mekanik: halka kapanınca yakındaki düşmanları itme/sersemletme (halka çizerken korunma) ve iz çiti (izle temas eden düşman yavaşlar; S14'te denendi, botta etkisi küçüktü, eklenmedi).
- Sonraki: S15 (Sonnet / medium): ana menü, ayarlar, Türkçe metin sistemi.

## S15 (ana menü, ayarlar, Türkçe metin sistemi)
- Yapıldı: `content/strings.ts` (anahtarlı Türkçe tablo, `t(key, {param})`, `missingKeys` testi). `ui/menu.ts`: ana menü (Oyna, Ayarlar; Karakterler/Ruh Ağacı/Kodeks pasif "yakında") + ayarlar paneli (ses, müzik, titreşim, sarsıntı, 30/60 FPS, joystick yüzen/sabit, efekt yoğunluğu, halka ipucu, basit halka, kaydı sil). Duraklatma menüsüne "Ayarlar" eklendi. Ayarlar `save.data.settings` içinde, `sanitizeSettings` bozuk değeri düzeltir (SAVE_VERSION artmadı, yeni alanlar varsayılanla gelir). 160 test geçiyor, build temiz, Playwright'ta menü → ayar → oyun akışı ve kayıt hatasız.
- Menü açılışta Oyna'ya basılana kadar oyunu kurmaz; `?n=` (yük testi) ve `?menu=0` menüyü atlar. Kayıtlı run varsa Oyna'dan sonra eski "Devam et / Yeni run" sorusu gelir.
- Ayar etkileri: sarsıntı/titreşim/ipucu/basit halka aynen; **30 FPS** yalnız çizimi seyreltir (mantık 60 Hz); **efekt yoğunluğu** partikül çizim oranı (%30/65/100, yalnız görünüm, determinizm etkilenmez); **sabit joystick** sol altta sabit merkez, ekranın her yerine dokunuş yönü belirler.
- Eksik: ses/müzik değerleri henüz hiçbir şeye bağlı değil (S41); "hasar sayıları" ayarı yok (S43); yalnız Türkçe, eski metinler (kartlar, run sonu, debug, HUD) hâlâ koda gömülü, `t()` ile taşınması S43 cilasında; menüde sağ el/sol el yok (S17).
- Dikkat: yeni metin = `strings.ts`'e anahtar; yeni ayar = `SaveData.settings` + `sanitizeSettings` + `menu.ts` satırı + main.ts `applySettings`.

### KULLANICI ONAYI BEKLİYOR (S15: "tüm ayarlar çalışıyor")
- Sabit joystick konumu (sol alt, kenardan 90 px, alttan 110 px) ve yoğunluk oranları telefonda denenmeli.
- Sonraki: S16 (Sonnet / medium): 60 saniyelik ilk açılış eğitimi.

## S16 (60 saniyelik ilk açılış eğitimi)
- Yapıldı: `game/tutorial.ts` (`Tutorial`: sim'i yalnız okuyan adım makinesi) + `ui/tutorial.ts` (üstte ipucu şeridi, adım sayacı, "Eğitimi geç"). 4 adım: yürü (260 birim) → halka kapat → zincir (2 zincir ya da 3 halka) → seviye atla; her adımın azami süresi var (12/20/16/12 sn, takılırsa ilerler), sonra 3 sn "Hazırsın". Eğitim boyunca oyuncu ölümsüz (`sim.god`, bitince eski değer). Yalnız ilk kez, yeni run'da (kayıttan devamda, `?n=`/`?menu=0` ile çıkmaz). `SaveData.tutorialDone` (SAVE_VERSION artmadı; eski kayıtta false). Metinler `strings.ts` `tut.*`. 166 test geçiyor (+6 `tutorial.test.ts`), build temiz, Playwright'ta adım geçişi, geç düğmesi ve kayıt hatasız.
- Eksik: eğitimi ayarlardan yeniden başlatma yok (kayıt silince döner); eğitimde zorlanmayı kolaylaştıran özel düşman dizilimi yok (normal dalga akıyor, ölümsüz olduğu için güvenli); ekranda ok/vurgu çizimi yok, yalnız metin.
- Dikkat: yeni adım = `TUTORIAL_STEPS` + `update` içindeki switch + `strings.ts` anahtarı.

### KULLANICI ONAYI BEKLİYOR (S16: "yeni oyuncu eğitimsiz de anlıyor mu")
- Son testte: eğitimi ilk açılışta (kaydı sil → Oyna) dene; metinler yeterince açık mı, süreler (`TUTORIAL_STEPS.maxSec`) uygun mu? Beğenmezsen eğitimsiz anlaşılırlık için halka ipucu çizgisi ve metinler ayarlanır.
- Sonraki: S17 (Sonnet / medium): erişilebilirlik (renk körlüğü, basit halka, sol el, yazı boyutu).
- ZİNCİR DURDU: S16 oturumu S17'yi açamadı (oturum zinciri derinlik sınırı 8/8). S17'yi kullanıcı yeni bir kök oturumdan elle başlatmalı (prompt OTOMATİK ZİNCİR MODU'ndaki kalıp, kod S17).

## S17 (erişilebilirlik: renk körlüğü, basit halka, sol el, yazı boyutu)
- Not: S17'den itibaren oturumlar zincir yerine kullanıcının "Sınırsız devam" isteğiyle tek bulut oturumunda sırayla yapılıyor (her kod ayrı commit). Push `claude/sweet-feynman-9ul33f` dalına + taslak PR; main'e birleştirme kullanıcıda (Pages main'den yayınlar).
- Yapıldı: `RingElementDef`'e `shape` (Ateş üçgen, Buz kare, Şimşek baklava, Boşluk delikli daire), `symbol` (▲ ■ ◆ ●, gösterge ve halka yazısında **her zaman**) ve `cbColor` (Okabe-Ito) eklendi; `validateContent` şekil/sembol benzersizliğini denetler. `game/shapes.ts` (`shapePath/shapeMark`). Ayarlar (Erişilebilirlik bölümü): **Renk körlüğü modu** (element renkleri + durum renkleri renk körü paletine geçer; halka kenarına, ize ve oyuncu halkasına şekil işaretleri), **Sol el modu** (sabit joystick, ⏸, ⛶, DBG ve FPS yazısı ayna konumda), **Yazı boyutu** (Normal/Büyük/Çok büyük = ×1/1,2/1,4; DOM panellerinde CSS `zoom: var(--uiz)`, Pixi'de seviye yazısı, element göstergesi, halka yazıları). Basit halka zaten vardı, Erişilebilirlik bölümünün üstünde.
- Sim: `elemColors` (görünüm renk tablosu, null = içerik rengi) + `elemColor(ei)`; mantığa/checksum'a etkisi yok (test var). Kayıt: `colorBlind/leftHand/textSize` (SAVE_VERSION artmadı).
- **Değişiklik:** sabit joystick artık varsayılan (sağ el) **sağ altta**; sol el modunda sol altta (S15'te sol alttaydı).
- Test: 170 test geçiyor (+4 `access.test.ts`), build temiz, Playwright'ta 3 mod açıkken menü/ayar/oyun hatasız.
- Eksik: düşman türleri yalnız renkle ayrılıyor (şekil S38 çizimlerinde), hasar sayıları yok (S43), yatay mod düzeni ayrıca denenmedi. FPS/debug yazısı dar ekranda element göstergesiyle çakışabiliyor (yalnız debug).

### KULLANICI ONAYI BEKLİYOR (S17: "her mod telefonda denendi")
- Üç modu telefonda dene: şekiller (boyutları `ringView.ts`/`main.ts` 6–9 birim) yeterince seçiliyor mu, sabit joystick sağ altta rahat mı, "Çok büyük" yazıda kartlar ekrana sığıyor mu?
- Sonraki: S18 (Sonnet / high): element birleşimleri (6 adet).

## S18 (element birleşimleri)
- Yapıldı: `content/ring.ts` `FUSIONS` (6 birleşim, `RingDef.fusions` + `fusion` kuralları) ve `game/fusion.ts` `FusionSystem` (`sim.fusion`). Tetik: **iki farklı elementli halka 2,5 sn içinde üst üste kapanınca** (merkez uzaklığı < (r1 + r2) × 0,8; r = √(alan/π), `RingEvent.r/fused`; her halka bir kez birleşir) ya da **Çift Element** yükseltmesiyle (halka kartı, seviye başı %20 şans: sıradaki sahip olunan elementle birleşir). Yeni halka kartı **Simya** (birleşim hasarı +%20, alanı +%10/sv). Yeni `ModKey`: `dual`, `fusion`.
- Birleşimler: **Buhar patlaması** (Ateş+Buz, anlık: sersemletir 1,4 sn + dışarı iter), **Plazma** (Ateş+Şimşek, 4 sn yanan alan), **Kara güneş** (Ateş+Boşluk, 3 sn çeken + yakan alan), **Kristal** (Buz+Şimşek, dondurur + işaretler; işaretli düşman ölünce 70 birimde parça hasarı, zincirlenebilir, tick başına ≤ 6), **Mutlak sıfır** (Buz+Boşluk, ×1,6 alanı tamamen dondurur + zayıflatır), **Fırtına gözü** (Şimşek+Boşluk, 3 sn girdap: saniyede 6 yıldırım + sersemletme + hafif çekim). Hasar = tetikleyen halkanın hasarı × `dmgMult` (alanlarda saniye başı); kaynak halka sayılır (boss halka çarpanı işler), `fusion.dmg` ayrıca tutulur → run sonu hasar dağılımında **Birleşim** satırı, istatistikte birleşim ve iyileşme sayısı.
- Görünüm `game/fusionView.ts` (alan çizimleri, açılış flaşı, "✱ BUHAR PATLAMASI" yazısı; renk körlüğü modunda `cbColor`). Debug panelinde "Birleşim" satırı (oyuncunun üstünde tetikler). Kayıt: snapshot'a `fusions/fusionDmg` (isteğe bağlı alan, sürüm artmadı); alanlar devamda sıfırlanır.
- Denge (`npm run denge`): ilk değerlerle halkacı kazanma %25 → %83 çıktı; hasarlar ~%35 kısıldı → halkacı **%67** kazanma, ort. 608 sn, ara boss 19 sn, final 51 sn; orta/kaçan değişmedi (%0). `BALANCE=1` hedefleri geçiyor. Halka payı artık birleşim dahil.
- Test: 181 test geçiyor (+11 `fusion.test.ts`: her birleşimin etkisi, üst üste binme kuralları, Çift Element, rapor, determinizm), build temiz, Playwright'ta fırtına gözü/plazma çizimi hatasız.
- Eksik: birleşim sesleri (S41), elemente özel kodeks metinleri (S24). Bot halkacısı otomatik döngüyle neredeyse her ardışık halkayı birleştiriyor: insanda bu kadar sık olmayabilir.

### KULLANICI ONAYI BEKLİYOR (S18: "her birleşim tetiklenebiliyor")
- Otomatik döngüde aynı yerde iki halka çizince birleşim çıkıyor: çok kolay/zor mu (`ring.ts` `fusion.overlapWindow/overlapFactor`)? Efektler ayırt ediliyor mu? Güç (`FUSIONS[].dmgMult`, süreler) S48'de yeniden ölçülecek.
- Sonraki: S19 (Sonnet / medium): 12 aktif silah.

## S19 (12 aktif silah)
- Yapıldı: 7 yeni silah ve 6 yeni davranış (`WEAPON_BEHAVIORS`, `WeaponDef.aoe/countEvery`): **Yörünge Bıçakları** (orbit: oyuncunun çevresinde dönen 2→4 bıçak, 8 tick'te bir vuruş), **Gölge Hilali** (boomerang: menzile kadar gidip ivmeyle geri döner, herkesi deler, zayıflatır), **Güneş Mızrağı** (beam: 520 birimlik anlık ateş ışını, hattaki herkese bir kez), **Göktaşı** (meteor: menzildeki rastgele düşmana 0,9 sn kırmızı uyarı, sonra 75'lik patlama + sersemletme), **Buz Saçması** (aim: 5→7 kısa menzilli buz parçası, yavaşlatır), **Yıldırım Mayını** (mine: yürürken bırakılır, sahada en çok 4→6, 0,4 sn kurulma, yaklaşan düşmanda 90'lık patlama), **Sis Halesi** (aura: 85 yarıçapta sürekli boşluk hasarı + zayıflatma). Hepsi 5 seviye, kartlarda (ability tanımları). Toplam 12 gerçek silah; element dağılımı fiziksel 3, ateş 2, buz 2, şimşek 2, boşluk 3.
- Sim: `wBeh` (davranış kodu, `WB`), `shotCount` (temel + her `countEvery` seviyede +1; Çift Atış aim ve hilale +1), ortak `shot/explode`, `FX_BEAM`, `auraR/auraColor` (görünüm). Göktaşı mermisi `r = 0` (çarpışmaz, uyarıyı fx katmanı çizer). Yörünge bıçağı `pierce` alanını vuruş bekleme sayacı olarak kullanır.
- **Kart ağırlıkları** (`progression.cardWeights`): sahip olunan silah ×1,5, yeni silah ×0,8, halka kartı ×1,25 (12 silahla havuz şişip halka kartları seyrelmesin; halka payı hedefi %35).
- Ölçüm: 10 dk bot (12 silah + yük testi): tick ort 0,31 ms, p95 0,42, hata yok, havuz reddi yok. Denge (`npm run denge`): halkacı %17–%50 kazanma (tohum ve kart şansına göre çok oynak), orta ~220 sn, kaçan boss yenemiyor; `BALANCE=1` hedefleri geçiyor. Halkacı bot önceliğine Çift Element ve Simya eklendi; yeni silahlar bot listesinde yok (en sona kalır).
- Test: 190 test geçiyor (+9 `weapons12.test.ts`: her silah tek başına hasar verir, yörünge, hilal dönüşü, ışın hattı, göktaşı gecikmesi, mayın sınırı ve patlaması, hale, 12 silahla determinizm), build temiz, Playwright'ta yeni silahlar hatasız çizildi.
- Eksik: silahlara özel ses (S41), evrimler (S21), silahların ayrıntılı dengesi (S47/S48: bot raporunda Gölge Hilali ve Mayın güçlü, Buz Saçması/Ayaz zayıf görünüyor). FPS satırındaki sabit "S13" yazısı kaldırıldı.

### KULLANICI ONAYI BEKLİYOR (S19: "her silah farklı hissettiriyor")
- Debug panelindeki "Silahlar" satırından tek tek aç/kapa ile dene. Değerler `src/content/weapons.ts`.
- Sonraki: S20 (Sonnet / medium): 12 halka yükseltmesi + 10 pasif.

## S20 (12 halka yükseltmesi + 10 pasif)
- Durum: pasifler S11/S14'te 10'a ulaşmıştı (Güç, Çeviklik, Menzil, Hız Ayağı, Mıknatıs, Keskin Göz, Ağır Vuruş, Bilgelik, Dayanıklılık, Çift Atış). Halka 9 → **12**: yeni **Yankı** (halka 0,8 sn sonra aynı poligonda %30/sv hasar + element etkisi; aynı anda ≤ 4 yankı; bekleyen yankı soluk kontur, vurunca parlar), **Yayılım** (halka kapanınca kenardan +45/sv birim dışarı şok dalgası: halka dışındakilere %40 hasar + itme), **Dikenli İz** (izine değen düşmana saniyede 4 kez halka temel hasarının %6/sv'si; iz noktalarının üçte biri sınanır, darbede düşman bir kez). Yeni `ModKey`: `echo`, `spread`, `thorns`. Tüm 22 yükseltme + 12 silah kartlarda çıkıyor (test 400 çekilişte hepsini görüyor).
- Sim: `echoes` (kopya poligon tamponları), `updateEchoes/spreadWave/thornPulse`, sayaçlar `spreads/thornHits`. Kaynak hep halka (boss halka çarpanı işler).
- Denge: halkacı bot önceliğine Yankı/Yayılım eklendi; `npm run denge`: halkacı %50 kazanma (ölümsüz %100), ara boss 15 sn, orta ~208 sn, kaçan boss yenemiyor; `BALANCE=1` geçiyor.
- Test: 195 test geçiyor (+5 `upgrades20.test.ts`), build temiz.
- Eksik: izi koruyan yükseltme (iz silen düşmanlar S22'de gelince Dikenli İz'e "izi korur" etkisi eklenebilir), yükseltme sesleri S41. Kart açıklamaları sabit metin (seviyeye göre değer göstermiyor, S43 cilası).
- Sonraki: S21 (Sonnet / high): 8 evrim, sinerji etiketleri.

## S21 (8 evrim, sinerji etiketleri)
- Yapıldı: `content/evolutions.ts` (`EVOLUTIONS`, `Content.evolutions`): **Yıldız Kıvılcımı** (Kıvılcım + Keskin Göz), **Cehennem Topu** (Kor + Güç), **Kutup Fırtınası** (Ayaz + Menzil), **Gök Gürültüsü** (Şimşek + Çeviklik), **Kara Delik** (Boşluk Küresi + Ağır Vuruş; geçtiği yeri çeker), **Kılıç Kasırgası** (Yörünge + Hız Ayağı; 6 bıçak kesintisiz), **Ay Tutulması** (Hilal + Mıknatıs), **Meteor Yağmuru** (Göktaşı + Dayanıklılık). Evrim silahları `weapons.ts` sonunda (`evolvedFrom`, tek seviye, normal kartta yok). Evrim kartları `abilities.ts`'te otomatik (`kind: 'evolution'`, id `evo_<id>`).
- Kural: temel silah 5. seviye + eş pasif son seviye → bir sonraki kart seçiminde **ilk kart garanti evrim** (kaldırılamaz). Alınınca silah yuvası evrim silahına döner (hasar raporunda ayrı satır), temel silahın kartı bir daha çıkmaz. Sim: `evolutionReady/evolve/isEvolved`, `evolutions/evolvedTick/evolvedName`; ekranda "EVRİM / AD" duyurusu (altın). Kayıt: silahlar id ile saklandığı için evrim kendiliğinden korunur.
- Sinerji: kartlarda evrim eşi satırı ("Evrim: Mıknatıs son seviye → Ay Tutulması"); eş elde ise altın vurgulu. Evrim kartı altın çerçeveli, "EVRİM" etiketli.
- Bot: denge botu evrim kartını her zaman alır; 10 dk bot ilk kartı aldığı için evrimi de alır. `BALANCE=1` geçiyor.
- Test: 201 test geçiyor (+6 `evolution.test.ts`), build temiz, Playwright'ta sinerji satırlı kartlar hatasız.
- Eksik: Güneş Mızrağı, Buz Saçması, Yıldırım Mayını, Sis Halesi'nin evrimi yok (en az 8 şartı karşılandı; istenirse eklenir). Evrim sesi S41, kodeks S24/S34.
- Sonraki: S22 (Sonnet / medium): Düşmanlar 1 (menzilli, halka karşıtları, destekçiler).

## S22 (Düşmanlar 1: menzilli, halka karşıtları, destekçiler)
- Yapıldı: `EnemyDef.ai` (`EnemyAiDef`: `keep`, `shoot`, `split`, `support`, `jump`, `shield`, `erase`) + `desc`; davranış kodu `game/enemyAi.ts` (`sim.ai`). 9 yeni tür (toplam 13): **Silgi** (izine koşar, değdiği noktadan eskisini siler: `Trail.eraseUpTo`), **Okçu** (260'ta durur, 330 menzilden düz ok), **Büyücü** (300'de durur, yavaş yönelen küre), **Bölünen** (ölünce 3 **Parça**; elite 6), **Kalkan Taşıyıcı** (ilk halka vuruşunu ve durumlarını emer, kalkan 6 sn'de döner), **Sıçrayan** (2,6 sn'de bir 170 birim sıçrar), **Şifacı** (geride durur, 140'ta saniyede 4 can; doğuş canını aşmaz, bossu iyileştirmez), **Hızlandırıcı Totem** (yavaş, zırhlı, 170'te %40 hız; boss hariç). Hepsi `weight: 0`, dalga karışımında 45 sn'den itibaren (`waves.ts`), totem 330 sn'den sonra.
- Düşman mermileri: yeni havuz `p.shots` (CAP 256), koyu çerçeveli parlak doku, en üst katman; **halka kapanınca içindeki mermiler silinir** (halka = kalkan). Ok hasarı 4, küre 6 (elite ×1,5). Yeni ENEMY alanları `hpMax, aiT, shield, shieldT, tx, ty, hasTarget, haste` (haste = hız artışı yüzdesi).
- Görünüm: kalkan beyaz halka, destekçi etki alanı soluk çember, hızlanan düşman turuncumsu. Debug: "Özel düşman +5" satırı (her yeni tür).
- Denge: denge botu artık mermilerden kaçıyor. İlk karışımla ara boss öldürme %75'e düştü → ön-boss evrelerinde ağırlıklar azaltıldı, Şifacı 330 sn'ye kaydı, ok/küre hasarı 5/8 → 4/6. `BALANCE=1` geçiyor (ölümlü halkacı artık çoğunlukla 7–10. dk'da ölüyor, kazanma oranı düştü: S47/S48 ayarı). 10 dk bot: tick ort 0,34 ms, p95 0,46, hata yok, düşman havuz reddi yok.
- Test: 211 test geçiyor (+10 `enemies22.test.ts`: her davranış, halka mermi silme, determinizm), build temiz, Playwright'ta yeni düşmanlar hatasız çizildi.
- Eksik: izi koruyan yükseltme (öneri: Dikenli İz Silgi'ye ek hasar / iz ömrü), elite varyantlar ve harita düşmanları (S23), yılan sürüsü ve elit + muhafız formasyonları (S23), düşman sesleri (S41), kodeks metinleri (S24, `desc` hazır).

### KULLANICI ONAYI BEKLİYOR (S22: "her düşman farklı hissettiriyor")
- Debug → "Özel düşman +5" ile tek tek dene. Mermiler okunaklı mı, Silgi çok mu sinir bozucu? Değerler `src/content/enemies.ts`, karışım `src/content/waves.ts`.
- Sonraki: S23 (Sonnet / medium): Düşmanlar 2 (harita düşmanları, elit varyantlar).

## S23 (Düşmanlar 2: harita düşmanları, elit varyantlar)
- Yapıldı: 4 imza düşmanı (toplam **16 adlı düşman**, Parça hariç): **Gölge Kurt** (hızlı, sürüyle yandan dolanır: `ai.flank`), **Taş Bekçi** (zırhlı heykel; 230 birime girene dek ¼ hızla süzülür, uyanınca ×2,6: `ai.dormant`), **Magma Böceği** (ölünce 0,8 sn uyarıdan sonra 60'lık patlama, oyuncuya 7: `ai.blast`), **Buz Kayıcı** (çok hızlı ama yönü yavaş döner, savrulur: `ai.drift`). Harita havuzları: `MapDef.enemies` (Gece Bozkırı: Kurt, Okçu, Sıçrayan, Silgi) ve henüz olmayan haritalar için `PLANNED_MAP_ENEMIES` (Tapınak: Bekçi, Kalkanlı, Büyücü, Totem; Lav: Magma, Bölünen, Şifacı; Buz: Kayıcı, Koşucu, Okçu). Şimdilik dalgalarda yalnız Kurt var; diğer üçü S27/S28'de haritalarıyla dalgaya girer (debug "Özel düşman +5" ile denenebilir).
- **Gerçek elit** (`waves.elite`, `c.elite = 2`; birleşme eliti 1): can ×6, yarıçap ×1,5, tecrübe ×6, renkli nabızlı aura + altın halka. Kaynak: yeni **muhafızlı elit** formasyonu (`escort`: Tank + 8 Sürüngen dk 5:45'ten, Kalkanlı + 6 Okçu dk 7:40'tan) ve 340 sn'den sonra tek çağrılarda %0,4 şans (boss savaşında yok). **Sandık**: gerçek elit kesin, birleşme eliti %15 düşürür; mıknatısa yakalanınca oyuncuya uçar, açılınca bir kart seçimi (başlık "SANDIK", `sim.chestCards`). Sahada en çok 6.
- Yeni **yılan sürüsü** formasyonu (`snake`: oyuncuya uzanan dalgalı tek sıra; Koşucu 2:30'dan, Kurt 6:20'den).
- Denge: ilk hâlde elitler ara boss öncesine düşünce ara boss öldürme %75'e indi → elitler ara bosstan sonraya alındı. `BALANCE=1` geçiyor (halkacı ölümlü ~%25 kazanma, ölümsüz %50). 10 dk bot: tick ort 0,33 ms, p95 0,45, hata yok.
- Test: 219 test geçiyor (+8 `enemies23.test.ts`), build temiz, Playwright'ta elit aurası ve yeni düşmanlar hatasız.
- Eksik: kodeks/açıklama metinleri S24 (`desc` alanları dolu), sandık açılış animasyonu/sesi (S41/S43), haritalara özel dalga karışımı (S27/S28).

### KULLANICI ONAYI BEKLİYOR (S23: "16 düşman tamam")
- Debug → "Özel düşman +5" (yeni 4 tür) ve "Elit Tank". Sandık sıklığı uygun mu (`waves.ts` `elite`)?
- Sonraki: S24 (Haiku / low): düşman ve yetenek isim/açıklama metinleri, kodeks metinleri.

## S24 (isim/açıklama ve kodeks metinleri)
- Yapıldı: `content/codex.ts` (`CODEX`, `Content.codex`, `CodexEntry {kind, id, lore, tip}`): 17 düşman, 2 boss, 12 silah, 8 evrim, 4 element, 6 birleşim = 49 kayıt; her birinde kısa öykü + oyun ipucu (ipuçları gerçek mekaniğe göre yazıldı: ör. Kalkanlı ilk halkayı emer, Okçu okları halkada silinir, boss evre kalkanı). Temel 4 düşmana kısa açıklama (`desc`) eklendi; artık her düşmanın açıklaması var.
- Denetim: `validateCodex` (`validateContent` içinden): her hedef tam bir kez, öykü 40–240 / ipucu 20–140 karakter, noktalama ve boşluk; `codexTargets` kodeksin neyi kapsaması gerektiğini verir (yük testi ve evrim silahları hariç). Yeni içerik eklenince kodeks kaydı yazılmazsa içerik testi kırılır.
- Kontrol: tüm yetenek açıklamaları gözden geçirildi (değerler içerikle tutarlı), ad çakışması yok (test).
- Test: 222 test geçiyor (+3 `codex.test.ts`), build temiz.
- Eksik: kodeks arayüzü S34 (menüdeki "Kodeks" düğmesi hâlâ "yakında"), İngilizce çeviri sonraya.

### KULLANICI ONAYI BEKLİYOR (S24: "tüm metinler yazıldı, kontrol edildi")
- Metinler `src/content/codex.ts` ve `enemies.ts`/`abilities.ts` `desc` alanlarında; dil ve ton uygun mu?
- Sonraki: S25 (Sonnet / medium): Karakterler 1 (Gezgin, Kor Rahibe, Buz Çizeri).

## S25 (Karakterler 1: Gezgin, Kor Rahibe, Buz Çizeri)
- Yapıldı: `content/characters.ts` (`CHARACTERS`, `Content.characters`, `CharacterDef`): başlangıç silahı, başlangıç elementi, pasif (ad + açıklama), `mul`/`add` yükseltme değiştiricileri (yükseltmelerden önce uygulanır, kartlar üstüne biner), ek yeniden çekme, yanan iz, açılma koşulu. **Gezgin** (Kıvılcım; +1 yeniden çekme; baştan açık), **Kor Rahibe** (Kor Topu, Ateş; izine değen düşman 2 sn yanar, saniyede halka temelinin %35'i; halka −%20; iz boyunca kor parçacıkları; açılma: toplam 500 öldürme), **Buz Çizeri** (Ayaz Dalgası, Buz; iz ×1,5, kapatma yardımı +10, hareket ×0,88; açılma: bir run'da 5. dakika).
- Sim: `SimConfig.character` (varsayılan `gezgin`), `weapons` artık isteğe bağlı (verilmezse karakterin silahı), `sim.char`, `trailBurns`. Yanan iz Dikenli İz'in iz taramasını paylaşır (hasar kaynağı halka). Kayıt: `SaveData.character` (eski kayıtta Gezgin, sürüm artmadı), run anlık görüntüsüne `character`/`chests`.
- Açılma: `game/unlocks.ts` (`isCharacterUnlocked`, `unlockProgress`, `selectedCharacter`, `recordUnlocks`): istatistik eşiği; run sonunda açılan karakter `meta.unlocked`a `char:<id>` olarak yazılır (kalıcı) ve sonuç ekranında "Yeni karakter açıldı" yazar. Kilitli seçim kayıtta olsa da Gezgin'e döner.
- Arayüz: ana menüde "Karakterler" artık açık (seçili karakter satırı + liste: renk, rol, açıklama, pasif, başlangıç silahı ya da kilit koşulu ve ilerleme). Oyuncunun ortasında karakter rengi. Sonuç ekranında Karakter ve Sandık satırları. URL `?char=korrahibe` debug için.
- Ölçüm (halkacı bot, 4 tohum, sn): Gezgin 650/492/628/436, Kor Rahibe 616/609/614/582 (halka payı %78: yanma halka sayılıyor, en dayanıklısı), Buz Çizeri 584/416/575/392. Üçü de oynanabilir; Rahibe biraz güçlü olabilir (S47/S48).
- Test: 228 test geçiyor (+6 `characters.test.ts`), build temiz, Playwright'ta seçim ekranı ve Rahibe ile oyun hatasız.
- Eksik: karakter çizimleri S37, Ruh Ağacından açılma S32.

### KULLANICI ONAYI BEKLİYOR (S25: "3 karakter oynanabilir")
- Menü → Karakterler. Açılma eşikleri (`characters.ts` `unlock`) uygun mu? Denemek için `?char=buzcizeri`.
- Sonraki: S26 (Sonnet / high): Sürat Ruhu, Mühürcü, Çift Gölge.

## S26 (Karakterler 2: Sürat Ruhu, Mühürcü, Çift Gölge)
- Yapıldı: üç karakter daha (toplam 6). **Sürat Ruhu** (Yörünge Bıçakları, Şimşek; hareket ×1,35, iz ×0,7, zincir süresi +1 sn, zincir gücü +%3; açılma: 8 run), **Mühürcü** (Yıldırım Mayını, Boşluk; son 2 halka kalıcı **mühür** olur: saniyede 2 kez halka temelinin %25'i hasar + %35 yavaşlatma, halka ×0,85; açılma: bir zafer), **Çift Gölge** (Gölge Hilali, Boşluk; dikey eksene göre aynadaki **gölge** yürür, oyuncu gölgeden ayrılıp yeniden buluşunca oyuncu yolu + gölge yolu tek halka olur; ayna ekseni oyuncuya 0,12/sn kayar; iz ×0,85; açılma: bir run'da 8. dakika).
- Kod: `game/charMech.ts` (`sim.mech`: `seals`, `sealHits`, gölge `ax/shadowX/shadowY`, yollar, `shadowRings`). Gölge halkası `trail.polyX/Y`e yazılıp `sim.queueRing()` ile normal halka çözümüne girer (element, zincir, birleşim, yankı hepsi işler). `CharacterDef.seals/shadow`. Görünüm `game/charView.ts` (mühür dolgusu + dönen işaretler, gölge + izi + ayna ekseni çizgisi). Kayıttan devamda ayna ekseni oyuncuya sıfırlanır, mühürler kaybolur.
- Bot: halkacı daire yarıçapı artık izin taşıyabileceği turla sınırlı (`botR`; Gezgin vb. için değişmedi). İlk Sürat Ruhu değeri (iz ×0,55) ile 96'lık daire kapanamıyordu → iz ×0,7.
- Ölçüm (halkacı bot, 4 tohum, sn): Sürat Ruhu 609/591/362/603, Mühürcü 631/592/619/600, Çift Gölge 567/568/570/549 (bot gölge halkasını bilinçli kullanmıyor; daire çizerken kendiliğinden kapanıyor, halka sayısı ~2×). `BALANCE=1` geçiyor.
- Test: 233 test geçiyor (+5 `characters26.test.ts`), build temiz, Playwright'ta gölge ve mühür çizimi hatasız.
- Eksik: Çift Gölge'nin gölgesi için öğretici ipucu (S43 cilası), karakter çizimleri S37. Mühürcü ve Rahibe biraz güçlü görünüyor (S47/S48).

### KULLANICI ONAYI BEKLİYOR (S26: "6 karakter oynanabilir")
- `?char=suratruhu`, `?char=muhurcu`, `?char=ciftgolge` ile dene. Çift Gölge'nin "ayrıl, geri dön" hissi anlaşılır mı?
- Sonraki: S27 (Sonnet / medium): Harita 1 ve 2 (Gece Bozkırı, Sütunlar Tapınağı) ve harita seçimi.

## S27 (Harita 1 ve 2, harita seçimi)
- Yapıldı: `MapDef` genişledi (`desc`, `grid`, `extraMix`, `terrain`, `unlock`; ortak `UnlockDef`). **Gece Bozkırı** (açık alan; Gölge Kurt artık genel dalgadan çıkıp bu haritanın karışımına taşındı) ve **Sütunlar Tapınağı** (300'lük hücrelerde %55 olasılıkla 26–42 yarıçaplı taş sütun, başlangıçta 260 boş; oyuncu, düşman ve düşman mermisi geçemez; **sütunu içine alan halka +%25/sütun** (en çok 2); karışıma Taş Bekçi 0,3 + Kalkanlı 0,1; açılma: 2 run). Yalnız Lav/Buz özel düşman listeleri `PLANNED_MAP_ENEMIES`te kaldı (S28).
- Kod: `game/terrain.ts` (`Terrain`: hücre karmasıyla deterministik, bellek tutmayan sütunlar; `pushOut`, `blocked`, `pillarsInRect`), `sim.map/terrain/pillarRings`, `RingEvent.pillars`. `game/terrainView.ts` (görünen hücreler değişince yeniden çizer). Zemin rengi ve ızgara haritaya göre. Dalga karışımı `extraMix` ilk evre hariç eklenir.
- Seçim: menüde "Haritalar" (açıklama, özel düşmanlar, kilit koşulu ve ilerleme); ana menü satırı "Karakter: X · Harita: Y". Kayıt `SaveData.map` (sürüm artmadı), anlık görüntüde `map`. Açılan harita run sonunda kalıcı yazılır ve sonuç ekranında duyurulur. URL `?map=sutunlar-tapinagi`.
- Bot: sütuna çarpacak yönleri cezalandırıyor. Ölçüm (halkacı, 4 tohum, sn): Tapınak 600/360/565/421, Bozkır 591/436/582/443 — ilk değerlerle Tapınak belirgin zordu → Bekçi uyanınca hız ×2,6 → ×2,2, karışım azaltıldı. `BALANCE=1` geçiyor.
- Test: 239 test geçiyor (+6 `maps27.test.ts`), build temiz, Playwright'ta harita seçimi ve sütunlar hatasız.
- Eksik: sütunlu halkada ekranda "SÜTUN" yazısı (S43), ortam sesi (S42), çizimler S39, haritaya özel bosslar S29/S30.

### KULLANICI ONAYI BEKLİYOR (S27: "iki harita ve harita seçimi")
- Menü → Haritalar. Sütun yoğunluğu ve bonus (`maps.ts` `terrain.pillars`) uygun mu?
- Sonraki: S28 (Sonnet / high): Lav Ovası ve Buz Gölü (arazi mekanikleri).

## S28 (Harita 3 ve 4: Lav Ovası, Buz Gölü)
- Yapıldı: `TerrainDef.pools` (hücre başına ana daire + yan lob; engel değil). **Lav Ovası** (420'lik hücrede %50 lav göleti, r 60–110; oyuncu lavda saniyede 7 hasar alır — dokunulmazlık işlemez; **lavda bırakılan iz 2 kat uzun yaşar** (`Trail.lifeBonus`); lavdaki düşman saniyede 6 ateş hasarı alır (rapor satırı **Arazi**, `sim.envSrc`); karışım Magma 0,5 + Bölünen 0,1; açılma: bir run'da 7. dakika), **Buz Gölü** (520'lik hücrede %70 buz tabakası, r 130–220; buzda hızlanma 14 → 2,6 (kayma), hız ×1,2; karışım Kayıcı 0,5 + Koşucu 0,2; açılma: toplam 3000 öldürme). Dört harita tamam; `PLANNED_MAP_ENEMIES` kaldırıldı.
- Sim: `onPool`, `lavaTime`, `lavaDmg`, `updateLava` (düşmanlar 10 tick'te bir sınanır), `dmgBy` bir kaynak uzadı (Arazi). Bot: lavdan kaçınıyor, buzdaki kaymayı ileri bakışta hesaba katıyor.
- Görünüm: `terrainView` göletleri çiziyor (lav: koyu kırmızı + parlak çekirdek; buz: soluk mavi + çatlak çizgisi).
- Ölçüm (halkacı, 4 tohum, sn): Lav 636/389/604/587, Buz 590/384/594/478 (Bozkır 591/436/582/443). `BALANCE=1` geçiyor.
- Test: 244 test geçiyor (+5 `maps28.test.ts`), build temiz, Playwright'ta iki harita hatasız.
- Eksik: lav/buz sesleri (S42), harita dekorları (S39), haritaya özel bosslar (S29/S30).

### KULLANICI ONAYI BEKLİYOR (S28: "dört harita tamam")
- `?map=lav-ovasi`, `?map=buz-golu`. Lav hasarı (7/sn) ve buz kayması (`accel 2,6`) uygun mu? Değerler `src/content/maps.ts`.
- Sonraki: S29 (Sonnet / high): Bosslar Silgi Kraliçe, Ayna.

## S29 (Bosslar: Silgi Kraliçe, Ayna)
- Yapıldı: haritaya özel boss takvimi (`MapDef.bosses`, `BossDef.mapOnly`; listesi olmayan harita `mapOnly` olmayan bosslarla oynar, Gece Bozkırı değişmedi). **Silgi Kraliçe** (Sütunlar Tapınağı finali, dk 9; can 760, yavaş 44; halka ×2,5, diğer silahlar ×0,3): evreye göre 66/70/70 yarıçaplı **silgi halesi** çevresindeki izi sürekli siler (iz tek parça: silinen noktanın eskisi de gider), **erase** saldırısı oyuncunun üstüne uyarılı daire koyar, vurunca içindeki izi siler ve hasar verir; 2–3. evrede 3/4 Silgi çağırır. Halka ondan uzak ve geniş çizilmeli: gövdeye yapışık daire hiç kapanmaz. **Ayna** (Buz Gölü finali, dk 9; can 980): **mirror** saldırısı oyuncunun son kapattığı halkanın şeklini (en çok 48 köşe) oyuncunun üstüne (1–3 kopya, ölçek 1/0,9/0,85) uyarılı bölge olarak düşürür; içinde kalan vurulur. Halka kapatılmamışsa daire. 2–3. evrede **Yansıma** kırıkları çağırır (yeni düşman, yalnız boss çağırır).
- Kod: `boss.ts` `ZONE_ERASE/ZONE_MIRROR`, bölgede poligon (`px/py/pn`), `eraseR`, `erased`, `plan` (haritanın takvimi). `BossAttackDef.scale`, `BossPhaseDef.eraseR`. Doğrulama: harita boss kimlikleri, aynı anda iki boss olmaz, mirror/erase/hale değerleri. Görünüm: hale dolgusu, silme bölgesinde çarpı, ayna poligonu ve içe küçülen kopya. Debug panelinde boss düğmeleri artık adlarıyla.
- Bot: yeni bölgelerden kaçıyor (ayna poligonu çevreleyen daireyle), Silgi Kraliçe'de daireyi haleden 26 dışarıda çiziyor (izin taşıyabileceği turla sınırlı). `BalanceRun.bossHpEnd` eklendi.
- Ölçüm (halkacı bot, ölümsüz, 680 sn, final boss bitişte kalan can): Bozkır (Kadim) 0,29 / yenildi / 0,99; Tapınak (Kraliçe) 0,74 / 0,10 / 0,97 (ilk değerlerle hep ~0,5+ kalıyordu → hız 64→44, can 950→760, diğer ×0,3, çağrı 5/6→3/4); Buz (Ayna) yenildi / 0,23 / 0,80. Bot final savaşlarında kalabalık geri dönünce zaten zorlanıyor (S14 notu); ölümsüz halka düellosu her iki bossu 2 dk içinde yeniyor (test). `BALANCE=1` geçiyor.
- Test: 255 test geçiyor (+11 `bosses29.test.ts`), build temiz, Playwright'ta iki boss savaşı hatasız.
- Eksik: boss müziği (S42), boss çizimleri (S38), ara bosslar ve Sonsuz Yılan S30.

### KULLANICI ONAYI BEKLİYOR (S29: "her boss yenilebilir")
- `?map=sutunlar-tapinagi&debug=1` → DBG → "Silgi Kraliçe"; `?map=buz-golu&debug=1` → "Ayna". Hale büyüklüğü ve ayna kopyası adil mi? Değerler `src/content/bosses.ts`.
- Sonraki: S30 (Sonnet / high): Sonsuz Yılan ve haritaların ara bossları.

## S30 (Bosslar: Sonsuz Yılan, haritaların ara bossları)
- Yapıldı: her harita kendi takvimiyle (ara dk 5 + final dk 9) — Bozkır: Mühür Bekçisi / Kadim Mühür Bekçisi; Tapınak: **Taş Muhafız** / Silgi Kraliçe; Lav: **Magma Ana** / **Sonsuz Yılan**; Buz: **Kırağı Devi** / Ayna. Tüm bosslar tamam (9).
- **Sonsuz Yılan** (can 820, hız 125): baş en çok 1,6 rad/sn döner (`BossDef.turn`; oyuncu yanından geçip arkasına dolanabilir), başın yolunu 22 arayla izleyen 16 parçalı **gövde** (`body`; değen 8 hasar alır). Sersem değilken tüm hasar ×0,2; **başı içine alan halka 3 sn sersemletir** (`stun`): durur, saldırmaz, bekleyen bölgeler iptal, gövde zararsız, hasar ×1,3. Saldırı hazırlığında baş durur: dar halka (yarıçap ~65) için en iyi an.
- Ara bosslar (2 evre, mevcut saldırılarla): Taş Muhafız (Taş Bekçi çağırır; diğer silahlar ×0,3 — sütunlar halkayı zorlaştırıyor), Magma Ana (ateş direnci, Magma Böceği çağırır), Kırağı Devi (buz direnci, geniş nova, Buz Kayıcı çağırır).
- Kod: `boss.ts` `stunT/stuns/dmgMult/onRingHit`, `steer/heading/turning`, gövde yolu (`pathX/Y` halka tamponu, `bodyX/Y/bodyN`, `bodyHits`). `Sim.hurt` boss hasarını `dmgMult`le çarpar, halka kaynağında `onRingHit`. Sim hareketi dönüş sınırlı boss için `steer` kullanır. `BODY_MAX = 24`. Doğrulama: sersemleme/dönüş/gövde değerleri. Görünüm: kuyruğa doğru incelen gövde (sersemken soluk), başta dönen yıldızlar, "SERSEMLEDİ" duyurusu. Bot gövde parçalarından kaçıyor.
- Ölçüm (halkacı bot; ara boss öldürme sn / ölümsüz final sonu kalan can; ölümlü yaşama sn): Lav: ara 29/58/56/41, final 0,85/0,62/**yenildi**/0,94, yaşama 584/574/574/480; Tapınak: ara 52/—/62/21 (Taş Muhafız; seed 2'de bot sütunlar arasında boss çevresinde halka kapatamıyor, Mühür Bekçisi'yle de öyleydi), final 0,63/0,33/0,22/0,97; Buz: ara 29/41/45/40, final 0,11/0,93/0,12/0,68, yaşama 553/430/586/491 (S28: 590/384/594/478). Bozkır değişmedi, `BALANCE=1` geçiyor.
- Test: 267 test geçiyor (+12 `bosses30.test.ts`: takvim, sersemleme çarpanları, sersemken durma ve bölge iptali, dönüş sınırı, gövde teması, yenilebilirlik, determinizm, üç ara boss), build temiz, Playwright'ta Yılan ve Taş Muhafız hatasız.
- Eksik: bot tapınakta sütunların arasında boss çevresinde daire çizmekte zorlanıyor (bot cilası S47/S48), boss müzikleri (S42), çizimler (S38).

### KULLANICI ONAYI BEKLİYOR (S30: "tüm bosslar tamam")
- `?map=lav-ovasi&debug=1` → DBG → "Sonsuz Yılan": başı halkaya alıp sersemletmek anlaşılır mı? Hız, dönüş ve sersemlik süresi `src/content/bosses.ts`.
- Sonraki: S31 (**Opus / high**): meta ilerleme tasarımı (Ruh Ağacı düğüm dengesi, açılma koşulları; tasarım belgesi).

## S31 (Meta ilerleme tasarımı)
- Yapıldı: **META_TASARIM.md** — ilkeler (seçenek önce, güç tavanlı, güç halkadan, her run bir şey verir, ücretsiz sıfırlama), ruh formülü, Ruh Ağacı (4 dal × 10 düğüm: Halka / Beden / Hasat / Keşif; 4 kademe; toplam 3005 ruh ≈ 29 iyi run), Keşif dalıyla kilitli başlangıç (5 silah + 4 yetenek), ayrıcalıkların kod karşılıkları, tüm açılma koşulları tek tabloda, Mühür seviyeleri 1–10 kuralları, run kuralı kartları, S32 kabul ölçütleri.
- Veri: `src/content/soulTree.ts` (`SOUL_TREE`, `SOUL_CAPS`, `LOCKED_AT_START`, `soulsForRun`, `soulTotals`, `validateSoulTree`), tipler `SoulNodeDef/SOUL_BRANCHES/SOUL_PERKS`. Henüz koşuya bağlı değil (S32).
- Test: 272 test geçiyor (+6 `soulTree.test.ts`: geçerlilik, 40 düğüm, tavanlar, seçenek ağırlığı, maliyet eğrisi, kilitli başlangıç, bozuk ağaç), build temiz.
- Karar bekleyen: kilitli başlangıç (yeni oyuncu 7 silahla başlar) ve Diriliş düğümü (güçlü; S32 ölçümünde tavanı aşarsa çıkarılır ya da %25 cana iner).

### KULLANICI ONAYI BEKLİYOR (S31: "denge belgesi onaylandı")
- META_TASARIM.md'yi oku. Özellikle: ruh formülü, ağaç maliyeti (~29 iyi run), Keşif dalıyla silah kilidi, Mühür kuralları ve run kuralı kartları listesi. Değiştirmek istediğin yer olursa NOTLAR'a yaz; S32 bu belgeye göre kodlar.
- Sonraki: S32 (Sonnet / medium): Ruh Ağacı arayüzü ve kodu, kaynaklar, kayıt.

## S32 (Ruh Ağacı arayüzü ve kodu)
- Yapıldı: menüde **Ruh Ağacı** açık (Kodeks hâlâ "yakında"). Dallara göre 40 düğüm; dokununca alınır (alındı / alınabilir / ruh yetmiyor / önkoşul eksik), "Ağacı sıfırla" tam iade. Element Ustası alınınca panelde başlangıç elementi seçimi. Run sonunda (ölüm, zafer ya da bırakma; yalnız ölümlü kipte) ruh kazanılır, sonuç ekranında "+N ruh (toplam M)".
- Kod: `content/soulTree.ts` artık `Content.soulTree` (doğrulama `validateContent` içinde). `game/soulTree.ts`: `nodeState`, `buyNode`, `resetTree`, `spentSouls`, `perkOf`, `treeConfig` (alınmış düğümler, hâlâ kilitli içerik, element), `runSouls`, `awardSouls`. `SimConfig.tree/locked/elem`: stat eklemeleri `recomputeMods`ta karakterden sonra, ayrıcalıklar `sim.perks` (yenileme, yasak, `cardCount` = 3 + Dördüncü Kart (+ Sandık Avcısı sandıkta), dokunulmazlık +0,15, **Diriliş** `die()` — lav ölümü dahil, %40 can + 2 sn, "DİRİLİŞ" duyurusu), **Gezginin Seçimi** run başında "BAŞLANGIÇ" kart ekranı (yalnız yeni pasif/halka). Kilitli içerik kart havuzundan çıkar; karakterin başlangıç silahı her zaman açık. Kayıt `meta.tree/elem/soulsEarned` (sürüm artmadı, `sanitizeMeta`), anlık görüntüde ağaç/kilit/element/diriliş/başlangıç kartı.
- Varsayılan `SimConfig` ağaçsız ve kilitsiz: bot ve eski testler değişmedi (`BALANCE=1` aynı). Oyunda kilit `treeConfig` ile gelir. Debug: `?tree=all` tüm ağaç açık.
- Ölçüm (halkacı bot, Bozkır, 4 tohum, sn): ağaçsız 591/436/582/443 → dolu ağaç 609/419/**zafer 576**/405. Ortalama yaşama değişmedi, bir zafer geldi: kalıcı güç tavan içinde (S31 kabul ölçütü: ≤ %25–30).
- Test: 283 test geçiyor (+11 `soulTree32.test.ts`: satın alma/önkoşul/iade, eski kayıt yükseltme, koşu yapılandırması, stat birimleri, ayrıcalıklar, Diriliş, kilit, başlangıç seçimi, element, anlık görüntü, ruh), build temiz, Playwright'ta panel ve satın alma kaydı hatasız.
- Eksik: ağaç için görsel dal çizimi (şimdilik liste; S43 cilası), ruh kazanımında ses (S42).

### KULLANICI ONAYI BEKLİYOR (S32: "düğüm açılıyor, kayıt kalıyor")
- Menü → Ruh Ağacı. Birkaç run oyna, ruhla düğüm al, sayfayı yenile: düğüm kalmalı. Yeni kayıtta 5 silah ve 4 yetenek kilitli (Keşif dalı açar) — ilk run'larda havuz küçük; bu hoşuna gidiyor mu?
- Sonraki: S33 (Sonnet / medium): Mühür seviyeleri (zorluk 1–10) ve run kuralı kartları.

## S33 (Mühür seviyeleri ve run kuralı kartları)
- Yapıldı: **Mühür seviyeleri 1–10** (birikimli; her biri yeni kural: düşman canı ×1,1, seçkin ×2, boss uyarısı −0,2 sn, iyileşme ×0,75, düşman hızı ×1,08, mıknatıs ×0,7, yenileme yok, boss canı ×1,2, iz ×0,9, düşman sayısı ×1,2) ve her seviye ruhu +%10 artırır. Mevcut mühürde zafer bir sonrakini açar ("Mühür N açıldı"). Menüde **Mühür** düğmesi (ilk zaferden sonra görünür), panelde seviye seçimi.
- **Run kuralı kartları** (8): Cam Top, Uzun Gölge, Açgözlü, Kalabalık Sofra, Tek Element, Sessiz Silah, Hızlı Hasat, Boss Avcısı; her biri artı/eksi ve ruh bonusu (+%10, Boss Avcısı +%25). Menüden başlayan ölümlü run başında (öğretici bittiyse) 3 rastgele kuraldan biri seçilir ya da "Kuralsız". Debug: `?rule=<id>`.
- Kod: `content/runRules.ts` (`SEALS`, `RUN_RULES`, `combineMods`, `runModsFor`, `validateRunMods`), `Sim.run` (birleşik çarpanlar: düşman canı/hızı/sayısı, seçkin, boss canı/hasarı/uyarısı, iyileşme, mıknatıs, kristal, yenileme yok, seçkin yok, tek element, ruh). Kayıt `seal`, `meta.sealMax` (sürüm artmadı); anlık görüntüde mühür ve kural.
- Ölçüm (halkacı bot, Bozkır, tohum 1/3, ölümlü, sn): mühür 0: 591/582 → mühür 5: 537/562 → mühür 10: 562/563 (bot her durumda final bossta ölüyor; ara boss öldürme 18 → 22–34 sn). Kurallar (tohum 1): Cam Top 603, Boss Avcısı 591, **Sessiz Silah 390** (en ağır kural; ruh bonusu artırılabilir).
- Test: 295 test geçiyor (+12 `seals33.test.ts`), build temiz.
- Eksik: mühür ikonları ve kural kartı çizimleri (S43), ses (S42).

### KULLANICI ONAYI BEKLİYOR (S33: "Mühür 1–10 seçilebiliyor")
- Bir run kazan → menüde Mühür düğmesi çıkar, Mühür 1'i seç. Yeni run başında kural kartı seçimi gelir. Kurallar ve mühür değerleri `src/content/runRules.ts`; Sessiz Silah çok mu ağır?
- Sonraki: S34 (Sonnet / medium): günlük mücadele, başarımlar, kodeks arayüzü.

## S34 (Günlük mücadele, başarımlar, kodeks arayüzü)
- Yapıldı: menüde **Günlük Mücadele** (eğitimden sonra), **Başarımlar** ve **Kodeks** açık.
  - Günlük: tarihten (`YYYY-AA-GG`) tohum, karakter (kilitli olsa da), harita ve run kuralı; herkes için aynı. Mühürsüz. Panelde günün kurulumu, bugünkü rekor ve deneme sayısı; günün ilk biten (ya da bırakılan) run'ı ruh ×1,5. Sonuçta "Günlük rekor". Debug `?daily=1`.
  - Başarımlar: 23 tane (`content/achievements.ts`), her biri tek seferlik 10–50 ruh; run (süre, öldürme, en büyük halka, zincir, seviye, evrim, birleşim, ara/final boss, zafer, mühürle zafer, harita zaferi, günlük) ve toplam (run, öldürme, kodeks, ağaç düğümü) koşulları. Run sonunda "Başarım: X (+N ruh)".
  - Kodeks: karşılaşılan düşman/boss/silah/evrim/element/birleşim girdisi açılır (ad, açıklama, öykü, ipucu); diğerleri "???". Run sonunda "Kodeks: N yeni girdi"; sekme gizlenince de yazılır.
- Kod: `game/meta34.ts` (`codexSeen`, `recordSeen`, `dailyKey`, `dailySetup`, `claimDailyMult`, `recordDaily`, `achStats`, `checkAchievements`, `achProgress`). Sim: `seenKinds` (düşman/boss türü), `seenIds` (silah/evrim); simülasyonu etkilemez. `SimConfig.daily`. Kayıt: `meta.seen`, `meta.ach`, `daily` (sürüm artmadı); anlık görüntüde günlük anahtarı ve karşılaşmalar. `awardSouls(sim, d, mult)`.
- S33 ölçümü (bu oturumda, halkacı bot, Bozkır, ölümlü, sn): mühür 5: 537/562, mühür 10: 562/563 (mühürsüz 591/582); Sessiz Silah 390 (en ağır kural).
- Test: 305 test geçiyor (+10 `meta34.test.ts`), build temiz, Playwright'ta üç panel ve günlük run başlangıcı hatasız.
- Eksik: başarım rozet çizimleri ve kodeks görselleri (S43), sesler (S42). Günlük rekor yerel (çevrimiçi sıralama yok).

### KULLANICI ONAYI BEKLİYOR (S34: "üçü çalışıyor")
- Menü → Günlük Mücadele → Başla; run bitince sonuç ekranında ruh ×1,5, günlük rekor, başarımlar ve yeni kodeks girdileri görünmeli. Menü → Kodeks / Başarımlar. Başarım listesi ve ödülleri `src/content/achievements.ts`.
- Sonraki: S35 (Sonnet / high): Yankı sistemi (önceki run hayalet müttefik olarak gelir).

## S35 (Yankı sistemi)
- Yapıldı: **Yankı** — biten ya da bırakılan ölümlü run (≥ 20 sn, günlük hariç) sonraki run'a hayalet müttefik olarak gelir. Hayalet oyuncunun çevresinde döner, hasar almaz:
  - önceki run'ın **en çok hasar veren silahıyla** (seviyesiyle) en yakın düşmana ruh oku atar (silah hasarı ×0,6 × oyuncunun hasar çarpanı, aralık silahınki ×1,4);
  - her 6 sn **en çok kullanılan elementle** çevresinde küçük bir yankı halkası kapatır (taban halka hasarı ×0,5; zincir, birleşim ve boss sersemletmesi yok);
  - ömrü önceki run süresinin %60'ı (30 sn – 5 dk); son 5 sn solar, sönünce dağılır.
- Run başında "YANKI · Önceki run seninle" duyurusu, sonuç ekranında "Yankın sonraki run'da seninle: X Sv N, süre". Hasar raporunda "Yankı" satırı. Ayarlarda kapatılabilir; günlük mücadelede yok (herkes eşit). Debug `?ghost=0`.
- Kod: `game/ghost.ts` (`Ghost`, `GhostDef`, `GHOST` değerleri, `ghostFromRun`, `ghostLife`, `sanitizeGhost`), `game/ghostView.ts`. `SimConfig.ghost`, `sim.ghost`, `sim.ghostSrc` (dmgBy +1 sıra). Kayıt `ghost` ve `settings.ghost` (sürüm artmadı); anlık görüntüde hayalet ve kalan ömrü. Rastgelelik kullanmaz.
- Ölçüm (halkacı bot, Bozkır, ölümlü, Kıvılcım Sv 6 yankısı, 4 tohum, sn): yankısız 591/436/582/443 → yankılı 577/366/**zafer 579**/443. Yardım eder ama koltuk değneği değil; ilk 5 dk etkili.
- Test: 312 test geçiyor (+7 `ghost35.test.ts`), build temiz, Playwright'ta hayalet ve duyuru hatasız.
- Eksik: hayaletin karakter çizimi (S37 ile), ses (S42).

### KULLANICI ONAYI BEKLİYOR (S35: "önceki run hayalet olarak geliyor")
- Bir run oyna (en az 20 sn), sonra yeni run başlat: yanında solgun bir hayalet dolaşmalı, ok atmalı ve arada küçük halka kapatmalı. Güç ve süre değerleri `src/game/ghost.ts` `GHOST`. Fazla mı, az mı?
- Sonraki: S36 (**Opus / high**): sanat yönü belgesi, renk paleti, UI tasarım sistemi.

## S36 (Sanat yönü, renk paleti, UI tasarım sistemi)
- Yapıldı: **SANAT_YONU.md** — tek cümle ("gece karanlığında parlayan ince çizgiler"), 6 ilke (okunaklılık, halka kahraman, renk anlam taşır, şekil renkten bağımsız, kodla üretilebilir, az ama tutarlı hareket), 6 katmanlı görsel hiyerarşi (tehlike konturlu, oyuncu efekti yarı saydam), rol paleti, oyun alanı renkleri, harita tonları ve dekor fikirleri, şekil dili tablosu, hareket/animasyon süreleri, efekt bütçesi, arayüz bileşenleri, erişilebilirlik, yapılmayacaklar, S37–S43 kabul listeleri.
- Kod: `src/ui/theme.ts` — `UI` (18 rol rengi → CSS `--…` değişkenleri), `PAL` (Pixi için sayısal + can/tehlike rolleri), `TYPE` (yazı ölçeği, sistem fontu), `SIZE`, ortak bileşenler (`ui-btn` `.main/.danger/.small/.on`, `ui-card` `.weapon/.ring/.passive/.gold/.owned`, `ui-chip`, `ui-bar`, `ui-h1/h2/sub/micro`, artı/eksi), `contrast()` (WCAG). Menü, run arayüzü, kartlar, eğitim ve debug paneli renkleri artık değişkenlerden (94 ham renk → değişken; görünüm aynı).
- **Stil rehberi sayfası `?rehber=1`**: paletler (kontrast değerleriyle), element/birleşim/karakter/harita renkleri, yazı ölçeği, düğmeler, kartlar, çipler, okunaklılık örneği.
- Test: 318 test geçiyor (+6 `theme.test.ts`: WCAG hesabı, metin ≥ 4,5 / vurgu ≥ 3 tüm yüzeylerde, element-karakter-tehlike renkleri her harita zemininde ≥ 3, ızgara kontrastı 1,2–2,5, elementler birbirinden ayrı, her CSS değişkeni tanımlı), build temiz, Playwright'ta rehber, menü ve oyun hatasız. Mevcut renklerin hepsi eşikleri zaten geçiyordu; değer değişmedi.
- Eksik: Pixi tarafındaki renkler (main.ts can/tecrübe çubuğu, görünümler) henüz `PAL`dan okumuyor (S37–S40 çizim oturumlarında geçecek).

### KULLANICI ONAYI BEKLİYOR (S36: "stil rehberi onaylandı")
- `SANAT_YONU.md`'yi oku ve `?rehber=1` sayfasına bak. Özellikle: imza rengi kor turuncu, tehlike = konturlu / oyuncu = yarı saydam kuralı, harita tonları, sistem fontu (dış font yok). Değiştirmek istediğin yeri NOTLAR'a yaz; S37–S40 bu belgeye göre çizer.
- Sonraki: S37 (Sonnet / high): oyuncu ve karakter çizimleri, animasyonlar.

## S37 (Oyuncu ve karakter çizimleri, animasyonlar)
- Yapıldı: 6 karakter yeni görünümde. Beden her zaman beyaz-leylak daire + karakter renginde "bakış" noktası (hareket yönüne kayar); siluet farkı aksesuarda:
  - Gezgin: rüzgârda dalgalanan iki atkı ucu;
  - Kor Rahibe: arkaya uzanan titrek alev tacı;
  - Buz Çizeri: yavaş dönen 6 buz dikeni + altıgen kabuk;
  - Sürat Ruhu: arkada iki soluk kopya, titreşen şimşek kuyruğu, önde yön oku;
  - Mühürcü: ters dönen mühür karesi, köşelerinde rün noktaları;
  - Çift Gölge: yanında dönen ikiz küre ve bedende hilal gölgesi (gölgesi de aynı çizimle, aynalı).
- Animasyonlar (`game/playerView.ts`): yön yumuşak döner, hızla öne uzar / yassılaşır, dururken nefes; vurulma (kırmızı beden + beyaz dalga), seviye atlama (gök mavisi dalga), Diriliş (üç altın dalga), ölüm (büzülüp söner, parçalar dağılır), zafer (altın nabız).
- Menüde karakter listesinde portre (aynı çizim Canvas 2D ile, kilitliler gri). Yankı hayaleti artık önceki run'ın karakteri olarak soluk çiziliyor.
- Kod: `game/charArt.ts` — `drawCharacter(pen, id, color, pose)`, `Pen` arayüzü, `pixiPen`, `canvasPen`, `drawPortrait`. Tek çizim kaynağı, iki çizici.
- Test: 323 test geçiyor (+5 `charArt.test.ts`: beden/nokta, 6 siluetin yapısı farklı, bilinmeyen → Gezgin, zaman ve yönle animasyon, aksesuar ≤ 36 birim), build temiz, Playwright'ta 6 karakter ve portreler hatasız.
- Not: dünya ölçeğinde aksesuarlar küçük ve element halkasının (r 26) içinde kalıyor; telefonda okunaklılığı kullanıcı görmeli. Gerekirse beden ölçeği S43'te büyütülür.

### KULLANICI ONAYI BEKLİYOR (S37: "6 karakter yeni görünümde")
- Menü → Karakterler: portreler. Oyunda her karakterle biraz yürü (`?char=korrahibe` vb.). Aksesuarlar fark ediliyor mu, fazla mı küçük?
- Sonraki: S38 (Sonnet / high): düşman ve boss çizimleri.

## S38 (Düşman ve boss çizimleri)
- Yapıldı: tüm düşmanlar (18) ve bosslar (8) yeni görünümde. Sanat yönüne göre köşeli/sivri siluet, koyu iç dolgu, tür renginde kontur:
  - ok ucu Sürüngen, ince elmas Koşucu, ağır sekizgen Tank, yıldız Sürü, silgi, yaylı Okçu, gözlü altıgen Büyücü, üç kalpli Bölünen, üçgen Parça, önü kalkanlı beşgen Kalkan Taşıyıcı, yay Sıçrayan, artı Şifacı, çizgili dikili taş Totem, kulaklı Kurt, rünlü taş Bekçi, dikenli Magma, uçurtma Kayıcı, kırık ayna Yansıma;
  - bosslar: mühürlü on ikigen Mühür Bekçisi (Kadim: çift mühür + taçlı kenar), taçlı Silgi Kraliçe, ayna elması Ayna, gözlü yılan başı, çatlak taş Muhafız, kaynayan çekirdekli Magma Ana, kar tanesi Kırağı Devi.
- Yöne bakma: hareket eden düşmanlar gittiği yöne (duruyorsa oyuncuya) döner; simetrik olanlar dönmez, simetrik bosslar evreyle hızlanan yavaş dönüş.
- Boss evreleri: renk kırmızıya ısınır, mühür halkasının parça sayısı ve dönüşü artar, dış ikinci halka belirir. Sonsuz Yılan gövdesi koyu dolgu + renkli kontur + başa bakan pul okları.
- Kod: `game/enemyArt.ts` (`ENEMY_ART`, `drawEnemy`, `artExtent`, `NO_ROTATE`; charArt'ın `Pen` arayüzü). `view.ts` açılışta tüm siluetleri tek dokuya (64 px hücreli atlas) çizer, parçacıklar türüne göre alt doku alır: **tek draw call korunur** (uvs + rotation dinamik).
- Stil rehberine (`?rehber=1`) karakter, düşman ve boss galerisi eklendi.
- Test: 327 test geçiyor (+4 `enemyArt.test.ts`: her türün çizimi var, 26 siluet farklı, hücreye sığar ve yarıçapı doldurur, bilinmeyen tür), build temiz, Playwright'ta galeri ve oyun hatasız, 60 FPS.

### KULLANICI ONAYI BEKLİYOR (S38: "tüm düşmanlar yeni görünümde")
- `?rehber=1` sayfasında galeri; oyunda bir boss için `?debug=1` → DBG → boss düğmeleri. Siluetler telefonda ayırt ediliyor mu?
- Sonraki: S39 (Sonnet / medium): harita zeminleri ve dekorlar.

## S39 (Harita zeminleri ve dekorlar)
- Yapıldı: 4 harita yeni görünümde. Her haritanın 512 birimlik dünya-sabit dekor döşemesi (bir kez dokuya çizilir, kesintisiz tekrar) ve ortam parçacıkları:
  - Gece Bozkırı: çimen tutamları, uzak yıldızlar; ateş böcekleri (yanıp söner);
  - Sütunlar Tapınağı: döşeme taşı çizgileri, çatlaklar, mühür kazıları (daire + üçgen); havada toz;
  - Lav Ovası: dallanan koyu çatlak ağları + üstünde **yavaşça nefes alan** parlak çatlak katmanı (toplamalı karışım), kül; yükselen közler;
  - Buz Gölü: köşeli buz çatlakları, kar tozu; yağan kar.
- Dekor koyu ve düşük kontrastlı (zemin/dekor kontrastı 1,15–2,6, test), oyuncu ve düşmanların altında; ortam parçacıkları yalnız görsel (sim'e dokunmaz), efekt yoğunluğu ayarıyla azalır.
- Kod: `game/mapArt.ts` (`drawDecor`, `decorPalette`, `AMBIENT`, `MapView`). main.ts zemine `mapView.under` ve `mapView.ambient` ekler.
- Test: 330 test geçiyor (+3 `mapArt.test.ts`), build temiz, Playwright'ta 4 harita hatasız.
- Not: ekranın ortasındaki turuncu "başlangıç halkası" (r 180) S03'ten kalma bir yön işareti; sanat yönünde rolü yok. Kaldırılmasını ya da soluklaştırılmasını S43'te öneriyorum.

### KULLANICI ONAYI BEKLİYOR (S39: "4 harita yeni görünümde")
- Her haritada biraz dolaş (`?map=sutunlar-tapinagi` vb.). Dekor dikkat dağıtıyor mu, yeterince görünüyor mu?
- Sonraki: S40 (Sonnet / high): partikül sistemi ve shader efektleri (halka parlaması, donma, boşluk bükülmesi).

## S40 (Partikül ve "shader" efektleri)
- Yapıldı (`game/fxView.ts`, tam ekran filtre yok, telefon dostu toplamalı çizim):
  - **Halka parlaması**: kapanan halkanın çevresinde genişleyen sıcak hale + beyaz iç parıltı; büyük halkada (≥ 10 düşman) hale daha geniş.
  - **Ekran flaşı**: büyük halkada 120 ms, en çok %30 beyaz (sanat yönü §9 sınırı). Efekt yoğunluğu "düşük" ya da ekran sarsıntısı kapalıysa yok.
  - **İz ışıması**: izin altında geniş, soluk element rengi.
  - **Donma**: güçlü yavaşlamış (≥ %50) düşmanların üstünde buz kristali ve soluk halka; donma çözülürken kristal küçülür. Yoğunlukla sınırlı (en çok 80).
  - **Boşluk bükülmesi**: boşluk halkasında ve boşluklu birleşim alanlarında (Kara Güneş, Mutlak Sıfır, Fırtına Gözü) koyu çekirdek, içe kıvrılan 3 spiral kol, merkeze büzülen halkalar.
  - Kıvılcım parçacıkları toplamalı karışıma geçti (daha parlak).
- Performans: önceki sürümle aynı yük testinde (400–500 düşman, saniyede 400 mermi) headless tarayıcıda 60 FPS ↔ 59–60 FPS; anlamlı düşüş yok. Gerçek telefon ölçümü S44'te.
- Test: 333 test geçiyor (+3 `fxView.test.ts`: flaş eşiği/süresi, donma yoğunluk sınırı, bükülme yalnız boşlukta), build temiz, Playwright'ta hatasız.

### KULLANICI ONAYI BEKLİYOR (S40: "efektler okunaklı, FPS düşmüyor")
- Büyük bir halka kapat (flaş), Buz elementi (donma kristalleri), Boşluk elementi (bükülme). Efektler fazla mı? Ayarlar → Efekt yoğunluğu "düşük" hepsini azaltır.
- Sonraki: S41 (Sonnet / medium): ses motoru ve ses efektleri.

## S41 (Ses motoru ve ses efektleri)
- Yapıldı: tüm sesler Web Audio ile **anında üretiliyor** (dosya yok, indirme yok). İlk dokunuşta açılır (tarayıcı kuralı). Ayarlar → Ses kaydırıcısı ana ses düzeyi.
  - **Halka kapanma**: elemente göre tını (Ateş çatırtılı, Buz cam gibi, Şimşek cızırtılı, Boşluk derin, Rüzgâr hışırtılı); büyük halka daha dolgun.
  - **Kombo**: zincir arttıkça perde majör gamda yükselir (1. halka kök, 8. halka bir oktav yukarı).
  - Birleşim, vuruş, kritik, öldürme, tecrübe toplama (hafif tıkırtı), seviye atlama, kart seçimi, evrim, diriliş, vurulma, boss uyarısı / faz / yenilgi, zafer ve ölüm.
- **Karışım**: aynı anda en çok 12 ses; her türün en kısa tekrar aralığı var (ör. tecrübe 40 ms); doluyken önemsiz ses düşer, önemli ses (boss, ölüm, seviye) en önemsizin yerini alır; ortalık kalabalıkken vuruş/tecrübe sesleri susar ve diğerleri kısılır; çıkışta sıkıştırıcı patlamayı önler.
- Sim'e dokunmaz: `game/sfxWatch.ts` her karede sim sayaçlarındaki farklardan ses olayları çıkarır; `core/audio.ts` (`Mixer`, `AudioEngine`) çalar.
- Test: 340 test geçiyor (+7 `sfx41.test.ts`: olay çıkarma, kombo perdesi, karışım aralığı/sınırı/önceliği/kısma), build temiz, Playwright'ta hatasız.

### KULLANICI ONAYI BEKLİYOR (S41: "ses dengeli ve tatmin edici")
- Sesi açıp bir oyun oyna: halka zinciri yükselişi hissediliyor mu, kalabalıkta ses boğuluyor mu? Hangi ses rahatsız ediyorsa adını yaz.
- Sonraki: S42 (Sonnet / medium): müzik entegrasyonu ve dinamik müzik.

## S42 (Müzik ve dinamik müzik)
- Karar: müzik paketi indirmek yerine **kodla üretilen müzik** (`core/music.ts`). Dosya ve lisans derdi yok, çevrimdışı çalışır, oyun boyutu büyümez. Sonradan gerçek kayıtlar istenirse aynı `MusicDirector` kararlarıyla dosya çalmaya geçilebilir.
- 9 parça:
  - Menü: sakin, lidya dizisi.
  - Gece Bozkırı: dorian.
  - Sütunlar Tapınağı: armonik minör, ağır.
  - Lav Ovası: frigya, hızlı, sert.
  - Buz Gölü: yavaş, cam gibi sinüsler.
  - Ara boss (128 BPM) ve final boss (140 BPM).
  - Zafer ve yenilgi: tek sefer çalar.
- **Dinamik katmanlar**: 1 pad → 2 bas → 3 arpej → 4 davul + melodi. Ekrandaki düşman sayısına göre açılır (260 düşmanda tam). Yükselişte hızlı, inişte yavaş; eşikte histerezis var, katmanlar zıp zıp açılıp kapanmaz. Boss sırasında hep tam, duraklatınca yalnız pad kalır.
- Parça değişiminde 1,2 sn çapraz geçiş var. Büyük halka, birleşim, evrim ve boss uyarısı müziği kısa süre kısar, ses efekti öne çıkar.
- Ayarlar → Müzik kaydırıcısı çalışıyor (menüde de).
- Test: 346 test geçiyor. 6 test yeni (`core/music.test.ts`):
  - her harita için parça var;
  - notalar dizide ve duyulabilir aralıkta;
  - katman sırası doğru;
  - tek sefer çalan parçalar duruyor;
  - parça seçimi doğru;
  - katman histerezisi ve iniş hızı doğru.
- Build temiz. Playwright'ta hata yok, müzik notaları zamanlanıyor.

### KULLANICI ONAYI BEKLİYOR (S42: "menü, haritalar, boss müzikleri")
- Menüde ve her haritada biraz dinle; kalabalık büyüyünce davul ve melodi giriyor mu? Boss gelince parça değişiyor mu?
- Kodla üretilen müzik yeterli mi, yoksa ileride gerçek kayıt mı istersin?
- Sonraki: S43 (Sonnet / medium): hasar sayıları, run sonu ekranı, menü cilası, geçiş animasyonları.

## S43 (Hasar sayıları, run sonu, geçişler)
- **Hasar sayıları** (`game/dmgView.ts`):
  - Aynı düşmana 0,45 sn içinde gelen vuruşlar tek sayıda toplanır; sayı büyür ve "zıplar".
  - Halka vuruşları tek tek yazılmaz. Halkanın ortasında element renginde tek, büyük toplam çıkar.
  - Kritik sarı ve büyük, boss vuruşu turuncu. Boyut hasarla logaritmik büyür (sınırlı).
  - 1000 üstü kısaltılır (1,5B, 25B; B = bin).
  - En çok 48 sayı aynı anda gösterilir; taşınca en önemsiz olan gider, halka toplamı korunur. Duraklatınca sayılar donar.
  - Ayar (Ayarlar → Hasar sayıları): Kapalı / **Az** (varsayılan: kritik, boss, halka toplamı) / Hepsi.
  - Sim yalnız bir olay halkasına yazar, sonucu değişmez (test).
- **Run sonu ekranı**:
  - Üstte üç büyük kutu (Süre, Öldürülen, En iyi halka); sayılar 0,9 sn'de sıfırdan yükselir.
  - Süre rekoru kırılırsa "YENİ REKOR" yazar (ilk run sayılmaz).
  - Kazanılan ruh, başarım, kodeks notları rozet olarak gösterilir.
  - Hasar dağılımı kısa sayılarla.
- **Geçişler**:
  - Menü ve run panelleri açılırken solup yukarı kayarak gelir, içerik sırayla belirir.
  - Açılışta, menüden oyuna geçişte ve yeniden başlatmada ekran kararıp açılır.
  - Cihazda "hareketi azalt" açıksa animasyon yok.
- Ekranın ortasındaki turuncu başlangıç halkası kaldırıldı (S39 notu).
- Test: 353 test geçiyor. 7 test yeni (`dmg43.test.ts`):
  - birleşme;
  - "az" kipi;
  - halka toplamı;
  - havuz taşması;
  - boyut ve biçim;
  - ayar temizleme;
  - sim aynılığı.
- Build temiz. Playwright'ta menü → oyun geçişi ve run sonu ekranında hata yok.

### KULLANICI ONAYI BEKLİYOR (S43: "arayüz tutarlı")
- Bir run oyna ve öl: run sonu ekranı okunaklı mı?
- Hasar sayıları "Az" kipinde yeterli mi, "Hepsi" fazla kalabalık mı?
- Geçişler hızlı mı, yavaş mı?
- Sonraki: S44 (**Opus / high**): performans turu (ölçüm, draw call azaltma, bellek ayırma temizliği).

## S44 (Performans turu)
- **Ölçüm araçları**:
  - `core/perf.ts`: çizim aşamalarının (zemin, düşman, boss, birleşim, efekt, oyuncu, halka, arayüz, GPU'ya gönderim) ve sim'in kare başına süresi, %95 kare süresi, takılma sayısı.
  - `?debug=1` yazısında görünür.
  - Ölçüm betikleri: draw call, GPU yükleme, bellek ayırma, CPU profili (Playwright + CDP).
- **Bulunan ve düzeltilen**:
  - Harita ortam parçacıkları (S39) her karede büyük bir Graphics olarak yeniden kuruluyordu. Hem GPU'ya en büyük yükü bu bindiriyordu hem çizim gruplarını bölüyordu. Tek doku + ParticleContainer'a geçti.
  - Sonuç (normal oyun): kare başına GPU'ya yükleme 102 KB → 23 KB, draw call 12,6 → 7,9, shader değişimi 7 → 4.
  - Arayüz grafikleri (can çubuğu, element çipi, tecrübe çubuğu, joystick, flaş) artık yalnız değer değişince çiziliyor; önceden her karede baştan kuruluyordu.
- **Durum** (masaüstü CPU, 4x yavaşlatma ≈ orta telefon):
  - 500 düşman + saniyede 600 mermi: JS kare başına ~4,7 ms (sim 1,9 + çizim hazırlığı 0,9 + GPU'ya gönderim 1,9). Bütçe 16,6 ms.
  - Bot ile 10 dakikalık oyun: sim adımı ortalama ≤ 0,35 ms, en kötü ~3,5 ms (masaüstü).
  - Bellek ayırma ~30 KB/sn, hepsi Pixi içi. Bu hızda küçük GC birkaç dakikada bir olur.
  - Draw call: kare başına 8–14.
- **Ölçemediğim**: gerçek telefon GPU'su (başsız tarayıcı yazılımla çiziyor). Asıl risk dolum hızı: DPR 2, toplamalı parıltılar ve MSAA. Bu S45'in otomatik kalite düşürmesine giriyor.
- Test: 355 test geçiyor. 2 test yeni (`core/perf.test.ts`). Build temiz, Playwright'ta hata yok.

### KULLANICI ONAYI BEKLİYOR (S44: "hedef FPS tutuyor")
- Telefonunda `?debug=1` ile bir run oyna. Geç dakikalarda üst yazıdaki FPS, "%95" ve "takılma" değerlerini yaz; hedefi buna göre koyarız.
- Sonraki: S45 (Sonnet / high): ısınma/pil, 30 FPS modu, otomatik kalite düşürme.

## S45 (Isınma, pil, otomatik kalite)
- **Otomatik kalite** (`core/quality.ts`): 2 sn'lik pencerelerde kare süresini ölçer. Arka arkaya 2 pencere hedefi %20 aşarsa bir basamak düşer. 5 basamak:
  1. Tam (çözünürlük 2x).
  2. 1,5x.
  3. 1,25x, efekt orta.
  4. 1x, efekt düşük.
  5. 30 FPS.
- Geri yükselme:
  - 16 sn rahat geçince bir basamak yukarı dener.
  - İki kez tutmayan basamak bir daha denenmez; kalite gidip gelmez.
  - 30 → 60 denemesi yalnız JS yükü düşükse yapılır.
- Ölçmediği durumlar: açılıştan sonraki ilk 3 sn, sekme dönüşü, menü, duraklatma, kart seçimi. Tek uzun kareler (> 250 ms) sayılmaz.
- **Pil**: pil durumunu veren tarayıcılarda (Chrome/Android) pil ≤ %20 ve şarj olmuyorsa otomatik kip 30 FPS'e iner. Şarja takınca geri döner.
- **Isınma**: 90/120 Hz ekranlarda kare 60'ın üstünde çizilmiyor; önceden ekran ne kadar hızlıysa o kadar çiziliyordu.
- Ayarlar:
  - Yeni "Görüntü kalitesi": Otomatik (varsayılan) / Yüksek (sabit tam) / Düşük (sabit 1x, efekt düşük).
  - "30 FPS (pil dostu)" her kipte geçerli.
  - Efekt ayarı üst sınır olarak korunuyor.
- Debug yazısında anlık kalite basamağı ve çözünürlük görünüyor.
- Doğrulama: başsız tarayıcıda CPU 6 kat yavaşlatılınca çözünürlük 2 → 1,5 → 1,25 → 1'e indi, hata yok.
- Test: 363 test geçiyor. 8 test yeni (`core/quality.test.ts`):
  - basamak sırası;
  - ısınma;
  - adım adım düşüş;
  - tek takılmaya dayanıklılık;
  - yükselme ve gidip gelme koruması;
  - 30 → 60;
  - pil tabanı;
  - ayar çözümü.
- Build temiz.

### KULLANICI ONAYI BEKLİYOR (S45: "düşük güç modu çalışıyor")
- Telefonunda uzun bir run oyna (Otomatik). Isınma ya da takılma oluyor mu? `?debug=1` ile "kalite" değerini izleyebilirsin.
- Sonraki: S46 (Sonnet / medium): kesinti testleri ve kayıt güvenliği (arama, sekme değiştirme).

## S46 (Kesintiler ve kayıt güvenliği)
- Önceden vardı: sekme gizlenince (arama, ekran kapanması, uygulama değiştirme) run kaydı + otomatik duraklatma.
- Eklenenler:
  - **Otomatik kayıt**: oyun akarken 20 oyun saniyesinde bir run kaydı. Tarayıcı "sekme kapanıyor" olayı göndermeden çökse ya da öldürse de en çok 20 sn kaybolur. Kayıt küçük (~1,2 KB, 0,05 ms).
  - **Yedek kayıt**: önceki sağlam kayıt en çok dakikada bir ayrı yere kopyalanır. Ana kayıt bozulursa (yarım yazma vb.) oyun yedekten açılır ve bunu bir kez bildirir. Bozuk kopya incelemek için saklanır.
  - **Depolama dolu**: yazma başarısızsa yardımcı kopyalar silinip ana kayıt yeniden denenir. O da olmazsa duraklatma ekranında uyarı çıkar.
  - **Arka planda ses yok**: sekme gizlenince ses motoru durur, dönünce sürer. Önceden müzik arka planda çalmaya devam ediyordu (pil). iOS'ta aramadan sonra kalan "kesintili" ses durumu da sürdürülüyor.
  - **İki sekme**: oyun başka sekmede de açıksa ve kaydı yazıyorsa duraklatma ekranında uyarı çıkar (ilerleme birbirini ezebilir).
- **Düzeltilen hata (S43'ten)**: açılış örtüsü kayıtlı run sorusunu ve run kuralı kartlarını kapatıyor, dokunuşu engelliyordu. Artık soru açılmadan örtü kalkıyor.
- Tarayıcı senaryosu (Playwright), hepsi geçti, hata yok:
  - oyna → otomatik kayıt yazıldı;
  - sekme gizle → duraklama, ses durdu, kayıt;
  - sayfayı öldür ve yeniden aç → "Kayıtlı run" sorusu → devam: aynı seviye, kayıt ilerliyor;
  - ikinci sekme açılıp kaydedince ilk sekmede uyarı.
- Test: 369 test geçiyor. 6 test yeni (`core/save46.test.ts`):
  - yedek sıklığı;
  - bozuk kayıttan kurtarma;
  - kayıt yok durumu;
  - depolama dolu;
  - depolama yok;
  - sıfırlamanın yedeği de silmesi.
- Build temiz.

### KULLANICI ONAYI BEKLİYOR (S46: "run kaybolmuyor")
- Telefonunda run ortasında:
  - kendini aratarak ya da başka bir uygulamaya geçerek dön;
  - ekranı kapatıp aç;
  - tarayıcıyı tamamen kapatıp aç.
  Her seferinde run kaldığı yerden devam etmeli.
- Sonraki: S47 (Sonnet / high): denge turu 1: tüm karakter ve silahların kazanma oranlarını bot ile ölç.

## S47 (Denge turu 1: kazanma oranları)
- Araç: `npm run kazanma` (`scripts/kazanma.ts`, `src/bot/winrates.ts`).
  - 132 bot koşusu, 4 çekirdekte ~5 dk.
  - Sonuç `KAZANMA_ORANLARI.md` dosyasında.
- Koşullar: mühürsüz, ruh ağacı yok, en çok 11 dk.
- Ölçülenler:
  - 6 karakter × 4 harita × 3 tohum (halkacı bot);
  - 12 başlangıç silahı × 4 tohum (Gezgin, Gece Bozkırı);
  - 6 karakter × 2 tohum zayıf oyuncu ("orta" bot).
- **Bulgular** (tohum sayısı az, gürültülü; yön için kullan):
  - **Çift Gölge açık ara güçlü**: 12/12 kazandı, her haritada %100. Zayıf oyuncuyla da en uzun yaşayan karakter. S48'in ilk hedefi.
  - **Sürat Ruhu ve Gezgin zayıf**: kazanma %0.
    - Sürat Ruhu ortalama 8:01 ve seviye 12. Az tecrübe topluyor, olasılıkla mıknatıs ya da can eksik.
    - Gezgin finale ulaşma %58, Sütunlar Tapınağı'nda 6:20.
  - Kor Rahibe ve Mühürcü uzun yaşıyor (10 dk+) ama final boss'u az yeniyor.
    - Mühürcü: kazanma %17, halka payı %27.
    - Kor Rahibe Sütunlar ve Buz'da hiç kazanamadı.
  - Haritalar: Gece Bozkırı en kolay (kazanma %50), **Sütunlar Tapınağı en zor** (%17, ortalama 8:34). Lav ve Buz arada.
  - Silahlar:
    - **Yıldırım Mayını güçlü**: ortalama 10:38, finale ulaşma %100.
    - **Yörünge Bıçakları** (6:27, finale ulaşan yok) ve **Göktaşı** (7:27) zayıf.
    - Diğerleri 8:10–9:25 aralığında, makul.
  - "Orta" bot her karakterle ~2–3 dk'da ölüyor. Bu bot gerçek bir orta oyuncudan çok daha zayıf; karşılaştırma yalnız sıralama için.
- Test: 373 test geçiyor. 4 test yeni (`bot/winrates.test.ts`): iş listesi, özet, aykırı değer, rapor. Build temiz.

### KULLANICI ONAYI BEKLİYOR (S47: "tablo çıktı")
- `KAZANMA_ORANLARI.md` tablosuna bak. S48'de önerim:
  - Çift Gölge'yi biraz zayıflatmak;
  - Sürat Ruhu, Gezgin, Yörünge Bıçakları ve Göktaşı'nı güçlendirmek;
  - Sütunlar Tapınağı'nı biraz kolaylaştırmak.
- Kendi oyun hissinle çelişen bir sonuç varsa yaz.
- Sonraki: S48 (**Opus / high**): denge turu 2, ölçüme göre sayıları ayarla.

### Kullanıcı kararları (S47 sonrası)
- Müzik: şimdilik kodla üretilen müzik kalıyor; **ileride gerçek kayıt** yapılacak (`MusicDirector` kararları aynı kalır, çalma dosyaya geçer).
- S47 önerileriyle S48'e devam onaylandı (yeni oturumda).

## S48 (Denge turu 2)
- 6 ayar + ölçüm turu (`npm run kazanma`). Sonuç `KAZANMA_ORANLARI.md` dosyasında.
- **Önce → sonra** (karakter, 4 harita × 3 tohum, kazanma):
  - Çift Gölge %100 → %75;
  - Sürat Ruhu %0 → %25;
  - Gezgin %0 → %25;
  - Buz Çizeri %17 → %25;
  - Mühürcü %17 → %25;
  - Kor Rahibe %42 → %33 (değişmedi, gürültü).
  - Tüm karakterler: finale ulaşma %76 → %92, ortalama süre 9:02 → 9:54.
- **Ayarlar:**
  - **Çift Gölge**: asıl güç gölge halkalarından geliyordu; diğer karakterlerin 2–3 katı halka kapatıyordu. Halka ve iz çarpanını düşürmek tek başına yetmedi.
    - Yeni: gölge halkası için en az ayrılma `split: 90` ve iki gölge halkası arasında `cd: 10` sn bekleme (`charMech.ts`, yeni alanlar `types.ts`).
    - İz −%25 (önce −%15), halka −%30, `meetR` 20.
  - **Sürat Ruhu**:
    - iz −%20 (önce −%30);
    - mıknatıs +%40;
    - halka +%15;
    - can +20.
  - **Gezgin**: can +20, saniyede +0,3 can yenilenmesi.
  - **Buz Çizeri** (ölçümde zayıf çıktı): hareket −%5 (önce −%12), can +15.
  - **Silahlar**:
    - Yörünge Bıçakları: bekleme 5,5 → 4,5 sn, dönme 4 sn, hasar 5, 3 bıçak, yarıçap 84.
    - Göktaşı: bekleme 2,3 sn, hasar 12, patlama 85, 2 taş.
    - Kıvılcım: hasar 4 → 5.
    - Gölge Hilali: hasar 3 → 2,7.
    - Yıldırım Mayını: bekleme 1,4 → 1,5. 1,6 Mühürcü'yü çok düşürdü, yarı geri alındı.
  - **Sütunlar Tapınağı**:
    - sütun sıklığı 0,55 → 0,40, açıklık 280;
    - sütun halka bonusu %25 → %40;
    - ek Taş Bekçi 0,3 → 0,2, ek Kalkanlı kaldırıldı;
    - final boss Silgi Kraliçe: can 760 → 650, silah hasarı ×0,3 → ×0,4.
    - Sonuç: ortalama süre 8:34 → 10:03 (en uzun), finale ulaşma %67 → %94, kazanma %17 → %22. Final boss hâlâ en zor final.
- Silahlar artık 9:00–10:24 aralığında. Uyarı alan silah yok; yalnız Güneş Mızrağı 4 koşuda 2 kazandı, bu gürültü olabilir.
- Kalan uyarılar:
  - Çift Gölge %75. Önceki %100'den iyi; daha da kısmak için `cd` 12–14 yapılabilir.
  - "Orta" bot ile Kor Rahibe ve Mühürcü erken ölüyor (2:20–2:40). Bu bot çok zayıf olduğu için yalnız sıralama için.
- Test: 374 test geçiyor. 1 test yeni (Çift Gölge eşik + bekleme). Testler değişen sayıları artık içerikten okuyor. Build temiz.

### KULLANICI ONAYI BEKLİYOR (S48: "dengesiz seçenek kalmadı")
- Her karakterle birer run oyna:
  - Çift Gölge fazla mı kısıldı? Gölge halkası 10 sn'de bir.
  - Sürat Ruhu ve Gezgin artık keyifli mi?
  - Yörünge ve Göktaşı artık işe yarıyor mu?
- Sütunlar Tapınağı final boss'u (Silgi Kraliçe) hâlâ zor geliyorsa yaz.
- Sonraki: S49 (Sonnet / medium): hata düzeltme turu. Bulduğun hataları listele.

## S49 (Hata düzeltme turu)
- **Senden gelen hata listesi yok.** Bu oturumda kendi taramamı yaptım:
  - Tarayıcı taraması (Playwright, telefon boyutu 390×844): 6 karakterin her biri 2 haritada açıldı ve ~10 sn dört yöne yürütüldü. 12 koşunun hepsinde konsol hatası ya da sayfa hatası yok.
  - 6 ölçüm turunun bot koşuları (132 × 6) çökme olmadan bitti. Her haritada final boss en az bir kez yenildi.
  - Kayıttan devamda Çift Gölge'nin yeni gölge halkası beklemesi sıfırlanıyor; devam eden run'da ilk gölge halkası hemen kapanabilir. Zararsız olduğu için bilerek böyle bırakıldı.
- Kod değişikliği yok. Test: 374 test geçiyor, build temiz.
- `YOL_HARITASI.md` "Hata düzeltme turu" maddesi `[ ]` kaldı: senin listen gelince kapanacak.

### KULLANICI ONAYI BEKLİYOR (S49: "liste temiz")
- Telefonda oynarken gördüğün hataları yaz. Ekran görüntüsü ya da `?debug=1` paneli işe yarar. Liste gelince bu tur tamamlanır.
- Sonraki: S50 (Sonnet / medium): son oynanış turu ve tam sürüm kontrolü.

## S50 (Son oynanış turu ve tam sürüm kontrolü)
- Tam sürüm kontrolü:
  - 374 test geçiyor, build temiz.
  - Ana JS 642 KB (gzip 205 KB). Pixi çiziciler ayrı parçalarda.
  - Tarayıcı taramasında hata yok (S49).
  - Bot ölçümünde her harita ve her final boss en az bir kez yenildi (S48).
- Yol haritasında kapanan maddeler:
  - **Sandıklar** (S23'te yapılmış, işaretlenmemişti);
  - **Birim testler** (halka, hasar, kayıt geçişleri).
- **Açık kalan 11 madde.** Hepsi ya senin telefonunu/oynamanı ya da yeni bir özellik kararını bekliyor:
  - **Senin telefonun ya da oynaman gerekiyor:**
    - telefonda sabit 60 FPS;
    - hızlı yükleme (telefonda ölçülecek);
    - tek elle dikey düzen hissi;
    - yatay mod (kart ekranı ve yerleşim uyumlu, telefonda denenmedi);
    - "Senin oynaman";
    - hata düzeltme turu (S49 listen);
    - son oynanış turu (tüm harita, boss ve karakterler).
  - **Yeni özellik kararı gerekiyor:**
    - **5 dk hızlı mod**: şu an run, 9. dakikadaki final boss yenilince biter.
    - **İzi koruyan yükseltme**: Silgi ve Silgi Kraliçe izi siliyor, buna karşı kart yok.
    - **Birleşime özel ses**: şu an tüm birleşimlerde ortak ses var.
    - **Harita ortam sesi**: zemin, dekor ve renk var; ses S42'de ortak.
- Kod değişikliği yok (yalnız yol haritası ve notlar).

### KULLANICI ONAYI BEKLİYOR (S50: "yol haritası tam")
- Telefonda baştan sona oyna: 4 harita, tüm bosslar, 6 karakter. Bulduğun hataları ve hissini yaz.
- Şu 4 özelliği istiyor musun? İstersen her biri için yeni oturum açılır:
  - 5 dk hızlı mod;
  - izi koruyan yükseltme kartı;
  - birleşime özel sesler;
  - haritaya özel ortam sesi.
- Sonraki: plan bitti (S50 son oturum). Yeni oturumlar senin listene ve bu kararlara göre açılır.

### Kullanıcı kararları (S50 sonrası)
- 4 ek özelliğin hepsi isteniyor: izi koruyan yükseltme (S51), 5 dk hızlı mod (S52), birleşime özel sesler (S53), haritaya özel ortam sesi (S54).
- **Bundan sonra her oturum yalnız bir iş yapar**; her özellik ayrı oturumda.

## S51 (İzi koruyan yükseltme: Mühürlü İz)
- Yeni halka kartı **Mühürlü İz** (`muhurluiz`, 3 seviye, tag "iz"): Silgi düşmanı ve Silgi Kraliçe'nin sileceği iz noktalarının her seviyede %20 daha azı silinir.
- Mekanik: yeni `ward` değiştiricisi → `Trail.eraseResist` (üst sınır `ERASE_RESIST_MAX` = 0.6, yani en az %40'ı yine silinir). Tek yerde, `Trail.eraseUpTo` içinde uygulanıyor; `enemyAi.ts` ve `boss.ts` değişmedi, ikisi de otomatik etkileniyor. Korunan kısım yeni uçtaki noktalar.
- Denge: yalnız silinme azalır, hasar/süre artmaz; 3 seviyede bile iz silinmeye devam eder. Ruh Ağacı kilidi yok (karşı kart olduğu için baştan havuzda).
- Test: 375 geçiyor (kart sayıları 22→23 ve 12→13 güncellendi, 2 yeni test). Build temiz.

### KULLANICI ONAYI BEKLİYOR (S51: "Mühürlü İz")
- Silgi / Silgi Kraliçe'li bir run'da kartı al; izin daha az silindiğini hisset. Çok güçlü ya da fark edilmez mi, yaz (seviye başı %20 ayarlanabilir).
- Sonraki: S52: 5 dk hızlı mod.

## S52 (5 dk hızlı mod)
- **Menü**: "Oyna"nın altında yeni düğme **Süre: Normal (10 dk) / Hızlı (5 dk)**. Dokununca değişir, kayıtta kalır (`SaveData.mode`). Eğitim bitene kadar gizli; ilk run hep normal.
- **Nasıl sıkışıyor** (`src/content/quick.ts`, `quickContent`): oyun aynı içeriğin sıkışmış kopyasıyla kurulur (`SimConfig.quick`). Dalga saatine bağlı her şey ×0,5:
  - evre, formasyon (`from`, `every`), elit başlangıcı ve boss zamanları: **ara boss 2:30, final boss 4:30**;
  - düşman canı artışı ×2 (aynı evrede aynı can);
  - elit olasılığı ×2 (aynı sayıda elit ve sandık);
  - tecrübe eğrisi ×0,8 (`QUICK_XP`). ×0,5 ölçümde seviyeyi 18 → 22'ye çıkardı; yarı sürede ~%60 öldürme oluyor.
  - Savaş içi süreler (boss saldırıları, silah bekleme, can yenilenmesi) gerçek zaman, değişmedi. Final savaşı iki kipte de ~55 sn.
- **Günlük mücadele** her zaman normal. `?quick=1` / `?quick=0` adres parametresi zorlar.
- **İstatistikler ayrı**:
  - `stats.bestTime` yalnız normal kip. Karakter/harita açılışları buna bakıyor, hızlı run açmaz.
  - Hızlı kipin kendi en iyi süresi ve zafer sayısı (`quickBest`, `quickWins`) menüde ayrı satırda.
  - Run sayısı ve toplam zafer iki kipin toplamı.
  - Run sonu ekranında "HIZLI KİP" etiketi. "Yeni rekor" kendi kipinin rekoruyla karşılaştırılır.
- Kayıttan devam hızlı kipi korur (`RunSnapshot.quick`; eski kayıt normal).
- Yankı: hızlı run'ın hayaleti normal eşdeğeri süreyle kaydedilir. Hızlı run'da hayalet ömrü yarı.
- Ruh: süreye bağlı kısım daha az (süre/10), boss ödülleri aynı. Hızlı run daha az ruh verir ama dakika başına daha çok. Başarımlar gerçek süreye bakar ("Beş Dakika" 5:00).
- **Bot ölçümü** (`npm run hizli`, sonuç `HIZLI_KIP.md`; 6 karakter × 4 harita × 2 tohum, iki kip):
  - Kazanma %40 / %40, finale ulaşma %85 / %85, seviye 18,1 / 17,9.
  - Ortalama süre 9:33 / 5:15, final savaşı 54 sn / 54 sn.
  - Karakter ve harita sıralaması kabaca aynı. Buz Çizeri hızlıda daha zayıf (finale %50). Tohum sayısı az, gürültülü.
- Test: 382 test geçiyor. 6 test yeni (`game/quick52.test.ts`): sıkışma, aynı evrede aynı can, ara boss 2:30, kayıttan dönüş, Yankı, kayıt alanları. Build temiz. Playwright: menü düğmesi değişiyor, kayıtta kalıyor, oyunda hızlı kip etkin, hata yok.

### KULLANICI ONAYI BEKLİYOR (S52: "menüden seçiliyor, 5 dk'da final boss")
- Menüde "Süre: Hızlı (5 dk)" seç ve bir run oyna. Final boss 4:30'da gelmeli.
- Tempo fazla sıkışık mı? Kart seçimleri çok sık mı geliyor? Yazarsan tecrübe çarpanı (`QUICK_XP` 0,8) ya da sıkışma oranı ayarlanır.
- Sonraki: S53 (Sonnet / medium): birleşime özel sesler (her element birleşimi kendi sesi).
## S53 (birleşime özel sesler)
- `src/core/audio.ts`: `FUSION_VOICES` tablosu, 6 birleşim için ayrı ses (≤0.5 sn): buhar = tıslama, plazma = cızırtı, kara güneş = derin çekim, kristal = cam çınlaması, mutlak sıfır = düşen don, fırtına gözü = girdap. Mevcut ses sınırı, öncelik ve müzik kısma (`DUCK`) aynen duruyor.
- `src/game/sfxWatch.ts`: `fusion` olayının `v` alanı artık birleşim sırası (`ring.fusions` indeksi); aynı karede birden çok birleşim ayrı ayrı bildirilir.
- Test (`sfx41.test.ts`): her birleşimin ses tanımı farklı ve kısa; izleyici doğru sırayı taşıyor. 375 test geçiyor, build temiz.
- YOL_HARITASI: "Her birleşimin kendine özel efekti, sesi ve hasar profili" [x].

### KULLANICI ONAYI BEKLİYOR (S53: "birleşim sesleri")
- Oyunda 6 birleşimi dinle: sesler ayırt ediliyor mu, yorucu mu? Beğenmediğin varsa hangisi olduğunu yaz.
- Sonraki: S54 — haritaya özel ortam sesi (Lav, Buz, Sütunlar, Gece Bozkırı için arka plan atmosferi).

## S54 (Haritaya özel ortam sesi)
- `src/core/ambience.ts`: her harita için kodla üretilen kısık, sürekli ortam katmanı. Bozkır: rüzgâr + cırcır; Tapınak: alçak uğultu + yankılı damla; Lav: kızgın hışırtı + fokurtu; Buz: ince ıslık + çatırtı.
- Maliyet düşük: harita başına sabit ~3–5 düğüm (gürültü + LFO + uğultu), olaylar 250 ms'lik zamanlayıcıyla seyrek üretilir.
- Ses ayarındaki "ses" düzeyine bağlı (0 = hiç kurulmaz); menüde, duraklatmada ve run bitince çalmaz; ses bağlamı askıdayken (sekme gizli, S46) hiçbir şey kurulmaz/üretilmez. Harita değişince 0,4 sn'lik geçişle söner. Müziğe dokunulmadı.
- Testler: `src/core/ambience.test.ts` (harita başına farklı tanım, kısık kazanç, ses kapalıyken çalmama).

### KULLANICI ONAYI BEKLİYOR
Ortam seslerinin telefonda duyulup duyulmadığı, düzeyinin (müzik/efektlere göre) uygunluğu ve harita başına ayırt edilebilirliği kullanıcı tarafından denenmeli.

**Sonraki:** Faz H bitti. Kullanıcının telefonda testi ve hata listesi bekleniyor.

## S55b (Yatay mod desteği)
- Sorun: yatay telefonda menü/panel/kart ekranları flex `center` yüzünden üstten kesiliyordu. `menu.ts`, `runui.ts`, `cards.ts`: `justify-content:safe center` (taşınca kaydırılabilir, üst kesilmez).
- Ana menü yatay ve kısa ekranda 2 sütun düğme (Oyna tam genişlik), başlık küçük.
- `core/viewport.ts`: `fixedJoyPos` (sabit joystick konumu, çentik payı, ekran içinde kalır), `worldScale`, `isLandscape`. `main.ts`: her `layout()` sonunda joystick yeniden konumlanır (önceden yalnız pencere `resize`'ında, eski `insets` ile); `orientationchange`'de joystick bırakılır (basılı parmak yönü bozmasın). Oyun durumu (sim) ekran boyutundan bağımsız, döndürmede dokunulmadı.
- Dünya ölçeği zaten kısa kenara göre; oyun ekranı ve HUD iki yönde Playwright ile (390×844, 844×390, çalışırken 390→844 döndürme) doğrulandı, konsol hatası yok.
- Test: `core/viewport.test.ts` (5 test). 393 test geçiyor, build temiz.

### KULLANICI ONAYI BEKLİYOR (S55b: "yatay mod")
- Gerçek telefonda yatay: menüler, kart seçimi, duraklatma, sabit joystick ve çentik/kenar boşlukları denenmeli; run ortasında döndürme de.

## Hızlı yükleme, küçük dosya boyutu
- **Önce** (`npm run build`): `dist` 956 KB. Ana paket `index` 648,7 KB / 207,3 KB gzip. Pixi'nin tembel parçaları: WebGL 21, RenderTarget 15, browserAll 11, webworkerAll 5, getTexel 3 KB gzip; WebGPU 17,6 KB gzip; stil rehberi 2,7 KB.
- **Bulgu**: ana paketin yarısından fazlası Pixi çekirdeği; oyun içeriği ~100 KB gzip. Bot/denge kodu ppakete girmiyor, kullanılmayan varlık yok (`public` yalnız simge + manifest, ses ve görsel kodla üretiliyor). Pixi'nin renderer parçaları ve stil rehberi zaten tembel.
- **Yapılan**:
  - `Application.init` → `preference: 'webgl'`. WebGPU'lu telefonlarda 62 KB (17,6 KB gzip) renderer parçası artık indirilmiyor ve daha az açılış işi var; daha olgun yol. (Masaüstü headless Chromium'da WebGPU yok, orada fark görünmez.)
  - `vite.config.ts`: `legalComments: 'none'`, `drop: ['debugger']` (çok küçük kazanç).
- **Denenip bırakılan**: Pixi'yi `manualChunks` ile ayrı parça yapmak. Tembel renderer parçalarını da içine kattığı için ilk açılış gzip'i ~263 → 281 KB'a çıktı; yalnız önbellek kazancı var. Bırakıldı.
- **Sonra**: `dist` 937 KB; `index` 648,6 KB / 207,2 KB gzip. Açılışta inen JS (WebGL yolu) ≈ 263 KB gzip (Playwright'ta 7 istek). Gerçek açılış kazancı telefon WebGPU'suna bağlı; paket küçülmesi mütevazı çünkü Pixi çekirdeği kaçınılmaz.
- Sıkıştırma ve önbellek başlıkları (gzip/brotli, `immutable` + hash'li dosya adı) barındırma sunucusuna ait; dosya adları zaten içerik hash'li.
- Test: 388 test geçiyor, build temiz. Playwright (`?menu=0&mortal=0&cards=0&seed=1`): canvas ~1,2 sn'de geliyor, konsol hatası yok.

## S55 (Tek elle dikey düzen, başparmak bölgesi)
- İnceleme: oyunda aktif yetenek düğmesi yok (otomatik ateş). Taşınacak şeyler: duraklat düğmesi, duraklatma/kayıt/kural panelleri, kart seçimi.
- **Duraklat düğmesi** sağ üstten alt köşeye (52 px) taşındı; joystick'in karşı köşesinde (sağ elde sol alt, sol elde sağ alt) — sürüklerken yanlışlıkla basılmaz. Çentik boşluğuna uyar. Yerleşim kuralı `src/ui/thumb.ts`.
- **Dikey ekranda** duraklatma, "kayıtlı run" ve kural seçimi panelleri ile kart seçimi alta yaslanır (Devam / kart düğmeleri başparmak erişiminde). Yatayda eski ortalı düzen.
- Tam ekran düğmesi üstte kaldı (nadir kullanılıyor). Oynanışa dokunulmadı.
- Test: `ui/thumb.test.ts` (4 test). 392 test geçiyor, build temiz. Playwright (iPhone 13): düğme (16, 584) alt kısımda, pause paneli altta, hata yok.

### KULLANICI ONAYI BEKLİYOR (S55)
- Gerçek telefonda tek elle: duraklat düğmesine rahat ulaşılıyor mu, joystick ile çakışıyor mu? Kartlar alta yaslı hali rahat mı? Sol el modunu da dene.

## S56 (Hata düzeltme ve cila turu)
- **İstatistik yazısı gizlendi:** sol üstteki geliştirici yazısı (FPS, sim/çizim ms, düşman/mermi, dalga, seviye, tohum) artık varsayılan kapalı. Açmak için Ayarlar → "FPS göstergesi (geliştirici)" ya da `?debug=1`/`?debug=2` (`?debug=0` zorla kapatır). Yazı gizliyken metin de üretilmiyor (kare başına iş azalır) ve gizli yazıya çift dokunuşla hata paneli açılmaz. Ayar `settings.showFps` (eski kayıtta yok → kapalı). Mantık `core/devstats.ts`, test `core/devstats.test.ts`. Not: `?debug=1` hata panelini de kendiliğinden açar; yalnız yazıyı görmek için `?debug=2` kullan.
- **Telefon boyutunda tam tur** (`scripts/telefon-tur.cjs`, `npm run build && npx vite preview --port 4173`, sonra `node scripts/telefon-tur.cjs dikey|yatay olum|zafer`): 390×844 ve 844×390, hızlı kip, 8x hız; 12–20 kart seçimi, ara boss, duraklatma/devam (sim duruyor, devamda zaman akıyor), kaydet → yeniden yükle → "Devam et" (seviye korunuyor), ölüm (`YENİLDİN`) ve zafer (`KAZANDIN`, boss `onDeath` ile öldürülerek) ekranları, panel taşması denetimi (üst kesilme/alt taşma). 4 senaryoda da konsol hatası ve taşma yok; **yeni hata bulunmadı**, bu yüzden düzeltme yok (mevcut 400+ test bu akışları zaten kilitliyor). Gözlem: duraklatma kart seçimi açıkken `P` ile açılabiliyor, panel kartların üstünde çıkıyor ve Devam'la kartlara dönülüyor; sorun değil. Pasif (hareketsiz) oyuncu ara boss'u öldüremez, final bekler; beklenen davranış.
- Betik ölçüm/test için `?debug=` altında `window.__sim`, `__time`, `__save` de açıyor (yalnız `debug` parametresiyle).
- **Telefon performansı** (`scripts/telefon-perf.cjs [kısma] [düşman]`; 390×844, DPR 3, 450 düşman + 200 mermi/sn, CPU 1x/4x kısma): ortam yazılım WebGL kullanıyor, bu yüzden **GPU/dolum süreleri gerçek telefonu temsil etmez**; JS aşamaları ~1 ms'in altında, kare süresini piksel dolumu belirliyor.
  - Önce (rAF FPS, 1x / 4x / 6x): yüksek 16 / 12 / 11; otomatik 28 / 20 / 18 (20 sn sonra hâlâ 1,5x çözünürlükte); düşük 55 / 34 / 28; düşük+30 FPS 60 (yarım iş) / 54 / 33.
  - Bulgu: 3x ekranlı telefonda "yüksek" 2x çözünürlük çiziyor (piksel ~4/9 fazla), otomatik kip kötü karelerde ilk ~30 sn'de üç basamak inebiliyordu.
  - Değişiklik (`core/quality.ts`): (1) hedefin ≥1,8 katı yavaş pencere tek başına basamak düşürür (`AQ.severe`; hafif yavaşlık eski iki pencere kuralıyla); (2) `startLevel`: otomatik kipte başlangıç basamağı cihaza göre (DPR ≥3 ya da ≤4 çekirdek ya da ≤2 GB bellek → 1; ≤2 çekirdek ya da ≤1 GB → 2). Kullanıcı "Yüksek"i seçerse etkilenmez; kare rahatsa otomatik yukarı çıkar. Testler `core/quality.test.ts` (4 yeni).
  - Sonra (1x / 4x): otomatik 35 / 27 FPS, çözünürlük 1,25x'e indi (önce 28 / 20). Düşük ve yüksek profiller aynı.
  - Elenen fikirler: efekt yoğunluğunu daha erken kısmak (görsel kayıp fazla), 30 FPS'i daha erken devreye almak (ölçümde 60 FPS'e yaklaşan cihazları gereksiz yavaşlatır).

### KULLANICI ONAYI BEKLİYOR (S56)
- Gerçek telefonda (özellikle orta/düşük seviye Android): sol üstte yazı görünmüyor mu; Ayarlar'dan "FPS göstergesi" açınca çıkıyor mu?
- Otomatik kalitede ilk 30 sn akıcı mı; başlangıçta çözünürlük düşüğü fark ediliyor mu (netlik)? "Yüksek" ile karşılaştır. Isınma ve pil tüketimi (20 dk run) denenmeli.
- Dikey ve yatay tam run (kartlar, boss, duraklatma, kayıttan devam, ölüm/zafer ekranı) gerçek dokunmayla; ölçümler yazılım GPU'da alındı, gerçek FPS değerleri telefona ait değil.

### S56 devir notu (ikinci tur)
- `npm ci`, 405 test, `npm run build` temiz. `telefon-tur.cjs` (dikey/ölüm, yatay/zafer) yeniden koşuldu: konsol hatası/taşma yok, yeni hata bulunamadı; bu yüzden kod/test değişikliği yok.
- "KULLANICI ONAYI BEKLİYOR (S56)" maddeleri gerçek telefon gerektirdiği için atlandı; açık kalıyor.

## S57 (G1: görsel temel ve okunabilirlik, `CILA_LISTESI.md`)
- **Palet:** oyun alanı rolleri `ui/theme.ts` `PAL`a eklendi (kontur, HUD zemini, tehlike ailesi, boss, ödül, taş, durum tonları `STATUS_TINTS`). `main.ts` ve tüm çizim dosyaları (`view`, `playerView`, `fxView`, `bossView`, `ringView`, `fusionView`, `ghostView`, `dmgView`, `shapes`, `charView`, `screenFx`) artık sabit renk içermiyor; test bunu kilitliyor. Kapsam dışı (bilerek): içerik verisi (`content/*`), harita/karakter/düşman malzeme çizimleri (`mapArt`, `terrainView`, `charArt`, `enemyArt`), sim içindeki hasar türü renkleri.
- **Parlaklık hiyerarşisi:** zemin dekoru `DECOR_ALPHA` 0,7, ortam parçacıkları 0,7, ızgara 0,8 saydamlıkta. Test: her harita × her düşman rengi zeminde ≥ 3:1 ve dekorun en parlak tonundan belirgin parlak.
- **Düşman mermisi:** yuvarlak yerine koyu çerçeveli, dönen dört köşeli sivri yıldız; renk türden değil tehlike ailesinden (düz `shot` kırmızı, güdümlü `shotHoming` turuncu). Oyuncu mermisi yuvarlak + yumuşak hale kaldı (renk körlüğünde şekil ayırır). Oyuncunun **göktaşı hedef işareti kırmızıdan altına** çekildi (kırmızı/turuncu yalnız tehlike).
- **Oyuncu halesi:** karakter renginde yumuşak ışık (toplamalı, 4 katman) + ince halka, r 48, hafif nabız; yalnız renk/kademe değişince yeniden çizilir.
- **Vurulma:** kırmızı kenar vinyeti (0,45 sn), 80 ms kırmızı renk flaşı, standart `hit` sarsıntısı (titreşim önceden vardı). Vinyet tek doku + tek Sprite (`game/screenFx.ts`).
- **Düşük can (< %30):** kenar kalp atışı ritmiyle nabız atar (can azaldıkça hızlanır ve koyulaşır) + yeni `heartbeat` sesi (alçak "lub-dub", müziği hafif kısar). Ritim tek yerde: `game/lowHp.ts`. Ölümsüzde (eğitim) ve run bitince yok.
- **Kamera:** `Camera.follow`: yumuşak takip + yumuşatılmış, en çok 60 birimlik önden bakış (ani yön değişiminde kamera savrulmaz).
- **Sarsıntı standardı:** `core/camera.ts` `SHAKE` tablosu (halka küçük/büyük, vuruş, boss uyarı/evre/ölüm, oyuncu ölümü; genlik + süre). Boss evresi/ölümü ve oyuncu ölümü artık sarsar (ses olaylarından).
- **Azaltılmış hareket:** yeni ayar (Ayarlar → Erişilebilirlik) ya da sistemin `prefers-reduced-motion` tercihi: sarsıntı ×0,3, önden bakış yarım, kırmızı ve beyaz ekran flaşı yok, düşük can nabzı sabit kenar. `settings.reduceMotion` (eski kayıtta yok → kapalı).
- **Işıma tek yerden:** `game/look.ts` `glowLevel(fx)`: efekt yoğunluğu ≥ 0,9 tam, ≥ 0,5 yarım, altı kapalı (düşük kalite basamağı ve "düşük efekt" ayarı). İz ışıması, halka halesi, lav parlaması, oyuncu halesinin ışık katmanı, ışın halesi buna bağlı.
- **Çizgi kalınlığı:** `lw()` ince çizgileri (≤ 2,5) en az 1,5 cihaz pikseline çeker (dünya ölçeği × çözünürlük); 3x telefonda 1–1,25x basamağında ince halkalar/uyarı çizgileri kaybolmuyor. Her karede `setLook` ile güncellenir.
- Test: `game/g1look.test.ts` (15 test). 420 test geçiyor, build temiz.
- Playwright (390×844 ve 844×390, DPR 2; 76 düşman, okçu/büyücü mermileri): önce/sonra görüntüleri karşılaştırıldı, konsol hatası yok. `telefon-perf.cjs 1` (yazılım GPU): yüksek 23 → 21 FPS (ölçüm gürültüsü sınırında), otomatik 53 → 55, düşük 60 → 60; JS aşamaları < 0,15 ms.

### KULLANICI ONAYI BEKLİYOR (S57)
- Gerçek telefonda: düşman mermileri (kırmızı/turuncu yıldız) kendi mermilerinden ilk bakışta ayrılıyor mu? Oyuncu halesi kalabalıkta yeterli mi, fazla mı?
- Vurulma vinyeti/flaşı ve düşük can nabzı + kalp sesi rahatsız edici mi, yeterince fark ediliyor mu? "Azaltılmış hareket" ayarıyla da dene.
- Zemin dekoru fazla mı söndü (harita karakteri kayboldu mu)? Önden bakan kamera baş döndürüyor mu?

## S58 (Y1: perspektif ve derinlik, `CILA_LISTESI.md` bölüm Y)
- Yön kararı (kullanıcı, 2026-12-14): düz neon/vektör yerine "sahte 3D" + gösteriş; Pixi ve kodla üretim kalır, sim'e dokunulmaz. Başka oyunun görünüşü kopyalanmaz.
- **Eğik bakış** (`game/depth.ts`): dünya kabı dikeyde `TILT` 0,8 sıkışır; zemin, iz, halka, boss alanı, aura/kalkan, oyuncu halesi yere yatar. Gövdeler **dik kat**ta: kap ölçeği `1/TILT`, konum `standY(y, yükseklik)` (düşman/boss, oyuncu bedeni + can çubuğu, sandık, hayalet, Çift Gölge bedeni, mermi, düşman mermisi, kıvılcım, taş, hasar sayısı). Döndürme bu katta eğilmeden çalışır; düşman yön açısı ekranda hesaplanır.
- **Ayak = sim konumu**: gövde yarıçap × 0,6 yukarıda, gölge tam ayakta (çarpışma gölgeden okunur). Mermi/kıvılcım 10, taş 5–7 birim yukarıda.
- **Girdi**: joystick/klavye yönü `screenDirToWorld` ile ekranda itilen yöne gider (hız aynı).
- **Görüş**: `tiltedScale`: kısa kenar kuralı aynı; dikeyde görünen yarı yükseklik ≤ 800 birim (390×844'te ~%8 yakınlaşma). `placeGrid`/`mapView.sync` görünür alanı `viewBounds` ile (dikeyde 1/TILT fazla).
- **Y-sıralama**: düşman katında bant (kova, 8 birim) sıralaması, O(n), ayırma yok; parçacık j ← düşman order[j]. Oyuncu okunabilirlik için hep düşmanların üstünde.
- **Gölge**: tek doku (yumuşak elips), tek ParticleContainer; düşman + oyuncu + sandık. Işıma tam değilken (orta/düşük efekt) yalnız oyuncu/elit/boss/sandık.
- **Sis**: `game/horizon.ts` ekranın üst %26'sı harita zemin renginde koyulaşır, alt %12 hafifçe (tek gradyan doku, iki Sprite). Oyuncudan 620–820 birim uzaktaki düşmanlar %35'e kadar söner (dikey ekranda görünür hale gelen doğma halkası kenarda belirerek gelir); boss sönmez.
- Test: `game/depth.test.ts` (8 test: eğim aralığı, ölçek sınırı, görünür alan, girdi izdüşümü, dik kat konumu, bant sıralaması, sis). 428 test geçiyor, build temiz.
- Görüntü: `scripts/gorsel-ekran.cjs <klasör> <etiket>` (yeni; 4 harita × 390×844/844×390, DPR 2, sabit tohum, oyuncu daire çizer). Konsol hatası yok.
- `telefon-perf.cjs 1` (yazılım GPU, 450 düşman): önce yüksek 21 / otomatik 50 / düşük 60 / düşük+30 60 FPS; sonra 19 / 40 / 59 / 60. Ayrıştırma: ufuk sisi ~1,5 FPS, 450 gölge ~6 FPS (yazılım rasterleştiricide dörtgen başına maliyet; boyutu küçültmek değiştirmedi). Bu yüzden gölgeler orta efekt basamağında yalnız önemli gövdelere iniyor; gerçek telefon GPU'sunda farkın çok daha küçük olması beklenir, otomatik kalite gerekirse basamak indirir. JS: düşman aşaması 0,13 → 0,16 ms.
- Zemin hâlâ çok koyu olduğu için gölgeler zor seçiliyor; Y2'deki dokulu zemin ve Y5 tonuyla belirginleşecek. Dekor objeleri (sütun, kaya) Y2'de yükseklik kazanacak.

### KULLANICI ONAYI BEKLİYOR (S58 / Y1)
- Gerçek telefonda eğik bakış: joystick yönü doğal mı (yukarı itince ekranda tam yukarı gidiyor mu)? Baş döndürme ya da "kayma" hissi var mı?
- Eğim miktarı (0,8) yeterli mi, daha eğik mi olsun (0,75)? Gövdelerin yerden yüksekliği (gölge ile beden arası) doğal mı?
- Dikey ekranda üst kenar sisi ve uzak düşmanların sönük gelmesi rahatsız ediyor mu; düşmanlar geç mi fark ediliyor?
- 400+ düşmanlı sahnede FPS (otomatik kalite): Y1 öncesine göre belirgin düşüş var mı?

## S59 (Y2: zemin malzemesi)
- **Dokulu zemin** (`game/ground.ts`, saf piksel üretici; `mapArt.ts` tuvale basar): nokta ızgarası kapandı. Periyodik değer gürültüsü + fbm, Voronoi (lav çatlağı, buz levhası). Malzemeler: bozkır toprak + çimen yaması + çakıl; tapınak şaşırtmalı 128'lik taş döşeme, aşınmış derz, yıpranma; lav bazalt + kızgın kenarlı soğumuş çatlak; buz levha + kar birikintisi. Palet `groundPalette` (harita zemini/ızgarasından + malzeme tonu), hiçbir piksel `light` tonunu aşmaz.
- **Varyasyon**: 512 kesintisiz döşeme + 128 px/640 birimlik "büyük leke" (yalnız koyulaştırır) → tekrar 2560'ta bir. Leke katmanı düşük kademede (ışıma 0) kapalı.
- **Dekor objeleri** (`game/decorArt.ts`): kaya, kırık sütun, kemik, kristal, kuru ağaç; düşman atlasına nötr gri + üstten ışıkla çizilir, harita tonu tint. 190'lık hücre başına deterministik karma, gölet/sütun üstüne düşmez, çarpışma yok. `DecorField` yalnız görünen hücre aralığı değişince yeniden hesaplar. Düşmanlarla aynı ParticleContainer'da, birlikte bant sıralaması (indeks ≥ n → dekor); gölgeli.
- **Arazi**: sütunlar dik (atlasın 128'lik hücresi, kaide/yivli gövde/başlık), y-sıralı; zeminde oturma izi. Lav göleti (hale, kabuk, kızgın iç, adacık) ve buz levhası (kenar gölgesi, üst kenar ışığı, çatlak, yansıma) yeni dilde.
- **Bütçe**: ilk denemede zemin + leke + dekor üç tam ekran döşeme yazılım GPU'da otomatik 40 → 35 FPS'e indirdi; zemin ve dekor çizgileri tek dokuya pişirilince geri geldi.
- Test: `game/y2ground.test.ts` (10 test: periyodiklik, kenar dikişi, determinizm, düşman/element/mermi kontrastı en parlak piksele karşı, zemin aralığı, leke katmanı, dekor hücre sınırı, yerleşim yoğunluğu, dekor sönüklüğü, gölet/sütun dışlama). 438 test geçiyor, build temiz.
- `telefon-perf.cjs 1` (yazılım GPU): Y1 sonrası 19 / 40 / 59 / 60 → Y2 sonrası 18 / 41 / 60 / 60 FPS (yüksek / otomatik / düşük / düşük+30). JS düşman aşaması 0,15 ms.
- Görüntü: 4 harita × dikey/yatay, konsol hatası yok.

### KULLANICI ONAYI BEKLİYOR (S59 / Y2)
- Gerçek telefonda zemin dokuları: harita karakteri belli mi, fazla mı "gürültülü"? Düşmanlar ve mermiler zeminden hâlâ ilk bakışta ayrılıyor mu (özellikle Buz Gölü ve Tapınak)?
- Dekor objeleri (kaya, kemik, kristal, ağaç, kırık sütun) sıklığı ve boyu uygun mu? Kemikler fazla dikkat çekiyor mu?
- Run başında (harita yüklenirken) takılma oluyor mu? Doku üretimi telefonda birkaç yüz ms sürebilir.
- Döşeme tekrarı (aynı desenin tekrar ettiği) fark ediliyor mu?

## S60 (Y3: dolgun gövdeler)
- **Düşmanlar** (`enemyArt.ts`): siluetler aynı, içi koyu dolgu yerine üstten ışıklı dolgu (`SHADE` alt/gövde/üst tonları, sol üst parlama), kontur tür renginde ve inceldi (3,5 → 2,6). Bölünen üç dolgun küre. Atlasa nötr gri, tür rengi tint.
- **Dönme yok** (`view.ts`): ışık hep üstten kalsın diye gövde dönmez; yatay harekete (duruyorsa oyuncuya) göre aynalanır, hızla 0,12 rad ileri eğilir, yürürken r × 0,18 sekme. Simetrik türler (`NO_ROTATE`) aynalanmaz. Elit görünüşte %15 büyük (sim yarıçapı aynı).
- **Boss**: atlasa her boss için evre 1 ve 2 gövdesi (`bossPhase`: parlayan çatlaklar, çekirdek, kopan kabuk); `sim.boss.phase`a göre doku seçilir, evreyle %6/%12 büyür; gölgesi büyük (r/26). Eski yavaş dönüş kaldırıldı.
- **Oyuncu** (`charArt.ts` `drawCharacter`): yandan görünen dik figür: başlık (`CORE_R` beden rengi) + yüz boşluğunda karakter renginde parıltı (r 6) + cüppe (koyu astar, karakter rengi, arkaya savrulan etek) + adım atan ayaklar; aksesuarlar yan görünüşe taşındı (atkı, alev tacı, kristal asa, hız kopyaları, mühür, ikiz küre). Yön yalnız sağ/sol (`cos(dir)`). `PlayerView`: ileri eğilme, adım sekmesi, basışta basıklık, ölçek 1,2; ayaklar gölgede. Hayalet ve Çift Gölge bedeni aynı figür. Menü portresi yeni boya göre ölçeklendi.
- Test: `charArt.test.ts` (Sürat Ruhu kopya filtresi yeni çizime göre; +3 test: ayna, dik duruş, adım), `enemyArt.test.ts` (+3 test: ışık sırası, üç tonun kullanımı, boss evreleri farklı ve hücreye sığar). 444 test geçiyor, build temiz.
- `telefon-perf.cjs 1` (yazılım GPU): Y2 sonrası 18 / 41 / 60 / 60 → Y3 sonrası 18 / 45 / 60 / 60 FPS (fark gürültü sınırında; çizim maliyeti aynı: atlas tek doku).
- Görüntü: 4 harita × dikey/yatay + Sütunlar Tapınağı boss (Silgi Kraliçe, 3. evre) önce/sonra; konsol hatası yok.
- `scripts/gorsel-ekran.cjs` dördüncü argüman: boss evresi (0/1/2) → haritanın ilk boss'u oyuncunun yanına çıkarılır (debug, yalnız görüntü).

### KULLANICI ONAYI BEKLİYOR (S60 / Y3)
- Gerçek telefonda: düşmanlar dolgun hâlleriyle kalabalıkta hâlâ tür tür ayrılıyor mu? Tehlike ilk bakışta okunuyor mu (kontur inceldi)?
- Düşmanların dönmeyip yalnız sağa/sola bakması doğal mı; okçu/koşucu gibi yönlü türlerde nereye gittikleri anlaşılıyor mu?
- Oyuncu figürü (başlık + cüppe) yeterince büyük ve okunaklı mı? Karakterler aksesuarlarından ayırt ediliyor mu? Menüdeki portreler düzgün mü?
- Boss evre değişiminde gövdenin çatlayıp parlaması fark ediliyor mu?

## S61 (Y4: gösteriş — büyü ve ışık efektleri)
- **Bloom** (`game/bloom.ts`): yalnız kalite basamağı 0 + tam ışımada. Dünyanın parlak çocukları (iz/halka, büyü, fxView, birleşim, mermi, kıvılcım, şimşek) görünürlük geçici değiştirilerek ¼ çözünürlüklü RenderTexture'a çizilir (`renderer.render({ container: world, transform: L/4 })`), BlurFilter ile ikinci ¼ dokuya, ekranda ×4 toplamalı Sprite (arayüzün altında). Diğer kademelerde eski sahte ışıma.
- **Halka kapanışı** (`game/spellFx.ts`): zeminde rünlü daire + şok dalgası, dik katta ışık sütunu; element parçaları: ateş alev dilleri, buz düşen kıymık (yerde kırılır), şimşek gökten dallanan yıldırım, boşluk içe dönen yükselen zerreler. Büyüklük `caught/12`. Kademe: 0 yalnız rün + şok, 1 + sütun + yarım parça, 2 hepsi. Tohum olay tick'i (titreme yok).
- **Zemine ışık** (`game/lights.ts`): radyal doku, toplamalı ParticleContainer (320), zemin katında: oyuncu, halka, nova, lav göleti (nefes), mermi ve düşman mermisi (tam: hepsi, yarım: ⅓, düşük: yok).
- **Kıvılcım** (`view.ts`): %30 büyük, `particleShare` tam/orta/düşük = %100/%75/%50 (eski düşük %30), tam ışımada her kıvılcıma geri konuma doğru iz kopyası (katman kapasitesi 2×, sim havuzu aynı).
- `scripts/gorsel-ekran.cjs`: `KALITE=high|low|auto` (kaliteyi sabitler), `BUYU=<sn>` (duraklatılmış sahneye dört elementin halka kapanışını yazar; yalnız görüntü), `HALKA=<ms>` (gerçek kapanışı yakalamaya çalışır; düşman izi bölerse tutmayabilir).
- Test: `game/y4fx.test.ts` (6 test: bloom kademesi, kıvılcım payı, mermi ışığı kademesi, büyü boyutu/parça, element başına çizim ve kademe artışı + ömür sonu, determinizm). 450 test geçiyor, build temiz.
- `telefon-perf.cjs 1` (yazılım GPU): Y3 sonrası 18 / 45 / 60 / 60 → Y4 sonrası 14 / 40 / 60 / 60 FPS. Yüksek kipteki düşüş bloom + 200 mermi ışığından (yazılım rasterleştiricide ikinci çizim); otomatik/düşük etkilenmedi.
- Görüntü: Gece Bozkırı ve Lav Ovası, yüksek kalite, dört element kapanışı önce/sonra + düşük kalite sonra; konsol hatası yok.

### KULLANICI ONAYI BEKLİYOR (S61 / Y4)
- Gerçek telefonda halka kapanışı: rün dairesi, ışık sütunu, element parçaları (alev, buz kıymığı, yıldırım, boşluk zerresi) "gösterişli" mi, fazla mı? Kalabalıkta düşmanları ve düşman mermilerini örtüyor mu?
- "Yüksek" kalitede bloom: güzel mi, yoksa bulanık/aşırı parlak mı? Isınma ve FPS ("Yüksek" ile "Otomatik" karşılaştır).
- Zemin ışıkları (oyuncu çevresi, mermiler, lav) okunabilirliği bozuyor mu?
- "Düşük" kalitede sade sürüm (yalnız rün dairesi + şok dalgası) yeterli mi?

## S62 (Y5: ton ve ortam ışığı) — Y bölümü bitti
- **Karanlık fantastik palet** (`ui/theme.ts`): `bg #0c0a12` (mor-kömür), yüzeyler koyu sıcak mor (`#1b1624`/`#282034`), çizgi sönük bronz-mor, yazılar sıcak parşömen (`#f5efe4`…`#94887a`). PAL: `outline`/`ink`/`track`/`chipBg` yeni tona, yeni `hudEdge #7a6548` (eski bronz). Harita zeminleri koyulaştı (`content/maps.ts`). Tüm kontrast testleri (arayüz ≥ 4,5, oyun alanı ≥ 3) geçiyor.
- **Ortam ışığı** (`game/ambientLight.ts`, `MapDef.light`): harita başına ortam rengi (bozkır soğuk ay ışığı, tapınak sıcak meşale, lav kızıl pus, buz soğuk mavi), sis/ufuk tonu, kenar oranı (0,6). Tek Sprite, çarpma karışımı, oyuncunun dünya konumunda ışık deliği (eğik bakışta elips), yukarısı ayrıca koyu (ufuk). **Yalnız zemin katını karartır** (dünya kabında zemin + arazinin üstünde, ışık/iz/gövdelerin altında): ilk deneme tam ekrandı, Buz Gölü'nde düşman-zemin kontrastı 2,1'e iniyordu (test yakaladı); zemin katına alınınca kenarda kontrast yükseliyor. Dekor objeleri (düşman katında) aynı oranda karartılıyor. Orta/yüksek kademe; açıkken ayrı ufuk sisi çizilmez, düşükte Y1 ufuk sisi haritanın sis tonunda.
- **HUD**: tecrübe çubuğunun altında, can çubuğunun çevresinde ve boss çubuğunda bronz çerçeve; çip/çubuk zeminleri yeni ton. Yazı/çubuk renkleri zeminlerinde ≥ 4,5 (test).
- Test: `game/y5tone.test.ts` (6 test: harita ışığı tanımı, ufuk, ışık deliği, en karanlık kenarda kontrast ≥ 3 ve merkezden düşük değil, HUD ≥ 4,5, palet yönü). 456 test geçiyor, build temiz.
- Görüntü: 4 harita × dikey/yatay, Y öncesi (Y0) / sonrası (Y5) seti + büyü sahnesi (yüksek kalite); konsol hatası yok.

### Y1–Y5 performans tablosu (`telefon-perf.cjs`, 390×844 DPR 3, 450 düşman + 200 mermi/sn, **yazılım GPU**: gerçek telefonu temsil etmez)
| Aşama | yüksek | otomatik | düşük | düşük+30 |
|---|---|---|---|---|
| Y öncesi (G1 sonu) | 21,2 | 49,5 | 60,2 | 60,1 |
| Y1 eğik bakış, gölge, ufuk | 18,9 | 40,1 | 60,0 | 59,9 |
| Y2 zemin, dekor | 18,1 | 40,8 | 60,0 | 60,1 |
| Y3 dolgun gövde | 17,9 | 45,0 | 60,2 | 60,0 |
| Y4 bloom, büyü, ışık | 14,0 | 40,3 | 60,1 | 60,2 |
| Y5 ton, ortam ışığı | 10,5 | 30,7 | 59,5 | 60,0 |
| Y5, CPU 4x kısma | 8,0 | 22,8 | 40,2 | 57,8 |

- Düşük kademe Y boyunca 60 FPS'te kaldı (gölgeler yalnız önemli gövdelerde, bloom/ortam ışığı/mermi ışığı/büyü parçaları yok). JS aşamaları < 0,25 ms (düşman aşaması 0,13 → 0,16 ms); maliyet tamamen piksel dolumu.
- Yüksek/otomatikteki düşüşün kaynakları (ayrıştırarak ölçüldü): 450 gölge ~6 FPS (Y1), bloom + 200 mermi ışığı ~4 FPS (Y4, yalnız yüksek), ortam ışığı ~5 FPS (Y5). Yazılım rasterleştiricide her tam ekran geçiş pahalı; telefon GPU'sunda bu geçişler çok daha ucuz olmalı. Otomatik kip ölçümde 1,25x çözünürlükte kaldı (20 sn'de basamak inmedi) — gerçek telefonda yavaşsa otomatik kalite eşiklerinin (`core/quality.ts` `AQ`) gözden geçirilmesi gerekebilir.

### KULLANICI ONAYI BEKLİYOR (S62 / Y5 ve Y bölümünün tamamı)
- Gerçek telefonda karanlık fantastik ton: menü/kart/duraklatma panelleri (parşömen yazı, koyu mor yüzey) okunaklı ve hoş mu?
- Ortam ışığı: oyuncu çevresindeki aydınlık alan yeterince büyük mü; kenarların kararması düşmanları geç fark ettiriyor mu (düşmanlar kararmıyor, yalnız zemin)? Haritaların renk havası (ay ışığı, meşale, kızıl pus, buz) belli mi?
- HUD bronz çerçeveleri yerinde mi, fazla mı?
- En önemlisi: "Otomatik" kalitede gerçek telefonda FPS ve ısınma. Yazılım GPU'da otomatik 50 → 31 FPS düştü; telefonda belirgin yavaşlama varsa yaz, kademe eşikleri ya da hangi efektin hangi basamakta kapanacağı ayarlanır.

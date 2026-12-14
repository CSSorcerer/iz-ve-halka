# Görsel ve ses cila listesi (S57+)

Amaç: oyun "kötü" görünüyor/duyuluyor; vektör/neon stili tutarlı, tatmin edici ve okunaklı hale getirmek.
Her oturum: 1 grup al, bitirince `[x]` işaretle, NOTLAR.md'ye kısa not yaz, test + build geçsin, aynı dala push et.
Kural: kod ile üretim (dosya/varlık yok), FPS hedefi bozulmasın (`core/quality.ts` kademeleri), telefon dikey+yatay denensin.
Ölçüm: önce/sonra ekran görüntüsü (Playwright `scripts/telefon-tur.cjs`), ses için `?debug` ile olay sırası.

## Önerilen oturum sırası
S57 görsel temel → **Y1–Y5 görsel yön değişimi (S58–S62)** → oyuncu/düşman → S59 efektler → S60 ses efektleri → S61 müzik → S62 arayüz → S63 boss/harita → S64 son pas.

---

## G1. Görsel temel ve okunabilirlik (S57)
- [x] Renk paleti denetimi: `ui/theme.ts` dışındaki sabit renkleri bul, tek paletten çek; düşman/oyuncu/mermi/zemin kontrastı
- [x] Arka plan–ön plan ayrımı: zemin dekorları daha sönük, düşman ve mermi daha parlak (parlaklık hiyerarşisi)
- [x] Düşman mermileri oyuncu mermilerinden belirgin ayrışsın (renk + şekil); tehlikeli şeyler hep kırmızı/turuncu ailesi
- [x] Oyuncu etrafında hafif ışık halkası / konum işareti (kalabalıkta kaybolmasın)
- [x] Hasar alma geri bildirimi: ekran kenarı kırmızı vinyet, kısa renk flaşı, kısa kamera sarsıntısı (ayarlardan kapatılabilir)
- [x] Düşük can uyarısı: kenar nabzı + kalp atışı sesi
- [x] Kamera: oyuncuyu yumuşak takip (lerp), hareket yönüne hafif önden bakma
- [x] Ekran sarsıntısı şiddet/süre standardı (vuruş, boss, ölüm); "azaltılmış hareket" ayarı hepsini kıssın
- [x] Parlama (glow) tek yerden: ucuz sahte glow (üst üste ek mod) ve kalite kademesine göre kapanma
- [x] Piksel/çizgi kalınlığı DPR'a göre ölçeklensin (3x telefonda ince çizgiler kaybolmasın)

## Y. Görsel yön değişimi: "sahte 3D" + gösteriş (S58–S62, kullanıcı kararı 2026-12-14)
Neden: oyun düz 2D neon/vektör görünüyor; kullanıcı türün (Soulstone Survivors benzeri survivor oyunları) derinlik ve gösteriş hissini istiyor.
Sınır: başka bir oyunun karakterleri, sanatı, arayüzü ya da görünüşü kopyalanmaz; yalnız türün genel hissi (derinlik, dolgun gövdeler, dokulu zemin, büyük parlak büyüler, karanlık fantastik ton).
Kurallar aynı: Pixi kalır, her şey kodla üretilir (dosya/varlık yok), sim'e dokunulmaz (yalnız çizim), `core/quality.ts` kademeleri + `game/look.ts` ışıma kademesi, telefon dikey+yatay, `telefon-perf.cjs` önce/sonra, Playwright önce/sonra görüntü, test + build.
Her grup ayrı commit; bitince `[x]`, NOTLAR.md'ye not, `SANAT_YONU.md` ilgili bölümü yeni yöne göre yeniden yazılır. Y bitince G2–G8 bu dile göre sürer.

### Y1. Perspektif ve derinlik (S58)
- [ ] Eğik kamera: dünya katmanında dikey sıkıştırma (~0,75–0,8) ile yukarıdan eğik bakış; gövdeler (oyuncu, düşman, boss, sandık, dekor objeleri) ters ölçekle dik durur, zemin/halka/iz/alan efektleri yere yatar
- [ ] Girdi ve kamera uyumu: joystick yönü, önden bakış, ekran kenarı/görünür alan hesapları (`placeGrid`, mapView.sync) eğime göre
- [ ] Y-sıralama (önde olan üstte) gövde katmanlarında; ParticleContainer içinde ucuz sıralama ya da bant yaklaşımı, maliyeti ölç
- [ ] Gölge: her gövdenin altında yumuşak elips (tek doku, ParticleContainer), boyuta göre; düşük kademede sade
- [ ] Ufuk/kenar sisi: ekranın üst kenarına doğru hafif koyulaşma (derinlik hissi)

### Y2. Zemin malzemesi (S59) — `mapArt.ts`, `terrainView.ts`
- [ ] Nokta ızgarası yerine kodla üretilmiş dokulu zemin: değer gürültüsü (value noise) ile renk/parlaklık varyasyonu, harita başına malzeme (bozkır: toprak+çimen yamaları; tapınak: taş döşeme, aşınmış derz; lav: koyu bazalt + kızgın çatlak; buz: buz levha + kar birikintisi)
- [ ] Döşeme dikişi görünmesin (512 kesintisiz döşeme), harita başına 1–2 döşeme varyasyonu
- [ ] Dekor objeleri yükseklikli ve gölgeli (kaya, kırık sütun, kemik, kristal, kuru ağaç), y-sıralamaya katılır; çarpışma yok (yalnız görsel)
- [ ] Arazi (lav/buz/sütun) yeni malzemeyle aynı dilde; okunabilirlik testi (düşman/mermi kontrastı) yeni zeminde de geçsin

### Y3. Dolgun gövdeler (S60) — `charArt.ts`, `enemyArt.ts`, `bossView.ts`
- [ ] Kontur-çizim yerine dolgu + üstten ışık gölgelendirmesi (açık üst, koyu alt kenar, kenar ışığı/rim), atlasa bir kez çizilir; tür rengi korunur
- [ ] Oyuncu karakterleri: belirgin silüet, pelerin/başlık/silah gibi kodla parçalar, yürüyüşte basit sekme (bob) ve eğilme
- [ ] Düşmanlar: tür başına okunaklı gövde; tehlike hâlâ ilk bakışta okunsun (kırmızı-pembe kenar vurgusu korunur); elit büyük + hale
- [ ] Boss: katmanlı, büyük, evreye göre değişen gövde; zemine düşen büyük gölge

### Y4. Gösteriş: büyü ve ışık efektleri (S61) — `fxView.ts`, `ringView.ts`, `fusionView.ts`, `view.ts`
- [ ] Gerçek bloom yalnız yüksek kademede (parlak katman düşük çözünürlüklü dokuya çizilip bulanıklaştırılır, toplamalı geri eklenir); diğer kademelerde mevcut sahte ışıma
- [ ] Halka kapanışı: yere işlenen parlak rünlü daire + yükselen ışık sütunu + şok dalgası; büyüklükle ölçeklenir
- [ ] Silah/element efektleri dolgun: ateş alevi dili, buz parça yağmuru, şimşek dallanması, boşluk girdabı (yere yatan + dik parçalar)
- [ ] Zemine ışık lekeleri (toplamalı radyal doku): mermiler, patlamalar, lav, oyuncu ışığı zemini aydınlatır
- [ ] Parçacık yoğunluğu ve boyutu artırılır, kalite kademesine bağlı (düşükte %50), havuz sınırı korunur

### Y5. Ton ve ortam ışığı (S62) — `ui/theme.ts`, `content/maps.ts`, `mapArt.ts`
- [ ] Karanlık fantastik palet: PAL oyun alanı rolleri ve harita zemin tonları yeni yöne göre (kontrast testleri güncellenir, geçmeli)
- [ ] Harita başına ortam ışığı rengi ve sis tonu; oyuncu çevresinde ışık (karanlık örtü + ışık deliği, yalnız orta/yüksek kademe)
- [ ] HUD (can/XP çubuğu, element çipi, boss çubuğu) yeni tonla uyumlu, okunabilirlik ≥ 4,5
- [ ] Son kontrol: 4 harita × dikey/yatay önce/sonra görüntü seti, `telefon-perf.cjs` tablosu NOTLAR.md'ye

---

## G2. Oyuncu ve karakterler (S58)
- [ ] Her karakter için ayırt edici silüet + renk; idle nefes alma animasyonu
- [ ] Hareket animasyonu: yön eğimi (squash/stretch), hızlanma/duruşta küçük esneme
- [ ] Hareket izi (trail) tutarlılığı: `game/trail.ts` rengi karaktere göre, hıza bağlı uzunluk
- [ ] Dokunulmazlık (iframe) yanıp sönmesi daha okunaklı
- [ ] Seviye atlama: oyuncu çevresinde genişleyen halka + parıltı, sönük zemin pulsu
- [ ] Silah/halka yükseltme göstergeleri oyuncu etrafında görünsün (evrim hissi)
- [ ] Ölüm animasyonu: parçalanma/dağılma, yavaşlama (kısa slow-mo), sonra ekran
- [ ] Yeniden doğma (revive) efekti: ışık patlaması + sesli vurgu

## G3. Düşmanlar (S58–S59)
- [ ] Düşman türü başına net silüet ve renk kodu; elit/miniboss ayrı hale ve boyut
- [ ] Doğma (spawn) animasyonu: sönükten belirme + halka; aniden belirme olmasın
- [ ] Vuruş geri bildirimi: kısa beyaz flaş, geri itme hissi, küçük titreşim
- [ ] Ölüm efekti türüne göre: parçacık patlaması, renk, kısa kalıntı lekesi (zeminde kısa süre)
- [ ] Saldırı öncesi uyarı (telegraph) çizgisi/dairesi her güçlü saldırıda aynı dilde
- [ ] Zehir/donma/yanma durum efektlerinin düşman üstünde ikon veya renk tonu
- [ ] Kalabalıkta üst üste binme: z-sıralama (yakın alt, uzak üst) ve çok hafif gölge
- [ ] Düşman sağlık çubuğu yalnız hasar görünce/elitlerde

## G4. Efektler ve partiküller (S59)
- [ ] Mermi türü başına iz ve çarpma efekti (kıvılcım, dalga, buz kırılması, ateş)
- [ ] Kritik vuruş: büyük sayı + kısa duraksama (hit-stop 40–60 ms), özel parıltı
- [ ] Hasar sayıları (`dmgView.ts`): okunaklı font, yukarı süzülme + sönme, birikme/birleştirme, kritik rengi, taşma yok
- [ ] Gem/XP toplama: mıknatıs çekimi hissi, toplanınca küçük parıltı, kombo zinciri görseli
- [ ] Kombo sayacı: büyüdükçe renk/boyut, kopunca yumuşak sönme
- [ ] Halka (ring) efekt dili: ateş/buz/boşluk/yıldırım ayrı doku hissi (`ringView.ts`)
- [ ] Füzyon (`fusionView.ts`): birleşme anında zaman yavaşlaması + ışık patlaması
- [ ] Parçacık havuzu sınırı ve kalite kademesine bağlı yoğunluk (düşük kademede %50)
- [ ] Çarpışma/patlama alan etkisi için yarıçapı gösteren geçici halka
- [ ] Sandık açılma, evrim, kart seçimi için ödül efekti (konfeti/kıvılcım)

## G5. Ses efektleri (S60) — `core/audio.ts`, `game/sfxWatch.ts`
- [ ] Her olay için ses denetimi: dinle-kıyasla tablosu (vuruş, ölüm, gem, kritik, kombo, seviye, kart, sandık, hasar, boss)
- [ ] Vuruş sesine rastgele perde/süre değişimi (tekrar yorgunluğu), ağır/hafif silah ayrımı
- [ ] Kombo perdesi: yükselen ölçekte, tavan ve yumuşak sıfırlama
- [ ] Gem toplama: hızlı toplamada yükselen arpej
- [ ] Hasar alma: kısa alçak darbe + hafif filtre kapanması ("boğuk" an)
- [ ] Düşük can: kalp atışı döngüsü, sesin diğer katmanları hafif kısılsın
- [ ] Seviye atlama ve kart açılışı: net "ödül" sesi, kısa ve temiz (kulakta tıkırtı olmasın)
- [ ] Boss uyarı/faz/ölüm: ayrı, uzun, sinematik sesler; boss ölümünde sessizlik + patlama
- [ ] Menü/buton tık sesleri, geri tuşu, açılır panel, kilit/başarım açılışı
- [ ] Stereo konum: sesin ekrandaki yatay konuma göre pan'i (hafif)
- [ ] Ses sınırlayıcı (limiter/compressor) ile patlamalarda çatlama olmasın; ana ses seviyesi ayarı gözden geçirilsin
- [ ] Ses ayarları: efekt/müzik ayrı kaydırıcı, titreşim (haptic) tercihi
- [ ] Telefonda ses kilidi: ilk dokunuşta açılış, sekme arka plana gidince susma, dönüşte devam

## G6. Müzik (S61) — `core/music.ts`, `core/ambience.ts`
- [ ] Parçaların ayrı dinlenip melodi/armoni kalitesi: tekrar eden, sıkıcı kalıpları çeşitlendir (varyasyon ölçüleri)
- [ ] Her harita için ayırt edici ton, tempo, enstrüman (bozkır/tapınak/lav/buz)
- [ ] Dinamik katman geçişleri: sürü yoğunluğu + boss + düşük canla yumuşak
- [ ] Boss ve final müziğine giriş (build-up) ve çıkış geçişi
- [ ] Menü müziği: sakin, döngü dikişi duyulmasın
- [ ] Zafer/yenilgi parçaları: kısa, duygulu, ardından sessizlik
- [ ] Ortam sesi (`ambience.ts`): rüzgar, lav çıtırtısı, buz çatlağı; müzikle çakışmasın
- [ ] Müzik ses seviyesi efektlere göre ducking (boss ölümü, seviye atlama anında düşsün)
- [ ] Müzik CPU maliyeti ölçümü; düşük kademede arpej/davul katmanını sadeleştir

## G7. Arayüz ve geçişler (S62) — `ui/*`, `ui/theme.ts`
- [ ] Menü görsel yenileme: arka plana yavaş hareketli parçacık/yıldız, logo parıltısı
- [ ] Menü geçişleri: panel kayma/solma animasyonları, süreler tutarlı (150–250 ms), easing standardı
- [ ] Buton durumları: basılı, devre dışı, odak; basınca küçük ölçek animasyonu + ses
- [ ] HUD sadeleştirme: can/XP çubuğu stili, sayı yazı tipi, kenar boşlukları, çentik güvenli alan
- [ ] XP çubuğu dolunca parıldama; seviye numarası değişim animasyonu
- [ ] Kart seçimi: kartların giriş animasyonu (sırayla), nadirlik rengi/çerçeve/parıltı, seçilen kartın büyüyüp sönmesi
- [ ] Run sonu ekranı: sayıların sayarak artması, rekor vurgusu, kazanılan ödüllerin sırayla açılması
- [ ] Başarım/kilit açılış bildirimi (toast) tutarlı stil
- [ ] Duraklatma paneli: bulanık/karartılmış arka plan, net düğme boyutları (≥44 px)
- [ ] Yazı tipi hiyerarşisi (başlık/gövde/sayı), okunabilirlik (küçük ekran, kontrast ≥ 4.5)
- [ ] Ayarlar sayfası düzeni, grup başlıkları, "azaltılmış hareket/titreşim" bölümü
- [ ] Yükleme/ilk açılış: kısa logo animasyonu, tutarlı geçiş
- [ ] Öğretici (tutorial) ipuçlarının görsel dili ve zamanlaması

## G8. Boss ve harita (S63)
- [ ] Boss girişi: ekran kararması, isim şeridi, kısa kamera zoom, uyarı sesiyle senkron
- [ ] Boss can çubuğu: faz işaretleri, hasar alınca beyaz iz
- [ ] Boss faz geçişi: gövde renk/şekil değişimi + dalga efekti
- [ ] Boss ölümü: yavaşlatma, zincirleme patlamalar, ödül yağmuru
- [ ] Harita zemini (`mapArt.ts`, `terrainView.ts`): hafif paralaks/derinlik, hareketli detaylar (yıldız, kıvılcım, kar), döşeme dikişi görünmesin
- [ ] Harita tehlikeleri (lav, buz) net sınır, yaklaşınca uyarı rengi, hafif animasyon
- [ ] Harita sınırı ve dışı: sis/karartma ile bitiş hissi
- [ ] Gün/gece veya dalga ilerlemesine göre ışık/renk tonu kayması (sakin)

## G9. Performans ve erişilebilirlik (her oturumda kontrol)
- [ ] Yeni efektler `quality.ts` kademelerine bağlı (yüksek/orta/düşük); düşükte kapalı/sade
- [ ] `telefon-perf.cjs` önce/sonra; JS aşaması < 1 ms hedefi bozulmasın, nesne ayırma (GC) olmasın (havuz)
- [ ] Renk körlüğü: düşman/oyuncu mermisi yalnız renkle ayrılmasın (şekil/parlaklık farkı)
- [ ] "Azaltılmış hareket" ve "titreşim kapalı" ayarları tüm yeni efektlere uygulansın
- [ ] Sesi kapalı oynanabilirlik: kritik uyarıların görsel karşılığı var mı kontrol et

## G10. Son pas (S64)
- [ ] Baştan sona tam run (dikey+yatay, 4 harita, her boss) görsel/ses tutarlılık turu
- [ ] Ses seviyesi dengesi: efekt/müzik/ortam/arayüz tek karışım tablosu
- [ ] Küçük hatalar listesi: titreme, kesilen animasyon, yanlış z-sırası, kalıcı kalan efekt
- [ ] Yol haritası maddelerini `[x]` yap, NOTLAR.md'ye özet, gerçek telefon onay listesi hazırla

---

## Gerçek telefon onay listesi (kullanıcıya)
- [ ] Her grup sonunda: görünüm net mi, ses çatlıyor mu, ısınma/pil, akıcılık (orta seviye Android dahil)

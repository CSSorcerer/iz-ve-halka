# İz ve Halka: Yol haritası (kendi telefonunda oynanacak tam sürüm)

> **Hedef:** Tek bir amaç: oyunun **tam sürümünü yapıp kendi telefonunda oynamak**.
> **Kapsam dışı:** Mağaza, para kazanma, reklam, satın alma, hesaplar, analitik, farklı platformlar. Hiçbiri yok.
> **Tür:** Survivors / bullet heaven. Hareketle halka çizme mekaniği oyunun merkezinde.
> **Ekip:** Sen (yapımcı, test eden, karar veren) ve Claude (kod, içerik, araçlar).
> **Prototip:** https://claude.ai/artifact/TE32mV3J5w8MAiC7RZpPLd

---

## Yeni oturumda nasıl devam edilir

Yeni Claude oturumuna şunu yaz:

```
YOL_HARITASI.md dosyasını oku. İşaretlenmemiş ilk maddeden devam et.
Bitirdiklerini [x] yap, bana telefonda test edeceğim linki ver.
```

**Kurallar**

- Bu dosya projenin tek doğru kaynağı. Karar ve değişiklikler buraya işlenir.
- Her oturumda birkaç madde bitirilir, sen telefonda denersin, geri bildirimini yazarsın.
- Kapsam dışı bir fikir çıkarsa `Sonra` listesine yazılır, yapılmaz.

---

## Nasıl oynayacaksın

- Oyun bir **web oyunu** olacak. Telefonunun tarayıcısında bir linkten açılır.
- Tam ekran ve uygulama gibi açılması için tarayıcıdan "Ana ekrana ekle" yaparsın. Kurulum, mağaza ve hesap gerekmez.
- Kayıtlar telefonda saklanır.
- Her güncellemede aynı link yenilenir, sen sayfayı yenilersin.

---

## Teknik kararlar

| Konu | Seçim | Neden |
|---|---|---|
| Dil | **TypeScript** | Tip güvenliği, büyük projede hata azaltır |
| Render | **PixiJS** (WebGL) | Yüzlerce düşmanı mobilde akıcı çizer |
| Derleme | **Vite** | Hızlı, basit |
| Mimari | Hafif **ECS** + object pool | Çok düşmanda performans |
| Test | **Vitest** + **Playwright** | Telefon olmadan da hata yakalamak için |
| Barındırma | **GitHub Pages** | Ücretsiz, her güncellemede otomatik yayın |
| Kayıt | Tarayıcı yerel depolama (JSON, sürüm numaralı) | Basit ve yeterli |

---

## AŞAMA 0: Hazırlık

- [x] GitHub hesabını Claude'a bağla (telefondan yapılabilir)
- [x] `iz-ve-halka` adlı repo aç
- [x] Bu dosyayı repoya ekle
- [x] GitHub Pages'i aç, telefondan açılan test linkini al

---

## AŞAMA 1: Teknik altyapı

- [x] Vite + TypeScript + PixiJS iskeleti
- [x] Klasörler: `core/` (döngü, ECS, matematik), `game/` (sistemler), `content/` (veri), `ui/`
- [x] **Sabit adımlı oyun döngüsü** (60 Hz mantık, akıcı render)
- [x] **Tohumlu rastgele sayı üreteci** (hata tekrarı için)
- [x] ECS çekirdeği ve **object pool** (düşman, mermi, partikül, yazı, tecrübe taşı)
- [x] **Uzamsal ızgara** ile hızlı çarpışma ve yakın düşman bulma
- [x] Ekran ölçekleme: dikey/yatay, çentik (safe area), tam ekran
- [x] Girdi: dokunmatik yüzen joystick
- [x] Ses motoru (Web Audio, ses havuzu, aynı anda çalan ses sınırı) (S41: `core/audio.ts`)
- [x] Kayıt sistemi (sürüm numaralı JSON)
- [x] **Veri odaklı içerik**: düşman, yetenek, harita tanımları ayrı dosyalarda, kod değiştirmeden denge ayarı yapılabilsin
- [x] Debug paneli: FPS, varlık sayısı, ölümsüzlük, seviye atlatma, düşman çağırma, zaman hızlandırma
- [x] GitHub Actions: test, derleme, GitHub Pages yayını
- [x] **Bot oyuncu testi**: oyunu 10 dakika otomatik oynayıp hata ve FPS raporu çıkaran script

---

## AŞAMA 2: Çekirdek oynanış

### Hareket ve his
- [x] Yüzen joystick: ölü bölge, hızlanma eğrisi
- [x] Kamera takibi, büyük vuruşta hafif sarsıntı (ayarlardan kapatılır)
- [x] Hasar alınca kısa dokunulmazlık, kırmızı flaş, titreşim (S12/S13; S14: hasar gövdesi görünenden küçük)

### İz ve Halka (ana mekanik)
- [x] İz noktaları ve iz süresi
- [x] Segment kesişimiyle halka tespiti, minimum alan eşiği
- [x] Nokta-poligon testiyle hızlı içerideki düşman bulma
- [x] Halka gücü: temel × yakalanan düşman bonusu × yükseltmeler
- [x] **Kapatma yardımı**: iz ucu eski noktaya yaklaşınca halka otomatik kapanır (mobilde çok önemli)
- [x] Kapatma ipucu çizgisi (ayarlardan kapatılabilir)
- [x] Halka kapanış efekti: flaş, ses, titreşim (flaş + titreşim + sarsıntı S07'de, element efektleri S09'da; ses S41)
- [x] **Halka zinciri (kombo)**: 3 saniye içinde art arda halkalar çarpanı artırır
- [x] İz silen düşmanlar ve izi koruyan yükseltmeler (S22: Silgi düşmanı var; izi koruyan yükseltme eksik) (S51: Mühürlü İz kartı, silinen izin %20/seviye kadarını korur, üst sınır %60)
- [x] "Basit halka" modu (kapanma mesafesi daha geniş) (S07 motor, S15 ayar menüsü, S17 erişilebilirlik bölümü)

### Savaş
- [x] Otomatik silah sistemi (hedef seçimi, bekleme süresi, mermi davranışları)
- [x] Hasar tipleri: fiziksel, ateş, buz, şimşek, boşluk
- [x] Durum etkileri: yanma, donma, sersemleme, çekilme, zayıflama
- [x] Kritik vuruş, zırh, direnç
- [x] **Okunabilir hasar sayıları**: birleştirilmiş, büyük vuruş öne çıkan (S43: aynı düşmana gelen vuruşlar tek sayıda toplanır, halka toplamı ortada büyük, kritik sarı; ayar Kapalı/Az/Hepsi)
- [x] Tecrübe taşları, mıknatıs, taş birleştirme

### Run akışı
- [x] Run süresi **10 dakika** (normal) ve 5 dakika (hızlı mod) (S52)
- [x] Dalga yöneticisi: zaman çizelgesine göre düşman tipi, sayısı, formasyonu
- [x] Formasyonlar: çember dalgası, duvar, yılan sürüsü, elit + muhafızlar (S10 + S23)
- [x] Düşman tavanı: tavan dolunca düşmanlar **elit düşmana birleşir**
- [x] Ara boss (dakika 5) ve final boss (dakika 9–10) (S30: her haritada bir ara + bir final; Bozkır: Mühür Bekçisi / Kadim, Tapınak: Taş Muhafız / Silgi Kraliçe, Lav: Magma Ana / Sonsuz Yılan, Buz: Kırağı Devi / Ayna)
- [x] Seviye atlama: 3 kart, 1 yeniden çekme, 1 kaldırma hakkı (S11)
- [x] Sandıklar: elit düşmandan düşer, yükseltme verir (S23: gerçek elit kesin, birleşme eliti %15; açılınca "SANDIK" kart seçimi)
- [x] Run sonu ekranı: hangi yetenek ne kadar hasar verdi, istatistikler (S13)
- [x] Duraklatma, sekmeden çıkınca otomatik duraklatma, run'ı kaydedip devam etme (S13)

---

## AŞAMA 3: İçerik

### Elementler ve birleşimler
- [x] 4 temel element: Ateş, Buz, Şimşek, Boşluk (halka elementi olarak S09'da; silah elementleri S08'de vardı)
- [x] **Birleşimler** (iki halka üst üste binerse ya da Çift element yükseltmesiyle) (S18):

| | Buz | Şimşek | Boşluk |
|---|---|---|---|
| **Ateş** | Buhar patlaması (kör eder, iter) | Plazma (iz yanar, uzun süre hasar) | Kara güneş (çeker ve yakar) |
| **Buz** | | Kristal (donmuşlar kırılınca parça saçar) | Mutlak sıfır (alanı tamamen dondurur) |
| **Şimşek** | | | Fırtına gözü (halka 3 sn dönen girdaba dönüşür) |

- [x] Her birleşimin kendine özel efekti, sesi ve hasar profili (S18: efekt + hasar profili; ses S53: `FUSION_VOICES`, birleşim başına ayrı kodla üretilen ses)

### Karakterler (6 adet, her biri izi farklı kullanır)
- [x] **Gezgin**: dengeli, başlangıç karakteri (S25)
- [x] **Kor Rahibe**: izi yerde yanar, halka gücü düşük (S25)
- [x] **Buz Çizeri**: izi uzun kalır, yavaş hareket eder (S25)
- [x] **Sürat Ruhu**: çok hızlı, izi kısa, küçük ve sık halkalar (S26)
- [x] **Mühürcü**: halkaları kalıcı tuzağa dönüşür (en fazla 2) (S26)
- [x] **Çift Gölge**: ikinci gölge izi, iki iz birbirine bağlanınca halka (S26)
- [x] Her karakter için: başlangıç silahı, pasif yetenek, açılma koşulu (S25/S26)

### Yetenekler
- [x] 12 aktif silah (her biri 5 seviye) (S19)
- [x] 12 halka yükseltmesi (Yankı, Yayılım, Dikenli iz, Halka şifası, Çift element...) (S20)
- [x] 10 pasif (hız, can, mıknatıs, bekleme süresi, alan...) (S11/S14/S20)
- [x] **Evrimler**: silah + belirli pasif maks seviye olunca güçlü forma dönüşür (en az 8) (S21)
- [x] Kartlarda sinerji etiketleri (S21)

### Düşmanlar (en az 16)
- [x] Temel: Sürüngen, Koşucu, Tank, Silgi (S22)
- [x] Menzilli: Okçu, Büyücü (mermileri parlak ve okunaklı) (S22)
- [x] Halka karşıtları: Bölünen, Kalkan Taşıyıcı, Sıçrayan (S22)
- [x] Destekçiler: Şifacı, Hızlandırıcı totem (S22)
- [x] Her harita için 3–4 özel düşman (S23: imza düşmanları Gölge Kurt, Taş Bekçi, Magma Böceği, Buz Kayıcı; listeler `maps.ts`, haritalar S27/S28)
- [x] Elit varyantlar: büyük, renkli aura, sandık düşürür (S23)

### Bosslar (her haritada 1 ara + 1 final)
- [x] **Mühür Bekçisi**: sadece halkayla tam hasar alır (S12)
- [x] **Silgi Kraliçe**: arenadaki izleri siler (S29: Sütunlar Tapınağı finali; çevresinde silgi halesi, izi silen uyarılı bölge, Silgi çağırır)
- [x] **Ayna**: senin izini taklit eder (S29: Buz Gölü finali; son halkanın şeklini oyuncunun üstüne uyarılı bölge olarak kopyalar, Yansıma kırıkları çağırır)
- [x] **Sonsuz Yılan**: ancak kendi etrafında halka çizilirse sersemler (S30: Lav Ovası finali; dönüşü sınırlı baş + 16 parçalı gövde, başı içine alan halka 3 sn sersemletir)
- [x] Her boss: saldırı uyarısı, 2–3 faz, özel müzik (uyarı + faz sistemi S12; müzik S42: ara boss parçası ve ayrı final boss parçası; boss başına ayrı parça yok)

### Haritalar (4 adet, arazi mekaniğe etki eder)
- [x] **Gece Bozkırı**: açık alan, öğretici harita (S27)
- [x] **Sütunlar Tapınağı**: etrafında dönmesi kolay sütunlar (S27)
- [x] **Lav Ovası**: lavda iz iki kat uzar ama hasar alırsın (S28)
- [x] **Buz Gölü**: kaygan zemin, kayarken büyük halkalar (S28)
- [x] Her harita: zemin, dekor, ortam sesi, renk paleti (S27/S28: zemin rengi + arazi çizimi; S39: dekor döşemesi + ortam parçacıkları `game/mapArt.ts`; ses S42; ortam sesi S54 `core/ambience.ts`)

---

## AŞAMA 4: İlerleme ve tekrar oynanabilirlik

- [x] **Meta ilerleme seçenek kazandırır**: yeni karakter, silah, harita, element (S25–S28 karakter/harita, S32 Keşif dalı 5 silah + 4 yetenek, Element Ustası başlangıç elementi)
- [x] Kalıcı stat artışları en fazla %20–25 (S31 tasarım: META_TASARIM.md, ağaç doluyken her güç statı ≤ %12,5, silah hasarı düğümü yok; S32 bot ölçümü: dolu ağaçla ortalama yaşama değişmedi, 4 tohumda 1 zafer)
- [x] Ruh Ağacı: ~40 düğüm, sıfırlanabilir (S31 tasarım, S32 menü paneli + koşuya uygulama + run sonu ruh)
- [x] **Mühür seviyeleri** (zorluk 1–10): her seviye yeni bir kural (S33: `content/runRules.ts` SEALS, menüde Mühür paneli, zaferle sonraki seviye açılır)
- [x] **Run kuralı kartları**: her run başında 1 rastgele kural (S33: 8 kural, menüden başlayan ölümlü run başında 3 kuraldan seçim, `?rule=`)
- [x] **Günlük mücadele**: her gün aynı seed, kendi rekorunu kır (S34: tarihten tohum, karakter, harita, kural; günün ilk run'ı ruh ×1,5; `?daily=1`)
- [x] Başarımlar (oyun içi liste) (S34: 23 başarım, `content/achievements.ts`, her biri 10–50 ruh)
- [x] Kodeks: düşman, silah ve evrim ansiklopedisi (S24 metinler; S34 arayüz: karşılaşılan girdi açılır, 56 girdi)
- [x] **Yankı sistemi**: önceki run'ın build'i sonraki run'da hayalet müttefik (S35: `game/ghost.ts`; en çok hasar veren silahla ruh oku, en çok kullanılan elementle yankı halkası, ömür önceki sürenin %60'ı)

---

## AŞAMA 5: Arayüz

- [x] Ana menü: Oyna, Karakterler, Ruh Ağacı, Kodeks, Ayarlar (S15: Oyna + Ayarlar çalışır, diğer üçü "yakında" pasif)
- [x] Tek elle oynanabilen dikey düzen, önemli butonlar başparmak bölgesinde (S55)
- [x] Yatay mod desteği (S55b: menü/panel taşması, joystick yeniden konum, döndürmede bırakma)
- [x] Seviye atlama kartları: büyük, okunaklı, yanlış dokunmaya karşı kısa kilit (S11)
- [x] **İlk açılış eğitimi** (60 saniye) (S16: 4 adım, atlanabilir, yalnız ilk run)
- [x] Ayarlar: ses, müzik, titreşim, ekran sarsıntısı, hasar sayıları, efekt yoğunluğu, FPS (30/60), joystick tipi (S15; ses/müzik değeri kayıtlı, motor S41; hasar sayıları ayarı S43)
- [x] Dil: **Türkçe** (metinler dosyadan okunur, İngilizce sonradan eklenebilir)
- [x] Erişilebilirlik: renk körlüğü modu (elementlerde şekil farkı), yazı boyutu, sol el modu (S17)

---

## AŞAMA 6: Görsel ve ses

### Görsel
- [x] Stil: **parlak "neon gece" vektör stili**, kodla üretilebilir, okunaklı, hafif (S36: `SANAT_YONU.md`)
- [x] Renk dili: düşman tehlikeleri parlak ve konturlu, oyuncu efektleri yarı saydam (S36: rol paleti, görsel hiyerarşi, kontrast testleri; çizimlere uygulanması S37–S40)
- [x] Karakter ve düşman çizimleri (tek texture atlas) (S37: 6 karakter `game/charArt.ts`; S38: 18 düşman + 8 boss siluet atlası `game/enemyArt.ts`, tek draw call)
- [x] Animasyonlar: yürüme, vurulma, ölüm, boss fazları (S37: oyuncu; S38: düşman yöne dönme, boss evresinde renk ısınması, mühür parçası/dönüş artışı, yılan pulları)
- [x] Partikül sistemi (toplam partikül sınırlı) (S40: kıvılcımlar toplamalı karışım, ortam parçacıkları S39, yoğunluk ayarı)
- [x] Shader efektleri: halka parlaması, donma, boşluk bükülmesi, ekran flaşı (S40: tam ekran filtre yerine toplamalı çizim, `game/fxView.ts`; FPS değişmedi)
- [x] UI tasarım sistemi: renkler, yazı tipleri, buton ve kart bileşenleri (S36: `ui/theme.ts`, `?rehber=1`; S43: panel geçiş animasyonları, ekran örtüsü, run sonu ekranı yenilendi)

### Ses
- [x] Ses efektleri: halka kapanma (kombo arttıkça perde yükselir), her element, vuruş, seviye atlama, boss (S41: prosedürel sentez, harici dosya yok)
- [x] Müzik: menü, her harita, boss, zafer, yenilgi (ücretsiz lisanslı paketlerden) (S42: dosya yerine kodla üretilen parçalar, lisans gerekmiyor)
- [x] Dinamik müzik: sürü yoğunluğuna göre katman (S42: 4 katman, histerezisli)
- [x] Ses karışımı: çok ses çalınca öncelik ve kısma (S41: en çok 12 ses, öncelik, aralık ve kısma)

---

## AŞAMA 7: Performans (telefonunda akıcı)

- [ ] Hedef: **senin telefonunda** sabit 60 FPS (ilk ölçümle gerçek hedef belirlenir; S44: masaüstü ölçümü bütçenin çok altında, telefon ölçümü sende)
- [x] Sahnede en fazla 400 düşman, 600 mermi, 1500 partikül (havuz sınırları 512/768/1500; S44: 500 düşman + saniyede 600 mermi yük testinde ölçüldü)
- [x] Sprite batching, draw call ölçümü (S44: oyunda kare başına 8–14 draw call; düşman/mermi/partikül/ortam tek ParticleContainer çağrısı)
- [x] Oyun sırasında sıfır bellek ayırma (S44: oyun kodu ayırmayı neredeyse sıfıra indirdi; kalan ~30 KB/sn Pixi içi, birkaç dakikada bir küçük GC)
- [x] Isınma ve pil: 30 FPS modu, otomatik kalite düşürme (S45: `core/quality.ts`; çözünürlük → efekt → 30 FPS basamakları, düşük pilde 30 FPS, 90/120 Hz ekranda 60 üstü çizim yok)
- [x] Hızlı yükleme, küçük dosya boyutu (S55: ölçüldü; WebGL tercihi ile WebGPU parçası inmiyor, gerisi zaten bölünmüş; bkz. NOTLAR)
- [x] Telefonda FPS ölçüm göstergesi (S44: `?debug=1` yazısında FPS, %95 kare süresi, takılma sayısı ve en pahalı iki aşama)

---

## AŞAMA 8: Test ve cila

- [x] Birim testler: halka tespiti, hasar formülleri, kayıt geçişleri (`game/trail.test.ts`, `game/combat.test.ts`, `core/save.test.ts` + `save46.test.ts`; toplam 374 test)
- [x] Bot oyuncu testi: her güncellemede otomatik 10 dakikalık run
- [ ] **Senin oynaman**: her aşamadan sonra telefonda test, geri bildirim, düzeltme
- [x] Kesinti testleri: arama gelmesi, sekme değiştirme, ekran kapanması, düşük pil (S46: tarayıcıda benzetimle; gerçek telefonda arama testi sende)
- [x] Denge: karakter, silah ve evrimlerin kazanma oranları dengelenir (S47: ölçüldü; S48: 6 ölçüm turuyla ayarlandı, `KAZANMA_ORANLARI.md`)
- [ ] Hata düzeltme turu
- [ ] Son oynanış turu: baştan sona tüm haritaları, bossları ve karakterleri oyna

---

## Kilometre taşları

| # | Kilometre taşı | Bitti sayılması için | Tahmini süre |
|---|---|---|---|
| M1 | **Altyapı** | Boş arena, 300 düşman, telefonda akıcı, link çalışıyor | 1–2 hafta |
| M2 | **Dikey dilim** | 1 harita, 1 karakter, 4 element, 10 yetenek, 1 boss, tam run. "Eğlenceli mi?" testi geçildi. | 3–4 hafta |
| M3 | **İçerik tamam** | 4 harita, 6 karakter, tüm düşman ve bosslar, ilerleme sistemi | 6–8 hafta |
| M4 | **Cila** | Görsel, ses, efektler, performans hedefi tutuyor | 4–6 hafta |
| M5 | **Tam sürüm** | Baştan sona oynanabilir, dengeli, hatasız | 2–3 hafta |

**Toplam:** yarı zamanlı çalışmayla yaklaşık **4–6 ay**.

---

## Riskler

| Risk | Önlem |
|---|---|
| Halka çizmek telefonda zor ya da yorucu gelir | M2'de test et. Kapatma yardımı ve basit halka modu. Gerekirse mekaniği sadeleştir. |
| Çok düşmanda telefon ısınır, kasar | Erken performans hedefi, düşman tavanı, 30 FPS modu |
| Görsel kalite yetersiz kalır | Vektör/neon stil, tutarlı renk dili, cila aşamasına yeterli süre |
| Kapsam büyüyüp oyun bitmez | Kilometre taşları dışına çıkma, yeni fikirler `Sonra` listesine |
| Oturumlar arası bilgi kaybolur | Her şey GitHub reposunda ve bu dosyada, her oturum buradan devam eder |

---

## Sonra (şimdilik yapılmayacak)

- Başka cihazlar, mağazalar, para kazanma, reklam, satın alma
- Co-op mod
- Kullanıcı yapımı kurallar ve modlar

---

## Karar günlüğü

| Tarih | Karar |
|---|---|
| 2026-12-13 | Godot yok. TypeScript + PixiJS, web oyunu. |
| 2026-12-13 | Ana mekanik: İz ve Halka. Web prototipi yapıldı. |
| 2026-12-13 | Geliştirme telefon + Claude bulut oturumları + GitHub ile yapılacak. |
| 2026-12-13 | Tek hedef: tam sürümü kendi telefonunda oynamak. Platform, mağaza ve para kazanma konuları tamamen çıkarıldı. |
| 2026-12-13 | Halka (S07): kesişim + kapatma yardımı (30 birim, kompaktlık ≥ 0,55), küçük döngüler izden kesilir, iz hep basit kalır. Ayarlar `content/ring.ts`. KULLANICI ONAYI BEKLİYOR (NOTLAR.md > S07). |
| 2026-12-13 | Halka elementleri (S09): her halka seçili elementle kapanır (varsayılan otomatik döngü Ateş→Buz→Şimşek→Boşluk; HUD'daki göstergeye dokunarak sabitlenir). Zincir: 3 sn pencere, halka başına +%15, en çok ×2,5. Ayarlar `content/ring.ts`. KULLANICI ONAYI BEKLİYOR (NOTLAR.md > S09). |
| 2026-12-13 | Mimari (S03): arketip başına SoA havuz (ECS), hash'li uzamsal ızgara, sfc32 tohumlu RNG, Pixi'den bağımsız deterministik Sim, ParticleContainer ile çizim. Ayrıntı NOTLAR.md > S03. |
| 2026-12-13 | Boss (S12): boss havuzda `boss` bayraklı düşman, `BossDirector` takvim/evre/saldırı yönetir. Mühür Bekçisi halka ×2, diğer silahlar ×0,2. Saldırılar ≥1 sn uyarılı bölgeler, uyarıda boss durur, evre geçişinde 1,6 sn dokunulmaz. Ayarlar `content/bosses.ts`. KULLANICI ONAYI BEKLİYOR (NOTLAR.md > S12). |

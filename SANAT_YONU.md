# İz ve Halka — Sanat Yönü ve Stil Rehberi (S36; Y1–Y5 ile yeniden yazıldı)

> **2026-12-14: yön değişti.** Kullanıcı düz neon/vektör yerine "sahte 3D" + gösteriş yönünü seçti. Y1–Y5 (S58–S62) uygulandı: eğik bakış (§3b), dokulu zemin ve dekor (§4.3), dolgun gövdeler (§5), büyü ve ışık (§7), karanlık fantastik ton ve ortam ışığı (§4.1, §4.4). Okunabilirlik ilkeleri (§2) ve renk rolleri mantığı aynen geçerli. G2–G8 bu dille sürer.
> Sınır: başka bir oyunun karakterleri, sanatı, arayüzü ya da görünüşü kopyalanmaz; yalnız türün genel hissi.
>
> Durum: **uygulandı, kullanıcı onayı bekliyor** (NOTLAR.md S58–S62). Kod karşılığı `src/ui/theme.ts` (palet, yazı, bileşenler), `src/game/depth.ts`, `ground.ts`, `decorArt.ts`, `spellFx.ts`, `lights.ts`, `bloom.ts`, `ambientLight.ts`; canlı örnek sayfası `?rehber=1`.

## 1. Tek cümle

**Karanlık bir fantastik diyarda, yukarıdan eğik bakılan bir sahnede parlayan büyü:** dokulu, koyu zemin üstünde dolgun, gölgeli gövdeler durur; oyuncunun çizdiği iz ve kapanan halka (rünlü daire, ışık sütunu) sahnenin en parlak şeyidir ve karanlığı deler; düşmanlar tür renginde dolgun ve keskin siluetli, ödüller sıcak ve yumuşak.

## 2. İlkeler (sırayla; çatışırsa üstteki kazanır)

1. **Okunaklılık her şeyden önce.** 400 düşman ve 300 mermi varken oyuncu kendini, izini ve tehlikeyi 0,2 sn'de görmeli. Süs, okunaklılığı bozduğu anda kesilir.
2. **Halka kahramandır.** Ekrandaki en parlak, en doygun çizgi oyuncunun izi ve kapanan halkadır. Düşman ve silah efektleri halkadan daha parlak olamaz.
3. **Renk anlam taşır.** Her renk bir role ayrılmıştır (§4). Rolü olmayan renk eklenmez; yeni renk önce `theme.ts`'e girer.
4. **Şekil renkten bağımsız da okunur.** Renk körlüğü modunda element şekilleri (▲ ■ ◆ ●) ve düşman siluetleri tek başına yeter.
5. **Kodla üretilebilir.** Her çizim vektör (Pixi Graphics) ya da tek doku atlası; el çizimi bitmap yok, dış görsel paketi yok. Böylece boyut küçük, çevrimdışı çalışır, renk körlüğü paleti anında değişir.
6. **Az ama tutarlı hareket.** Her şey hafifçe nefes alır (nabız, dönme), ama hiçbir şey gereksiz yere zıplamaz. Büyük hareket = önemli olay.

## 3. Görsel hiyerarşi (parlaklık / doygunluk sırası)

| Kat | Ne | Nasıl |
|---|---|---|
| 1 | Oyuncunun izi, kapanan halka, halka patlaması | En parlak, tam doygun element rengi, kalın (5–6 px), ışıma |
| 2 | Tehlike: düşman konturu, boss saldırı uyarısı, düşman mermisi | Parlak kontur (kırmızı-pembe `danger` ve tür rengi), koyu iç dolgu |
| 3 | Oyuncu bedeni ve can çubuğu | Beyaz-leylak çekirdek, karakter rengi iç nokta |
| 4 | Ödül: tecrübe taşı, sandık, ruh | Sıcak altın/gök mavisi, küçük, yumuşak nabız |
| 5 | Oyuncu silah efektleri | **Yarı saydam** (alfa 0,25–0,6); hasar türü rengi |
| 6 | Zemin, ızgara, dekor | Koyu, düşük kontrast (ızgara/zemin kontrastı 1,2–2,5), hareketsiz |

Kural: **tehlike konturludur, oyuncu efekti yarı saydamdır.** Bir şeyin tehlikeli mi faydalı mı olduğu ilk bakışta buradan anlaşılır.

## 3b. Derinlik: eğik bakış ve katlar (Y1/S58, kod `src/game/depth.ts`)

Oyun tepeden değil, **hafif eğik yukarıdan** görünür (sahte 3D). Sim düz bir düzlemdir; derinlik yalnız çizimdedir.

| Kat | Ne | Nasıl çizilir |
|---|---|---|
| Zemin (yatık) | zemin, ızgara, dekor (Y2'ye kadar), arazi, iz, halka, boss saldırı alanı, aura/kalkan halkası, oyuncu halesi ve dalgaları, gölgeler | dünya kabı dikeyde `TILT` = 0,8 sıkışır: daireler elips olur, "yere yatar" |
| Dik | oyuncu, düşman, boss, sandık, hayalet, Çift Gölge bedeni, mermi, kıvılcım, tecrübe taşı, hasar sayısı | kabın ölçeği `1/TILT` (sıkışma geri alınır), konum `y·TILT − yükseklik`; döndürme eğilmeden çalışır |

- **Ayak noktası = sim konumu.** Çarpışma ve hasar ayaktan ölçülür; gövde ayağın `yarıçap × 0,6` üstünde durur, gölge tam ayakta. Oyuncu gölgeye bakarak nerede olduğunu okur.
- **Gölge:** her gövdenin altında yumuşak koyu elips (tek doku, tek ParticleContainer). Işıma tam değilken (orta/düşük efekt basamağı) yalnız oyuncu, elit, boss ve sandık gölgeli; yazılım GPU ölçümünde 450 gölge ~%15 kare süresi tutuyordu.
- **Y-sıralama:** düşman katında ekranda aşağıda (önde) olan üstte; 8 birimlik bant (kova) sıralaması, kare başına O(n), ayırma yok. Okunabilirlik gereği **oyuncu her zaman düşmanların üstünde** çizilir (önde duran düşman oyuncuyu örtmez).
- **Yükseklik:** gövde merkezi yarıçap × 0,6; mermi, kıvılcım 10 birim; taşlar 5–7 birim (nabızla hafif süzülür); sandık 10 ± 3 (süzülür).
- **Görüş:** eğim dikeyde 1/TILT kat daha çok dünya gösterir. Dikey telefonda görünen yarı yükseklik en çok 800 birim (gerekirse hafif yakınlaşır); kısa kenar kuralı (640 birim) aynı.
- **Girdi:** joystick ve klavye yönü ekranda itilen yöne gider (dikey bileşen eğimle düzeltilir, hız aynı).
- **Sis:** ekranın üst kenarı harita zemin renginde koyulaşır (ufuk), alt kenar hafifçe; oyuncudan 620–820 birim uzaktaki düşmanlar %35'e kadar söner (doğma halkası ekran kenarında belirerek gelir). Boss sönmez.

## 4. Renk dili

### 4.1 Arayüz paleti (`UI` / CSS `--…`)

| Rol | Renk | Kullanım |
|---|---|---|
| `bg` | `#0c0a12` | zemin, tam ekran panel (Y5: mor-kömür, neredeyse siyah) |
| `surface` / `surface2` | `#1b1624` / `#282034` | kart / düğme (koyu, hafif sıcak mor) |
| `line` | `#4d4058` | kontur, ayraç (sönük bronz-mor) |
| `text` / `textSoft` / `textDim` / `textMute` | `#f5efe4` / `#ddd3c4` / `#bcb0a0` / `#94887a` | başlık / gövde / ikincil / küçük etiket (Y5: sıcak parşömen tonları) |
| HUD (`PAL`) | `track #1c1624`, `chipBg #130f1a`, `hudEdge #7a6548` | çubuk/çip zemini; tecrübe, can ve boss çubuğunda eski bronz çerçeve |
| `ember` (+`emberHi`, `onEmber`) | `#ff6b35` | **imza rengi**: birincil eylem (Oyna, Başla), silah kartı, oyun adı |
| `info` (+`infoHi`) | `#5ad1ff` | tecrübe, seviye, halka kartı, açık/seçili |
| `gold` | `#ffd27a` | ödül, ruh, evrim, zafer |
| `good` / `bad` (+`badSoft`) | `#7dff8a` / `#ff6b6b` | artı/alındı / eksi/ölüm/silme |
| `violet` | `#9b8cff` | pasif yetenek kartı |

Kontrast (test edilir, `src/ui/theme.test.ts`): metin rolleri tüm yüzeylerde ≥ 4,5:1; sessiz yazı ≥ 3:1 (yalnız ≥ 12 px kalın); vurgu renkleri ≥ 3:1; kor düğme yazısı ≥ 4,5:1.

### 4.4 Ortam ışığı ve ton (Y5/S62, `src/game/ambientLight.ts`, `content/maps.ts` `light`)

| Harita | Zemin | Ortam (çarpma) | Sis/ufuk | Kenar |
|---|---|---|---|---|
| Gece Bozkırı | `#0c0a12` | soğuk ay ışığı `#dcdcff` | `#07060d` | 0,6 |
| Sütunlar Tapınağı | `#110e18` | sıcak meşale `#ffecd8` | `#0c0a0e` | 0,6 |
| Lav Ovası | `#140907` | kızıl pus `#ffe2cc` | `#1a0804` | 0,62 |
| Buz Gölü | `#08101a` | soğuk mavi `#d8eeff` | `#050c14` | 0,6 |

- **Işık deliği:** oyuncunun çevresi (kısa kenarın 0,34'ü) tam aydınlık, 1,05'e doğru haritanın ortam renginde `kenar` oranına kararır; yukarısı (uzak) ayrıca %30'a kadar koyu (ufuk), aşağısı hafifçe. Tek Sprite, çarpma karışımı, dünya kabında **zemin + arazinin hemen üstünde**: yalnız zemin kararır. Gövdeler, iz, büyüler, ışık lekeleri ve bloom üstte kalır → karanlıkta kontrast azalmaz, artar (test). Dekor objeleri aynı oranda kararır.
- Ortam ışığı açıkken (orta/yüksek kademe) ayrı ufuk sisi çizilmez; düşükte ortam ışığı yok, Y1 ufuk sisi (haritanın sis tonunda) kalır.

### 4.2 Oyun alanı

- **Elementler** (`content/ring.ts`): Ateş turuncu `#ff7a2f` ▲, Buz açık mavi `#8fe3ff` ■, Şimşek sarı `#fff36b` ◆, Boşluk mor `#c08bff` ●. Renk körü paleti Okabe-Ito. Birbirinden ve her harita zemininden ayrılır (test).
- **Birleşimler**: iki elementin karışımı değil, **açık/beyazımsı** tonlar (patlama hissi); sembolleriyle.
- **Hasar türleri**: fiziksel beyaz, ateş turuncu, buz mavi, şimşek sarı, boşluk mor (`DMG_COLOR`).
- **Düşman mermisi (G1)**: her zaman tehlike ailesi (düz `shot #ff3b5c`, güdümlü `shotHoming #ff8a3d`), koyu çerçeveli dört köşeli sivri yıldız; oyuncu mermisi yuvarlak ve yumuşak haleli. Kırmızı/turuncu yalnız tehlikeye ayrılır (dost göktaşı işareti altın).
- **Tehlike**: `danger #ff3b5c` (düşman konturu vurgusu, boss saldırı alanının kenarı), `warn #ffb347` (yaklaşan saldırı, orta can). Boss saldırı uyarısı: önce soluk dolgu + kesikli kenar, ateşlenince parlak dolgu.
- **Can çubuğu**: yeşil `#5ee6a8` > %50, turuncu `#ffb347` > %25, kırmızı `#ff4a4a`.
- **Karakterler**: her biri kendi elementine yakın tek renk (Gezgin kor, Kor Rahibe amber, Buz Çizeri mavi, Sürat Ruhu sarı, Mühürcü pembe, Çift Gölge mor). Oyuncu bedeni her zaman beyaz-leylak; karakter rengi iç nokta, iz ve aksesuarda.

### 4.3 Haritalar (Y2/S59: dokulu zemin + yükseklikli dekor)

Her harita **tek bir baskın ton**, ama artık düz renk + nokta ızgarası değil, **kodla üretilmiş malzeme** (`src/game/ground.ts`):
periyodik değer gürültüsü (512'lik kesintisiz döşeme, dikiş yok) + ayrı periyotlu (640) büyük leke katmanı, birlikte 2560'ta bir tekrar.
Zemin hâlâ koyu: en parlak zemin pikseline karşı her düşman ve element ≥ 3:1, düşman mermisi taban tona karşı ≥ 4,5:1 (test: `y2ground.test.ts`).
Eski düz zeminden biraz açık ki gölgeler seçilsin.

| Harita | Malzeme | Dekor objeleri (dik, gölgeli, y-sıralı) | Arazi |
|---|---|---|---|
| Gece Bozkırı | mor-kahve toprak + koyu çimen yamaları, çakıl | kaya, kuru ağaç, kemik | — |
| Sütunlar Tapınağı | şaşırtmalı taş döşeme (128), aşınmış derz, yıpranma lekesi; mühür kazıları | kırık sütun kütüğü, kaya, kemik | dik taş sütunlar (kaide, yivli gövde, başlık; üstten ışık) |
| Lav Ovası | koyu bazalt, soğumuş çatlak ağı (kızgın kenarlı), parlayan çatlak katmanı (nefes alır) | bazalt kaya, köz kristali, kemik | lav göleti: yanık hale, kabuk kenarı, kızgın iç, kabuk adacıkları |
| Buz Gölü | buz levhaları (hücre başına ton), ince levha çizgisi, kar birikintisi | buz kristali, kaya, donmuş ağaç | buz levhası: kenar gölgesi, üst kenar ışığı, çatlak, yansıma |

- **Dekor objeleri** (`src/game/decorArt.ts`): düşman atlasına nötr gri tonlarda bir kez çizilir, harita tonu parçacık rengiyle verilir; üstten ışık (açık üst yüz, koyu alt kenar, sol üst kenar ışığı). Hücre (190 birim) başına deterministik; gölet/sütun üstüne düşmez; çarpışma yok. Düşmanlarla aynı katta y-sıralanır (arkasından geçen düşman örtülür). Ton sönük: en koyu düşman renginin %60'ından koyu (test).
- **Sütunlar** artık dik: gövde dekorla aynı katta (y-sıralı), zeminde yalnız oturma izi.
- Ortam parçacıkları (ateş böceği, toz, köz, kar) aynı kaldı.
- Bütçe: zemin + dekor çizgileri tek dokuya pişirilir (ekranı kaplayan katman: zemin, leke, lavda parlama); leke katmanı düşük kademede yok. Doku üretimi run başında bir kez (~70–160 ms masaüstü).

## 5. Şekil dili (Y3/S60: dolgun, dik gövdeler)

Gövdeler artık kontur çizimi değil, **dolgu + üstten ışık**: koyu alt kenar, orta ton gövde, açık üst yüz, sol üstte küçük parlama.
Hepsi eğik bakışın dik katında durur (§3b), gölgesi ayağında. Işık hep üstten olduğu için gövdeler **dönmez**: yatay harekete göre aynalanır, hızla ileri eğilir.

| Varlık | Şekil | Çizim | Not |
|---|---|---|---|
| Oyuncu | **başlıklı, cüppeli figür** (yandan) | beyaz-leylak başlık (`CORE_R`) + yüz boşluğunda karakter renginde parıltı + karakter renginde cüppe (koyu astar, arkaya savrulan etek) + adım atan ayaklar | Sağa/sola bakar; ileri eğilir, adımda sekip basar, dururken nefes alır; ölçek 1,2 (çarpışma aynı) |
| Karakter farkı | aksesuar | Gezgin atkı, Kor Rahibe alev tacı, Buz Çizeri kristal asa + kıymıklar, Sürat Ruhu hız kopyaları + ok, Mühürcü başın arkasında dönen mühür, Çift Gölge ikiz küre (önden/arkadan geçer) + hilal | Renk körlüğünde de siluetten ayrılır |
| İz / halka | sürekli eğri / dolgu + kontur | yere yatar (zemin katı) | Değişmedi (Y4 efektleri) |
| Sıradan düşman | **köşeli/sivri siluet, dolgun** | nötr gri gölgelendirme, tür rengiyle boyanır; tür renginde kontur (en parlak kısım) | Yürürken küçük sekme; aynalanır; elit %15 büyük görünür + hale |
| Boss | büyük, katmanlı | taban gövde + **evre katmanı**: 1. evre parlayan çatlak + ısınan çekirdek, 2. evre daha çok çatlak, kopan kabuk, parlak çekirdek; evreyle %6/%12 büyür, renk ısınır | Zemine büyük gölge; mühür halkası yerde |
| Dekor | kaya, kırık sütun, kemik, kristal, ağaç, arazi sütunu | aynı ışık dili, sönük harita tonu | §4.3 |
| Ödül | yuvarlak, parlak çekirdek | kontur yok, yumuşak hale | Taş yerden 5–7 birim süzülür |
| Mermi (düşman) | parlak çekirdek + koyu kenar, sivri yıldız | — | Oyuncu mermisinden her zaman daha konturlu |
| Mermi (oyuncu) | yarı saydam, hasar türü rengi | — | Kalabalıkta toplu alfa |

Siluet testi: her düşman türü tek renk siluet olarak ayırt edilebilir (S38 testi sürüyor); her gövde üç ışık tonunu da kullanır, boss'un üç evresi farklıdır (Y3 testi).

## 6. Hareket ve animasyon

- **Süreler:** küçük geri bildirim 80–150 ms, duyuru 1,5–2,2 sn, panel geçişi 180–250 ms. Hiçbir arayüz animasyonu oyuncuyu beklemeye zorlamaz (kart kilidi hariç, S11).
- **Eğri:** giriş `ease-out` (hızlı başla, yumuşak dur), çıkış `ease-in`. Sekme (bounce) yalnız ödülde (seviye, evrim).
- **Vurulma:** düşman 80 ms beyaz parlar; oyuncu 400 ms kırmızı tint + sarsıntı (ayardan kapanır).
- **Ölüm:** düşman tür renginde 8–12 parçacık, 0,5 sn; boss iki katmanlı patlama.
- **Nefes:** seçili/etkin şeyler 0,7–1,0 alfa arasında 1–2 sn nabız. Aynı anda ekranda en çok 3 farklı nabız ritmi.
- **Ekran sarsıntısı:** yalnız büyük halka (≥ 10 düşman), boss vuruşu, boss ölümü. Genlik ≤ 9 px.

## 7. Gösteriş ve efekt bütçesi (Y4/S61; performans ile ortak)

Büyüler **büyük ve parlak**, ama halka hâlâ kahraman: en parlak an halkanın kapandığı an.

- **Halka kapanışı** (`src/game/spellFx.ts`): zeminde parlak rünlü daire (iç/dış çember, dönen çentikler) + keskin şok dalgası (yatık);
  dik katta yükselen ışık sütunu; büyüklük yakalanan düşmanla (12'de tam). Ömür 1 sn, sütun 0,65 sn.
- **Element parçaları** (yatık + dik): Ateş halka kenarında yükselen alev dilleri; Buz gökten düşüp kırılan kıymıklar; Şimşek gökten inen dallanan
  yıldırımlar (beyaz çekirdek + renkli hale); Boşluk içe dönerek yükselen karanlık zerreler (+ fxView'daki zemin bükülmesi). Rastgelelik yok (olay tohumu).
- **Zemine ışık** (`src/game/lights.ts`): tek radyal doku, toplamalı, zemin katında elips: oyuncu (karakter renginde), halka kapanışı, patlama, lav göleti, mermiler, düşman mermileri (kırmızı).
- **Bloom** (`src/game/bloom.ts`): yalnız en üst kalite basamağında (Yüksek ya da otomatiğin tepesi) ve tam ışımada. Parlak katmanlar (iz, halka, büyü, ışıma, kıvılcım, mermi, şimşek) ¼ çözünürlüğe çizilip bulanıklaştırılır, toplamalı eklenir. Zemin, gövde, arayüz bloom'a girmez.
- **Kıvılcımlar**: %30 büyük; yüksek kademede her birinin arkasında hareket izi kopyası (görsel yoğunluk ×2, sim ve havuz aynı).

| Kademe (ışıma) | Büyü | Işık lekeleri | Bloom | Kıvılcım |
|---|---|---|---|---|
| Tam (efekt ≥ 0,9) | rün + şok + sütun + tüm parçalar | hepsi | yalnız kalite basamağı 0'da | %100 + iz kopyası |
| Yarım (≥ 0,5) | rün + şok + sütun + yarım parça | oyuncu, halka, patlama, lav, mermilerin ⅓'ü | yok | %75 |
| Kapalı (düşük) | rün dairesi + şok dalgası | oyuncu, halka, patlama, lav | yok | %50 |

- Tam ekran filtre yalnız bloom'un ¼ dokusunda; başka filtre yok. Büyük halka ekran flaşı ≤ 120 ms ve ≤ 0,3 (değişmedi, §9).
- Ölçüm (yazılım GPU, 450 düşman + 200 mermi/sn): yüksek 18 → 14 FPS (bloom + mermi ışıkları), otomatik ve düşük değişmedi. Gerçek telefonda otomatik kip gerekirse basamak indirip bloom'u kapatır.
- Hedef: orta seviye telefonda 60 FPS, 400 düşman (otomatik kalite ile).

## 8. Arayüz tasarım sistemi

Kod: `src/ui/theme.ts`. Örnekler: `?rehber=1`.

- **Yazı:** tek aile, sistem fontu (indirme yok). Ölçek: display 38/900 (oyun adı), h2 26/900 (panel başlığı), title 20/800 (kart adı), body 16/400, düğme 18/700, small 13, micro 11/800 büyük harf + aralıklı. Yazı boyutu ayarı (`--uiz` 1 / 1,2 / 1,4) hepsini ölçekler.
- **Düğme:** `ui-btn` (normal), `.main` (kor; ekranda en çok bir tane), `.danger` (geri alınamaz eylem; onay ister), `.small` + `.on` (bölmeli seçim). Yükseklik ≥ 54 px (birincil), ≥ 48 px (diğer). Basınca %98 ölçek.
- **Kart:** `ui-card` + tür sınıfı: `weapon` kor, `ring` gök, `passive` mor, `gold` evrim/ödül (altın ışıma), `owned` alındı (yeşil). Kartın üstünde micro etiket (tür · seviye), altında ad (title), gövde (textSoft).
- **Çip:** `ui-chip` (element göstergesi, zincir sayacı): yarı saydam koyu zemin, kontur rengi = anlam.
- **Panel:** tam ekran, `rgba(8,6,20,.88)`, içerik ortada, düğmeler altta (başparmak bölgesi), güvenli alan boşlukları.
- **Çubuk:** `ui-bar` (hasar dağılımı, ilerleme), 10 px, yuvarlak.
- **Artı/eksi:** `ui-plus` yeşil, `ui-minus` kırmızımsı, `ui-gold` ödül, `ui-info` sayı.
- **Yerleşim:** dikey ekranda tek sütun, en geniş 380–440 px; önemli düğmeler ekranın alt yarısında; sol el modunda köşe düğmeleri aynalanır.
- **Simgeler:** metin sembolleri (▲ ■ ◆ ● ✱ ✚ ◐ ❖ ✳ ✦ ⛶ ⏸) — yazı tipinden, ek dosya yok. Yeni simge gerekiyorsa Graphics ile çizilir.

## 9. Erişilebilirlik

- Renk körlüğü modu: element ve birleşim renkleri Okabe-Ito'ya geçer, iz/halka/göstergede şekil işaretleri çıkar. Yeni renkli bilgi eklenirken **şekil karşılığı da** eklenir.
- Kontrast eşikleri test edilir (§4.1). Yeni arayüz rengi testten geçmeden kullanılmaz.
- Yanıp sönme: saniyede 3'ten fazla tam ekran flaş yok; boss ve büyük halka flaşı ≤ 120 ms ve alfa ≤ 0,35.
- Ekran sarsıntısı ve titreşim ayardan kapanır.

## 10. Yapılmayacaklar

- Dış görselden alınmış ya da fotoğraf gerçekçiliğinde doku; zemin dokusu kodla, koyu ve düşük kontrastlı kalır (Y2).
- Başka bir oyunun karakterlerini, sanatını, arayüzünü ya da görünüşünü kopyalamak (yalnız türün genel hissi).
- Karanlığı gövdelerin üstüne örtmek (ortam ışığı yalnız zemini karartır; tehlike her zaman okunur).
- Neon pembe/yeşil gibi rolü olmayan "havalı" renkler.
- Oyuncu efektini düşman efektinden daha konturlu çizmek.
- Ekranın ortasını kaplayan kalıcı arayüz (duyurular geçici, köşeler küçük).
- Dış font, dış görsel paketi, büyük bitmap.

## 11. Sonraki oturumlar için kabul listeleri

> Y1–Y5 sonrası G2–G8 (`CILA_LISTESI.md`) bu belgenin yeni diliyle sürer: dik katta dolgun, üstten ışıklı gövde; yere yatan efektler; ışık/gölge; kademeye bağlı gösteriş. Aşağıdaki S37–S43 listeleri tarihseldir.

- **S37 karakterler:** 6 karakter siluet ve aksesuarla ayırt edilir; yürüme (eğim/uzama), vurulma, ölüm, diriliş; renk körü modunda da ayrılır; çizim maliyeti ölçülür.
- **S38 düşmanlar/bosslar:** her tür köşeli siluet + kontur, seçkin taç, siluet testi; boss evre renkleri ve saldırı uyarı dili (§4.2) tutarlı; tek atlasa çizim.
- **S39 haritalar:** §4.3 dekorları, ızgara/zemin kontrastı testteki aralıkta, dekor oyuncunun altında ve hareketsiz.
- **S40 efektler:** halka parlaması katman 1'de, donma/bükülme okunaklı, efekt yoğunluğu ayarıyla ölçeklenir, FPS düşmez.
- **S43 arayüz cilası:** kalan arayüzlerin `ui-*` bileşenlerine geçişi, panel geçiş animasyonları (§6), hasar sayıları (katman 5 kuralıyla yarı saydam, kritik altın).

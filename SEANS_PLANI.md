# İz ve Halka: Oturum planı (her iş = yeni oturum)

Bu dosya `YOL_HARITASI.md` ile birlikte kullanılır. Yol haritası **ne** yapılacağını, bu dosya **hangi oturumda, hangi modelle, ne eforla** yapılacağını söyler.

## Kurallar

1. **Her satır ayrı bir oturumdur.** Bitince commit atılır, oturum kapatılır, sonraki satır için yeni oturum açılır.
2. Oturumun başında şu iki dosya okunur: `YOL_HARITASI.md`, `NOTLAR.md`.
3. Oturumun sonunda Claude: ilgili maddeleri `[x]` yapar, `NOTLAR.md`'ye 5 satırlık devir notu yazar (ne yapıldı, ne eksik, dikkat edilecek şey), commit atar, test linkini verir.
4. Bir oturum bitmeden kota biterse: o oturumda yapılan iş commit edilir, kalanı aynı numarayla `b` oturumu olarak açılır (örn. S07b).
5. Oturum içinde konu dışına çıkılmaz. Yeni fikir `YOL_HARITASI.md > Sonra` listesine yazılır.

## Model ve efor seçimi (kota dostu)

| Model | Ne zaman | Neden |
|---|---|---|
| **Haiku 5.5**, efor `low` | Veri doldurma, metin, tekrarlı içerik, basit düzeltme | En ucuz, bu işlerde yeterli |
| **Sonnet 5.5**, efor `medium` | Varsayılan: normal kod yazma, sistemler, arayüz | Kalite/maliyet dengesi en iyi |
| **Sonnet 5.5**, efor `high` | Zor hata ayıklama, performans, karmaşık sistem | Daha dikkatli, hâlâ makul maliyet |
| **Opus 5.5**, efor `high` | Sadece mimari ve denge gibi hata maliyetinin yüksek olduğu işler | Pahalı. Az ve bilinçli kullanılır. |
| Fable 5.2 / `max` efor | Kullanılmaz | Bu proje için gereksiz maliyet |

Oturum başında modeli `/model` ile seçersin, efor ise oturumun ilk mesajında ya da ayarlardan belirlenir.

## Her oturumun başlangıç mesajı (kalıp)

```
YOL_HARITASI.md, SEANS_PLANI.md ve NOTLAR.md dosyalarını oku.
Bu oturum: <OTURUM KODU>. Sadece bu oturumun kapsamını yap.
Bitince maddeleri işaretle, NOTLAR.md'ye devir notu yaz, commit at,
telefonda test edeceğim linki ver.
```

---

## OTURUM LİSTESİ

### Faz A: Altyapı (M1)

| Kod | Kapsam | Model / Efor | Bitti sayılması için |
|---|---|---|---|
| **S01** | GitHub reposu, Vite + TypeScript + PixiJS iskeleti, GitHub Pages yayını, klasör yapısı | Sonnet / medium | Telefondan açılan link boş arena gösteriyor |
| **S02** | Sabit adımlı oyun döngüsü, tohumlu RNG, ekran ölçekleme ve safe area, dokunmatik joystick, kamera | Sonnet / medium | Joystickle karakter akıcı hareket ediyor |
| **S03** | ECS çekirdeği, object pool, uzamsal ızgara, düşman sayısı yük testi | **Opus / high** | 400 düşman telefonda 60 FPS. Mimari kararlar `NOTLAR.md`'de. |
| **S04** | Debug paneli (FPS, ölümsüzlük, seviye atlat, düşman çağır, hız) | Sonnet / medium | Panel telefonda açılıp kapanıyor |
| **S05** | Veri odaklı içerik sistemi (düşman, yetenek tanımları ayrı dosyalarda), kayıt sistemi (sürüm numaralı) | Sonnet / medium | Tanım dosyasını değiştirince oyun değişiyor |
| **S06** | Testler: Vitest altyapısı, GitHub Actions, bot oyuncu testi, FPS raporu | Sonnet / medium | Her push'ta test ve rapor çalışıyor |

### Faz B: Dikey dilim (M2)

| Kod | Kapsam | Model / Efor | Bitti sayılması için |
|---|---|---|---|
| **S07** | **İz ve Halka çekirdeği:** iz, kesişim tespiti, poligon testi, kapatma yardımı, ipucu çizgisi, halka efekti | **Opus / high** | Halka çizmek telefonda doğal geliyor. Senin onayın şart. |
| **S08** | Otomatik silah sistemi, hasar tipleri, durum etkileri, kritik vuruş, tecrübe taşları | Sonnet / medium | Karakter otomatik saldırıyor, taş topluyor |
| **S09** | 4 element halkası (Ateş, Buz, Şimşek, Boşluk) ve halka kombosu | Sonnet / high | Her element ayrı ve belirgin |
| **S10** | Dalga yöneticisi, ilk 4 düşman tipi, formasyonlar, düşman tavanı ve elite birleşme | Sonnet / medium | 10 dakikalık akış, zorluk artıyor |
| **S11** | Seviye atlama kartları (3 kart, yeniden çekme, kaldırma), ilk 15 yükseltme | Sonnet / medium | Kart seçimi akıcı, yanlış dokunma kilidi var |
| **S12** | İlk boss (Mühür Bekçisi), ara boss iskeleti, boss fazları ve uyarı sistemi | Sonnet / high | Boss yenilebilir ve adil hissettiriyor |
| **S13** | Run sonu ekranı, duraklatma, run'ı kaydetme, hasar dağılımı | Sonnet / medium | Ölünce ve kazanınca doğru ekran |
| **S14** | **Dikey dilim denge turu:** süreler, hasarlar, zorluk eğrisi. Sen oynarsın, ben ayarlarım. | **Opus / high** | "Eğlenceli mi?" testi geçildi. Geçmezse mekanik gözden geçirilir. |

### Faz C: Arayüz ve eğitim

| Kod | Kapsam | Model / Efor | Bitti sayılması için |
|---|---|---|---|
| **S15** | Ana menü, ayarlar (ses, titreşim, FPS, joystick tipi, efekt yoğunluğu), Türkçe metin sistemi | Sonnet / medium | Tüm ayarlar çalışıyor ve kaydediliyor |
| **S16** | 60 saniyelik ilk açılış eğitimi | Sonnet / medium | Yeni oyuncu eğitimsiz de anlıyor mu testi |
| **S17** | Erişilebilirlik: renk körlüğü modu, basit halka modu, sol el modu, yazı boyutu | Sonnet / medium | Her mod telefonda denendi |

### Faz D: İçerik (M3)

| Kod | Kapsam | Model / Efor | Bitti sayılması için |
|---|---|---|---|
| **S18** | Element birleşimleri (6 adet) ve efektleri | Sonnet / high | Her birleşim tetiklenebiliyor |
| **S19** | 12 aktif silah | Sonnet / medium | Her silah farklı hissettiriyor |
| **S20** | 12 halka yükseltmesi + 10 pasif | Sonnet / medium | Hepsi kartlarda çıkıyor |
| **S21** | 8 evrim, sinerji etiketleri | Sonnet / high | Evrimler koşula bağlı açılıyor |
| **S22** | Düşmanlar 1: menzilli düşmanlar, halka karşıtları, destekçiler (tipi başına davranış kodu) | Sonnet / medium | 16 düşmanın ilk yarısı oyunda |
| **S23** | Düşmanlar 2: harita düşmanları ve elit varyantlar | Sonnet / medium | 16 düşman tamam |
| **S24** | Düşman ve yetenek isim/açıklama metinleri, kodeks metinleri | **Haiku / low** | Tüm metinler yazıldı, kontrol edildi |
| **S25** | Karakterler 1: Gezgin, Kor Rahibe, Buz Çizeri | Sonnet / medium | 3 karakter oynanabilir |
| **S26** | Karakterler 2: Sürat Ruhu, Mühürcü, Çift Gölge (zor mekanikler) | Sonnet / high | 6 karakter oynanabilir |
| **S27** | Harita 1 ve 2: Gece Bozkırı, Sütunlar Tapınağı | Sonnet / medium | İki harita ve harita seçimi |
| **S28** | Harita 3 ve 4: Lav Ovası, Buz Gölü (arazi mekanikleri) | Sonnet / high | Dört harita tamam |
| **S29** | Bosslar: Silgi Kraliçe, Ayna | Sonnet / high | Her boss yenilebilir |
| **S30** | Bosslar: Sonsuz Yılan, haritaların ara bossları | Sonnet / high | Tüm bosslar tamam |

### Faz E: İlerleme sistemi

| Kod | Kapsam | Model / Efor | Bitti sayılması için |
|---|---|---|---|
| **S31** | Meta ilerleme tasarımı: Ruh Ağacı düğüm dengesi, açılma koşulları (tasarım belgesi) | **Opus / high** | Denge belgesi onaylandı |
| **S32** | Ruh Ağacı arayüzü ve kodu, kaynaklar, kayıt | Sonnet / medium | Düğüm açılıyor, kayıt kalıyor |
| **S33** | Mühür seviyeleri (zorluk 1–10) ve run kuralı kartları | Sonnet / medium | Kurallar run'a uygulanıyor |
| **S34** | Günlük mücadele, başarımlar, kodeks arayüzü | Sonnet / medium | Üçü çalışıyor |
| **S35** | Yankı sistemi (hayalet müttefik) | Sonnet / high | Önceki run hayalet olarak geliyor |

### Faz F: Görsel ve ses (M4)

| Kod | Kapsam | Model / Efor | Bitti sayılması için |
|---|---|---|---|
| **S36** | Sanat yönü belgesi, renk paleti, UI tasarım sistemi (bileşenler) | **Opus / high** | Stil rehberi onaylandı |
| **S37** | Oyuncu ve karakter çizimleri, animasyonlar | Sonnet / high | 6 karakter yeni görünümde |
| **S38** | Düşman ve boss çizimleri | Sonnet / high | Tüm düşmanlar yeni görünümde |
| **S39** | Harita zeminleri ve dekorlar | Sonnet / medium | 4 harita yeni görünümde |
| **S40** | Partikül sistemi ve shader efektleri (halka parlaması, donma, boşluk bükülmesi) | Sonnet / high | Efektler okunaklı, FPS düşmüyor |
| **S41** | Ses motoru, ses efektleri | Sonnet / medium | Her olayın sesi var, kombo perdesi çalışıyor |
| **S42** | Müzik entegrasyonu ve dinamik müzik | Sonnet / medium | Menü, haritalar, boss müzikleri |
| **S43** | Hasar sayıları, run sonu ekranı, menü cilası, geçiş animasyonları | Sonnet / medium | Arayüz tutarlı |

### Faz G: Performans ve cila (M5)

| Kod | Kapsam | Model / Efor | Bitti sayılması için |
|---|---|---|---|
| **S44** | Performans turu: ölçüm, draw call azaltma, bellek ayırma temizliği | **Opus / high** | Hedef FPS tutuyor |
| **S45** | Isınma/pil: 30 FPS modu, otomatik kalite düşürme | Sonnet / high | Düşük güç modu çalışıyor |
| **S46** | Kesinti testleri ve kayıt güvenliği (arama gelmesi, sekme değiştirme) | Sonnet / medium | Run kaybolmuyor |
| **S47** | Denge turu 1: tüm karakter ve silahların kazanma oranlarını bot ile ölç | Sonnet / high | Tablo çıktı |
| **S48** | Denge turu 2: ölçüme göre sayıları ayarla | **Opus / high** | Dengesiz seçenek kalmadı |
| **S49** | Hata düzeltme turu: senin bulduğun hatalar | Sonnet / medium | Liste temiz |
| **S50** | Son oynanış turu ve tam sürüm kontrolü | Sonnet / medium | Yol haritasındaki tüm maddeler `[x]` |


### Faz H: Ek özellikler (S50 sonrası kullanıcı kararı)

**Kural: her oturum yalnız bir iş yapar.** Bir oturum bitmeden sıradakine geçilmez.

| Kod | Kapsam | Model / Efor | Bitti sayılması için |
|---|---|---|---|
| **S51** | İzi koruyan yükseltme kartı (Silgi ve Silgi Kraliçe'nin silmesine karşı) | Sonnet / medium | Kart çıkıyor, iz silinmeye direniyor |
| **S52** | 5 dk hızlı mod (dalga ve boss zamanları sıkıştırılmış run) | **Opus / high** | Menüden seçiliyor, 5 dk'da final boss |
| **S53** | Birleşime özel sesler (her element birleşimi kendi sesi) | Sonnet / medium | Her birleşimin ayırt edilen sesi var |
| **S54** | Haritaya özel ortam sesi (4 harita) | Sonnet / medium | Her haritanın kendi ortam sesi var |

---

## Özet

- **50 oturum.** Bunların **7 tanesi Opus** (S03, S07, S14, S31, S36, S44, S48), **1 tanesi Haiku** (S24), geri kalanı **Sonnet**.
- Haftada 3 oturum ile ~17 hafta (yaklaşık 4 ay), haftada 2 oturum ile ~25 hafta (yaklaşık 6 ay). Yol haritasındaki 4–6 ay tahminiyle uyumlu.
- Bir oturum kotayı bitirirse `b` oturumu açılır. Tahmini toplam 50–65 oturum.
- Opus oturumlarını kota yenilenmiş taze bir pencerenin başında aç. Hiçbirinin yarıda kalmaması en iyisi.

## Her aşamada senin görevin

- Oturum sonunda verilen linki telefonda aç ve **gerçekten oyna**.
- Bitti sayılması için yazan kriteri sen onaylarsın. "Çalışıyor" yetmez, "güzel hissettiriyor" olmalı.
- Beğenmediğin şeyi bir sonraki oturumun başında tek cümleyle yaz.

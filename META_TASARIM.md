# Meta ilerleme tasarımı (S31)

> Durum: **taslak, kullanıcı onayı bekliyor.** Veri `src/content/soulTree.ts`; sınırları `soulTree.test.ts` denetliyor.
> Kod ve arayüz S32 (Ruh Ağacı), S33 (Mühür seviyeleri, run kuralı kartları), S34 (günlük mücadele, başarımlar, kodeks).

## 1. İlkeler

1. **Meta ilerleme önce seçenek kazandırır.** Yeni silahlar, yetenekler, kart seçimi, karakterler, haritalar ve zorluk kuralları. Güç ikinci planda.
2. **Kalıcı güç küçük ve tavanlıdır.** Ağaç doluyken her güç statı en çok %12,5. Ölümsüz bot ölçümüyle toplam etkin güç artışı %20–25'i geçmez (S32 kabul ölçütü).
3. **Güç halkadan gelir.** Ağaçta silah hasarı düğümü yoktur. Halka dalı halkayı güçlendirir; diğer dallar hayatta kalmayı ve seçimi.
4. **Her run bir şey verir.** Kötü bir run bile en az bir 1. kademe düğümü alacak kadar ruh getirir.
5. **Geri alınabilir.** Ağaç her zaman ücretsiz sıfırlanır ve harcanan ruhun tamamı geri gelir. Yanlış seçim cezası yok.
6. **Kapsam dışı yok:** satın alma, reklam, hesap yok. Ruh yalnızca oynayarak kazanılır.

## 2. Kaynak: Ruh

Run bitince (ölüm, zafer ya da bırakma) kazanılır:

```
ruh = ⌊süre / 10⌋ + ⌊öldürme / 50⌋ + 15 × ara boss + 40 × final boss
ruh ×= (1 + 0,1 × mühür seviyesi) × (1 + ruh ayrıcalıkları)
```

| Oyuncu (bot ölçümü, S30) | Süre | Öldürme | Boss | Ruh |
|---|---|---|---|---|
| Yeni oyuncu ("orta" bot) | ~180 sn | ~650 | — | ~31 |
| İyi halkacı | ~513 sn | ~1900 | ara | ~104 |
| Zafer | ~640 sn | ~3000 | ara + final | ~183 |

Başarımlar (S34) tek seferlik 10–50 ruh verir. Günlük mücadele ruhu ×1,5 (günde bir kez).

## 3. Ruh Ağacı

40 düğüm, 4 dal × 10, 4 kademe. Kademeler: 1 (15–25), 2 (40–60), 3 (90–120), 4 (200–260). Toplam **3005 ruh** ≈ 29 iyi run, ≈ 100 yeni oyuncu run'ı (ama oyuncu iyileştikçe kazanç artar). Önkoşullar aynı dalın alt kademesinden.

| Dal | Tema | Kapanış (4. kademe) |
|---|---|---|
| **Halka** | halka hasarı +%12,5, iz +%10, kapatma yardımı +4, zincir süresi +0,25 sn, halka şifası, **Element Ustası** (run başında halka elementini seç) | **Halka Ustası**: zincir gücü +%2 |
| **Beden** | can +15, hareket +%6, mıknatıs +%20, can yenilenmesi +0,05/sn, **Kalkan Refleksi** (dokunulmazlık +0,15 sn) | **Diriliş**: run başına bir kez %40 canla dirilme |
| **Hasat** | tecrübe +%12,5, +2 kart yenileme, **Yasak Mühür** (run'da 1 kartı yasakla), ruh +%20, **Sandık Avcısı** (sandıkta +1 kart) | **Dördüncü Kart**: seviye atlayınca 4 kart |
| **Keşif** | kart havuzuna 5 silah (Güneş Mızrağı, Göktaşı, Buz Saçması, Sis Halesi, Yıldırım Mayını) ve 4 yetenek (Yankı, Yayılım, Dikenli İz, Simya) | **Gezginin Seçimi**: run başında 3 pasiften birini 1. seviyede seç |

Tam liste, maliyetler ve önkoşullar: `src/content/soulTree.ts`.

### Kilitli başlangıç (Keşif dalı)

- Yeni kayıtta kart havuzunda 7 temel silah var (Kıvılcım, Kor Topu, Ayaz Dalgası, Şimşek, Boşluk Küresi, Yörünge Bıçakları, Gölge Hilali). Karakterin başlangıç silahı kilitli olsa bile o karakterle her zaman açıktır (Mühürcü → Yıldırım Mayını).
- Kilitli silahların evrimleri silah açılınca kendiliğinden gelir.
- Çift Element baştan açık: birleşimler (S19) oyunun çekirdeği.
- Yeni oyuncu için havuz daha küçük: ilk run'larda kartlar daha anlaşılır.
- **Testler ve bot "hepsi açık" kayıtla koşar**, böylece S14–S30 ölçümleri geçerli kalır.

### Ayrıcalıkların S32'deki kod karşılığı

| Ayrıcalık | Etki |
|---|---|
| `reroll` | `rerollsLeft` += miktar |
| `banish` | kart ekranında "Yasakla" düğmesi; yasaklanan kart o run çıkmaz |
| `choice` | seviye kartı sayısı 3 → 4 |
| `chestChoice` | sandık kartı +1 |
| `soul` | run sonu ruh çarpanı |
| `revive` | ölümde bir kez %40 can, 2 sn dokunulmazlık, ekranda "DİRİLİŞ" |
| `elemChoice` | run başında element seçimi (karakterin elementi varsayılan) |
| `startPick` | run başında 3 rastgele pasiften biri |
| `evoHint` | (ileride) evrim tarifi kartlarda görünür |
| `guard` | vurulma dokunulmazlığı + miktar (sn) |

Stat düğümleri yükseltmelerle aynı birimi kullanır (`add`: `ring: 0.04` = +%4) ve `recomputeMods`ta karakterden sonra eklenir.

## 4. Açılma koşulları (toplu)

| İçerik | Koşul | Durum |
|---|---|---|
| Gezgin | baştan | S25 |
| Kor Rahibe | toplam 500 öldürme | S25 |
| Buz Çizeri | bir run'da 5. dakika | S25 |
| Sürat Ruhu | 8 run | S26 |
| Mühürcü | 1 zafer | S26 |
| Çift Gölge | bir run'da 8. dakika | S26 |
| Gece Bozkırı | baştan | S27 |
| Sütunlar Tapınağı | 2 run | S27 |
| Lav Ovası | bir run'da 7. dakika | S28 |
| Buz Gölü | toplam 3000 öldürme | S28 |
| Mühür seviyesi N | seviye N−1'de herhangi bir haritada zafer | S33 |
| Günlük mücadele | eğitim bitince | S34 |
| Kodeks girdisi | o düşman/boss/silah/evrim/birleşimle bir kez karşılaşmak | S34 |
| Silah ve yetenekler | Ruh Ağacı, Keşif dalı | S32 |

Sıra hedefi: ilk 3 run'da Tapınak ve ilk Keşif düğümü, ~10 run'da 3–4 karakter, ilk zaferden sonra Mühür 1 ve Mühürcü.

## 5. Mühür seviyeleri (S33)

Zafer sonrası açılır, birikimlidir (seviye 4 = 1+2+3+4 kuralları). Ruh çarpanı ×(1 + 0,1 × seviye). Adalet kuralı korunur: boss uyarısı hiçbir zaman 1 sn'nin altına inmez.

| Seviye | Yeni kural |
|---|---|
| 1 | Düşman canı +%10 |
| 2 | Elitler iki kat sık |
| 3 | Boss saldırı uyarısı −0,2 sn (en az 1 sn) |
| 4 | Tüm iyileşme −%25 |
| 5 | Düşman hızı +%8 |
| 6 | Halka kapatma yardımı −%30 |
| 7 | Run başında kart yenileme yok |
| 8 | Boss canı +%20 |
| 9 | İz ömrü −%10 |
| 10 | Düşman sayısı +%20 |

## 6. Run kuralı kartları (S33)

Her run başında 3 kuraldan biri seçilir (ya da "Kuralsız"). Her kural bir artı ve bir eksi taşır; seçilen kural ruhu +%10 artırır.

| Kural | Artı | Eksi |
|---|---|---|
| Cam Top | halka hasarı +%30 | azami can −%30 |
| Uzun Gölge | iz +%30 | hareket −%10 |
| Açgözlü | tecrübe +%25 | düşman sayısı +%15 |
| Kalabalık Sofra | taşlar iki kat | elit yok (sandık yok) |
| Tek Element | element kartları güçlü (+%20) | yalnız başlangıç elementi |
| Sessiz Silah | halka hasarı +%50 | silah hasarı −%50 |
| Hızlı Hasat | taş mıknatısı +%50 | kart yenileme yok |
| Boss Avcısı | boss hasarı +%25 | boss canı +%25, ruh ekstra +%15 |

## 7. S32 kabul ölçütleri

- Düğüm alınır, ruh düşer, kayıt kalır (sürüm artmadan `meta.tree` alanı, `upgrade()` varsayılanı boş).
- Sıfırlama tam iade eder.
- Bot: tam ağaçla ölümsüz halkacının final süresi ve ölümlü halkacının yaşama süresi, ağaçsız ölçüme göre en çok %25–30 iyi. Aşarsa önce Beden/Hasat stat düğümleri kısılır.
- `BALANCE=1` ve diğer bot testleri "hepsi açık, ağaç boş" yapılandırmayla değişmeden geçer.

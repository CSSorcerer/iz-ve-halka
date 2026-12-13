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
- Eksik: tohumlu RNG (kullanıcının S02 kapsamında yoktu, yol haritasında açık). Sarsıntı henüz hiçbir olaya bağlı değil, ayarlardan kapatma S15'te.
- Dikkat: joystick yarıçapı/eğri ve oyuncu hızı (260) telefonda his testine göre ayarlanmalı. iOS Safari'de tam ekran düğmesi görünmez (destek yok), "Ana ekrana ekle" kullan.
- Oyuncu konumu önceki/şimdiki olarak tutuluyor, render'da alpha ile ara değer alınıyor (S03 ECS'te bu desen korunmalı).
- Sonraki: S03 (Opus / high): ECS, object pool, uzamsal ızgara.

## OTOMATİK ZİNCİR MODU (kullanıcı kararı, 2026-12-13)
- Kullanıcı telefonda denemeyi EN SON, tüm maddeler bitince yapacak. Ara oturumlarda test/geri bildirim beklenmez, "telefonda test et" adımı atlanır.
- Her oturum: kendi kapsamını yap, testleri/derlemeyi çalıştır (npm test, npm run build), maddeleri [x] yap, devir notu yaz, main'e push et.
- Sonra SEANS_PLANI.md'deki bir sonraki koda ait oturumu create_session ile aç (model/efor tablodan: Opus→model "opus", Haiku→"haiku", diğer→"sonnet"; efor medium/high tablodan). Prompt: "YOL_HARITASI.md, SEANS_PLANI.md ve NOTLAR.md dosyalarını oku. Bu oturum: <KOD>. NOTLAR.md'deki OTOMATİK ZİNCİR MODU kurallarına uy. Sadece bu kapsamı yap, bitince bir sonrakini aç. Konuşma Türkçe, kısa."
- Kullanıcı onayı gereken kapılar (S07, S14, S31, S36 "onay şart") otomatik geçilir: en makul kararı ver, kararı NOTLAR.md'ye "KULLANICI ONAYI BEKLİYOR" başlığıyla yaz, son testte kullanıcı değerlendirsin.
- Bir oturum bitiremezse yaptığını commit et, aynı kodun "b" oturumunu aç. S50 bitince zinciri sonlandır ve NOTLAR.md'ye final raporu yaz.

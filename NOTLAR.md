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

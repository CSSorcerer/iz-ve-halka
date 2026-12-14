import type { CodexEntry } from './types';

/**
 * Kodeks metinleri (S24): her düşman, boss, silah, evrim, element ve birleşim için kısa öykü (`lore`) ve oyun ipucu (`tip`).
 * Ad ve kısa açıklama içerik tanımlarından gelir; burada yalnız kodekse özel metin var. Arayüz S34'te.
 * Kurallar (`validateContent` denetler): her kayıt tam bir kez, öykü 40–240, ipucu 20–140 karakter, nokta ile biter.
 */
export const CODEX: readonly CodexEntry[] = [
  // ---- Düşmanlar ----
  { kind: 'enemy', id: 'surungen', lore: 'Bozkırın karanlığından çıkan ilk gölgeler. Tek başına zararsız, ama hiçbir zaman tek gelmez.', tip: 'Kalabalığı tek bir büyük halkada topla; halka başına düşman bonusu artar.' },
  { kind: 'enemy', id: 'kosucu', lore: 'İzin sıcaklığını uzaktan sezer ve ona koşar. Bacakları hızlı, kabuğu ince.', tip: 'Buz halkası Koşucuları hem yavaşlatır hem de ek hasar verir.' },
  { kind: 'enemy', id: 'tank', lore: 'Eski mühür taşlarından yontulmuş bir yığın. Oklar sekip gider, alevler yüzeyinde söner.', tip: 'Zırh silahları keser ama halkayı değil: Tankları halkayla kır.' },
  { kind: 'enemy', id: 'suru', lore: 'Bir kovanın sayısız parçası. Tek tek ezilir, birlikte bir dalga olur.', tip: 'Sürü dalgaları çember halinde gelir; ortadan dışarı çıkan bir yol bul.' },
  { kind: 'enemy', id: 'silgi', lore: 'Bembeyaz, yüzsüz bir varlık. Dünyaya bırakılan her izi silmek için yaratılmış.', tip: 'Silgi izine koşar: önce onu halkala, sonra büyük halkayı çiz.' },
  { kind: 'enemy', id: 'okcu', lore: 'Mesafeyi sever ve korur. Okları ışık gibi parlar, ama halkanın içinde söner.', tip: 'Oklar halka kapanınca içeride kalırsa silinir; çevrene kalkan gibi halka çiz.' },
  { kind: 'enemy', id: 'buyucu', lore: 'Mühürleri okuyabilen tek düşman. Küreleri yavaştır ama seni hiç unutmaz.', tip: 'Küre yavaş döner: son anda keskin bir dönüşle boşa çıkar.' },
  { kind: 'enemy', id: 'bolunen', lore: 'İçinde üç küçük kalp taşır. Ölmek onun için sadece dağılmaktır.', tip: 'Bölüneni halkanın ortasında öldür ki parçaları da aynı halkada kalsın.' },
  { kind: 'enemy', id: 'parca', lore: 'Bölünenin kopan bir kalbi. Kısa ömrünü öfkeyle koşarak geçirir.', tip: 'Parçalar tecrübe vermez; hızlıdırlar ama tek vuruşta ölürler.' },
  { kind: 'enemy', id: 'kalkanli', lore: 'Kırık bir mührün parçasını kalkan diye taşır. Halkanın ilk dokunuşunu yutar.', tip: 'Kalkan ilk halkayı emer: iki halkayı art arda çiz ya da silahlarla vur.' },
  { kind: 'enemy', id: 'sicrayan', lore: 'Yaylı bacakları ve sabırsız bir ruhu var. Halkanın içinde uzun süre kalmaz.', tip: 'Sıçramadan sonra kısa bir duraklama gelir; halkayı o anda kapat.' },
  { kind: 'enemy', id: 'sifaci', lore: 'Sürünün kalbi. Yaralıları sarar, kendini ise hep arkada tutar.', tip: 'Şifacıyı önce öldür; yoksa uzun savaşlarda düşmanlar hiç tükenmez.' },
  { kind: 'enemy', id: 'totem', lore: 'Yere çakılı gibi yavaş, ama ritmi çevresindeki her yaratığı koşturur.', tip: 'Totemin çevresi turuncuya boyanır; o halkadan uzak dur ya da totemi kır.' },
  { kind: 'enemy', id: 'kurt', lore: 'Bozkır gecesinin avcıları. Asla düz gelmez, avını yanlardan sarar.', tip: 'Kurtlar seni kuşatmak ister; geri çekilirken arkanda halka çiz.' },
  { kind: 'enemy', id: 'bekci', lore: 'Tapınağın sütunları arasında yüzyıllardır bekler. Yaklaşanı asla affetmez.', tip: 'Uyuyan Bekçinin çevresindeki soluk çember uyanma sınırıdır.' },
  { kind: 'enemy', id: 'magma', lore: 'Lav ovasının sıcak kabuklu böceği. İçindeki ateş ölünce dışarı taşar.', tip: 'Magma Böceği ölünce turuncu bir çember belirir; hemen dışına çık.' },
  { kind: 'enemy', id: 'kayici', lore: 'Buz gölünün yüzeyinde doğdu, durmayı hiç öğrenmedi.', tip: 'Kayıcı keskin dönemez: son anda yana kaç, sonra arkasından halkala.' },
  { kind: 'enemy', id: 'yansima', lore: 'Ayna\'nın her çatlağından bir kırık kopar ve sahibinin peşine düşer.', tip: 'Kırılgandır: tek halka hepsini temizler, ama hızlı gelirler.' },
  // ---- Bosslar ----
  { kind: 'boss', id: 'muhur_bekcisi', lore: 'Halkaların eski koruyucusu. Yalnızca çizilmiş bir mühür ona gerçekten dokunabilir.', tip: 'Silahlar ona az işler; asıl hasar halkadan gelir, gövdesinin yarısını içine al.' },
  { kind: 'boss', id: 'silgi_kralice', lore: 'Tapınağın sütunları arasında izlerin unutulmasını bekleyen kraliçe. Yakınında hiçbir çizgi kalıcı değildir.', tip: 'Çevresindeki solgun hale izi siler: halkayı ondan uzak ve geniş çiz, silme dairesinden hemen çık.' },
  { kind: 'boss', id: 'ayna', lore: 'Buz gölünün donmuş yüzü. Çizdiğin her halkayı ezberler ve sana geri yansıtır.', tip: 'Son halkanın şekli üstüne düşer: küçük ve dar halkalar çizersen kopyasından kaçmak kolaylaşır.' },
  { kind: 'boss', id: 'sonsuz_yilan', lore: 'Lav ovasının altında kendi kuyruğunu kovalayan yılan. Başı hiç durmaz, gövdesi yolunu ezberler.', tip: 'Silahlar pulunu çizemez: başını halkaya al, sersemlediğinde tüm gücünle vur. Gövdesine değme.' },
  { kind: 'boss', id: 'tas_muhafiz', lore: 'Tapınağın kapısında bekleyen yontu. Sütunlar yıkılırsa onunla birlikte yıkılacağına inanır.', tip: 'Taş Bekçileri uyandırır; sütunların arasında halkayı onu ve bir sütunu birlikte alacak gibi çiz.' },
  { kind: 'boss', id: 'magma_ana', lore: 'Lav göletlerinin derininde kaynayan ana. Her böceği onun bir damlasıdır.', tip: 'Ateş ona az işler, buz fazla. Çağırdığı böcekler ölünce patlar: halkayı uzaktan kapat.' },
  { kind: 'boss', id: 'kiragi_devi', lore: 'Gölün donduğu gece uyanan dev. Adımlarında buz çatlar.', tip: 'Buz direnci yüksek, ateş ona yarar. Kayıcıları çağırınca buzdan uzak dur.' },
  { kind: 'boss', id: 'muhur_bekcisi_kadim', lore: 'Mühür Bekçisinin ilk ve en yaşlı biçimi. Her yenilgiden daha öfkeli döner.', tip: 'Evre geçişlerinde kısa bir kalkan açar; o anda halka çizmek boşa gider.' },
  // ---- Silahlar ----
  { kind: 'weapon', id: 'kivilcim', lore: 'Gezginin ilk silahı: parmak uçlarından sıçrayan küçük ışık taneleri.', tip: 'Keskin Göz ile kritikleri artır; son seviyede Yıldız Kıvılcımına evrilir.' },
  { kind: 'weapon', id: 'kor', lore: 'Sönmeyen bir ocaktan alınmış bir avuç kor. Değdiği her şeyi tutuşturur.', tip: 'Yanma süresince hasar verir; delip geçtiği için sıralı düşmanlarda güçlüdür.' },
  { kind: 'weapon', id: 'ayaz', lore: 'Kuzey rüzgârının bir nefesi. Çevrendeki her şeyi bir an için yavaşlatır.', tip: 'Yavaşlayan düşmanlar halkadan kaçamaz: Ayaz ile halkayı birlikte kullan.' },
  { kind: 'weapon', id: 'simsek', lore: 'Göğün öfkesi bir zincire bağlanmış. Bir düşmandan ötekine atlar.', tip: 'Kalabalık ne kadar sıkışıksa zincir o kadar uzar.' },
  { kind: 'weapon', id: 'bosluk', lore: 'Hiçliğin küçük bir parçası. Yavaş ilerler ama önüne çıkanı zayıflatır.', tip: 'Zayıflayan düşmanlar her kaynaktan fazla hasar alır, halka dahil.' },
  { kind: 'weapon', id: 'yorunge', lore: 'Çevrende dönen ince bıçaklar. Sana yaklaşmak isteyen bedelini öder.', tip: 'Yakın savunma içindir; kalabalığın içinden geçerken işe yarar.' },
  { kind: 'weapon', id: 'hilal', lore: 'Ayın karanlık yüzünden kopmuş bir parça. Fırlatılır, her zaman geri döner.', tip: 'Dönüşte de vurur: düşmanlarla arana bir hat çek.' },
  { kind: 'weapon', id: 'isin', lore: 'Güneşin bir anlık bakışı. Hattaki her şey aynı anda yanar.', tip: 'Düşmanları bir sıraya diz; ışın hepsini birden deler.' },
  { kind: 'weapon', id: 'goktasi', lore: 'Gökten çağrılan bir taş. Düşmeden önce gölgesi yere iner.', tip: 'Kırmızı çemberler düşüş yeridir; düşmanları oraya çek.' },
  { kind: 'weapon', id: 'sacma', lore: 'Bir avuç keskin buz. Yakından atılır, uzağa gitmez.', tip: 'Yakın savunma silahıdır; kenetlenen düşmanları yavaşlatır.' },
  { kind: 'weapon', id: 'mayin', lore: 'Arkanda bıraktığın küçük fırtınalar. Biri üstlerine basana kadar sabırla bekler.', tip: 'Kaçarken mayın döşenir: takipçilerini mayın tarlasından geçir.' },
  { kind: 'weapon', id: 'sis', lore: 'Seni saran yoğun bir boşluk sisi. İçine giren yavaş yavaş erir.', tip: 'Menzil yükseltmeleri halenin yarıçapını büyütür.' },
  // ---- Evrimler ----
  { kind: 'evolution', id: 'yildiz', lore: 'Kıvılcım keskin bir gözle buluşunca yıldıza dönüşür: üç ışık, üç ölüm.', tip: 'Kritik şansı ve çarpanı bu silahta katlanarak işe yarar.' },
  { kind: 'evolution', id: 'cehennem', lore: 'Kor, saf güçle beslenince bir güneş parçasına dönüşür.', tip: 'Dört düşmanı deler; kalabalığın ortasına nişan alır.' },
  { kind: 'evolution', id: 'kutup', lore: 'Ayaz dalgası genişledikçe kutupların sessizliğini getirir.', tip: 'Neredeyse dondurur: halka çizmek için en rahat zaman yaratır.' },
  { kind: 'evolution', id: 'gokgurultusu', lore: 'Şimşek, çeviklikle birleşince göğün kendisi gibi gürler.', tip: 'Her vuruş sersemletir: sersemleyen düşmanlar halkadan kaçamaz.' },
  { kind: 'evolution', id: 'karadelik', lore: 'Boşluk küresi ağırlaştıkça kendi içine çöker ve çevresini yutar.', tip: 'Çektiği düşmanları tek bir küçük halkada toplamak kolaydır.' },
  { kind: 'evolution', id: 'kasirga', lore: 'Bıçaklar ayakların kadar hızlanınca durmayan bir kasırgaya dönüşür.', tip: 'Kalabalığın içinden geçmekten korkma; kasırga yolu açar.' },
  { kind: 'evolution', id: 'tutulma', lore: 'Üç hilal bir araya gelince ay bir an için kararır.', tip: 'Zayıflatma etkisi halkanın hasarını da artırır.' },
  { kind: 'evolution', id: 'meteoryagmuru', lore: 'Dayanıklı bir beden gökten yağmur gibi taş çağırabilir.', tip: 'Beş göktaşı birden düşer; boss savaşında çok değerlidir.' },
  // ---- Elementler ----
  { kind: 'element', id: 'ates', lore: 'İlk element. Halkanın içini bir an için ocağa çevirir.', tip: 'Yakar: halkadan sonra da hasar sürer.' },
  { kind: 'element', id: 'buz', lore: 'Durgun suyun hatırası. Halkanın içindeki her şeyi ağırlaştırır.', tip: 'Yavaşlatır ve dondurur: bir sonraki halka için zaman kazandırır.' },
  { kind: 'element', id: 'simsek', lore: 'Halkanın kenarından içeriye çakan ışık. Sinirleri bir an durdurur.', tip: 'Sersemletir; şimşekler halkanın dışına da sıçrar.' },
  { kind: 'element', id: 'bosluk', lore: 'Halkanın ortasında açılan karanlık. Her şeyi merkeze doğru çeker.', tip: 'İçeri çeker ve zayıflatır: arkadan gelen halkaların hasarı artar.' },
  // ---- Birleşimler ----
  { kind: 'fusion', id: 'buhar', lore: 'Ateş buzla buluşunca hava patlar. Düşmanlar şaşkınlıkla dağılır.', tip: 'Ateş ve buz halkasını üst üste çiz: sersemletir ve dışarı iter.' },
  { kind: 'fusion', id: 'plazma', lore: 'Ateş ve şimşek birleşince toprak bir süre yanmaya devam eder.', tip: 'Yanan alan birkaç saniye kalır: düşmanları içine sürükle.' },
  { kind: 'fusion', id: 'karagunes', lore: 'Ateş boşluğa düşerse ışık vermeyen bir güneş doğar.', tip: 'Hem çeker hem yakar: kalabalığı merkezde eritir.' },
  { kind: 'fusion', id: 'kristal', lore: 'Buza şimşek değince her donmuş beden kırılgan bir kristale döner.', tip: 'İşaretli düşman ölünce kristal parçaları çevresine saçılır.' },
  { kind: 'fusion', id: 'mutlaksifir', lore: 'Buz ve boşluk birlikte zamanın kendisini dondurur.', tip: 'Geniş bir alanı tamamen dondurur: büyük halka için ideal.' },
  { kind: 'fusion', id: 'firtinagozu', lore: 'Şimşek boşlukta dönmeye başlar ve bir girdabın gözü açılır.', tip: 'Girdap birkaç saniye yıldırım yağdırır ve düşmanları hafifçe çeker.' },
];

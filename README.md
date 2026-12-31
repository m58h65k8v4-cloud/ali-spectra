# ALI SPECTRA — Integrated V1
Bu paket tek fotoğraf yükleme arayüzünü Cloudflare Workers AI görsel modeline bağlar.

Dosyalar: `index.html`, `worker.js`, `wrangler.jsonc`, `.assetsignore`.
Mevcut depodaki `logo.png` dosyasını KORUYUN; ZIP'e dahil değildir.

## GitHub
Bu dört dosyayı repo köküne ekleyin/değiştirin. `logo.png` dosyasını silmeyin. Cloudflare deploy komutu `npx wrangler deploy` olarak kalabilir. Worker config AI binding ve `/api/*` Worker yönlendirmesini ekler.

## Bu sürümün gerçek kapsamı
Moondream 3.1 ile tek çağrıda genel görsel soru-cevap/analiz yapılır. Nesne, araç, sahne, okunabilir yazı/plaka ve insanın görünür özellikleri raporlanır. Plaka OCR ve marka/model tespiti kesin değildir; görüntü kalitesine ve model yanıtına bağlıdır. Ayrı doğrulanmış plaka OCR motoru, otomatik fotoğraf iyileştirme, deblur, super-resolution, nesne kutuları ve yerel kalite ölçümü bu ilk sürümde henüz yoktur. Gürültü azaltma ve kişi kimliği belirleme yoktur.

## Kontrol
Deploy sonrası `https://ali-spectra.g9pzmjd669.workers.dev/api/health` adresini açın. `ok:true` beklenir. Sonra küçük bir JPG ile test edin.

## Gizlilik ve maliyet
Dosya uygulamada kalıcı depolanmaz; analiz için Cloudflare Workers AI'ye gönderilir. AI çağrıları Neuron tüketir; ücretsiz günlük tahsis aşılırsa istekler durabilir. Worker endpoint'i herkese açık URL olduğundan kişisel kullanıma açmadan önce Cloudflare Access veya erişim kontrolü eklenmesi önerilir.

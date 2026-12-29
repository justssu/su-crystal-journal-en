# E-posta bildirimlerini çalıştırmak

Uygulama içi bildirimler zaten çalışıyor. E-posta gönderimi de hazır: `dispatcher` edge function her dakika
hatırlatmaları gönderirken, profilde e-posta açıksa ve Supabase'de `RESEND_API_KEY` varsa aynı bildirimi
e-postayla da yollar. Eksik olan yalnızca e-posta servisinin anahtarı.

## 1. Resend hesabı ve API anahtarı (sen yaparsın)
1. https://resend.com adresinde hesap aç (ücretsiz plan: günde 100, ayda 3.000 e-posta).
2. **API Keys → Create API key** (izin: "Sending access"). Anahtar `re_` ile başlar; kimseyle paylaşma, koda/`.env`'e yazma.

## 2. Gönderen adresi
- **Sadece kendine göndermek için (en kolay):** alan adı gerekmez. Varsayılan gönderen `onboarding@resend.dev`,
  ama bu adres **yalnızca Resend hesabını açtığın e-posta adresine** gönderir. Uygulamaya da aynı e-postayla giriş yapıyorsan yeter.
- **Herkese göndermek için (genel uygulama):** Resend → **Domains → Add domain**, verdiği DNS kayıtlarını (SPF/DKIM)
  alan adının DNS ayarlarına ekle, "Verified" olunca gönderen adresini `EMAIL_FROM` olarak ayarla, örn.
  `SU'rreal <bildirim@alanadin.com>`.

## 3. Anahtarı Supabase'e ekle
Supabase panel → proje `tjouaydmwmokbuomyyub` → **Edge Functions → Secrets → Add new secret**:
- `RESEND_API_KEY` = `re_...`
- `EMAIL_FROM` = (yalnızca kendi alan adın doğrulandıysa)

ya da terminalde (Supabase CLI ile):

```bash
supabase secrets set RESEND_API_KEY=re_... --project-ref tjouaydmwmokbuomyyub
```

Gizli anahtar eklenince fonksiyonu yeniden yayınlamak gerekmez.

## 4. Uygulamada aç
**Settings → Notifications → Email → On.** (Anahtar yokken bu kutu kilitli görünür.)
Aynı ekrandaki deneme bildirimiyle test et; e-posta birkaç saniye içinde gelmeli (gelmezse spam klasörüne bak).

## Bilinmesi gerekenler
- Şu an e-posta **profil ayarına** göre çalışır: açıksa her bildirim (Yarın · …, Bugün · …) e-postayla da gelir.
  Görevdeki "Also email me" düğmesi (`tasks.notify_email` → hatırlatma `channel = 'email'`) kaydediliyor ama canlı
  `dispatcher` bunu henüz ayrı değerlendirmiyor. "Yalnızca seçtiğim görevler e-posta ile gelsin" istenirse `dispatcher`
  güncellenip yayınlanmalı (bu fonksiyon Türkçe uygulamayla ortak).
- Resend hata verirse Supabase → Edge Functions → `dispatcher` → **Logs** içinde `email <durum kodu>` satırı görünür.

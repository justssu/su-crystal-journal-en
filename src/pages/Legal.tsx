// Privacy policy and Terms of use: public pages (open without signing in), English and Turkish.
// [BRACKETS] are details only the app's owner can fill in (operator name, contact email, country).
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { getLang, onLang, type Lang } from '../lib/i18n';
import { LangToggle } from '../components/LangToggle';

const LEGAL_UPDATED = '2026-12-25';
type Sec = { h: string; p: ReactNode[] };

const PRIVACY: Record<Lang, { title: string; intro: string; secs: Sec[] }> = {
  en: {
    title: 'Privacy Policy',
    intro: 'This journal is built to keep your life, art and plans private. This page explains what is stored, why, and how you stay in control.',
    secs: [
      { h: 'Who is responsible', p: ['[OPERATOR NAME], [COUNTRY] (“we”). Contact: [CONTACT EMAIL].'] },
      { h: 'What we store', p: ['Your account: email address, display name and an encrypted password (we never see your password).', 'What you create: journal pages, tasks, events, projects, notes, contacts, files and images you upload, and your layout and appearance settings.', 'Voice recordings, only when you press “Record voice” and choose to keep the recording. They are stored privately with your other files. A recording you throw away is not sent anywhere.', 'Technical data needed to run the service: sign-in sessions and, if you turn on notifications, a push subscription for your device.'] },
      { h: 'Why', p: ['Only to provide the journal to you: saving and syncing your content across your devices, reminders and backups. We do not show ads, do not sell or rent your data, and do not use it to train AI models.'] },
      { h: 'Who can see it', p: ['Only you. Every record is tied to your account and protected on the server so other users cannot read it. Things you share yourself (for example a calendar feed link) are visible to whoever has that link.'] },
      { h: 'Services we use', p: ['Supabase (database, file storage, sign-in) hosts your data.', 'Open-Meteo provides the weather for the city you choose; only the city’s coordinates are sent.', 'If you tap “Add my location”, your device location is sent once to BigDataCloud to find your city name; it is not stored.', 'Optional, only if you connect them: Google Drive (backups) and external calendars you add.'] },
      { h: 'How long we keep it', p: ['As long as your account exists. Items you delete go to Trash and stay there until you remove them. When you delete your account, your content and files are erased permanently.'] },
      { h: 'Your rights', p: ['You can view, edit, export (Settings → Backups) and delete everything at any time. Delete your whole account in Settings → Account. You may also contact us to ask for a copy, correction or erasure of your data (GDPR / KVKK).'] },
      { h: 'Children', p: ['The journal is not intended for children under 13 (or the minimum age in your country).'] },
      { h: 'Changes', p: ['If this policy changes, we will show the new version here with a new date.'] },
    ],
  },
  tr: {
    title: 'Gizlilik Politikası',
    intro: 'Bu defter hayatını, sanatını ve planlarını gizli tutmak için yapıldı. Bu sayfa neyin, neden saklandığını ve kontrolün nasıl sende kaldığını anlatır.',
    secs: [
      { h: 'Sorumlu kişi', p: ['[İŞLETEN ADI], [ÜLKE] (“biz”). İletişim: [İLETİŞİM E-POSTASI].'] },
      { h: 'Neleri saklıyoruz', p: ['Hesabın: e-posta adresin, görünen adın ve şifrelenmiş parolan (parolanı asla göremeyiz).', 'Oluşturdukların: günlük sayfaları, görevler, etkinlikler, projeler, notlar, kişiler, yüklediğin dosya ve görseller, düzen ve görünüm ayarların.', 'Ses kayıtların; yalnızca “Ses kaydet”e basıp kaydı saklarsan. Öteki dosyaların gibi özel olarak saklanır. Attığın kayıt hiçbir yere gönderilmez.', 'Hizmetin çalışması için gereken teknik veriler: oturumlar ve bildirimleri açarsan cihazının bildirim aboneliği.'] },
      { h: 'Neden', p: ['Yalnızca defteri sana sunmak için: içeriğini kaydetmek ve cihazların arasında eşitlemek, hatırlatmalar ve yedekler. Reklam göstermiyoruz, verini satmıyor ya da kiralamıyoruz, yapay zekâ eğitmek için kullanmıyoruz.'] },
      { h: 'Kim görebilir', p: ['Yalnızca sen. Her kayıt hesabına bağlıdır ve sunucuda korunur; diğer kullanıcılar okuyamaz. Kendi paylaştıkların (ör. takvim akışı bağlantısı) o bağlantıya sahip olan herkes tarafından görülebilir.'] },
      { h: 'Kullandığımız hizmetler', p: ['Supabase (veritabanı, dosya depolama, giriş) verilerini barındırır.', 'Open-Meteo seçtiğin şehrin hava durumunu verir; yalnızca şehrin koordinatları gönderilir.', '“Konumumu ekle”ye dokunursan cihaz konumun şehir adını bulmak için bir kez BigDataCloud’a gönderilir; saklanmaz.', 'İsteğe bağlı, yalnızca bağlarsan: Google Drive (yedekler) ve eklediğin dış takvimler.'] },
      { h: 'Ne kadar saklıyoruz', p: ['Hesabın var olduğu sürece. Sildiğin öğeler Çöp kutusuna gider ve sen kaldırana kadar orada kalır. Hesabını sildiğinde içeriğin ve dosyaların kalıcı olarak silinir.'] },
      { h: 'Hakların', p: ['Her şeyi istediğin zaman görebilir, düzenleyebilir, dışa aktarabilir (Ayarlar → Yedekler) ve silebilirsin. Hesabının tamamını Ayarlar → Hesap bölümünden silebilirsin. Verinin bir kopyasını, düzeltilmesini veya silinmesini bize yazarak da isteyebilirsin (KVKK / GDPR).'] },
      { h: 'Çocuklar', p: ['Defter 13 yaşından (veya ülkendeki asgari yaştan) küçük çocuklar için değildir.'] },
      { h: 'Değişiklikler', p: ['Bu politika değişirse yeni sürümü yeni tarihiyle burada gösteririz.'] },
    ],
  },
};

const TERMS: Record<Lang, { title: string; intro: string; secs: Sec[] }> = {
  en: {
    title: 'Terms of Use',
    intro: 'By creating an account you agree to these simple terms.',
    secs: [
      { h: 'Your account', p: ['Keep your password safe; you are responsible for activity on your account. You must be at least 13 years old.'] },
      { h: 'Your content', p: ['Everything you write and upload stays yours. You give us only the permission needed to store, sync and show it back to you.', 'Do not upload anything illegal, or content you do not have the right to use.'] },
      { h: 'The service', p: ['We work to keep the journal available and your data safe, and we keep backups, but the service is provided “as is”. Please also keep your own exports of anything important.'] },
      { h: 'Ending', p: ['You can delete your account at any time in Settings → Account. We may suspend accounts that break these terms or the law.'] },
      { h: 'Contact', p: ['[OPERATOR NAME] · [CONTACT EMAIL]'] },
    ],
  },
  tr: {
    title: 'Kullanım Koşulları',
    intro: 'Hesap oluşturarak bu basit koşulları kabul etmiş olursun.',
    secs: [
      { h: 'Hesabın', p: ['Parolanı güvende tut; hesabındaki işlemlerden sen sorumlusun. En az 13 yaşında olmalısın.'] },
      { h: 'İçeriğin', p: ['Yazdığın ve yüklediğin her şey senindir. Bize yalnızca onu saklamak, eşitlemek ve sana göstermek için gereken izni verirsin.', 'Yasa dışı ya da kullanma hakkın olmayan içerik yükleme.'] },
      { h: 'Hizmet', p: ['Defteri erişilebilir ve verini güvende tutmak için çalışıyor, yedek alıyoruz; ancak hizmet “olduğu gibi” sunulur. Önemli şeylerin kendi dışa aktarımlarını da sakla.'] },
      { h: 'Sona erme', p: ['Hesabını istediğin zaman Ayarlar → Hesap bölümünden silebilirsin. Bu koşulları veya yasayı ihlal eden hesapları askıya alabiliriz.'] },
      { h: 'İletişim', p: ['[İŞLETEN ADI] · [İLETİŞİM E-POSTASI]'] },
    ],
  },
};

export default function LegalPage() {
  const loc = useLocation();
  const [lang, setLang] = useState<Lang>(getLang());
  useEffect(() => onLang(setLang), []);
  const doc = (loc.pathname.endsWith('/terms') ? TERMS : PRIVACY)[lang];
  return (
    <div className="legal no-i18n">
      <div className="legal-top">
        <Link to="/" className="btn btn-glass btn-sm"><ArrowLeft size={14} />{lang === 'tr' ? 'Geri' : 'Back'}</Link>
        <LangToggle />
      </div>
      <article className="glass panel legal-doc">
        <h1>{doc.title}</h1>
        <p className="small muted">{lang === 'tr' ? 'Son güncelleme' : 'Last updated'}: {LEGAL_UPDATED}</p>
        <p>{doc.intro}</p>
        {doc.secs.map((s) => (
          <section key={s.h}>
            <h2>{s.h}</h2>
            {s.p.map((x, i) => <p key={i}>{x}</p>)}
          </section>
        ))}
        <p className="small muted legal-links">
          <Link to="/privacy">{PRIVACY[lang].title}</Link> · <Link to="/terms">{TERMS[lang].title}</Link>
        </p>
      </article>
    </div>
  );
}

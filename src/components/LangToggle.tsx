// Small EN / TR switch in the top bar (and on the sign-in screen). The choice is kept on this device.
import { useEffect, useState } from 'react';
import { Languages } from 'lucide-react';
import { getLang, onLang, setLang, type Lang } from '../lib/i18n';

export function LangToggle() {
  const [lang, set] = useState<Lang>(getLang());
  useEffect(() => onLang(set), []);
  return (
    <div className="lang-toggle no-i18n" role="group" aria-label="Language / Dil">
      <Languages size={14} aria-hidden="true" />
      {(['en', 'tr'] as Lang[]).map((l) => (
        <button key={l} type="button" className={lang === l ? 'on' : ''} aria-pressed={lang === l}
          title={l === 'en' ? 'English' : 'Türkçe'} onClick={() => setLang(l)}>{l.toUpperCase()}</button>
      ))}
    </div>
  );
}

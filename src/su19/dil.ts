// Whole sentences made from her data are written straight in the chosen language (the dictionary only knows fixed words).
import { useEffect, useState } from 'react';
import { getLang, onLang } from '../lib/i18n';
export function useDil() { const [l, set] = useState(getLang()); useEffect(() => { const off = onLang(set); return () => { off(); }; }, []); return (en: string, tr: string) => (l === 'tr' ? tr : en); }

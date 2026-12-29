// "tomorrow 15:00 call the gallery" → the day, the hour and what is left as the title. Only clear words count: a day that may
// just as well belong to the title ("Pazar alışverişi", "5 gün planı", "1.5 l su") stays in the title and the task is for today.
import { parseDateText } from './dateParse';
import { todayKey, type DayKey } from './dates';

const ACIK = /(^| )(bugün|bugun|today|yarın|yarin|tomorrow|tmr|öbürgün|öbür g[üu]n|haftaya|next week|pazartesi|salı|çarşamba|perşembe|cuma|cumartesi|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{1,2}:\d{2}|\d{4}-\d{2}-\d{2}|\d{1,2}[./]\d{1,2}[./]\d{2,4})( |$)/;
const SAATLI = /^(saat|at|@|sabah|akşam|aksam|gece|öğleden|sonra|morning|evening|night|afternoon)$/;
export interface When { title: string; day: DayKey; time: string | null; label: string }

export function splitWhen(text: string, today: DayKey = todayKey()): When | null {
  const w = text.trim().split(/\s+/).filter(Boolean);
  for (let n = Math.min(5, w.length - 1); n > 0; n--) for (const bas of [true, false]) {
    const l = bas ? w.slice(0, n) : w.slice(-n), s = l.join(' ').toLocaleLowerCase('tr'), k = s.split(' ');
    // a bare number ("tomorrow 3 letters") is an hour only after "at", "saat", "morning" …
    if (!ACIK.test(s) || (/^\d{1,2}$/.test(k[k.length - 1]) && !SAATLI.test(k[k.length - 2] ?? ''))) continue;
    const d = parseDateText(s, today); if (!d) continue;
    return { title: (bas ? w.slice(n) : w.slice(0, -n)).join(' '), day: d.day, time: d.time, label: d.label };
  }
  return null;
}

import { dayKeyOf, formatShort, timeOf, todayKey } from '../lib/dates';

/** When a note was written or a picture was added: its day (with the year, if it is not this one) and its hour. It stands on every note and picture of hers, always (owner, 29 Dec 2026).
 *  Day and hour are words of their own, so a narrow picture lays them in two lines */
export function Zaman({ at, saat }: { at: string; /** the day is already in the heading: only the hour */ saat?: boolean }) {
  const k = dayKeyOf(at), y = k.slice(0, 4);
  return <time className="zaman" dateTime={at}>{!saat && <><span>{formatShort(k)}{y !== todayKey().slice(0, 4) && ` ${y}`}</span><i> · </i></>}<span>{timeOf(at)}</span></time>;
}

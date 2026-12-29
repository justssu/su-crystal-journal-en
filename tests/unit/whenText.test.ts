import { describe, expect, it } from 'vitest';
import { splitWhen } from '../../src/lib/whenText';

const T = '2026-12-04'; // Friday
describe('splitWhen', () => {
  it.each([
    ['yarın 15:00 galeriyi ara', 'galeriyi ara', '2026-12-05', '15:00'],
    ['Galeriyi ara yarın', 'Galeriyi ara', '2026-12-05', null],
    ['call mum tomorrow at 9', 'call mum', '2026-12-05', '09:00'],
    ['Pazartesi fırça al', 'fırça al', '2026-12-07', null],
    ['tomorrow 3 letters to send', '3 letters to send', '2026-12-05', null],
    ['15:30 toplantı notu', 'toplantı notu', '2026-12-04', '15:30'],
  ])('%s', (t, title, day, time) => expect(splitWhen(t, T)).toMatchObject({ title, day, time }));
  it.each(['Pazar alışverişi yap', '5 gün planı yaz', '1.5 l su al', 'öğle yemeği hazırla', 'yarın', '8 Mart etkinliği', 'boya al'])('leaves "%s" alone', (t) => expect(splitWhen(t, T)).toBeNull());
});

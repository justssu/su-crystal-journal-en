import { Star } from 'lucide-react';
import { useFavorites, type NavRef } from '../lib/ui';

/** The little star in the corner of a note, a page, a card: one touch and it is kept among the starred ones. */
export function Yildiz({ on, onClick, ad, className = '' }: { on: boolean; onClick: () => void; ad: string; className?: string }) {
  return <button type="button" className={`yildiz${on ? ' on' : ''} ${className}`} data-snd={on ? 'off' : 'on'} aria-pressed={on} aria-label={ad} title={ad} onClick={(e) => { e.preventDefault(); e.stopPropagation(); onClick(); }} onKeyDown={(e) => e.stopPropagation()}><Star size={18} strokeWidth={1.9} fill={on ? 'currentColor' : 'none'} /></button>;
}

/** Yıldız: öğeyi favorilere ekler / çıkarır. */
export function FavButton({ item }: { item: NavRef }) {
  const fav = useFavorites(), on = fav.isFav(item.id);
  return <button type="button" className={`btn btn-ghost btn-sm fav-btn${on ? ' on' : ''}`} aria-pressed={on} onClick={() => fav.toggle(item)} title={on ? 'Remove from favorites' : 'Add to favorites'}><Star size={13} fill={on ? 'currentColor' : 'none'} />{on ? 'Favorite' : 'Add to favorites'}</button>;
}

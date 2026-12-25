import { useEffect, useState } from 'react';

export function useMediaQuery(query) {
  const get = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false);
  const [match, setMatch] = useState(get);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setMatch(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [query]);
  return match;
}

export const useCompact = () => useMediaQuery('(max-width: 640px)');

/** Phones and upright tablets: the schematic is drawn upright and the asset panel sits below it. */
export const useUpright = () => useMediaQuery('(max-width: 860px)');

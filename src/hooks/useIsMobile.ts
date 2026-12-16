import { useState, useEffect } from 'react';

/**
 * Tracks whether the viewport width is below the given breakpoint (default 1024px).
 * Uses matchMedia when available so updates only fire on breakpoint transitions.
 */
export const useIsMobile = (breakpoint = 1024): boolean => {
  const getMatches = () =>
    typeof window !== 'undefined' ? window.innerWidth < breakpoint : false;

  const [isMobile, setIsMobile] = useState<boolean>(getMatches);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleChange = () => setIsMobile(window.innerWidth < breakpoint);
    handleChange();

    if (typeof window.matchMedia === 'function') {
      const mediaQuery = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
      mediaQuery.addEventListener('change', handleChange);
      window.addEventListener('resize', handleChange);
      return () => {
        mediaQuery.removeEventListener('change', handleChange);
        window.removeEventListener('resize', handleChange);
      };
    }

    window.addEventListener('resize', handleChange);
    return () => window.removeEventListener('resize', handleChange);
  }, [breakpoint]);

  return isMobile;
};

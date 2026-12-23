import type React from 'react';

/**
 * Client-side navigation helper that updates history and notifies App.tsx.
 */
export const navigateTo = (path: string): void => {
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
};

/**
 * Handles clicks on internal <a href> links so normal clicks navigate via SPA state
 * while modifier/middle clicks still open natively in a new tab.
 */
export const handleSpaLinkClick = (
  event: React.MouseEvent<HTMLAnchorElement>,
  onNavigate: () => void
): void => {
  if (
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    event.button !== 0
  ) {
    return;
  }
  event.preventDefault();
  onNavigate();
};

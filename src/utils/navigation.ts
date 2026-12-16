/**
 * Client-side navigation helper that updates history and notifies App.tsx.
 */
export const navigateTo = (path: string): void => {
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
};

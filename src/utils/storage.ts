import { STORAGE_KEYS } from '@data/storageKeys';

const GDPR_KEY = STORAGE_KEYS.GDPR_CONSENT;

/**
 * GDPR-aware storage wrapper backed by localStorage when consented, or an in-memory Map otherwise.
 */
const createStorage = () => {
  const memoryStore = new Map<string, string>();

  const hasGDPRConsent = (): boolean => {
    try {
      return window.localStorage.getItem(GDPR_KEY) === 'true';
    } catch {
      return false;
    }
  };

  const clear = (): void => {
    if (hasGDPRConsent()) {
      try {
        const consent = window.localStorage.getItem(GDPR_KEY);
        window.localStorage.clear();
        if (consent) window.localStorage.setItem(GDPR_KEY, consent);
      } catch (e) {
        console.error('Failed to clear localStorage:', e);
      }
    } else {
      memoryStore.clear();
    }
  };

  const setGDPRConsent = (consent: boolean): void => {
    if (consent) {
      try {
        window.localStorage.setItem(GDPR_KEY, 'true');
        memoryStore.forEach((value, key) => {
          window.localStorage.setItem(key, value);
        });
        memoryStore.clear();
      } catch (e) {
        console.error('Failed to set GDPR consent:', e);
      }
    } else {
      try {
        window.localStorage.removeItem(GDPR_KEY);
        clear();
      } catch (e) {
        console.error('Failed to remove GDPR consent:', e);
      }
    }
  };

  const getItem = (key: string): string | null => {
    if (key === GDPR_KEY || hasGDPRConsent()) {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    }
    return memoryStore.get(key) || null;
  };

  const setItem = (key: string, value: string): void => {
    if (key === GDPR_KEY || hasGDPRConsent()) {
      try {
        window.localStorage.setItem(key, value);
      } catch (e) {
        console.error('Failed to save to localStorage:', e);
      }
      return;
    }
    memoryStore.set(key, value);
  };

  const removeItem = (key: string): void => {
    if (hasGDPRConsent()) {
      try {
        window.localStorage.removeItem(key);
      } catch (e) {
        console.error('Failed to remove from localStorage:', e);
      }
    } else {
      memoryStore.delete(key);
    }
  };

  const key = (index: number): string | null => {
    if (hasGDPRConsent()) {
      try {
        return window.localStorage.key(index);
      } catch {
        return null;
      }
    }
    return Array.from(memoryStore.keys())[index] || null;
  };

  return {
    hasGDPRConsent,
    setGDPRConsent,
    getItem,
    setItem,
    removeItem,
    clear,
    key,
    get length(): number {
      if (hasGDPRConsent()) {
        try {
          return window.localStorage.length;
        } catch {
          return 0;
        }
      }
      return memoryStore.size;
    },
  };
};

export const storage = createStorage();

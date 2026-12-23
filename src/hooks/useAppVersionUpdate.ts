import { useState, useEffect, useCallback, useRef } from 'react';

const CHECK_INTERVAL_MS = 30 * 60 * 1000;
const VISIBILITY_THROTTLE_MS = 60 * 1000;
const RELOAD_GUARD_PREFIX = 'classrex_reloaded_version_';

export const isNewerVersion = (currentVersion: string, remoteVersion: string): boolean => {
  const cur = String(currentVersion || '').trim();
  const rem = String(remoteVersion || '').trim();
  if (!cur || !rem || cur === rem) return false;

  if (/^\d+$/.test(cur) && /^\d+$/.test(rem)) {
    return parseInt(rem, 10) > parseInt(cur, 10);
  }

  const curParts = cur.split('.').map((p) => Number(p));
  const remParts = rem.split('.').map((p) => Number(p));
  if (curParts.some((n) => !Number.isFinite(n)) || remParts.some((n) => !Number.isFinite(n))) {
    return false;
  }

  const maxLen = Math.max(curParts.length, remParts.length);
  for (let i = 0; i < maxLen; i++) {
    const a = curParts[i] ?? 0;
    const b = remParts[i] ?? 0;
    if (b > a) return true;
    if (b < a) return false;
  }
  return false;
};

const safeGetSessionItem = (key: string): string | null => {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
};

const safeSetSessionItem = (key: string, value: string): void => {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Ignore storage quota/privacy restrictions
  }
};

interface VersionPayload {
  version?: string;
}

export interface AppVersionUpdateState {
  isUpdateAvailable: boolean;
  availableVersion: string | null;
  applyUpdate: () => void;
  dismissUpdate: () => void;
}

export const useAppVersionUpdate = (isOnDashboard: boolean): AppVersionUpdateState => {
  const currentVersion = String(import.meta.env.PACKAGE_VERSION || '');
  const [availableVersion, setAvailableVersion] = useState<string | null>(null);
  const [isDismissed, setIsDismissed] = useState(false);

  const isOnDashboardRef = useRef(isOnDashboard);
  useEffect(() => {
    isOnDashboardRef.current = isOnDashboard;
  }, [isOnDashboard]);
  const lastCheckRef = useRef(0);

  const reloadOnce = useCallback((guardKey: string) => {
    const fullKey = `${RELOAD_GUARD_PREFIX}${guardKey}`;
    if (safeGetSessionItem(fullKey) === '1') return;
    safeSetSessionItem(fullKey, '1');
    window.location.reload();
  }, []);

  const applyUpdate = useCallback(() => {
    if (availableVersion) {
      safeSetSessionItem(`${RELOAD_GUARD_PREFIX}${availableVersion}`, '1');
    }
    window.location.reload();
  }, [availableVersion]);

  const dismissUpdate = useCallback(() => {
    setIsDismissed(true);
  }, []);

  useEffect(() => {
    if (import.meta.env.MODE === 'test' || typeof window === 'undefined') return;

    const triggerUpdate = (versionLabel: string | null) => {
      if (isOnDashboardRef.current && versionLabel) {
        reloadOnce(versionLabel);
        return;
      }
      setAvailableVersion((prev) => prev ?? versionLabel ?? 'latest');
      setIsDismissed(false);
    };

    const checkForUpdate = async (force = false) => {
      const now = Date.now();
      if (!force && now - lastCheckRef.current < VISIBILITY_THROTTLE_MS) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      lastCheckRef.current = now;

      try {
        const res = await fetch(`/version.json?t=${now}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as VersionPayload;
        const remoteVersion = typeof data.version === 'string' ? data.version.trim() : '';
        if (!remoteVersion || !isNewerVersion(currentVersion, remoteVersion)) return;

        if ('serviceWorker' in navigator) {
          try {
            const registration = await navigator.serviceWorker.getRegistration();
            await registration?.update();
          } catch {
            // Ignore SW update errors while offline or restricted
          }
        }

        triggerUpdate(remoteVersion);
      } catch {
        // Offline or network error — fail silently
      }
    };

    const handleOnline = () => {
      void checkForUpdate(true);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdate(false);
      }
    };

    const handlePreloadError = () => {
      reloadOnce('preload_error');
    };

    const hadController = Boolean(navigator.serviceWorker?.controller);
    const handleControllerChange = () => {
      if (!hadController) return;
      triggerUpdate(availableVersion ?? `sw_${currentVersion}`);
    };

    void checkForUpdate(true);
    const intervalId = window.setInterval(() => {
      void checkForUpdate(true);
    }, CHECK_INTERVAL_MS);

    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('vite:preloadError', handlePreloadError);
    navigator.serviceWorker?.addEventListener('controllerchange', handleControllerChange);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('vite:preloadError', handlePreloadError);
      navigator.serviceWorker?.removeEventListener('controllerchange', handleControllerChange);
    };
  }, [currentVersion, reloadOnce, availableVersion]);

  return {
    isUpdateAvailable: Boolean(availableVersion) && !isDismissed,
    availableVersion,
    applyUpdate,
    dismissUpdate,
  };
};

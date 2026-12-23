import React, { useState, useEffect } from 'react';
import { WifiOff } from 'lucide-react';
import { FormattedMessage } from 'react-intl';

export const OfflineBanner: React.FC = () => {
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );

  useEffect(() => {
    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => setIsOffline(false);

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-[65] font-['Outfit']"
    >
      <div className="bg-surface text-text rounded-full px-3.5 py-2 border-2 border-border flex items-center gap-2 text-xs font-black">
        <WifiOff size={14} className="text-amber-600 shrink-0" aria-hidden="true" />
        <span>
          <FormattedMessage
            id="pwa.offline.status"
            defaultMessage="Offline mode — all tools ready"
          />
        </span>
      </div>
    </div>
  );
};

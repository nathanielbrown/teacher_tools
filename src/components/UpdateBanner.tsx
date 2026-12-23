import React from 'react';
import { RefreshCw, X } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';

interface UpdateBannerProps {
  version: string | null;
  onReload: () => void;
  onDismiss: () => void;
}

export const UpdateBanner: React.FC<UpdateBannerProps> = ({ version, onReload, onDismiss }) => {
  const intl = useIntl();
  const laterLabel = intl.formatMessage({ id: 'pwa.update.later', defaultMessage: 'Later' });

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 sm:right-auto sm:max-w-sm z-[70] font-['Outfit']"
    >
      <div className="bg-surface text-text rounded-2xl p-3.5 border-2 border-border flex items-center gap-3">
        <div className="bg-primary/10 p-2 rounded-xl shrink-0 text-primary">
          <RefreshCw size={18} aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-black text-text leading-snug">
            <FormattedMessage
              id="pwa.update.available"
              defaultMessage="A new version of ClassRex is ready{versionSuffix}."
              values={{ versionSuffix: version && /^\d/.test(version) ? ` (v${version})` : '' }}
            />
          </p>
        </div>
        <button
          type="button"
          onClick={onReload}
          className="px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-black hover:opacity-90 transition-opacity shrink-0"
        >
          <FormattedMessage id="pwa.update.reload" defaultMessage="Reload" />
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="p-1.5 rounded-lg bg-surface-muted text-text/60 hover:text-text transition-colors shrink-0"
          aria-label={laterLabel}
          title={laterLabel}
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { storage } from '@utils';
import { ShieldCheck, X } from 'lucide-react';
import { FormattedMessage } from 'react-intl';

export const GDPRConsent: React.FC = () => {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!storage.hasGDPRConsent() && !sessionStorage.getItem('gdprDismissed')) {
      setShow(true);
    }
  }, []);

  const handleAccept = () => {
    storage.setGDPRConsent(true);
    setShow(false);
  };

  const handleDecline = () => {
    sessionStorage.setItem('gdprDismissed', 'true');
    setShow(false);
  };

  if (!show) return null;

  return (
    <div
      role="region"
      aria-label="Privacy notice"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-md z-50 animate-in slide-in-from-bottom duration-300 font-['Outfit']"
    >
      <div className="bg-surface text-text rounded-2xl p-4 flex flex-col gap-3 border-2 border-border">
        <div className="flex items-start gap-3">
          <div className="bg-primary/10 p-2 rounded-xl shrink-0">
            <ShieldCheck className="text-primary w-5 h-5" aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0 space-y-1">
            <p className="font-black text-sm text-text leading-tight">
              <FormattedMessage id="gdpr.title" defaultMessage="We Value Your Privacy" />
            </p>
            <p className="text-xs text-text/70 leading-relaxed font-medium">
              <FormattedMessage
                id="gdpr.desc"
                defaultMessage="ClassRex uses your browser's local storage to save your settings, class lists, and custom tools directly on your device. We do not use cookies for tracking or send any data to our servers. Do you accept the use of local storage?"
              />
            </p>
          </div>
          <button
            type="button"
            onClick={handleDecline}
            className="p-1.5 rounded-lg bg-surface-muted text-text/60 hover:text-text transition-colors shrink-0"
            aria-label="Dismiss"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleDecline}
            className="px-3.5 py-2 rounded-xl font-bold text-xs bg-surface-muted border border-border text-text/80 hover:text-text transition-colors"
          >
            <FormattedMessage id="gdpr.decline" defaultMessage="Decline" />
          </button>
          <button
            type="button"
            onClick={handleAccept}
            className="px-4 py-2 rounded-xl font-black text-xs bg-primary text-white hover:opacity-90 transition-opacity"
          >
            <FormattedMessage id="gdpr.accept" defaultMessage="Accept Storage" />
          </button>
        </div>
      </div>
    </div>
  );
};

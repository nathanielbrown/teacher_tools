import React, { useEffect } from 'react';
import { FormattedMessage } from 'react-intl';
import { useHeader } from '@contexts/HeaderContext';
import logo from '../assets/ClassRex_logo.png';
import { AboutContent } from './AboutContent';

interface AboutPageProps {
  onNavigate?: (tool: string) => void;
  onTabChange?: (tab: string) => void;
}

export const AboutPage: React.FC<AboutPageProps> = ({ onNavigate, onTabChange }) => {
  const { clearHeader } = useHeader();

  useEffect(() => {
    clearHeader();
  }, [clearHeader]);

  return (
    <article className="w-full max-w-4xl mx-auto p-4 md:p-8 font-['Outfit'] flex flex-col gap-8 text-text pb-20">
      <div className="space-y-4">
        <h1 className="text-3xl md:text-5xl font-black text-text tracking-tight flex items-center gap-4">
          <img
            src={logo}
            alt="ClassRex"
            width={56}
            height={56}
            className="h-12 md:h-14 w-auto object-contain"
          />
          <FormattedMessage id="about.title" defaultMessage="About ClassRex" />
        </h1>
        <p className="text-slate-500 font-medium text-lg max-w-2xl">
          <FormattedMessage
            id="about.compliance.desc"
            defaultMessage="Because zero student data ever leaves your device, ClassRex is inherently aligned with COPPA, GDPR, FERPA, and the Australian Privacy Principles (APPs)."
          />
        </p>
      </div>

      <div className="glass-card p-6 md:p-12 rounded-main border-card border-white">
        <AboutContent onNavigate={onNavigate} onTabChange={onTabChange} />
      </div>
    </article>
  );
};

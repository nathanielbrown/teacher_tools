import React from 'react';
import { FormattedMessage } from 'react-intl';
import logo from '../assets/ClassRex_logo.png';
import { AboutContent } from './AboutContent';

interface AboutModalProps {
  onClose: () => void;
  onNavigate?: (tool: string) => void;
  onTabChange?: (tab: string) => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ onClose, onNavigate, onTabChange }) => (
  <div
    className="fixed inset-0 bg-slate-900/40 backdrop-blur-2xl z-[150] flex items-center justify-center p-4 sm:p-8 font-['Outfit'] animate-in fade-in duration-300"
    onClick={onClose}
  >
    <div
      className="bg-surface border-card border-white rounded-main w-full h-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in duration-300 p-6 sm:p-12"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between pb-6 border-b border-border bg-transparent">
        <div className="flex items-center gap-4">
          <img src={logo} alt="ClassRex" width={48} height={48} className="h-12 w-auto object-contain" />
          <h2 className="text-3xl font-black text-text tracking-tight">
            <FormattedMessage id="about.title" defaultMessage="About ClassRex" />
          </h2>
        </div>
        <button
          onClick={onClose}
          className="p-3 bg-surface-muted hover:bg-border text-text/60 hover:text-text rounded-2xl transition-all active:scale-90"
          title="Close"
        >
          <span className="text-xl">❌</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto py-8 custom-scrollbar bg-transparent">
        <AboutContent onNavigate={onNavigate} onTabChange={onTabChange} onClose={onClose} />
      </div>
    </div>
  </div>
);

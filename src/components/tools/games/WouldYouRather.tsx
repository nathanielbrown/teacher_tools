import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { WYR_QUESTIONS } from '@data/wouldYouRather';
import { audioEngine, shuffle, downloadCSV } from '@utils';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { useIsMobile, useLocalStorage } from '@hooks';
import { ToolPanel, HistoryPanel, HelpSteps } from '@shared';
import { FormattedMessage, useIntl } from 'react-intl';

// 1. Constants
const YEAR_LEVELS = [
  { id: '1-3', label: 'Years 1 - 3', color: 'from-pink-400 to-rose-500', emoji: '🧸' },
  { id: '4-6', label: 'Years 4 - 6', color: 'from-orange-400 to-amber-500', emoji: '⚽' },
  { id: '7-9', label: 'Years 7 - 9', color: 'from-blue-400 to-indigo-500', emoji: '📚' },
  { id: '10-12', label: 'Years 10 - 12', color: 'from-purple-400 to-violet-500', emoji: '🎓' },
];

const OPTION_STYLES = [
  {
    index: 0,
    offsetX: -50,
    hoverBorderClass: 'hover:border-indigo-600',
    hoverTextClass: 'group-hover:text-primary',
    chevronClass: 'text-primary/70',
  },
  {
    index: 1,
    offsetX: 50,
    hoverBorderClass: 'hover:border-rose-500',
    hoverTextClass: 'group-hover:text-caution',
    chevronClass: 'text-rose-400',
  },
] as const;

// 2. Config (None)

// 3. Text (Help and Info)
const HELP_INFO = (
  <HelpSteps prefix="wyr" stepCount={3} title="" italic />
);

// 4. Local Storage (None)

// 5. Classes (None)

// 6. Functions (None)

// 7. Component
export const WouldYouRather = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [view, setView] = useState<'selection' | 'game'>('selection');
  const [yearLevel, setYearLevel] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [history, setHistory] = useLocalStorage<{ winner: string; id: number }[]>('would_you_rather_history', []);
  const [questions, setQuestions] = useState<string[][]>([]);

  const resetGame = useCallback(() => {
    setView('selection');
    setYearLevel(null);
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const handleSelect = (choiceIndex: number) => {
    const currentPair = questions[currentIndex];
    const winner = currentPair[choiceIndex];

    setHistory(prev => [{ winner, id: Date.now() }, ...prev].slice(0, 50));
    audioEngine.playTick(settings.soundTheme);

    if (currentIndex < questions.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      setCurrentIndex(0);
    }
  };

  const exportHistory = () => {
    const data = history.map((h, i) => ({
      Index: history.length - i,
      Choice: h.winner,
      Timestamp: new Date(h.id).toLocaleString(),
    }));
    downloadCSV(data, 'would_you_rather_history.csv');
  };

  const startLevel = (levelId: string) => {
    const shuffled = shuffle(WYR_QUESTIONS[levelId as keyof typeof WYR_QUESTIONS]);
    setQuestions(shuffled);
    setYearLevel(levelId);
    setView('game');
    setCurrentIndex(0);
    audioEngine.playTick(settings.soundTheme);
  };

  useToolHeader({ help: HELP_INFO, onReset: resetGame });

  const currentPair = questions[currentIndex];

  return (
    <div className="flex flex-col lg:flex-row gap-4 lg:gap-6 h-full w-full italic overflow-y-auto lg:overflow-hidden min-h-0">
      <AnimatePresence>
        {view === 'game' && (
          <motion.div
            initial={isMobile ? { opacity: 0, y: 20 } : { opacity: 0, x: -40 }}
            animate={isMobile ? { opacity: 1, y: 0 } : { opacity: 1, x: 0 }}
            exit={isMobile ? { opacity: 0, y: 20 } : { opacity: 0, x: -40 }}
            className="order-2 lg:order-1 w-full lg:w-[320px] h-auto lg:h-full max-h-[260px] lg:max-h-none flex flex-col italic overflow-hidden shrink-0"
          >
            <HistoryPanel 
              items={history.map(h => ({ 
                id: h.id, 
                content: intl.formatMessage({ id: h.winner, defaultMessage: h.winner })
              }))}
              onClear={() => setHistory([])}
              onDownload={exportHistory}
              itemsPerPage={isMobile ? 2 : 7}
              reservePaginationSpace={true}
              title={intl.formatMessage({ id: 'wyr.history.title', defaultMessage: 'History' })}
              emptyMessage={intl.formatMessage({ id: 'wyr.history.empty', defaultMessage: 'No choices yet...' })}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <ToolPanel wrapperClassName="order-1 lg:order-2 min-h-[380px] lg:min-h-0" contentClassName="italic" baseWidth={isMobile ? 420 : 1200} baseHeight={800} fluid={true} alignTop={isMobile}>
        <div className="flex-1 flex flex-col gap-6 h-full w-full overflow-y-auto relative z-10 p-3 sm:p-6">
      <AnimatePresence mode="wait">
        {view === 'selection' ? (
          <motion.div 
            key="selection"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="flex-1 flex flex-col items-center justify-center gap-8 sm:gap-12 relative z-10 w-full"
          >
            <div className="text-center space-y-4">
              <h2 className="text-4xl sm:text-6xl font-black text-text uppercase tracking-tighter leading-none italic">
                <FormattedMessage id="wyr.title" defaultMessage="Would You Rather" />
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 w-full max-w-5xl">
              {YEAR_LEVELS.map(level => (
                <button
                  key={level.id}
                  onClick={() => startLevel(level.id)}
                  className={`group relative p-6 sm:p-10 rounded-card bg-gradient-to-br ${level.color} text-white hover:scale-105 transition-all active:scale-95 flex flex-col items-center gap-4 text-center border-4 border-white/20`}
                >
                  <span className="text-lg sm:text-xl font-black tracking-tight uppercase">
                    <FormattedMessage id={`wyr.level.${level.id}`} defaultMessage={level.label} />
                  </span>
                </button>
              ))}
            </div>
          </motion.div>
        ) : (
          <motion.div 
            key="game"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex-1 flex flex-col gap-4 sm:gap-6 relative z-10 min-h-0"
          >
            {/* Stage Level / Question Pill */}
            <div className="flex items-center justify-center shrink-0">
              <div className="flex bg-surface p-1.5 rounded-2xl border-2 border-border">
                <div className="px-4 sm:px-6 py-1.5 flex flex-col items-end leading-none">
                  <span className="text-[8px] font-black text-slate-300 uppercase tracking-widest">Level</span>
                  <span className="text-[11px] font-black text-primary uppercase tracking-widest mt-1">
                    <FormattedMessage id={`wyr.level.${yearLevel}`} defaultMessage={YEAR_LEVELS.find(l => l.id === yearLevel)?.label} />
                  </span>
                </div>
                <div className="w-px h-7 bg-background self-center" />
                <div className="px-4 sm:px-6 py-1.5 flex flex-col items-start leading-none">
                  <span className="text-[8px] font-black text-slate-300 uppercase tracking-widest">Question</span>
                  <span className="text-[11px] font-black text-text uppercase tracking-widest mt-1 tabular-nums">
                    {currentIndex + 1}
                  </span>
                </div>
              </div>
            </div>

            {/* Main Stage */}
            <div className="flex-1 flex flex-col gap-6 bg-surface p-4 sm:p-8 rounded-card border-4 border-border relative overflow-hidden group">
               <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-8 items-stretch relative z-10">
                <AnimatePresence mode="wait">
                  {OPTION_STYLES.map(({ index, offsetX, hoverBorderClass, hoverTextClass, chevronClass }) => (
                    <motion.button
                      key={`${currentIndex}-${index}`}
                      initial={{ opacity: 0, x: offsetX }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, scale: 0.9, x: offsetX }}
                      onClick={() => handleSelect(index)}
                      className={`group relative p-6 sm:p-10 bg-background border-4 sm:border-8 border-white rounded-card ${hoverBorderClass} hover:scale-[1.02] transition-all flex flex-col items-center justify-center text-center gap-6 overflow-hidden active:scale-95 touch-manipulation`}
                    >
                      <p className={`text-2xl sm:text-4xl font-black text-text leading-tight break-words ${hoverTextClass} transition-colors uppercase italic tracking-tighter`}>
                        {currentPair ? intl.formatMessage({ id: currentPair[index], defaultMessage: currentPair[index] }) : ''}
                      </p>
                      <div className="hidden sm:block absolute bottom-8 right-8 opacity-0 group-hover:opacity-100 transition-all translate-x-4 group-hover:translate-x-0">
                        <ChevronRight size={48} className={chevronClass} />
                      </div>
                    </motion.button>
                  ))}
                </AnimatePresence>
               </div>

               {/* Progress Indicator */}
               <div className="flex justify-center gap-2 sm:gap-3 pb-1">
                {Array.from({ length: Math.min(questions.length, 10) }).map((_, i) => (
                  <div 
                    key={i} 
                    className={`h-2.5 sm:h-3 rounded-full transition-all duration-700 border-2 border-white ${i === currentIndex % 10 ? 'w-12 sm:w-16 bg-primary' : 'w-3 sm:w-4 bg-surface-muted'}`}
                  />
                ))}
               </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
        </div>
      </ToolPanel>
    </div>
  );
};


import { useState, useCallback, useMemo } from 'react';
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
  <HelpSteps
    italic
    steps={[
      {
        id: 'wyr.help.step1',
        defaultMessage: 'Choose your year level to get started.',
        badgeClassName: 'bg-primary/5 text-primary',
      },
      {
        id: 'wyr.help.step2',
        defaultMessage: 'Choose between two different options.',
        badgeClassName: 'bg-primary/5 text-primary',
      },
      {
        id: 'wyr.help.step3',
        defaultMessage: 'Discuss your choices with the class!',
        badgeClassName: 'bg-primary/5 text-primary',
      },
    ]}
  />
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

  const headerActions = useMemo(() => {
    if (view !== 'game') return null;
    return (
      <div className="flex items-center gap-4 italic">
        <div className="flex bg-surface p-1.5 rounded-2xl border-2 border-border">
          <div className="px-6 py-2 flex flex-col items-end leading-none">
            <span className="text-[8px] font-black text-slate-300 uppercase tracking-widest">Level</span>
            <span className="text-[11px] font-black text-primary uppercase tracking-widest mt-1">
              <FormattedMessage id={`wyr.level.${yearLevel}`} defaultMessage={YEAR_LEVELS.find(l => l.id === yearLevel)?.label} />
            </span>
          </div>
          <div className="w-px h-8 bg-background self-center" />
          <div className="px-6 py-2 flex flex-col items-start leading-none">
            <span className="text-[8px] font-black text-slate-300 uppercase tracking-widest">Question</span>
            <span className="text-[11px] font-black text-text uppercase tracking-widest mt-1 tabular-nums">
              {currentIndex + 1}
            </span>
          </div>
        </div>
      </div>
    );
  }, [view, currentIndex, yearLevel]);

  useToolHeader({ help: HELP_INFO, onReset: resetGame, actions: headerActions });

  const currentPair = questions[currentIndex];

  return (
    <ToolPanel className="italic" baseWidth={isMobile ? 600 : 1200} baseHeight={800} fluid={!isMobile}>
      <div className={`flex ${isMobile ? 'flex-col-reverse' : 'flex-col lg:flex-row'} gap-8 h-full w-full overflow-hidden relative z-10`}>

      <AnimatePresence>
        {view === 'game' && (
          <motion.div
            initial={isMobile ? { opacity: 0, y: 40 } : { opacity: 0, x: -40 }}
            animate={isMobile ? { opacity: 1, y: 0 } : { opacity: 1, x: 0 }}
            exit={isMobile ? { opacity: 0, y: 40 } : { opacity: 0, x: -40 }}
            className={`w-full ${isMobile ? 'h-auto max-h-[250px]' : 'lg:flex-[1] h-full'} flex flex-col italic overflow-hidden shrink-0`}
          >
            <HistoryPanel 
              items={history.map(h => ({ 
                id: h.id, 
                content: intl.formatMessage({ id: h.winner, defaultMessage: h.winner })
              }))}
              onClear={() => setHistory([])}
              onDownload={exportHistory}
              itemsPerPage={isMobile ? 1 : 7}
              reservePaginationSpace={true}
              title={intl.formatMessage({ id: 'wyr.history.title', defaultMessage: 'History' })}
              emptyMessage={intl.formatMessage({ id: 'wyr.history.empty', defaultMessage: 'No choices yet...' })}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {view === 'selection' ? (
          <motion.div 
            key="selection"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="flex-1 flex flex-col items-center justify-center gap-12 relative z-10 w-full"
          >
            <div className="text-center space-y-4">
              <h2 className="text-6xl font-black text-text uppercase tracking-tighter leading-none italic">
                <FormattedMessage id="wyr.title" defaultMessage="Would You Rather" />
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 w-full max-w-5xl">
              {YEAR_LEVELS.map(level => (
                <button
                  key={level.id}
                  onClick={() => startLevel(level.id)}
                  className={`group relative p-10 rounded-[3rem] bg-gradient-to-br ${level.color} text-white hover:scale-105 transition-all active:scale-95 flex flex-col items-center gap-6 text-center border-4 border-white/20`}
                >
                  <span className="text-xl font-black tracking-tight uppercase">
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
            className="flex-[3] flex flex-col gap-8 relative z-10 min-h-0"
          >
            {/* Main Stage */}
            <div className="flex-1 flex flex-col gap-8 bg-surface p-10 rounded-[3.5rem] border-4 border-border relative overflow-hidden group">
               <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-8 items-stretch relative z-10">
                <AnimatePresence mode="wait">
                  {OPTION_STYLES.map(({ index, offsetX, hoverBorderClass, hoverTextClass, chevronClass }) => (
                    <motion.button
                      key={`${currentIndex}-${index}`}
                      initial={{ opacity: 0, x: offsetX }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, scale: 0.9, x: offsetX }}
                      onClick={() => handleSelect(index)}
                      className={`group relative ${isMobile ? 'p-6' : 'p-12'} bg-background border-8 border-white rounded-[5rem] ${hoverBorderClass} hover:scale-[1.02] transition-all flex flex-col items-center justify-center text-center gap-10 overflow-hidden active:scale-95`}
                    >
                      <p className={`${isMobile ? 'text-5xl' : 'text-4xl'} font-black text-text leading-tight ${hoverTextClass} transition-colors uppercase italic tracking-tighter`}>
                        {currentPair ? intl.formatMessage({ id: currentPair[index], defaultMessage: currentPair[index] }) : ''}
                      </p>
                      <div className="absolute bottom-12 right-12 opacity-0 group-hover:opacity-100 transition-all translate-x-4 group-hover:translate-x-0">
                        <ChevronRight size={64} className={chevronClass} />
                      </div>
                    </motion.button>
                  ))}
                </AnimatePresence>
               </div>

               {/* Progress Indicator */}
               <div className="flex justify-center gap-3 pb-2">
                {Array.from({ length: Math.min(questions.length, 10) }).map((_, i) => (
                  <div 
                    key={i} 
                    className={`h-3 rounded-full transition-all duration-700 border-2 border-white ${i === currentIndex % 10 ? 'w-16 bg-primary' : 'w-4 bg-surface-muted'}`}
                  />
                ))}
               </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>


      <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-primary/5 rounded-full blur-[150px] opacity-40 -z-10 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[800px] h-[800px] bg-caution-bg rounded-full blur-[150px] opacity-40 -z-10 pointer-events-none" />
      </div>
    </ToolPanel>
  );
};


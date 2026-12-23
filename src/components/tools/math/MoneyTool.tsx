import { useState, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RefreshCcw, CheckCircle2, AlertCircle, Banknote, EyeOff } from 'lucide-react';
import { FormattedMessage } from 'react-intl';
import confetti from 'canvas-confetti';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { useIsMobile } from '@hooks';
import { audioEngine, formatCurrency } from '@utils';
import { CURRENCIES } from './MoneyTool/moneyData';
import { ToolPanel, HelpSteps, SegmentedControl } from '@shared';

// 1. Constants
// CURRENCIES is imported from moneyData

// 2. Config (None)

// 3. Text (Help and Info)
const HELP_INFO = (
  <HelpSteps
    titleId="moneytool.help.title"
    titleDefault="How to Use"
    steps={[
      {
        id: 'moneytool.help.step1',
        defaultMessage: 'Pick your <b>Money</b> in the top menu.',
      },
      {
        id: 'moneytool.help.step2',
        defaultMessage: 'Click money in the <b>Bank</b> to add it to the table.',
      },
      {
        id: 'moneytool.help.step3',
        defaultMessage: 'Try to reach the <b>Goal</b>.',
        badgeClassName: 'bg-purple-50 text-purple-600',
      },
      {
        id: 'moneytool.help.step4',
        defaultMessage: 'Click money on the <b>Table</b> to remove it.',
        badgeClassName: 'bg-success-bg text-success',
      },
    ]}
  />
);

// 4. Local Storage (None)

// 5. Classes (None)

// 6. Functions
const getRandomTargetAmount = () => {
  const steps = Math.floor(100 / 0.05);
  const randomStep = Math.floor(Math.random() * steps) + 1;
  return Number((randomStep * 0.05).toFixed(2));
};

// 7. Component
type CurrencyCode = keyof typeof CURRENCIES;
type MoneyMode = 'practice' | 'quiz';
type QuizResult = 'correct' | 'wrong' | null;
interface MoneyItem {
  id: string;
  value: number;
  type: string;
  color: string;
  label: string;
  sizeClass: string;
  isPoly?: boolean;
  polyPoints?: string;
  isBimetallic?: boolean;
  innerColor?: string;
}
interface TableMoneyItem extends MoneyItem {
  uniqueId: string;
}

export const MoneyTool = () => {
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>('AUD');
  const [mode, setMode] = useState<MoneyMode>('practice');
  const [targetAmount, setTargetAmount] = useState(getRandomTargetAmount);
  const [tableMoney, setTableMoney] = useState<TableMoneyItem[]>([]);
  const [isSuccess, setIsSuccess] = useState(false);
  const [quizResult, setQuizResult] = useState<QuizResult>(null);
  const [quizScore, setQuizScore] = useState({ correct: 0, attempts: 0 });

  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const moneyIdCounter = useRef(0);

  const currentCurrencyData = CURRENCIES[selectedCurrency];

  const generateTarget = useCallback(() => {
    setTargetAmount(getRandomTargetAmount());
    setTableMoney([]);
    setIsSuccess(false);
    setQuizResult(null);
  }, []);

  const handleModeChange = useCallback(
    (nextMode: MoneyMode) => {
      if (nextMode === mode) return;
      setMode(nextMode);
      setTargetAmount(getRandomTargetAmount());
      setTableMoney([]);
      setIsSuccess(false);
      setQuizResult(null);
      setQuizScore({ correct: 0, attempts: 0 });
      audioEngine.playTick(settings.soundTheme);
    },
    [mode, settings.soundTheme]
  );

  const currentTotal = Number((tableMoney.reduce((sum, item) => sum + item.value, 0)).toFixed(2));
  const difference = Number((currentTotal - targetAmount).toFixed(2));

  const addMoney = (item: MoneyItem) => {
    if (mode === 'quiz') {
      if (quizResult === 'correct') return;
      if (quizResult === 'wrong') setQuizResult(null);
      audioEngine.playTick(settings.soundTheme);
      setTableMoney((prev) => [...prev, { ...item, uniqueId: `m-${moneyIdCounter.current++}` }]);
      return;
    }

    if (isSuccess) setIsSuccess(false);
    audioEngine.playTick(settings.soundTheme);
    const newTableMoney = [...tableMoney, { ...item, uniqueId: `m-${moneyIdCounter.current++}` }];
    setTableMoney(newTableMoney);
    
    const newTotal = Number((newTableMoney.reduce((sum, i) => sum + i.value, 0)).toFixed(2));
    if (targetAmount > 0 && Number((newTotal - targetAmount).toFixed(2)) === 0) {
      setIsSuccess(true);
      audioEngine.playAlarm(settings.soundTheme);
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
    }
  };

  const removeMoney = (uniqueId: string) => {
    if (mode === 'quiz') {
      if (quizResult === 'correct') return;
      if (quizResult === 'wrong') setQuizResult(null);
      audioEngine.playTick(settings.soundTheme);
      setTableMoney((prev) => prev.filter((i) => i.uniqueId !== uniqueId));
      return;
    }

    if (isSuccess) setIsSuccess(false);
    audioEngine.playTick(settings.soundTheme);
    const newTableMoney = tableMoney.filter(i => i.uniqueId !== uniqueId);
    setTableMoney(newTableMoney);

    const newTotal = Number((newTableMoney.reduce((sum, i) => sum + i.value, 0)).toFixed(2));
    if (targetAmount > 0 && Number((newTotal - targetAmount).toFixed(2)) === 0) {
      setIsSuccess(true);
      audioEngine.playAlarm(settings.soundTheme);
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
    }
  };

  const handleCheckQuizAnswer = () => {
    if (mode !== 'quiz' || quizResult === 'correct' || tableMoney.length === 0) return;
    if (Number((currentTotal - targetAmount).toFixed(2)) === 0) {
      setQuizResult('correct');
      setIsSuccess(true);
      setQuizScore((prev) => ({ correct: prev.correct + 1, attempts: prev.attempts + 1 }));
      audioEngine.playAlarm(settings.soundTheme);
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
    } else {
      setQuizResult('wrong');
      setQuizScore((prev) => ({ ...prev, attempts: prev.attempts + 1 }));
      audioEngine.playError(settings.soundTheme);
    }
  };

  const resetGame = useCallback(() => {
    setTableMoney([]);
    setIsSuccess(false);
    setQuizResult(null);
    setQuizScore({ correct: 0, attempts: 0 });
    generateTarget();
  }, [generateTarget]);

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-2 sm:gap-3">
        <SegmentedControl<MoneyMode>
          value={mode}
          onChange={handleModeChange}
          size="md"
          options={[
            {
              value: 'practice',
              label: <FormattedMessage id="moneytool.mode.practice" defaultMessage="Practice" />,
            },
            {
              value: 'quiz',
              label: <FormattedMessage id="moneytool.mode.quiz" defaultMessage="Quiz" />,
            },
          ]}
        />
        <button
          onClick={generateTarget}
          className="flex items-center gap-2 px-3 sm:px-4 py-2 bg-surface border-2 border-border text-neutral-400 rounded-xl font-black text-[10px] uppercase tracking-widest hover:border-primary/20 hover:text-primary transition-all active:scale-95"
        >
          <RefreshCcw size={14} /> <FormattedMessage id="moneytool.action.new" defaultMessage="New Goal" />
        </button>
      </div>
    ),
    [mode, handleModeChange, generateTarget]
  );

  useToolHeader({ help: HELP_INFO, onReset: resetGame, actions: headerActions });

  return (
    <ToolPanel alignTop fluid baseWidth={isMobile ? 500 : 1200} contentClassName="select-none">
      <div className="flex-1 w-full h-full min-h-0 overflow-y-auto custom-scrollbar p-3 sm:p-5 flex flex-col lg:flex-row gap-4 lg:gap-8">
        
        {/* Left Side: Goal & Feedback */}
        <div className="w-full lg:w-1/3 grid grid-cols-2 lg:flex lg:flex-col gap-3 lg:gap-6 shrink-0">
          <div className="bg-surface p-4 lg:p-8 text-center space-y-2 lg:space-y-4 rounded-card border-none flex flex-col justify-center">
            <h3 className="text-neutral-400 font-black uppercase tracking-widest text-[10px]">
              <FormattedMessage id="moneytool.label.target" defaultMessage="Goal" />
            </h3>
            <div className="text-3xl sm:text-5xl lg:text-6xl font-black text-text tabular-nums tracking-tight">
              {formatCurrency(targetAmount, currentCurrencyData.symbol)}
            </div>
          </div>

          {mode === 'practice' ? (
            <div className="bg-surface p-4 lg:p-8 text-center space-y-2 lg:space-y-4 flex-1 flex flex-col justify-center min-h-[120px] lg:min-h-[200px] rounded-card border-none">
              <h3 className="text-neutral-400 font-black uppercase tracking-widest text-[10px]">
                <FormattedMessage id="moneytool.label.table" defaultMessage="Total" />
              </h3>
              <div
                data-testid="moneytool-running-total"
                className="text-3xl sm:text-4xl lg:text-5xl font-black text-primary tabular-nums tracking-tight"
              >
                {formatCurrency(currentTotal, currentCurrencyData.symbol)}
              </div>
              
              <div className="min-h-[2.5rem] lg:h-16 flex items-center justify-center mt-1 lg:mt-4">
                {isSuccess ? (
                  <div className="flex items-center gap-1.5 text-success font-black text-sm lg:text-xl animate-in zoom-in uppercase">
                    <CheckCircle2 size={22} /> <FormattedMessage id="moneytool.feedback.match" defaultMessage="WELL DONE!" />
                  </div>
                ) : difference === 0 ? null : (
                  <div className={`flex items-center gap-1.5 font-black text-[10px] uppercase tracking-wider px-3 py-2 rounded-2xl animate-in fade-in ${
                    difference > 0 ? 'bg-caution-bg text-caution border border-caution-border' : 'bg-primary/5 text-primary border border-primary/20'
                  }`}>
                    <AlertCircle size={14} className="shrink-0" />
                    <span>
                    {difference > 0 
                      ? <FormattedMessage id="moneytool.feedback.overflow" defaultMessage="Too much: {amount}" values={{ amount: formatCurrency(difference, currentCurrencyData.symbol) }} />
                      : <FormattedMessage id="moneytool.feedback.shortfall" defaultMessage="Need more: {amount}" values={{ amount: formatCurrency(Math.abs(difference), currentCurrencyData.symbol) }} />
                    }
                    </span>
                  </div>
                )}
              </div>

              {isSuccess && (
                <button
                  onClick={generateTarget}
                  className="mt-2 lg:mt-4 w-full py-3 lg:py-4 bg-dark-bg text-white font-black rounded-2xl hover:bg-primary transition-all animate-in slide-in-from-bottom-2 uppercase tracking-widest text-xs"
                >
                  <FormattedMessage id="moneytool.action.again" defaultMessage="Play Again" />
                </button>
              )}
            </div>
          ) : (
            <div
              data-testid="moneytool-quiz-panel"
              className="bg-surface p-4 lg:p-8 text-center space-y-2 lg:space-y-4 flex-1 flex flex-col justify-center min-h-[120px] lg:min-h-[200px] rounded-card border-none"
            >
              <div className="flex items-center justify-center gap-1.5 text-neutral-400 font-black uppercase tracking-widest text-[10px]">
                <EyeOff size={14} className="shrink-0" />
                <FormattedMessage id="moneytool.quiz.totalHidden" defaultMessage="Total Hidden" />
              </div>

              <div className="inline-flex self-center items-center gap-1.5 px-3 py-1 rounded-full bg-surface-muted border border-border text-xs font-black text-text tabular-nums">
                <FormattedMessage id="moneytool.quiz.score" defaultMessage="Score" />: {quizScore.correct} / {quizScore.attempts}
              </div>

              <div className="min-h-[2.5rem] lg:min-h-[3.5rem] flex items-center justify-center">
                {quizResult === 'correct' && (
                  <div className="flex items-center gap-1.5 text-success font-black text-sm lg:text-xl animate-in zoom-in uppercase">
                    <CheckCircle2 size={22} /> <FormattedMessage id="moneytool.feedback.match" defaultMessage="WELL DONE!" />
                  </div>
                )}
                {quizResult === 'wrong' && (
                  <div className="flex items-center gap-1.5 font-black text-[10px] sm:text-xs uppercase tracking-wider px-3 py-2 rounded-2xl bg-caution-bg text-caution border border-caution-border animate-in fade-in">
                    <AlertCircle size={14} className="shrink-0" />
                    <span>
                      <FormattedMessage id="moneytool.quiz.tryAgain" defaultMessage="Not quite! Try again" />
                    </span>
                  </div>
                )}
              </div>

              {quizResult === 'correct' ? (
                <button
                  type="button"
                  onClick={generateTarget}
                  className="w-full py-3 lg:py-4 bg-dark-bg text-white font-black rounded-2xl hover:bg-primary transition-all uppercase tracking-widest text-xs"
                >
                  <FormattedMessage id="moneytool.action.next" defaultMessage="Next Goal" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleCheckQuizAnswer}
                  disabled={tableMoney.length === 0}
                  className="w-full py-3 lg:py-4 bg-primary text-white font-black rounded-2xl hover:bg-primary/90 transition-all uppercase tracking-widest text-xs disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
                >
                  <FormattedMessage id="moneytool.action.check" defaultMessage="Check" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right Side: Table and Bank */}
        <div className="w-full lg:w-2/3 flex flex-col gap-4 lg:gap-6">
          
          {/* The Table */}
          <div className="bg-surface p-6 lg:p-12 rounded-card border-none min-h-[200px] lg:min-h-[300px] relative overflow-hidden flex flex-col group">
            <div className="tool-grid-bg opacity-30" />
            <div className="absolute top-8 left-8 flex items-center gap-2 opacity-20 group-hover:opacity-40 transition-opacity z-10">
               <div className="w-2 h-2 rounded-full bg-slate-400 animate-pulse" />
               <h3 className="text-text font-black uppercase tracking-widest text-xs">
                 <FormattedMessage id="moneytool.label.surface" defaultMessage="Table" />
               </h3>
            </div>
            
            <div className="flex-1 mt-10 relative z-10">
              {tableMoney.length === 0 ? (
                <div className="w-full h-full flex flex-col items-center justify-center text-slate-300 gap-4">
                  <Banknote size={48} strokeWidth={1} className="opacity-20 animate-pulse" />
                  <p className="font-black text-lg uppercase tracking-widest opacity-20">
                    <FormattedMessage id="moneytool.status.empty" defaultMessage="Add money to the table" />
                  </p>
                </div>
              ) : (
                <div className="flex flex-wrap gap-4 items-center justify-start content-start h-full">
                  <AnimatePresence>
                    {tableMoney.map((item) => {
                      const isNote = item.type === 'note';
                      const polyClipPath = item.isPoly ? (item.polyPoints || 'polygon(50% 0%, 75% 6.7%, 93.3% 25%, 100% 50%, 93.3% 75%, 75% 93.3%, 50% 100%, 25% 93.3%, 6.7% 75%, 0% 50%, 6.7% 25%, 25% 6.7%)') : 'none';
                      return (
                        <motion.button
                          key={item.uniqueId}
                          layout
                          initial={{ opacity: 0, scale: 0.5, y: -20 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.5, y: 20 }}
                          whileHover={{ scale: 1.1, rotate: 2 }}
                          whileTap={{ scale: 0.9 }}
                          onClick={() => removeMoney(item.uniqueId)}
                          className={`relative flex items-center justify-center font-black border-2 overflow-hidden ${item.color} ${item.sizeClass} ${
                            isNote ? 'rounded-md' : 'rounded-full'
                          } hover:ring-4 hover:ring-rose-400 transition-all cursor-pointer`}
                          style={{ clipPath: polyClipPath }}
                        >
                          {isNote && (
                            <div className="absolute inset-0 opacity-20 pointer-events-none">
                              <div className="w-4 h-4 rounded-full border-2 border-black absolute top-1 left-1"></div>
                              <div className="w-4 h-4 rounded-full border-2 border-black absolute bottom-1 right-1"></div>
                            </div>
                          )}
                          {item.isBimetallic && (
                            <div className={`absolute inset-0 m-auto w-[65%] h-[65%] rounded-full ${item.innerColor} pointer-events-none`}></div>
                          )}
                          <span className="relative z-10">{item.label}</span>
                        </motion.button>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </div>

          {/* The Bank */}
          <div className="bg-surface/80 backdrop-blur-xl p-5 lg:p-10 space-y-6 lg:space-y-10 rounded-card border-none">
            <div className="flex items-center gap-4 justify-center">
               <div className="h-px flex-1 bg-surface-muted" />
               <h3 className="text-slate-300 font-black uppercase tracking-[0.4em] text-[10px]">
                 <FormattedMessage id="moneytool.label.vault" defaultMessage="Bank" />
               </h3>
               <div className="h-px flex-1 bg-surface-muted" />
            </div>
            
            <div className="space-y-8">
              {/* Notes Row */}
              <div className="flex flex-wrap justify-center gap-4">
                {(currentCurrencyData.items as MoneyItem[]).filter((i) => i.type === 'note').map((item) => (
                  <motion.button
                    key={item.id}
                    layout
                    whileHover={{ scale: 1.05, y: -5 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => addMoney(item)}
                    className={`relative flex items-center justify-center font-black border-2 overflow-hidden ${item.color} ${item.sizeClass} rounded-md cursor-pointer transition-all`}
                  >
                    <div className="absolute inset-0 opacity-20 pointer-events-none">
                      <div className="w-4 h-4 rounded-full border-2 border-black absolute top-1 left-1"></div>
                      <div className="w-4 h-4 rounded-full border-2 border-black absolute bottom-1 right-1"></div>
                    </div>
                    <span className="relative z-10">{item.label}</span>
                  </motion.button>
                ))}
              </div>

              {/* Coins Row */}
              <div className="flex flex-wrap justify-center gap-4">
                {(currentCurrencyData.items as MoneyItem[]).filter((i) => i.type === 'coin').map((item) => {
                  const polyClipPath = item.isPoly ? (item.polyPoints || 'polygon(50% 0%, 75% 6.7%, 93.3% 25%, 100% 50%, 93.3% 75%, 75% 93.3%, 50% 100%, 25% 93.3%, 6.7% 75%, 0% 50%, 6.7% 25%, 25% 6.7%)') : 'none';
                  return (
                    <motion.button
                      key={item.id}
                      layout
                      whileHover={{ scale: 1.1, y: -5 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => addMoney(item)}
                      className={`relative flex items-center justify-center font-black border-2 overflow-hidden ${item.color} ${item.sizeClass} rounded-full cursor-pointer transition-all`}
                      style={{ clipPath: polyClipPath }}
                    >
                      {item.isBimetallic && (
                        <div className={`absolute inset-0 m-auto w-[65%] h-[65%] rounded-full ${item.innerColor} pointer-events-none`}></div>
                      )}
                      <span className="relative z-10">{item.label}</span>
                    </motion.button>
                  );
                })}
              </div>

              {/* Currency Selector */}
              <div className="pt-6 border-t border-border flex justify-center">
                <select 
                  value={selectedCurrency}
                  onChange={(e) => {
                    const next = e.target.value as CurrencyCode;
                    setSelectedCurrency(next);
                    generateTarget();
                  }}
                  className="px-6 py-3 border-2 border-border rounded-xl font-black text-slate-500 bg-surface hover:border-primary/20 focus:outline-none transition-all cursor-pointer text-base sm:text-xs uppercase tracking-widest outline-none min-h-[44px]"
                >
                  <option value="AUD">🇦🇺 Australian ($)</option>
                  <option value="CAD">🇨🇦 Canadian ($)</option>
                  <option value="GBP">🇬🇧 UK (£)</option>
                  <option value="USD">🇺🇸 US Dollar ($)</option>
                  <option value="EUR">🇪🇺 Euro (€)</option>
                </select>
              </div>
            </div>
          </div>

        </div>
      </div>
    </ToolPanel>
  );
};


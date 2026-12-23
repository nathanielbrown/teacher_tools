import React, { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Grid, X, CheckCircle2 } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { useLocalStorage, useIsMobile } from '@hooks';
import { audioEngine } from '@utils';
import { ToolPanel, ToolCard, HelpSteps, MathNumpad } from '@shared';

interface Question {
  a: number;
  b: number;
  row: number;
  col: number;
  key: string;
}

const DEFAULT_SELECTED_ROWS = [2, 3, 4, 5, 10];
const GRID_NUMBERS = Array.from({ length: 12 }, (_, i) => i + 1);

const LEGEND_ITEMS = [
  { label: 'Not Tested', color: 'bg-surface border-border' },
  { label: 'Needs Work', color: 'bg-orange-500 border-orange-400' },
  { label: 'Correct', color: 'bg-emerald-500 border-emerald-400' },
  { label: 'Mastered', color: 'bg-emerald-700 border-emerald-600' },
];

const HELP_CONTENT = <HelpSteps prefix="timestable" stepCount={4} />;

const pickQuestion = (rowsToConsider: number[], states: Record<string, string>): Question | null => {
  if (rowsToConsider.length === 0) return null;

  const candidates: { row: number; col: number; key: string }[] = [];
  rowsToConsider.forEach((row) => {
    for (let col = 1; col <= 12; col++) {
      const key = `${row}x${col}`;
      const state = states[key] || 'white';
      let weight = 0;

      if (state === 'orange') weight = 5;
      else if (state === 'white') weight = 3;
      else if (state === 'light-green') weight = 2;
      else if (state === 'dark-green') weight = 1;

      for (let w = 0; w < weight; w++) {
        candidates.push({ row, col, key });
      }
    }
  });

  if (candidates.length > 0) {
    const selected = candidates[Math.floor(Math.random() * candidates.length)];
    if (Math.random() > 0.5) {
      return { a: selected.row, b: selected.col, ...selected };
    }
    return { a: selected.col, b: selected.row, ...selected };
  }
  return null;
};

const getCellColor = (state: string | undefined) => {
  if (state === 'white' || !state) return 'bg-surface border-border';
  if (state === 'orange') return 'bg-orange-500 border-orange-400';
  if (state === 'light-green') return 'bg-emerald-500 border-emerald-400';
  if (state === 'dark-green') return 'bg-emerald-700 border-emerald-600';
  return 'bg-surface border-border';
};

export const TimesTable = () => {
  const { settings } = useSettings();
  const intl = useIntl();
  const isMobile = useIsMobile();

  const [selectedRows, setSelectedRows] = useState<number[]>(DEFAULT_SELECTED_ROWS);
  const [cellStates, setCellStates] = useLocalStorage<Record<string, string>>('times_table_mastery', {});
  const [sessionCount, setSessionCount] = useState(1);
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(() =>
    pickQuestion(DEFAULT_SELECTED_ROWS, cellStates)
  );
  const [userInput, setUserInput] = useState('');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    msg: string;
    timestamp: number;
  } | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);

  const resetRegistry = useCallback(() => {
    setCellStates({});
    setSessionCount(1);
    setFeedback(null);
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme, setCellStates]);

  useToolHeader({
    onReset: resetRegistry,
    help: HELP_CONTENT,
    actions: null,
  });

  const toggleRow = (num: number) => {
    const newRows = selectedRows.includes(num)
      ? selectedRows.filter((n) => n !== num)
      : [...selectedRows, num].sort((a, b) => a - b);

    setSelectedRows(newRows);
    audioEngine.playTick(settings.soundTheme);

    if (currentQuestion && !newRows.includes(currentQuestion.row)) {
      setCurrentQuestion(pickQuestion(newRows, cellStates));
      setFeedback(null);
    } else if (!currentQuestion && newRows.length > 0) {
      setCurrentQuestion(pickQuestion(newRows, cellStates));
    }

    setTimeout(() => inputRef.current?.focus(), 100);
  };

  const submitAnswerValue = (rawValue: string) => {
    if (!rawValue.trim() || !currentQuestion) return;

    const answer = parseInt(rawValue, 10);
    const correctAnswer = currentQuestion.a * currentQuestion.b;
    const key = currentQuestion.key;
    const currentState = cellStates[key] || 'white';

    let newState = currentState;

    if (answer === correctAnswer) {
      audioEngine.playTick(settings.soundTheme);
      setFeedback({
        type: 'success',
        msg: intl.formatMessage({ id: 'quiz.correct', defaultMessage: 'Correct!' }),
        timestamp: sessionCount,
      });

      if (currentState === 'white' || currentState === 'orange') newState = 'light-green';
      else if (currentState === 'light-green' || currentState === 'dark-green') newState = 'dark-green';
    } else {
      audioEngine.playTick(settings.soundTheme);
      setFeedback({
        type: 'error',
        msg: `${currentQuestion.a} × ${currentQuestion.b} = ${correctAnswer}`,
        timestamp: sessionCount,
      });
      newState = 'orange';
    }

    const nextCellStates = { ...cellStates, [key]: newState };
    setCellStates(nextCellStates);
    setSessionCount((prev) => prev + 1);
    setUserInput('');
    setCurrentQuestion(pickQuestion(selectedRows, nextCellStates));

    if (!isMobile) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitAnswerValue(userInput);
  };

  return (
    <ToolPanel alignTop fluid baseWidth={isMobile ? 480 : 1200} baseHeight={900}>
      <div className="flex-1 w-full h-full min-h-0 overflow-y-auto custom-scrollbar p-3 sm:p-4 lg:p-10 flex flex-col">
      <div className="w-full flex flex-col lg:flex-row gap-6 lg:gap-8 items-stretch justify-center">
        {/* Left Column: Question Area */}
        <ToolCard className="flex-1 flex flex-col items-center justify-center p-5 lg:p-12 relative overflow-hidden">
          <div className="flex flex-col items-center mb-4 lg:mb-8 shrink-0">
            <h4 className="text-xs lg:text-[14px] font-black text-slate-300 uppercase tracking-[0.3em]">
              <FormattedMessage id="timestable.question" defaultMessage="Question" />
            </h4>
          </div>
          <div className="w-full max-w-2xl flex-1 flex flex-col items-center justify-center">
            {!currentQuestion || selectedRows.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-center space-y-6"
              >
                <div className="w-28 h-28 lg:w-32 lg:h-32 rounded-card bg-primary/5 flex items-center justify-center text-primary mx-auto border-card border-primary/20">
                  <Grid size={56} strokeWidth={1.5} />
                </div>
                <div className="space-y-3">
                  <h3 className="text-3xl lg:text-4xl font-black text-text tracking-tight uppercase">
                    <FormattedMessage id="timestable.pick_tables" defaultMessage="Pick your tables" />
                  </h3>
                  <p className="text-slate-500 font-medium">
                    <FormattedMessage
                      id="timestable.pick_tables_desc"
                      defaultMessage="Select some numbers on the grid to start!"
                    />
                  </p>
                </div>
              </motion.div>
            ) : (
              <div className="w-full flex flex-col items-center gap-6 lg:gap-10">
                <motion.div
                  key={`${currentQuestion.a}-${currentQuestion.b}`}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-6xl lg:text-9xl font-black text-text tracking-tighter tabular-nums flex items-center justify-center gap-6 lg:gap-12"
                >
                  <span>{currentQuestion.a}</span>
                  <span className="text-slate-200 text-5xl lg:text-8xl">×</span>
                  <span>{currentQuestion.b}</span>
                </motion.div>

                {isMobile ? (
                  <div className="w-full max-w-sm flex flex-col items-center gap-4">
                    <div className="w-full h-20 bg-background border-card border-border rounded-card flex items-center justify-center text-5xl font-black text-text tabular-nums">
                      {userInput || '?'}
                    </div>
                    <MathNumpad
                      onDigit={(d) => {
                        setUserInput((prev) => (prev.length < 3 ? prev + d : prev));
                        audioEngine.playTick(settings.soundTheme);
                      }}
                      onClear={() => {
                        setUserInput('');
                        audioEngine.playTick(settings.soundTheme);
                      }}
                      onSubmit={() => submitAnswerValue(userInput)}
                      isSubmitDisabled={!userInput.trim()}
                      enableKeyboard={false}
                    />
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="w-full max-w-md relative group">
                    <div className="absolute inset-0 bg-primary/5 blur-3xl opacity-0 group-focus-within:opacity-100 transition-opacity" />
                    <div className="relative flex items-center gap-3">
                      <input
                        ref={inputRef}
                        type="number"
                        inputMode="numeric"
                        value={userInput}
                        onChange={(e) => setUserInput(e.target.value)}
                        className="w-full text-center text-6xl lg:text-8xl font-black p-4 lg:p-8 bg-background border-card border-border rounded-card focus:border-indigo-400 focus:bg-surface transition-all tabular-nums placeholder:text-slate-200 outline-none h-32 lg:h-48 flex items-center justify-center leading-none appearance-none"
                        placeholder="?"
                        autoFocus
                      />
                    </div>
                    <button type="submit" className="hidden">
                      Submit
                    </button>
                  </form>
                )}

                <div className="min-h-[4rem] w-full flex items-center justify-center">
                  <AnimatePresence mode="wait">
                    {feedback && (
                      <motion.div
                        key={`${feedback.msg}-${feedback.timestamp}`}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 1.1 }}
                        className={`px-8 lg:px-12 py-3 lg:py-5 rounded-full flex items-center gap-3 border-4 ${
                          feedback.type === 'success'
                            ? 'bg-success-bg text-success border-success-border'
                            : 'bg-caution-bg text-caution border-caution-border'
                        }`}
                      >
                        {feedback.type === 'success' ? (
                          <CheckCircle2 size={24} strokeWidth={3} />
                        ) : (
                          <X size={24} strokeWidth={3} />
                        )}
                        <span className="font-black text-xl lg:text-2xl uppercase tracking-tight">{feedback.msg}</span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            )}
          </div>
        </ToolCard>

        {/* Right Column: Mastery Grid */}
        <ToolCard className="w-full lg:w-[500px] flex flex-col p-4 lg:p-8 justify-center items-center">
          <div className="flex flex-col items-center mb-4 lg:mb-8 shrink-0">
            <h4 className="text-xs lg:text-[14px] font-black text-slate-300 uppercase tracking-[0.3em]">
              <FormattedMessage id="timestable.mastery_table" defaultMessage="Mastery Table" />
            </h4>
          </div>
          <div className="w-full overflow-x-auto custom-scrollbar pb-4 flex flex-col items-center">
            <div className="inline-block">
              {/* Grid Header Labels */}
              <div className="flex gap-1 items-center mb-1 pl-[40px] lg:pl-7">
                {GRID_NUMBERS.map((col) => (
                  <div
                    key={col}
                    className="w-7 h-5 flex items-center justify-center font-black text-slate-300 text-[10px]"
                  >
                    {col}
                  </div>
                ))}
              </div>

              <div className="space-y-1">
                {GRID_NUMBERS.map((row) => (
                  <div key={row} className="flex gap-1 items-center">
                    <button
                      onClick={() => toggleRow(row)}
                      className={`w-9 h-9 lg:w-6 lg:h-6 rounded-lg flex items-center justify-center font-black text-xs lg:text-[10px] transition-all border-2 ${
                        selectedRows.includes(row)
                          ? 'bg-primary text-white border-indigo-600'
                          : 'bg-background text-neutral-400 border-border hover:bg-slate-100'
                      }`}
                    >
                      {row}
                    </button>
                    {GRID_NUMBERS.map((col) => {
                      const state = cellStates[`${row}x${col}`];
                      return (
                        <div
                          key={`${row}x${col}`}
                          className={`w-7 h-9 lg:w-7 lg:h-7 rounded-lg border-2 transition-colors duration-500 ${getCellColor(
                            state
                          )}`}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Legend */}
          <div className="mt-4 lg:mt-8 pt-4 lg:pt-8 border-t-card border-border w-full">
            <div className="grid grid-cols-2 gap-3">
              {LEGEND_ITEMS.map((item) => (
                <div key={item.label} className="flex items-center gap-3">
                  <div className={`w-4 h-4 rounded-md border-2 ${item.color}`} />
                  <span className="text-[11px] lg:text-[10px] font-black text-neutral-400 uppercase tracking-widest">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </ToolCard>
      </div>
      </div>
    </ToolPanel>
  );
};

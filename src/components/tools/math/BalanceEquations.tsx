import React, { useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, Star, RotateCcw } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { useIsMobile, useLocalStorage, useQuizSession } from '@hooks';
import { audioEngine } from '@utils';
import { ToolPanel, HelpSteps, MathNumpad, QuizProgressHeader, QuizResultCard } from '@shared';

interface EquationQuestion {
  leftSide: (string | number)[];
  rightSide: (string | number)[];
  answer: number;
}

const TOTAL_QUESTIONS = 10;

const YEAR_LEVELS = [
  { id: 'Year 1-2', label: 'Year 1-2', sub: 'Simple Addition' },
  { id: 'Year 3-4', label: 'Year 3-4', sub: 'Mix of +/-' },
  { id: 'Year 5-6', label: 'Year 5-6', sub: 'Multiplication' },
  { id: 'Year 7+', label: 'Year 7+', sub: 'Advanced Algebra' },
];

const HELP_CONTENT = (
  <HelpSteps
    title="How to Play Balance Equations"
    steps={[
      {
        content: (
          <>
            Pick a <b>Year Level</b> to start your math mission.
          </>
        ),
      },
      {
        badgeClassName: 'bg-info-bg text-info',
        content: (
          <>
            Look at the <b>Left Side</b> and <b>Right Side</b> of the equals sign. They must have the same total!
          </>
        ),
      },
      {
        content: (
          <>
            Use the <b>Numpad</b> to type in the missing number (represented by the <b>?</b> box).
          </>
        ),
      },
      {
        content: (
          <>
            Click <b>Check</b> to see if you are right. Try to get 10/10!
          </>
        ),
      },
    ]}
  />
);

const generateQuestion = (level: string): EquationQuestion => {
  let leftSide: (string | number)[] = [];
  let rightSide: (string | number)[] = [];
  let answer = 0;

  if (level === 'Year 1-2') {
    let a: number, b: number, c: number, total: number, ans: number;
    do {
      a = Math.floor(Math.random() * 9) + 1;
      b = Math.floor(Math.random() * 9) + 1;
      total = a + b;
      c = Math.floor(Math.random() * (total - 1)) + 1;
      ans = total - c;
    } while (c === a || c === b || ans === a || ans === b || c === 0 || ans === 0);
    answer = ans;
    leftSide = [a, '+', b];
    rightSide = [c, '+', '?'];
  } else if (level === 'Year 3-4') {
    const isAdd = Math.random() > 0.5;
    if (isAdd) {
      let a: number, b: number, c: number, total: number, ans: number;
      do {
        a = Math.floor(Math.random() * 20) + 5;
        b = Math.floor(Math.random() * 20) + 5;
        total = a + b;
        c = Math.floor(Math.random() * (total - 5)) + 2;
        ans = total - c;
      } while (c === a || c === b || ans === a || ans === b);
      answer = ans;
      leftSide = [a, '+', b];
      rightSide = [c, '+', '?'];
    } else {
      let a: number, b: number, c: number, total: number, ans: number;
      do {
        a = Math.floor(Math.random() * 30) + 20;
        b = Math.floor(Math.random() * 15) + 5;
        total = a - b;
        c = Math.floor(Math.random() * (total - 2)) + 1;
        ans = total - c;
      } while (c === a || c === b || ans === a || ans === b);
      answer = ans;
      leftSide = [a, '-', b];
      rightSide = [c, '+', '?'];
    }
  } else if (level === 'Year 5-6') {
    const isMult = Math.random() > 0.5;
    if (isMult) {
      let a: number, b: number, c: number, total: number, ans: number;
      do {
        a = Math.floor(Math.random() * 10) + 2;
        b = Math.floor(Math.random() * 10) + 2;
        total = a * b;
        c = Math.floor(Math.random() * (total - 5)) + 2;
        ans = total - c;
      } while (c === a || c === b || ans === a || ans === b);
      answer = ans;
      leftSide = [a, '×', b];
      rightSide = [c, '+', '?'];
    } else {
      let a: number, b: number, c: number, d: number, total: number, ans: number;
      do {
        a = Math.floor(Math.random() * 50) + 10;
        b = Math.floor(Math.random() * 50) + 10;
        total = a + b;
        c = Math.floor(Math.random() * 10) + 2;
        d = Math.floor(Math.random() * 5) + 2;
        ans = total - c * d;
      } while (c === a || c === b || d === a || d === b || ans === a || ans === b || ans <= 0);
      answer = ans;
      leftSide = [a, '+', b];
      rightSide = [c, '×', d, '+', '?'];
    }
  } else {
    let a: number, b: number, c: number, d: number, total: number, ans: number;
    do {
      a = Math.floor(Math.random() * 10) + 2;
      b = Math.floor(Math.random() * 10) + 2;
      c = Math.floor(Math.random() * 5) + 2;
      total = (a + b) * c;
      d = Math.floor(Math.random() * (total / 2)) + 10;
      ans = total - d;
    } while (d === a || d === b || d === c || ans === a || ans === b || ans === c || ans <= 0);
    answer = ans;
    leftSide = ['(', a, '+', b, ')', '×', c];
    rightSide = [d, '+', '?'];
  }

  return { leftSide, rightSide, answer };
};

export const BalanceEquations = () => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [yearLevel, setYearLevel] = useLocalStorage('balance_equations_level', 'Year 3-4');
  const [userAnswer, setUserAnswer] = useState('');

  const handleSound = useCallback(
    (isCorrect?: boolean) => {
      if (isCorrect === true) {
        audioEngine.playSuccess(settings.soundTheme);
      } else if (isCorrect === false) {
        audioEngine.playError(settings.soundTheme);
      } else {
        audioEngine.playTick(settings.soundTheme);
      }
    },
    [settings.soundTheme]
  );

  const {
    gameState,
    setGameState,
    currentQuestion,
    currentIndex,
    totalQuestions,
    score,
    feedback,
    history,
    startSession,
    resetSession,
    recordAnswer,
    nextQuestion,
  } = useQuizSession<EquationQuestion, number>({
    totalQuestions: TOTAL_QUESTIONS,
    confettiThreshold: 8,
    onSound: handleSound,
  });

  const startGame = useCallback(
    (level: string) => {
      setYearLevel(level);
      setUserAnswer('');
      const newQuestions = Array.from({ length: TOTAL_QUESTIONS }, () => generateQuestion(level));
      startSession(newQuestions);
    },
    [setYearLevel, startSession]
  );

  const handleCheck = useCallback(() => {
    if (userAnswer === '' || feedback || !currentQuestion) return;

    const isCorrect = parseInt(userAnswer, 10) === currentQuestion.answer;
    if (isCorrect) {
      confetti({
        particleCount: 40,
        spread: 40,
        origin: { y: 0.7 },
        colors: ['#6366f1', '#10b981'],
      });
    }

    recordAnswer(isCorrect, currentQuestion.answer, {
      ...currentQuestion,
      userVal: userAnswer,
      isCorrect,
    });
  }, [userAnswer, feedback, currentQuestion, recordAnswer]);

  const handleNext = useCallback(() => {
    setUserAnswer('');
    audioEngine.playTick(settings.soundTheme);
    nextQuestion();
  }, [nextQuestion, settings.soundTheme]);

  const handleDigit = useCallback(
    (digit: string) => {
      if (feedback) return;
      audioEngine.playTick(settings.soundTheme);
      setUserAnswer((prev) => (prev.length < 5 ? prev + digit : prev));
    },
    [feedback, settings.soundTheme]
  );

  const handleClear = useCallback(() => {
    if (feedback) return;
    audioEngine.playTick(settings.soundTheme);
    setUserAnswer('');
  }, [feedback, settings.soundTheme]);

  const resetTool = useCallback(() => {
    setUserAnswer('');
    resetSession();
  }, [resetSession]);

  const headerActions = useMemo(
    () =>
      gameState !== 'menu' ? (
        <QuizProgressHeader
          isPlaying={gameState === 'playing'}
          showBack
          currentIndex={currentIndex}
          totalQuestions={totalQuestions}
          score={score}
          history={history}
          onBack={resetTool}
        />
      ) : null,
    [gameState, currentIndex, totalQuestions, score, history, resetTool]
  );

  useToolHeader({
    onReset: resetTool,
    help: HELP_CONTENT,
    actions: headerActions,
  });

  return (
    <ToolPanel
      className="flex-col items-center justify-center p-2 lg:p-6 overflow-hidden"
      fluid={isMobile}
      baseWidth={isMobile ? 800 : 1200}
      baseHeight={isMobile ? 1200 : 800}
    >
      <div className="tool-grid-bg opacity-30 pointer-events-none" />

      <AnimatePresence mode="wait">
        {gameState === 'menu' ? (
          <motion.div
            key="menu"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="w-full max-w-5xl flex flex-col items-center gap-4 md:gap-8 lg:gap-10 py-4"
          >
            <div className="text-center px-4">
              <h1 className="text-3xl md:text-5xl lg:text-7xl font-black text-text tracking-tighter uppercase leading-none">
                Balance Equations
              </h1>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-8 w-full max-w-4xl px-4">
              {YEAR_LEVELS.map((level) => (
                <button
                  key={level.id}
                  onClick={() => startGame(level.id)}
                  className="group p-6 md:p-8 bg-surface border-4 border-border rounded-[2rem] md:rounded-[3rem] hover:border-primary hover:bg-neutral-50/50 transition-all flex items-center justify-between text-left"
                >
                  <div className="flex flex-col items-start gap-1">
                    <span className="text-2xl md:text-4xl font-black text-text tracking-tighter">
                      {level.label}
                    </span>
                    <span className="text-[10px] font-black text-neutral-400 uppercase tracking-widest">
                      {level.sub}
                    </span>
                  </div>
                  <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl md:rounded-2xl border-2 border-primary/20 flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-white group-hover:border-primary transition-all">
                    <ChevronRight size={isMobile ? 20 : 24} />
                  </div>
                </button>
              ))}
            </div>
          </motion.div>
        ) : gameState === 'playing' && currentQuestion ? (
          <motion.div
            key="playing"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className={`w-full max-w-5xl flex flex-col items-center gap-4 lg:gap-6 ${isMobile ? 'py-1' : ''}`}
          >
            {/* Progress Bar */}
            <div className="w-full max-w-md space-y-1 md:space-y-2 px-4">
              <div className="flex justify-between items-end">
                <span className="text-[8px] md:text-[10px] font-black text-neutral-400 uppercase tracking-widest">
                  Question {currentIndex + 1} of {totalQuestions}
                </span>
                <div className="bg-primary px-2 md:px-3 py-0.5 md:py-1 rounded-full">
                  <span className="text-[10px] md:text-xs font-black text-white tabular-nums tracking-widest uppercase">
                    Score: {score}
                  </span>
                </div>
              </div>
              <div className="w-full h-1.5 md:h-2 bg-surface-muted rounded-full overflow-hidden p-0.5 border-none">
                <motion.div
                  className="h-full bg-primary rounded-full"
                  initial={false}
                  animate={{ width: `${((currentIndex + 1) / totalQuestions) * 100}%` }}
                />
              </div>
            </div>

            <div className="flex flex-col items-center gap-2 lg:gap-6 w-full flex-1">
              {/* Equation Area */}
              <div className="flex-1 flex flex-col items-center gap-2 lg:gap-6 w-full px-4 justify-center">
                <div className="flex flex-col md:flex-row items-center justify-center gap-4 md:gap-8 lg:gap-10 w-full">
                  {/* Left Side */}
                  <div className="flex items-center gap-3 lg:gap-5 relative overflow-hidden group">
                    <div className="tool-grid-bg opacity-10 pointer-events-none" />
                    {currentQuestion.leftSide.map((part, i) => (
                      <span
                        key={i}
                        className={`${isMobile ? 'text-3xl' : 'text-5xl lg:text-7xl'} font-black tracking-tighter ${
                          typeof part === 'number' ? 'text-text' : 'text-primary'
                        }`}
                      >
                        {part}
                      </span>
                    ))}
                  </div>

                  <span
                    className={`${isMobile ? 'text-4xl' : 'text-6xl lg:text-8xl'} font-black text-slate-200 tracking-tighter`}
                  >
                    =
                  </span>

                  {/* Right Side */}
                  <div className="flex items-center gap-3 lg:gap-5 relative overflow-hidden group">
                    <div className="tool-grid-bg opacity-10 pointer-events-none" />
                    {currentQuestion.rightSide.map((part, i) => (
                      <React.Fragment key={i}>
                        {part === '?' ? (
                          <div
                            className={`w-14 h-14 md:w-20 md:h-20 lg:w-28 lg:h-28 rounded-xl md:rounded-[2rem] border-2 md:border-4 flex items-center justify-center ${
                              isMobile ? 'text-3xl' : 'text-5xl lg:text-6xl'
                            } font-black transition-all tabular-nums ${
                              feedback
                                ? feedback.isCorrect
                                  ? 'bg-emerald-500 border-white/20 text-white'
                                  : 'bg-rose-500 border-white/20 text-white'
                                : 'bg-primary border-indigo-400 text-white'
                            }`}
                          >
                            {userAnswer || (feedback ? '' : '?')}
                          </div>
                        ) : (
                          <span
                            className={`${isMobile ? 'text-3xl' : 'text-5xl lg:text-7xl'} font-black tracking-tighter ${
                              typeof part === 'number' ? 'text-text' : 'text-primary'
                            }`}
                          >
                            {part}
                          </span>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                {/* Feedback Message */}
                <div className={`${isMobile ? 'h-12' : 'h-16 lg:h-20'}`}>
                  <AnimatePresence mode="wait">
                    {feedback && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        className={`flex items-center gap-2 md:gap-4 px-4 md:px-8 py-2 md:py-3 rounded-xl md:rounded-[1.5rem] ${
                          isMobile ? 'text-lg' : 'text-2xl'
                        } font-black uppercase tracking-tighter ${
                          feedback.isCorrect
                            ? 'text-success bg-success-bg border-4 border-white'
                            : 'text-caution bg-caution-bg border-4 border-white'
                        }`}
                      >
                        {feedback.isCorrect ? (
                          <Star fill="currentColor" size={isMobile ? 24 : 32} />
                        ) : (
                          <RotateCcw size={isMobile ? 24 : 32} />
                        )}
                        {feedback.isCorrect ? 'Correct!' : `Wrong! It was ${feedback.correctAnswer}`}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Numpad Area */}
              <div className="w-full flex justify-center px-4">
                <MathNumpad
                  onDigit={handleDigit}
                  onClear={handleClear}
                  onSubmit={handleCheck}
                  onNext={handleNext}
                  hasFeedback={Boolean(feedback)}
                  isSubmitDisabled={!userAnswer}
                />
              </div>
            </div>
          </motion.div>
        ) : (
          <QuizResultCard
            score={score}
            totalQuestions={totalQuestions}
            title="Well Done!"
            onMenu={() => setGameState('menu')}
            onReplay={() => startGame(yearLevel)}
          />
        )}
      </AnimatePresence>

      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/5 rounded-full blur-[120px] opacity-40 -z-10 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-info-bg rounded-full blur-[120px] opacity-40 -z-10 pointer-events-none" />
    </ToolPanel>
  );
};

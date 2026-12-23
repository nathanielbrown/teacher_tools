import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { useIsMobile, useLocalStorage } from '@hooks';
import { audioEngine } from '@utils';
import { ToolPanel, HelpSteps, MathNumpad, SegmentedControl } from '@shared';

const getLevelMaxTime = (lvl: number) => Math.max(2000, 10000 - (lvl - 1) * 1000);

const HELP_CONTENT = <HelpSteps prefix="binarynumbers" stepCount={4} />;

export const BinaryNumbers = () => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [binary, setBinary] = useState<number[]>(() => new Array(8).fill(0));
  const [mode, setMode] = useState<'practice' | 'challenge'>('practice');
  const [targetDecimal, setTargetDecimal] = useState(0);
  const [isCorrect, setIsCorrect] = useState(false);

  const [level, setLevel] = useState(1);
  const [points, setPoints] = useState(0);
  const [highScore, setHighScore] = useLocalStorage('binary_numbers_high_score', 0);
  const [timeLeft, setTimeLeft] = useState(10000);
  const [timerActive, setTimerActive] = useState(false);
  const [gameState, setGameState] = useState<'playing' | 'gameover'>('playing');
  const [isNewHighScore, setIsNewHighScore] = useState(false);
  const [challengeType, setChallengeType] = useState<'toBinary' | 'toDecimal'>('toBinary');
  const [userDecimalInput, setUserDecimalInput] = useState('');
  const [questionNumber, setQuestionNumber] = useState(1);
  const initializedModeRef = useRef<string | null>(null);

  const maxTime = getLevelMaxTime(level);

  const decimal = useMemo(
    () => binary.reduce((acc, bit, idx) => acc + bit * Math.pow(2, 7 - idx), 0),
    [binary]
  );

  const generateTarget = useCallback(
    (isAdvance = false) => {
      if (isAdvance) setQuestionNumber((prev) => prev + 1);

      const bitsUsed = Math.min(8, level + 2);
      const maxVal = Math.pow(2, bitsUsed) - 1;
      const newTarget = Math.floor(Math.random() * maxVal) + 1;

      setTargetDecimal(newTarget);
      setIsCorrect(false);
      setUserDecimalInput('');
      setBinary(new Array(8).fill(0));

      const type = Math.random() > 0.5 ? 'toBinary' : 'toDecimal';
      setChallengeType(type);

      if (type === 'toDecimal') {
        const binaryArray = new Array(8).fill(0);
        let temp = newTarget;
        for (let i = 0; i < 8; i++) {
          const val = Math.pow(2, 7 - i);
          if (temp >= val) {
            binaryArray[i] = 1;
            temp -= val;
          }
        }
        setBinary(binaryArray);
      }

      setTimeLeft(getLevelMaxTime(level));
      setTimerActive(true);
      setGameState('playing');
      setIsNewHighScore(false);
    },
    [level]
  );

  const resetTool = useCallback(() => {
    setBinary(new Array(8).fill(0));
    setIsCorrect(false);
    if (mode === 'challenge') {
      setLevel(1);
      setPoints(0);
      setQuestionNumber(1);
      setGameState('playing');
      setIsNewHighScore(false);
      generateTarget();
    }
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme, mode, generateTarget]);

  const toggleBit = (index: number) => {
    if (isCorrect || (mode === 'challenge' && challengeType === 'toDecimal')) return;
    setBinary((prev) => {
      const next = [...prev];
      next[index] = next[index] === 0 ? 1 : 0;
      return next;
    });
    audioEngine.playTick(settings.soundTheme);
  };

  useEffect(() => {
    if (mode === 'challenge' && !isCorrect) {
      const isAnswerCorrect =
        challengeType === 'toDecimal'
          ? parseInt(userDecimalInput, 10) === targetDecimal
          : decimal === targetDecimal;

      if (isAnswerCorrect && targetDecimal !== 0) {
        setIsCorrect(true);
        setTimerActive(false);
        audioEngine.playSuccess(settings.soundTheme);

        const earned = Math.floor(timeLeft / 100);
        setPoints((prev) => {
          const next = prev + earned;
          const nextLevel = Math.floor(next / 1000) + 1;
          if (nextLevel > level) {
            setLevel(nextLevel);
          }
          return next;
        });

        setTimeout(() => {
          generateTarget(true);
        }, 300);
      }
    }
  }, [
    decimal,
    targetDecimal,
    mode,
    settings.soundTheme,
    timeLeft,
    isCorrect,
    level,
    challengeType,
    userDecimalInput,
    generateTarget,
  ]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    if (timerActive && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft((prev) => Math.max(0, prev - 10));
      }, 10);
    } else if (timeLeft === 0 && timerActive) {
      setTimerActive(false);
      setGameState('gameover');

      if (points > highScore) {
        setHighScore(points);
        setIsNewHighScore(true);
      }

      audioEngine.playTick(settings.soundTheme);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [timerActive, timeLeft, settings.soundTheme, points, highScore, setHighScore]);

  useEffect(() => {
    if (mode === 'challenge') {
      if (initializedModeRef.current !== 'challenge') {
        setLevel(1);
        setPoints(0);
        setQuestionNumber(1);
        setGameState('playing');
        generateTarget();
        initializedModeRef.current = 'challenge';
      }
    } else {
      initializedModeRef.current = 'practice';
      setTimerActive(false);
      setGameState('playing');
    }
  }, [mode, generateTarget]);

  const handleDigit = useCallback((digit: string) => {
    setUserDecimalInput((prev) => (prev.length < 3 ? prev + digit : prev));
  }, []);

  const handleClear = useCallback(() => {
    setUserDecimalInput((prev) => prev.slice(0, -1));
  }, []);

  const handleSubmitDecimal = useCallback(() => {
    if (!userDecimalInput || isCorrect) return;
    if (parseInt(userDecimalInput, 10) !== targetDecimal) {
      audioEngine.playError(settings.soundTheme);
    }
  }, [userDecimalInput, isCorrect, targetDecimal, settings.soundTheme]);

  const headerActions = useMemo(
    () =>
      isMobile ? (
        <select
          aria-label="Mode"
          value={mode}
          onChange={(e) => setMode(e.target.value as 'practice' | 'challenge')}
          className="bg-surface-muted px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest text-primary outline-none border-none cursor-pointer appearance-none"
        >
          <option value="practice">Practice</option>
          <option value="challenge">Challenge</option>
        </select>
      ) : (
        <SegmentedControl<'practice' | 'challenge'>
          value={mode}
          onChange={setMode}
          size="md"
          buttonClassName="px-4 py-2 text-[10px] tracking-widest"
          options={[
            { value: 'practice', label: 'Practice' },
            { value: 'challenge', label: 'Challenge' },
          ]}
        />
      ),
    [mode, isMobile]
  );

  useToolHeader({
    onReset: resetTool,
    help: HELP_CONTENT,
    actions: headerActions,
  });

  return (
    <ToolPanel scalable={false}>
      <div
        data-testid="binarynumbers-stage"
        className="w-full max-w-5xl mx-auto flex flex-col items-center gap-1.5 sm:gap-3 lg:gap-6 relative z-10 flex-1 min-h-0 h-full overflow-hidden lg:overflow-y-auto px-2 py-2 sm:p-4 lg:p-8 lg:justify-center"
      >
        {/* Top Header Area */}
        <div
          className={`w-full ${
            isMobile ? 'h-auto py-0.5' : 'min-h-[100px] py-4'
          } flex flex-col items-center justify-center gap-1.5 lg:gap-4 shrink-0`}
        >
          {mode === 'challenge' && isMobile ? (
            <div
              data-testid="binarynumbers-challenge-stats"
              className="w-full flex items-center justify-between gap-1.5 shrink-0"
            >
              <span className="px-2.5 py-1 rounded-xl bg-primary text-white text-xs font-black tabular-nums">
                Q{questionNumber}
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-primary/10 text-primary text-xs font-black tabular-nums">
                Lv {level}
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-primary/10 text-primary text-xs font-black tabular-nums">
                {points} pts
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-warning-bg text-amber-600 text-xs font-black tabular-nums">
                ★ {highScore}
              </span>
            </div>
          ) : mode === 'challenge' ? (
            <>
              <div className="w-full flex items-center justify-between px-2 lg:px-8">
                <div className="flex flex-col items-start">
                  <span className="text-[8px] md:text-[10px] font-black text-neutral-400 uppercase tracking-widest mb-1">
                    Level
                  </span>
                  <div className="text-sm md:text-xl lg:text-2xl font-black text-primary bg-primary/5 px-3 md:px-5 py-1.5 md:py-2 rounded-xl">
                    {level}
                  </div>
                </div>
                <div className="flex flex-col items-center">
                  <span className="text-[8px] md:text-[10px] font-black text-neutral-400 uppercase tracking-widest mb-1">
                    Points
                  </span>
                  <div className="text-sm md:text-xl lg:text-2xl font-black text-primary bg-primary/5 px-3 md:px-5 py-1.5 md:py-2 rounded-xl tabular-nums">
                    {points}
                  </div>
                </div>
                <div className="flex flex-col items-end">
                  <span className="text-[8px] md:text-[10px] font-black text-neutral-400 uppercase tracking-widest mb-1">
                    High Score
                  </span>
                  <div className="text-sm md:text-xl lg:text-2xl font-black text-amber-500 bg-warning-bg/50 px-3 md:px-5 py-1.5 md:py-2 rounded-xl tabular-nums">
                    {highScore}
                  </div>
                </div>
              </div>
              <div className="flex flex-col items-center gap-1 md:gap-4 text-center">
                <span className="text-[10px] md:text-xs font-black text-primary/70 uppercase tracking-[0.4em]">
                  Challenge Mode
                </span>
                <span className="text-3xl md:text-6xl lg:text-7xl font-black text-primary uppercase tracking-tighter">
                  Question {questionNumber}
                </span>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center text-center">
              <span className="text-[10px] md:text-xs font-black text-neutral-400 uppercase tracking-[0.4em] mb-1 md:mb-3">
                Practice Mode
              </span>
              <div className="text-base sm:text-2xl lg:text-5xl font-black text-primary/70 bg-primary/5 px-4 py-1.5 lg:px-10 lg:py-4 rounded-card uppercase tracking-widest">
                Explore Binary
              </div>
            </div>
          )}
        </div>

        {/* Binary Bit Row Area */}
        <div className={`w-full ${isMobile ? 'h-auto py-1' : 'h-auto py-4'} flex flex-col items-center justify-center shrink-0`}>
          <div
            data-testid="binarynumbers-bits"
            className="w-full grid grid-cols-8 gap-1 sm:gap-2 md:gap-4 lg:gap-6 max-w-5xl"
          >
            {binary.map((bit, idx) => {
              const val = Math.pow(2, 7 - idx);
              const isBinaryDisabled = isCorrect || (mode === 'challenge' && challengeType === 'toDecimal');

              return (
                <div key={idx} className="flex flex-col items-center gap-1 sm:gap-2 md:gap-3">
                  <span className="text-[10px] sm:text-xs md:text-xl lg:text-2xl font-black text-slate-300 tabular-nums uppercase">
                    {val}
                  </span>
                  <motion.button
                    whileHover={isBinaryDisabled ? {} : { y: -4, scale: 1.02 }}
                    whileTap={isBinaryDisabled ? {} : { scale: 0.98 }}
                    onClick={() => toggleBit(idx)}
                    disabled={isBinaryDisabled}
                    className={`w-full h-12 sm:h-16 md:h-auto md:aspect-[2/3] rounded-lg sm:rounded-xl md:rounded-[2rem] border-2 md:border-4 flex flex-col items-center justify-center transition-all duration-500 ${
                      bit === 1
                        ? 'bg-primary border-indigo-400 text-white'
                        : 'bg-surface border-border text-slate-200 hover:border-primary/20'
                    } ${isCorrect && bit === 1 ? 'bg-emerald-500 border-emerald-400' : ''} ${
                      isBinaryDisabled ? 'cursor-default' : ''
                    }`}
                  >
                    <AnimatePresence mode="wait">
                      <motion.span
                        key={bit}
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -5 }}
                        className="text-xl sm:text-3xl md:text-6xl lg:text-8xl font-black tabular-nums"
                      >
                        {bit}
                      </motion.span>
                    </AnimatePresence>
                  </motion.button>
                </div>
              );
            })}
          </div>

          {/* Progress Bar (Challenge Mode Only) */}
          {mode === 'challenge' && (
            <div className="w-full h-2 md:h-3 bg-surface-muted rounded-full overflow-hidden border-2 border-white mt-2 sm:mt-3 lg:mt-6">
              <motion.div
                className="h-full bg-primary"
                initial={false}
                animate={{ width: `${Math.min(100, (timeLeft / maxTime) * 100)}%` }}
                transition={{ duration: 0.1, ease: 'linear' }}
              />
            </div>
          )}
        </div>

        {/* Math Summary Area */}
        <div className="w-full max-w-6xl flex-1 min-h-0 flex items-center justify-center overflow-y-auto lg:overflow-hidden">
          {gameState === 'playing' ? (
            <div
              className={`w-full h-full rounded-card p-2.5 sm:p-4 lg:px-8 lg:py-6 border-2 lg:border-4 flex flex-col items-center justify-center gap-2 sm:gap-4 lg:gap-10 transition-colors duration-300 ${
                isCorrect ? 'bg-success-bg/50 border-emerald-400' : 'bg-slate-50/50 border-white'
              }`}
            >
              {mode === 'challenge' ? (
                <div
                  className={`flex flex-col md:flex-row items-center gap-2 sm:gap-4 md:gap-8 lg:gap-12 ${
                    isMobile ? 'w-full' : ''
                  }`}
                >
                  {isMobile && challengeType === 'toDecimal' ? (
                    <div className="flex items-center justify-between px-4 py-2 rounded-xl bg-surface w-full">
                      <span className="text-xs font-black text-primary uppercase tracking-[0.2em]">
                        Decimal
                      </span>
                      <span
                        data-testid="binarynumbers-decimal-value"
                        className="text-3xl font-black text-primary tabular-nums leading-none"
                      >
                        {userDecimalInput || '???'}
                      </span>
                    </div>
                  ) : (
                    <div
                      className={`flex flex-col items-center gap-2 md:gap-4 ${
                        isMobile ? 'w-full' : 'w-[320px] lg:w-[400px] flex-shrink-0'
                      }`}
                    >
                      <span className="text-xs md:text-sm font-black text-primary uppercase tracking-[0.2em]">
                        Decimal Number
                      </span>
                      <div
                        data-testid="binarynumbers-decimal-value"
                        className={`bg-surface text-5xl md:text-8xl lg:text-9xl font-black text-primary w-full ${
                          isMobile ? 'h-[76px]' : 'h-[140px] lg:h-[200px]'
                        } flex items-center justify-center rounded-card tabular-nums border-none`}
                      >
                        {challengeType === 'toBinary' ? targetDecimal : userDecimalInput || '???'}
                      </div>
                    </div>
                  )}

                  {/* Number Pad */}
                  <div
                    className={`w-full md:w-[280px] lg:w-[320px] ${
                      challengeType === 'toBinary' ? 'hidden md:block opacity-20 pointer-events-none' : ''
                    }`}
                  >
                    <MathNumpad
                      onDigit={handleDigit}
                      onClear={handleClear}
                      onSubmit={handleSubmitDecimal}
                      hasFeedback={isCorrect}
                      isSubmitDisabled={!userDecimalInput || challengeType === 'toBinary'}
                      enableKeyboard={challengeType === 'toDecimal' && !isCorrect}
                      compact={isMobile}
                    />
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap lg:flex-nowrap items-center justify-center gap-1 md:gap-2 min-h-[100px] lg:min-h-[160px] w-full overflow-x-auto no-scrollbar">
                  {binary.map(
                    (bit, i) =>
                      bit === 1 && (
                        <div
                          key={i}
                          className="flex items-center gap-1 md:gap-2 px-2 md:px-3 py-1 md:py-2 bg-primary text-white rounded-lg md:rounded-xl shrink-0"
                        >
                          <span className="text-xs md:text-xl font-black tabular-nums">
                            {Math.pow(2, 7 - i)}
                          </span>
                          {binary.slice(i + 1).some((b) => b === 1) && (
                            <span className="text-indigo-300 font-black text-xs md:text-sm">+</span>
                          )}
                        </div>
                      )
                  )}
                  <div className="flex items-center gap-2 md:gap-4 px-2 md:px-4 py-2 md:py-4 shrink-0">
                    <span className="text-slate-300 font-black text-xl md:text-4xl">=</span>
                    <span className="text-4xl md:text-7xl lg:text-9xl font-black text-primary tabular-nums tracking-tighter leading-none min-w-[3ch] text-center">
                      {decimal}
                    </span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <motion.div
              key="gameover"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="flex flex-col items-center gap-4"
            >
              <div className="flex flex-col items-center gap-2">
                <div className="px-6 py-3 lg:px-10 lg:py-5 bg-rose-500 text-white rounded-3xl font-black text-base lg:text-xl uppercase tracking-widest">
                  Game Over
                </div>
                {isNewHighScore && (
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="text-amber-500 font-black uppercase tracking-tighter text-xl lg:text-2xl"
                  >
                    New High Score!
                  </motion.div>
                )}
              </div>
              <button
                onClick={resetTool}
                className="px-10 py-3 bg-primary text-white rounded-2xl font-black uppercase tracking-widest hover:bg-primary/90 transition-all active:scale-95"
              >
                Play Again
              </button>
            </motion.div>
          )}
        </div>
      </div>
    </ToolPanel>
  );
};

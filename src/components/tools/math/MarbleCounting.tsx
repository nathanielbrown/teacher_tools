import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, CheckCircle2, XCircle, Activity, ArrowLeft } from 'lucide-react';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { useQuizSession } from '@hooks';
import { audioEngine, shuffle } from '@utils';
import { ToolPanel, HelpSteps, QuizResultCard } from '@shared';

interface MarbleType {
  name: string;
  color: string;
  text: string;
}

interface MarbleItem {
  id: string;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
}

interface MarbleRound {
  targetType: MarbleType;
  targetCount: number;
  options: number[];
  marbles: MarbleItem[];
}

const TOTAL_QUESTIONS = 10;

const MARBLE_TYPES: readonly MarbleType[] = [
  { name: 'Red', color: 'bg-red-500', text: 'text-red-500' },
  { name: 'Blue', color: 'bg-blue-500', text: 'text-blue-500' },
  { name: 'Green', color: 'bg-green-500', text: 'text-green-500' },
  { name: 'Yellow', color: 'bg-yellow-400', text: 'text-yellow-500' },
  { name: 'Purple', color: 'bg-purple-500', text: 'text-purple-500' },
  { name: 'Orange', color: 'bg-orange-500', text: 'text-orange-500' },
  { name: 'Pink', color: 'bg-rose-500', text: 'text-caution' },
  { name: 'Cyan', color: 'bg-cyan-500', text: 'text-cyan-500' },
];

const DIFFICULTIES = [
  { id: '1-5', label: 'Easy', range: '1-5', color: 'bg-success-bg text-success border-success-border' },
  { id: '5-10', label: 'Normal', range: '5-10', color: 'bg-primary/5 text-primary border-primary/20' },
  { id: '1-20', label: 'Hard', range: '1-20', color: 'bg-caution-bg text-caution border-caution-border' },
];

const HELP_CONTENT = (
  <HelpSteps
    title="How to Play"
    steps={[
      {
        content: (
          <>
            Pick a <b>Level</b> to start.
          </>
        ),
      },
      {
        content: (
          <>
            Count the marbles of the <b>color</b> we ask for.
          </>
        ),
      },
      {
        content: (
          <>
            Click the <b>Number</b> that matches what you counted.
          </>
        ),
      },
      {
        content: (
          <>
            Try to get 10/10! You can also <b>click</b> marbles to push them.
          </>
        ),
      },
    ]}
  />
);

const createMarbleRound = (range: string): MarbleRound => {
  const [min, max] = range.split('-').map(Number);
  const selectedTypes = shuffle([...MARBLE_TYPES]).slice(0, 3);
  const targetType = selectedTypes[Math.floor(Math.random() * selectedTypes.length)];

  const marbles: MarbleItem[] = [];
  let targetCount = 0;

  selectedTypes.forEach((type) => {
    const count = Math.floor(Math.random() * (max - min + 1)) + min;
    if (type.name === targetType.name) targetCount = count;

    for (let i = 0; i < count; i++) {
      marbles.push({
        id: `${type.name}-${i}-${Math.random()}`,
        name: type.name,
        x: Math.random() * 70 + 15,
        y: Math.random() * 70 + 15,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        color: type.color,
        size: 48,
      });
    }
  });

  const opts = new Set<number>([targetCount]);
  while (opts.size < 4) {
    const offset = Math.floor(Math.random() * 7) - 3;
    const fake = Math.max(1, targetCount + offset);
    opts.add(fake);
  }

  return {
    targetType,
    targetCount,
    options: Array.from(opts).sort((a, b) => a - b),
    marbles,
  };
};

export const MarbleCounting = () => {
  const { settings } = useSettings();

  const [difficulty, setDifficulty] = useState('1-5');
  const [marbles, setMarbles] = useState<MarbleItem[]>([]);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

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
    currentQuestion,
    currentIndex,
    totalQuestions,
    score,
    feedback,
    startSession,
    resetSession,
    recordAnswer,
    nextQuestion,
  } = useQuizSession<MarbleRound, number>({
    totalQuestions: TOTAL_QUESTIONS,
    confettiThreshold: 7,
    onSound: handleSound,
  });

  const resetGame = useCallback(() => {
    setMarbles([]);
    setSelectedOption(null);
    resetSession();
  }, [resetSession]);

  useEffect(() => {
    if (gameState === 'playing' && currentQuestion) {
      setMarbles(currentQuestion.marbles);
      setSelectedOption(null);
    }
  }, [gameState, currentQuestion]);

  useEffect(() => {
    if (gameState !== 'playing' || !feedback) return;
    const timer = setTimeout(() => {
      setSelectedOption(null);
      nextQuestion();
    }, 1500);
    return () => clearTimeout(timer);
  }, [gameState, feedback, nextQuestion]);

  const updatePhysics = useCallback(() => {
    if (!containerRef.current) return;
    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;
    if (width === 0 || height === 0) return;

    const sizePx = 48;
    const sizeXPercent = (sizePx / width) * 100;
    const sizeYPercent = (sizePx / height) * 100;

    setMarbles((prev) => {
      const next = prev.map((m) => {
        let nx = m.x + m.vx;
        let ny = m.y + m.vy;
        let nvx = m.vx;
        let nvy = m.vy;

        if (nx <= sizeXPercent / 2 || nx >= 100 - sizeXPercent / 2) nvx *= -1;
        if (ny <= sizeYPercent / 2 || ny >= 100 - sizeYPercent / 2) nvy *= -1;

        nx = Math.max(sizeXPercent / 2, Math.min(100 - sizeXPercent / 2, nx));
        ny = Math.max(sizeYPercent / 2, Math.min(100 - sizeYPercent / 2, ny));

        return { ...m, x: nx, y: ny, vx: nvx, vy: nvy };
      });

      for (let i = 0; i < next.length; i++) {
        for (let j = i + 1; j < next.length; j++) {
          const m1 = next[i];
          const m2 = next[j];
          const dx = (m1.x - m2.x) * (width / 100);
          const dy = (m1.y - m2.y) * (height / 100);
          const distance = Math.sqrt(dx * dx + dy * dy);

          if (distance > 0 && distance < sizePx) {
            const v1x = m1.vx;
            const v1y = m1.vy;
            m1.vx = m2.vx;
            m1.vy = m2.vy;
            m2.vx = v1x;
            m2.vy = v1y;
            const overlap = sizePx - distance;
            const nx = dx / distance;
            const ny = dy / distance;
            m1.x += ((nx * overlap) / 2) * (100 / width);
            m1.y += ((ny * overlap) / 2) * (100 / height);
            m2.x -= ((nx * overlap) / 2) * (100 / width);
            m2.y -= ((ny * overlap) / 2) * (100 / height);
          }
        }
      }
      return next;
    });
  }, []);

  useEffect(() => {
    let frameId: number;
    const loop = () => {
      updatePhysics();
      frameId = requestAnimationFrame(loop);
    };

    if (gameState === 'playing') {
      frameId = requestAnimationFrame(loop);
    }

    return () => cancelAnimationFrame(frameId);
  }, [gameState, updatePhysics]);

  const startGame = useCallback(
    (diff: string) => {
      setDifficulty(diff);
      const rounds = Array.from({ length: TOTAL_QUESTIONS }, () => createMarbleRound(diff));
      startSession(rounds);
    },
    [startSession]
  );

  const handleAnswer = (val: number) => {
    if (feedback || !currentQuestion) return;
    const isCorrect = val === currentQuestion.targetCount;
    setSelectedOption(val);
    recordAnswer(isCorrect, currentQuestion.targetCount, {
      ...currentQuestion,
      userVal: String(val),
      isCorrect,
    });
  };

  const kickMarble = (id: string) => {
    audioEngine.playTick(settings.soundTheme);
    setMarbles((prev) =>
      prev.map((m) => (m.id === id ? { ...m, vx: -m.vx * 1.8, vy: -m.vy * 1.8 } : m))
    );
  };

  const headerActions = useMemo(
    () =>
      gameState !== 'menu' ? (
        <div className="flex items-center gap-4 italic">
          <button
            onClick={resetGame}
            className="flex items-center gap-2 px-8 py-2 bg-surface border-2 border-border text-neutral-400 rounded-xl font-black text-[10px] uppercase tracking-[0.2em] hover:border-caution-border hover:text-caution transition-all active:scale-95"
          >
            <ArrowLeft size={14} /> Back
          </button>
        </div>
      ) : null,
    [gameState, resetGame]
  );

  useToolHeader({
    onReset: resetGame,
    help: HELP_CONTENT,
    actions: headerActions,
  });

  return (
    <ToolPanel className="flex-col items-center justify-center p-4 lg:p-8 italic">
      <AnimatePresence mode="wait">
        {gameState === 'menu' ? (
          <motion.div
            key="menu"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="w-full max-w-2xl bg-surface/80 backdrop-blur-xl rounded-[3rem] p-12 border-none flex flex-col items-center gap-12 text-center italic"
          >
            <div className="space-y-4">
              <h2 className="text-6xl font-black text-text tracking-tight uppercase leading-none">
                Marble Counting
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 w-full italic">
              {DIFFICULTIES.map((diff) => (
                <button
                  key={diff.id}
                  onClick={() => startGame(diff.range)}
                  className={`group flex flex-col items-center gap-4 p-8 rounded-[2.5rem] border-4 transition-all hover:scale-105 active:scale-95 ${diff.color}`}
                >
                  <span className="text-[10px] font-black uppercase tracking-widest opacity-60">{diff.label}</span>
                  <span className="text-4xl font-black">{diff.range}</span>
                </button>
              ))}
            </div>
          </motion.div>
        ) : gameState === 'result' ? (
          <QuizResultCard
            score={score}
            totalQuestions={totalQuestions}
            title="Finished!"
            onMenu={resetGame}
            onReplay={() => startGame(difficulty)}
          />
        ) : currentQuestion ? (
          <div className="w-full max-w-6xl flex flex-col gap-8 h-full italic">
            {/* Header Stats */}
            <div className="flex items-center justify-between px-10 py-6 bg-surface/80 backdrop-blur-xl rounded-[3rem] border-4 border-border shrink-0">
              <div className="flex items-center gap-6">
                <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center text-white border-2 border-white">
                  <Activity size={24} />
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] font-black text-neutral-400 uppercase tracking-widest">Question</span>
                  <span className="text-2xl font-black text-text tabular-nums leading-none mt-1">
                    {currentIndex + 1} / {totalQuestions}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-4 bg-slate-800 px-8 py-4 rounded-[2rem]">
                <Trophy size={20} className="text-amber-400" />
                <span className="text-2xl font-black text-white tabular-nums leading-none">SCORE: {score}</span>
              </div>
            </div>

            {/* Game Stage */}
            <div className="flex-1 bg-surface rounded-[4rem] relative overflow-hidden border-none group" ref={containerRef}>
              <div className="tool-grid-bg opacity-20 pointer-events-none" />

              {/* Marbles */}
              <AnimatePresence>
                {marbles.map((m) => (
                  <motion.div
                    key={m.id}
                    onClick={() => kickMarble(m.id)}
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                    className={`absolute rounded-full cursor-pointer transition-transform active:scale-75 ${m.color} z-10`}
                    style={{
                      left: `${m.x}%`,
                      top: `${m.y}%`,
                      width: `${m.size}px`,
                      height: `${m.size}px`,
                      transform: 'translate(-50%, -50%)',
                    }}
                  >
                    <div className="absolute top-1.5 left-1.5 w-3 h-3 bg-surface/40 rounded-full blur-[1px]" />
                  </motion.div>
                ))}
              </AnimatePresence>

              {/* Question & Options */}
              <div className="absolute bottom-12 left-0 right-0 flex flex-col items-center gap-8 pointer-events-none z-30">
                <div className="px-16 py-4 text-center">
                  <h2 className="text-4xl font-black text-text tracking-tight leading-none uppercase">
                    How many{' '}
                    <span className={`${currentQuestion.targetType.text} px-2 italic underline decoration-4`}>
                      {currentQuestion.targetType.name}
                    </span>{' '}
                    marbles?
                  </h2>
                </div>

                <div className="flex gap-4 pointer-events-auto">
                  {currentQuestion.options.map((opt) => (
                    <button
                      key={opt}
                      onClick={() => handleAnswer(opt)}
                      disabled={Boolean(feedback)}
                      className={`w-24 h-24 rounded-3xl text-4xl font-black transition-all active:scale-90 border-4 tabular-nums ${
                        feedback
                          ? opt === currentQuestion.targetCount
                            ? 'bg-emerald-500 border-emerald-400 text-white'
                            : selectedOption === opt
                            ? 'bg-rose-500 border-rose-400 text-white'
                            : 'bg-surface-muted border-border text-slate-300'
                          : 'bg-surface border-white text-text hover:border-indigo-400 hover:text-primary hover:-translate-y-2'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Feedback Overlay */}
              <AnimatePresence>
                {feedback && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 1.1 }}
                    className="absolute inset-0 flex items-center justify-center pointer-events-none z-40 bg-surface/20 backdrop-blur-sm"
                  >
                    <div
                      className={`p-16 rounded-[5rem] border-8 flex flex-col items-center gap-6 ${
                        feedback.isCorrect
                          ? 'bg-emerald-500 text-white border-white/20'
                          : 'bg-rose-500 text-white border-white/20'
                      }`}
                    >
                      {feedback.isCorrect ? (
                        <CheckCircle2 size={120} strokeWidth={2.5} />
                      ) : (
                        <XCircle size={120} strokeWidth={2.5} />
                      )}
                      <span className="text-6xl font-black uppercase tracking-tighter italic">
                        {feedback.isCorrect ? 'Correct!' : 'Try Again'}
                      </span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        ) : null}
      </AnimatePresence>
    </ToolPanel>
  );
};

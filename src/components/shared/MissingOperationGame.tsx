import React, { useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, X } from 'lucide-react';
import { FormattedMessage } from 'react-intl';
import { ToolPanel } from './ToolPanel';
import { HelpSteps } from './HelpSteps';
import { MathNumpad, QuizProgressHeader, QuizResultCard } from './QuizComponents';
import { useSettings } from '../../contexts/SettingsContext';
import { useToolHeader } from '../../contexts/HeaderContext';
import { useQuizSession } from '../../hooks/useQuizSession';
import { useIsMobile } from '../../hooks/useIsMobile';
import { audioEngine } from '../../utils/audio';

export interface MissingQuestion {
  a: number;
  b: number;
  c: number;
  blankIndex: number;
  answer: number;
}

export interface MissingLevelOption {
  level: number;
  label: string;
  desc: string;
  icon: string;
  accent: 'indigo' | 'rose';
}

export interface MissingOperationGameProps {
  title: string;
  operator: '+' | '-' | '×' | '÷';
  levels: MissingLevelOption[];
  generateQuestion: (level: number) => MissingQuestion;
}

const HELP_NODE = (
  <HelpSteps
    titleId="quiz.missing.help.title"
    titleDefault="How to Play"
    steps={[
      { id: 'quiz.missing.help.step1', defaultMessage: 'Choose a <b>Level</b> to start.' },
      { id: 'quiz.missing.help.step2', defaultMessage: 'Look at the sum and find the <b>missing number</b> "?".' },
      { id: 'quiz.missing.help.step3', defaultMessage: 'Use the <b>numbers</b> to type your answer.' },
      { id: 'quiz.missing.help.step4', defaultMessage: 'Click <b>Check</b> to see if you are right.' },
    ]}
  />
);

const LEVEL_STYLES = {
  indigo: {
    borderHover: 'hover:border-indigo-100',
    glowBg: 'bg-indigo-50',
    labelText: 'text-indigo-400',
  },
  rose: {
    borderHover: 'hover:border-rose-100',
    glowBg: 'bg-rose-50',
    labelText: 'text-rose-400',
  },
} as const;

/**
 * Unified missing-number arithmetic practice game powering MissingAddition,
 * MissingSubtraction, MissingMultiplication, and MissingDivision.
 */
export const MissingOperationGame: React.FC<MissingOperationGameProps> = ({
  title,
  operator,
  levels,
  generateQuestion,
}) => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();
  const [difficulty, setDifficulty] = useState(levels[0]?.level ?? 10);
  const [userAnswer, setUserAnswer] = useState('');

  const playSound = useCallback(() => {
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const quiz = useQuizSession<MissingQuestion>({
    totalQuestions: 10,
    confettiThreshold: 8,
    onSound: playSound,
  });

  const { resetSession, startSession, recordAnswer, nextQuestion } = quiz;

  const resetGame = useCallback(() => {
    setUserAnswer('');
    resetSession();
  }, [resetSession]);

  const startGame = useCallback(
    (level: number) => {
      setDifficulty(level);
      setUserAnswer('');
      const generated = Array.from({ length: 10 }, () => generateQuestion(level));
      startSession(generated);
    },
    [generateQuestion, startSession]
  );

  const handleCheck = useCallback(() => {
    if (userAnswer === '' || quiz.feedback || !quiz.currentQuestion) return;
    const isCorrect = parseInt(userAnswer, 10) === quiz.currentQuestion.answer;
    recordAnswer(isCorrect, quiz.currentQuestion.answer, {
      ...quiz.currentQuestion,
      userVal: userAnswer,
      isCorrect,
    });
  }, [userAnswer, quiz.feedback, quiz.currentQuestion, recordAnswer]);

  const handleNext = useCallback(() => {
    setUserAnswer('');
    nextQuestion();
  }, [nextQuestion]);

  const handleDigit = useCallback(
    (val: string) => {
      if (quiz.feedback) return;
      setUserAnswer((prev) => (prev.length < 3 ? prev + val : prev));
      audioEngine.playTick(settings.soundTheme);
    },
    [quiz.feedback, settings.soundTheme]
  );

  const handleClear = useCallback(() => {
    if (quiz.feedback) return;
    setUserAnswer('');
    audioEngine.playTick(settings.soundTheme);
  }, [quiz.feedback, settings.soundTheme]);

  const headerActions = useMemo(
    () => (
      <QuizProgressHeader
        isPlaying={quiz.gameState === 'playing'}
        showBack={quiz.gameState !== 'menu'}
        currentIndex={quiz.currentIndex}
        totalQuestions={quiz.totalQuestions}
        score={quiz.score}
        history={quiz.history}
        onBack={resetGame}
      />
    ),
    [quiz.gameState, quiz.currentIndex, quiz.totalQuestions, quiz.score, quiz.history, resetGame]
  );

  useToolHeader({
    help: HELP_NODE,
    onReset: resetGame,
    actions: headerActions,
  });

  const current = quiz.currentQuestion;

  const renderSlot = (slotIdx: number, value: number) => {
    if (!current) return null;
    if (current.blankIndex !== slotIdx) {
      return (
        <span className="text-5xl md:text-7xl font-black text-text tabular-nums">
          {value}
        </span>
      );
    }

    const boxClass = quiz.feedback
      ? quiz.feedback.isCorrect
        ? 'bg-success-bg border-success text-success'
        : 'bg-caution-bg border-caution text-caution'
      : 'bg-primary/5 border-primary text-primary';

    return (
      <div
        className={`min-w-[88px] md:min-w-[120px] h-20 md:h-28 px-4 rounded-3xl border-4 flex items-center justify-center text-5xl md:text-7xl font-black tabular-nums transition-all ${boxClass}`}
      >
        {userAnswer || '?'}
      </div>
    );
  };

  return (
    <ToolPanel alignTop fluid baseWidth={isMobile ? 480 : 1200} contentClassName="italic">
      <div className="flex-1 flex flex-col items-center justify-center w-full h-full min-h-0 overflow-y-auto custom-scrollbar p-4 lg:p-12">
      <AnimatePresence mode="wait">
        {quiz.gameState === 'menu' ? (
          <motion.div
            key="menu"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -20 }}
            className="w-full max-w-4xl flex flex-col items-center relative z-10"
          >
            <div className="text-center space-y-4 shrink-0 mb-12">
              <h1 className="text-5xl lg:text-6xl font-black text-text tracking-tighter uppercase leading-none">
                {title}
              </h1>
            </div>

            <div className="bg-slate-50/50 p-8 lg:p-16 rounded-card border-card border-white grid grid-cols-1 md:grid-cols-2 gap-8 w-full">
              {levels.map((opt) => {
                const style = LEVEL_STYLES[opt.accent];
                return (
                  <button
                    key={opt.level}
                    onClick={() => startGame(opt.level)}
                    className={`group relative p-10 lg:p-12 bg-surface rounded-card border-card border-transparent ${style.borderHover} transition-all hover:scale-[1.02] text-center space-y-4 overflow-hidden`}
                  >
                    <div
                      className={`absolute top-0 right-0 w-32 h-32 ${style.glowBg} rounded-full blur-3xl opacity-0 group-hover:opacity-100 transition-opacity`}
                    />
                    <div className="text-6xl mb-4 group-hover:scale-125 transition-transform duration-500">
                      {opt.icon}
                    </div>
                    <div
                      className={`text-sm font-black ${style.labelText} uppercase tracking-[0.3em]`}
                    >
                      {opt.label}
                    </div>
                    <div className="text-3xl font-black text-text tracking-tighter uppercase">
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        ) : quiz.gameState === 'result' ? (
          <QuizResultCard
            score={quiz.score}
            totalQuestions={quiz.totalQuestions}
            onMenu={resetGame}
            onReplay={() => startGame(difficulty)}
          />
        ) : (
          <motion.div
            key="playing"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="w-full max-w-3xl flex flex-col items-center gap-8"
          >
            {current && (
              <div className="w-full bg-surface p-8 md:p-12 rounded-card border-card border-border flex flex-col items-center gap-6">
                <div className="flex items-center justify-center gap-4 md:gap-8 flex-wrap">
                  {renderSlot(0, current.a)}
                  <span className="text-4xl md:text-6xl font-black text-primary">{operator}</span>
                  {renderSlot(1, current.b)}
                  <span className="text-4xl md:text-6xl font-black text-slate-400">=</span>
                  {renderSlot(2, current.c)}
                </div>

                {quiz.feedback && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className={`flex items-center gap-3 px-6 py-3 rounded-2xl border-2 font-black text-sm uppercase tracking-wider ${
                      quiz.feedback.isCorrect
                        ? 'bg-success-bg border-success-border text-success'
                        : 'bg-caution-bg border-caution-border text-caution'
                    }`}
                  >
                    {quiz.feedback.isCorrect ? (
                      <>
                        <CheckCircle2 size={20} />{' '}
                        <FormattedMessage id="quiz.correct" defaultMessage="Correct!" />
                      </>
                    ) : (
                      <>
                        <X size={20} />{' '}
                        <FormattedMessage
                          id="quiz.answer_label"
                          defaultMessage="Answer: {answer}"
                          values={{ answer: quiz.feedback.correctAnswer }}
                        />
                      </>
                    )}
                  </motion.div>
                )}
              </div>
            )}

            <MathNumpad
              onDigit={handleDigit}
              onClear={handleClear}
              onSubmit={handleCheck}
              onNext={handleNext}
              hasFeedback={Boolean(quiz.feedback)}
              isSubmitDisabled={userAnswer === ''}
              enableKeyboard={quiz.gameState === 'playing'}
            />
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </ToolPanel>
  );
};

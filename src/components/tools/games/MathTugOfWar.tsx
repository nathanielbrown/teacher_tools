import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, RefreshCcw, Trophy } from 'lucide-react';
import confetti from 'canvas-confetti';
import { FormattedMessage, useIntl } from 'react-intl';
import { ToolPanel, SettingsPanel, HelpSteps } from '@shared';
import { useIsMobile, useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import {
  audioEngine,
  generateRandomMissingQuestion,
  MissingDifficulty,
  MissingMathQuestion,
  MissingOperationType,
} from '@utils';
import { TeamFeedback, TeamSide, TeamStation } from './MathTugOfWar/TeamStation';
import { TouchButton } from './MathTugOfWar/TouchButton';
import { TugBar } from './MathTugOfWar/TugBar';

export const MathTugOfWar: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [difficulty, setDifficulty] = useLocalStorage<MissingDifficulty>(
    'mathtugofwar_difficulty',
    'easy'
  );
  const [enabledOperations, setEnabledOperations] = useLocalStorage<MissingOperationType[]>(
    'mathtugofwar_operations',
    ['addition', 'subtraction']
  );
  const [winSteps, setWinSteps] = useLocalStorage<number>('mathtugofwar_win_steps', 5);

  const safeOperations = useMemo(
    () => sanitizeOperations(enabledOperations),
    [enabledOperations]
  );
  const safeWinSteps = useMemo(() => sanitizeWinSteps(winSteps), [winSteps]);

  const [matchState, setMatchState] = useState<MatchState>(() =>
    createInitialMatch(safeOperations, difficulty)
  );
  const matchStateRef = useRef<MatchState>(matchState);

  const feedbackTimersRef = useRef<Record<TeamSide, number | null>>({
    blue: null,
    red: null,
  });

  const clearFeedbackTimer = useCallback((side: TeamSide) => {
    const timer = feedbackTimersRef.current[side];
    if (timer !== null) {
      window.clearTimeout(timer);
      feedbackTimersRef.current[side] = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearFeedbackTimer('blue');
      clearFeedbackTimer('red');
    };
  }, [clearFeedbackTimer]);

  const applyMatchUpdate = useCallback((updater: (prev: MatchState) => MatchState): MatchState => {
    const next = updater(matchStateRef.current);
    matchStateRef.current = next;
    setMatchState(next);
    return next;
  }, []);

  const scheduleClearFeedback = useCallback(
    (side: TeamSide, delayMs: number) => {
      clearFeedbackTimer(side);
      feedbackTimersRef.current[side] = window.setTimeout(() => {
        feedbackTimersRef.current[side] = null;
        applyMatchUpdate((prev) => ({
          ...prev,
          [side]: { ...prev[side], feedback: null },
        }));
      }, delayMs);
    },
    [applyMatchUpdate, clearFeedbackTimer]
  );

  const handleReset = useCallback(() => {
    clearFeedbackTimer('blue');
    clearFeedbackTimer('red');
    applyMatchUpdate(() => createInitialMatch(safeOperations, difficulty));
    audioEngine.playTick(settings.soundTheme);
  }, [applyMatchUpdate, clearFeedbackTimer, difficulty, safeOperations, settings.soundTheme]);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: null,
  });

  const handleDigit = useCallback(
    (side: TeamSide, digit: string) => {
      if (matchStateRef.current.winner !== null) return;
      applyMatchUpdate((prev) => {
        if (prev.winner !== null) return prev;
        const team = prev[side];
        if (team.input.length >= 3) return prev;
        return {
          ...prev,
          [side]: {
            ...team,
            input: team.input + digit,
            feedback: team.feedback === 'wrong' ? null : team.feedback,
          },
        };
      });
      audioEngine.playTick(settings.soundTheme);
    },
    [applyMatchUpdate, settings.soundTheme]
  );

  const handleClear = useCallback(
    (side: TeamSide) => {
      if (matchStateRef.current.winner !== null) return;
      applyMatchUpdate((prev) => {
        if (prev.winner !== null) return prev;
        const team = prev[side];
        return {
          ...prev,
          [side]: {
            ...team,
            input: '',
            feedback: team.feedback === 'wrong' ? null : team.feedback,
          },
        };
      });
      audioEngine.playTick(settings.soundTheme);
    },
    [applyMatchUpdate, settings.soundTheme]
  );

  const handleSubmit = useCallback(
    (side: TeamSide) => {
      const current = matchStateRef.current;
      if (current.winner !== null) return;
      const currentTeam = current[side];
      if (currentTeam.input === '') return;

      const parsed = parseInt(currentTeam.input, 10);
      const isCorrect = parsed === currentTeam.question.answer;

      if (!isCorrect) {
        applyMatchUpdate((prev) => ({
          ...prev,
          [side]: {
            ...prev[side],
            input: '',
            feedback: 'wrong',
          },
        }));
        scheduleClearFeedback(side, 450);
        audioEngine.playError(settings.soundTheme);
        return;
      }

      const delta = side === 'blue' ? -1 : 1;
      const nextState = applyMatchUpdate((prev) => {
        if (prev.winner !== null) return prev;
        const nextRope = Math.max(
          -safeWinSteps,
          Math.min(safeWinSteps, prev.ropePosition + delta)
        );
        const nextWinner: TeamSide | null =
          nextRope <= -safeWinSteps ? 'blue' : nextRope >= safeWinSteps ? 'red' : null;
        return {
          ...prev,
          ropePosition: nextRope,
          winner: nextWinner,
          [side]: {
            question:
              nextWinner === null
                ? generateRandomMissingQuestion(safeOperations, difficulty)
                : prev[side].question,
            input: '',
            feedback: 'correct',
            score: prev[side].score + 1,
          },
        };
      });

      scheduleClearFeedback(side, 350);
      audioEngine.playSuccess(settings.soundTheme);

      if (nextState.winner !== null) {
        confetti({
          particleCount: 90,
          spread: 80,
          origin: { x: nextState.winner === 'blue' ? 0.25 : 0.75, y: 0.55 },
        });
      }
    },
    [
      applyMatchUpdate,
      difficulty,
      safeOperations,
      safeWinSteps,
      scheduleClearFeedback,
      settings.soundTheme,
    ]
  );

  const handleDifficultyChange = (nextDiff: MissingDifficulty) => {
    setDifficulty(nextDiff);
    clearFeedbackTimer('blue');
    clearFeedbackTimer('red');
    applyMatchUpdate((prev) => ({
      ...prev,
      blue: {
        ...prev.blue,
        input: '',
        feedback: null,
        question: generateRandomMissingQuestion(safeOperations, nextDiff),
      },
      red: {
        ...prev.red,
        input: '',
        feedback: null,
        question: generateRandomMissingQuestion(safeOperations, nextDiff),
      },
    }));
    audioEngine.playTick(settings.soundTheme);
  };

  const handleToggleOperation = (op: MissingOperationType) => {
    const isEnabled = safeOperations.includes(op);
    if (isEnabled && safeOperations.length <= 1) return;

    const nextOps = isEnabled
      ? safeOperations.filter((item) => item !== op)
      : [...safeOperations, op];

    setEnabledOperations(nextOps);
    clearFeedbackTimer('blue');
    clearFeedbackTimer('red');
    applyMatchUpdate((prev) => ({
      ...prev,
      blue: {
        ...prev.blue,
        input: '',
        feedback: null,
        question: nextOps.includes(prev.blue.question.operation)
          ? prev.blue.question
          : generateRandomMissingQuestion(nextOps, difficulty),
      },
      red: {
        ...prev.red,
        input: '',
        feedback: null,
        question: nextOps.includes(prev.red.question.operation)
          ? prev.red.question
          : generateRandomMissingQuestion(nextOps, difficulty),
      },
    }));
    audioEngine.playTick(settings.soundTheme);
  };

  const handleWinStepsChange = (nextSteps: number) => {
    setWinSteps(nextSteps);
    clearFeedbackTimer('blue');
    clearFeedbackTimer('red');
    applyMatchUpdate(() => createInitialMatch(safeOperations, difficulty));
    audioEngine.playTick(settings.soundTheme);
  };

  const blueTeamName = intl.formatMessage({
    id: 'mathtugofwar.team.blue',
    defaultMessage: 'Blue Team',
  });
  const redTeamName = intl.formatMessage({
    id: 'mathtugofwar.team.red',
    defaultMessage: 'Red Team',
  });

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel isOpen={isConfigOpen} onClose={() => setIsConfigOpen(false)}>
        {/* Difficulty */}
        <div className="space-y-3">
          <label className="text-[10px] font-black text-text/50 uppercase tracking-widest block">
            <FormattedMessage id="mathtugofwar.settings.level" defaultMessage="Level" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            {DIFFICULTY_OPTIONS.map((opt) => {
              const isActive = difficulty === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleDifficultyChange(opt.id)}
                  aria-pressed={isActive}
                  className={`p-3 rounded-2xl border-2 flex flex-col items-center gap-1 transition-all active:scale-95 ${
                    isActive
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text border-border hover:border-primary/30'
                  }`}
                >
                  <span className="font-black text-xs uppercase tracking-wider">
                    <FormattedMessage id={opt.labelId} defaultMessage={opt.defaultLabel} />
                  </span>
                  <span
                    className={`text-[11px] font-black tabular-nums ${
                      isActive ? 'text-white/80' : 'text-text/50'
                    }`}
                  >
                    {opt.rangeText}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Question Types */}
        <div className="space-y-3">
          <label className="text-[10px] font-black text-text/50 uppercase tracking-widest block">
            <FormattedMessage
              id="mathtugofwar.settings.operations"
              defaultMessage="Question Types"
            />
          </label>
          <div className="grid grid-cols-1 gap-2">
            {OPERATION_OPTIONS.map((opt) => {
              const isActive = safeOperations.includes(opt.id);
              const isLastActive = isActive && safeOperations.length <= 1;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleToggleOperation(opt.id)}
                  aria-pressed={isActive}
                  disabled={isLastActive}
                  className={`p-3 rounded-2xl border-2 flex items-center justify-between transition-all active:scale-95 disabled:cursor-not-allowed ${
                    isActive
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text border-border hover:border-primary/30'
                  }`}
                >
                  <span className="flex items-center gap-3 font-black text-xs uppercase tracking-wider">
                    <span
                      className={`w-7 h-7 rounded-xl flex items-center justify-center text-base font-black ${
                        isActive ? 'bg-white/20 text-white' : 'bg-surface-muted text-primary'
                      }`}
                    >
                      {opt.symbol}
                    </span>
                    <FormattedMessage id={opt.labelId} defaultMessage={opt.defaultLabel} />
                  </span>
                  <span
                    className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                      isActive ? 'bg-white/20 text-white' : 'bg-surface-muted text-transparent'
                    }`}
                    aria-hidden="true"
                  >
                    <Check size={14} strokeWidth={3} />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Pulls to Win */}
        <div className="space-y-3">
          <label className="text-[10px] font-black text-text/50 uppercase tracking-widest block">
            <FormattedMessage
              id="mathtugofwar.settings.win_steps"
              defaultMessage="Pulls to Win"
            />
          </label>
          <div className="grid grid-cols-3 gap-2">
            {WIN_STEP_OPTIONS.map((stepsOption) => {
              const isActive = safeWinSteps === stepsOption;
              return (
                <button
                  key={stepsOption}
                  type="button"
                  onClick={() => handleWinStepsChange(stepsOption)}
                  aria-pressed={isActive}
                  className={`py-2.5 rounded-xl text-sm font-black border-2 tabular-nums transition-all active:scale-95 ${
                    isActive
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text/70 border-border hover:border-primary/30'
                  }`}
                >
                  {stepsOption}
                </button>
              );
            })}
          </div>
        </div>
      </SettingsPanel>

      <ToolPanel
        baseWidth={isMobile ? 640 : 1200}
        baseHeight={isMobile ? 1000 : 800}
        fluid={true}
      >
        <div className="w-full h-full flex flex-col justify-between p-3 sm:p-4 md:p-6 gap-3 md:gap-5 overflow-y-auto custom-scrollbar touch-none select-none relative">
          {/* Tug of War Progress Bar */}
          <TugBar
            ropePosition={matchState.ropePosition}
            winSteps={safeWinSteps}
            blueScore={matchState.blue.score}
            redScore={matchState.red.score}
            winner={matchState.winner}
          />

          {/* Dual Multi-Touch Team Stations */}
          <div className="flex-1 min-h-0 grid grid-cols-2 gap-3 md:gap-8 items-stretch relative">
            <TeamStation
              side="blue"
              teamName={blueTeamName}
              question={matchState.blue.question}
              input={matchState.blue.input}
              feedback={matchState.blue.feedback}
              disabled={matchState.winner !== null}
              onDigit={(d) => handleDigit('blue', d)}
              onClear={() => handleClear('blue')}
              onSubmit={() => handleSubmit('blue')}
            />

            <TeamStation
              side="red"
              teamName={redTeamName}
              question={matchState.red.question}
              input={matchState.red.input}
              feedback={matchState.red.feedback}
              disabled={matchState.winner !== null}
              onDigit={(d) => handleDigit('red', d)}
              onClear={() => handleClear('red')}
              onSubmit={() => handleSubmit('red')}
            />

            {/* Winner Celebration Overlay */}
            {matchState.winner !== null && (
              <motion.div
                key="winner-overlay"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                role="status"
                aria-live="polite"
                className="absolute inset-0 z-20 bg-background/85 backdrop-blur-sm rounded-[2rem] flex items-center justify-center p-4"
              >
                <div
                  className={`w-full max-w-lg bg-surface p-8 md:p-10 rounded-[2.5rem] border-8 flex flex-col items-center gap-6 text-center ${
                    matchState.winner === 'blue' ? 'border-blue-600' : 'border-rose-600'
                  }`}
                >
                  <div
                    className={`w-24 h-24 rounded-3xl flex items-center justify-center text-white ${
                      matchState.winner === 'blue' ? 'bg-blue-600' : 'bg-rose-600'
                    }`}
                  >
                    <Trophy size={52} strokeWidth={2.2} aria-hidden="true" />
                  </div>

                  <h2 className="text-3xl md:text-5xl font-black text-text tracking-tight uppercase">
                    {matchState.winner === 'blue' ? (
                      <FormattedMessage
                        id="mathtugofwar.winner.blue"
                        defaultMessage="Blue Team Wins!"
                      />
                    ) : (
                      <FormattedMessage
                        id="mathtugofwar.winner.red"
                        defaultMessage="Red Team Wins!"
                      />
                    )}
                  </h2>

                  <div className="flex items-center gap-4 text-lg md:text-2xl font-black tabular-nums">
                    <span className="px-4 py-2 rounded-2xl bg-blue-600 text-white">
                      {blueTeamName}: {matchState.blue.score}
                    </span>
                    <span className="px-4 py-2 rounded-2xl bg-rose-600 text-white">
                      {redTeamName}: {matchState.red.score}
                    </span>
                  </div>

                  <TouchButton
                    onPress={handleReset}
                    className="px-8 py-4 rounded-2xl bg-primary text-white font-black text-base md:text-lg uppercase tracking-wider flex items-center gap-2 hover:opacity-90 transition-opacity active:scale-95"
                  >
                    <RefreshCcw size={20} aria-hidden="true" />
                    <FormattedMessage
                      id="mathtugofwar.play_again"
                      defaultMessage="Play Again"
                    />
                  </TouchButton>
                </div>
              </motion.div>
            )}
          </div>
        </div>
      </ToolPanel>
    </div>
  );
};

// Helpers
const VALID_OPERATIONS: readonly MissingOperationType[] = [
  'addition',
  'subtraction',
  'multiplication',
  'division',
];

const sanitizeOperations = (ops: unknown): MissingOperationType[] => {
  if (!Array.isArray(ops)) return ['addition', 'subtraction'];
  const filtered = ops.filter(
    (item): item is MissingOperationType =>
      typeof item === 'string' && VALID_OPERATIONS.includes(item as MissingOperationType)
  );
  return filtered.length > 0 ? Array.from(new Set(filtered)) : ['addition'];
};

const sanitizeWinSteps = (steps: unknown): number => {
  if (typeof steps !== 'number' || !Number.isFinite(steps)) return 5;
  return Math.max(3, Math.min(15, Math.round(steps)));
};

const createInitialTeamState = (
  operations: readonly MissingOperationType[],
  difficulty: MissingDifficulty
): TeamState => ({
  question: generateRandomMissingQuestion(operations, difficulty),
  input: '',
  feedback: null,
  score: 0,
});

const createInitialMatch = (
  operations: readonly MissingOperationType[],
  difficulty: MissingDifficulty
): MatchState => ({
  ropePosition: 0,
  winner: null,
  blue: createInitialTeamState(operations, difficulty),
  red: createInitialTeamState(operations, difficulty),
});

// Static content
const DIFFICULTY_OPTIONS: ReadonlyArray<{
  id: MissingDifficulty;
  labelId: string;
  defaultLabel: string;
  rangeText: string;
}> = [
  {
    id: 'easy',
    labelId: 'mathtugofwar.level.easy',
    defaultLabel: 'Easy',
    rangeText: '1–10',
  },
  {
    id: 'hard',
    labelId: 'mathtugofwar.level.hard',
    defaultLabel: 'Hard',
    rangeText: '1–100',
  },
];

const OPERATION_OPTIONS: ReadonlyArray<{
  id: MissingOperationType;
  symbol: string;
  labelId: string;
  defaultLabel: string;
}> = [
  {
    id: 'addition',
    symbol: '+',
    labelId: 'mathtugofwar.op.addition',
    defaultLabel: 'Addition',
  },
  {
    id: 'subtraction',
    symbol: '-',
    labelId: 'mathtugofwar.op.subtraction',
    defaultLabel: 'Subtraction',
  },
  {
    id: 'multiplication',
    symbol: '×',
    labelId: 'mathtugofwar.op.multiplication',
    defaultLabel: 'Multiplication',
  },
  {
    id: 'division',
    symbol: '÷',
    labelId: 'mathtugofwar.op.division',
    defaultLabel: 'Division',
  },
];

const WIN_STEP_OPTIONS = [5, 7, 10] as const;

const HELP_CONTENT = (
  <HelpSteps
    titleId="mathtugofwar.help.title"
    titleDefault="How to Play"
    steps={[
      {
        id: 'mathtugofwar.help.step1',
        defaultMessage: 'Split into <b>Blue Team</b> and <b>Red Team</b> on each side of the screen.',
      },
      {
        id: 'mathtugofwar.help.step2',
        defaultMessage: 'Find the missing number <b>?</b> and tap your numbers to answer.',
      },
      {
        id: 'mathtugofwar.help.step3',
        defaultMessage: 'Tap the <b>check</b> button to pull the bar to your side.',
      },
      {
        id: 'mathtugofwar.help.step4',
        defaultMessage: 'Open <b>Settings</b> to pick Easy or Hard and choose math types.',
      },
    ]}
  />
);

// Types
interface TeamState {
  question: MissingMathQuestion;
  input: string;
  feedback: TeamFeedback;
  score: number;
}

interface MatchState {
  ropePosition: number;
  winner: TeamSide | null;
  blue: TeamState;
  red: TeamState;
}

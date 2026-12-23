import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  Hand,
  History,
  Play,
  Trophy,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  HelpSteps,
  QuizProgressHeader,
  QuizResultCard,
  SettingsPanel,
  SettingsToggle,
  ToolPanel,
} from '@shared';
import { useLocalStorage, useQuizSession } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, speak } from '@utils';
import { PracticeClock } from './TellingTime/PracticeClock';
import {
  DEFAULT_TELLING_TIME_SETTINGS,
  DIFFICULTY_LEVELS,
  TIME_MODES,
  addMinutes,
  describeTimeInWords,
  formatDigitalTime,
  formatElapsedJump,
  generateTimeQuestions,
  getSampleTimeForDifficulty,
  isExactTimeEqual,
} from './TellingTime/timeLogic';
import type {
  ClockTime,
  TellingTimeSettings,
  TimeDifficulty,
  TimeHistoryItem,
  TimePracticeMode,
  TimeQuestion,
} from './TellingTime/types';

const TOTAL_QUESTIONS = 10;

const HELP_CONTENT = (
  <HelpSteps prefix="tellingtime" stepCount={4} />
);

const MODE_ICONS: Record<TimePracticeMode, React.FC<{ className?: string }>> = {
  read: Eye,
  set: Hand,
  elapsed: History,
};

export const TellingTime: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();

  const [prefs, setPrefs] = useLocalStorage<TellingTimeSettings>(
    'telling_time_settings',
    DEFAULT_TELLING_TIME_SETTINGS
  );
  const [userClock, setUserClock] = useState<ClockTime>({ hours: 12, minutes: 0 });

  const handleSound = useCallback(
    (isCorrect?: boolean) => {
      if (isCorrect === true) audioEngine.playSuccess(settings.soundTheme);
      else if (isCorrect === false) audioEngine.playError(settings.soundTheme);
      else audioEngine.playTick(settings.soundTheme);
    },
    [settings.soundTheme]
  );

  const quiz = useQuizSession<TimeQuestion, ClockTime, TimeHistoryItem>({
    totalQuestions: TOTAL_QUESTIONS,
    confettiThreshold: 8,
    onSound: handleSound,
  });

  const formatWords = useCallback(
    (time: ClockTime): string => {
      const desc = describeTimeInWords(time);
      switch (desc.kind) {
        case 'oclock':
          return intl.formatMessage(
            { id: 'tellingtime.words.oclock', defaultMessage: "{hour} o'clock" },
            { hour: desc.hour }
          );
        case 'halfPast':
          return intl.formatMessage(
            { id: 'tellingtime.words.halfPast', defaultMessage: 'half past {hour}' },
            { hour: desc.hour }
          );
        case 'quarterPast':
          return intl.formatMessage(
            { id: 'tellingtime.words.quarterPast', defaultMessage: 'quarter past {hour}' },
            { hour: desc.hour }
          );
        case 'quarterTo':
          return intl.formatMessage(
            { id: 'tellingtime.words.quarterTo', defaultMessage: 'quarter to {hour}' },
            { hour: desc.hour }
          );
        case 'past':
          return intl.formatMessage(
            { id: 'tellingtime.words.past', defaultMessage: '{minutes} past {hour}' },
            { minutes: desc.minutes, hour: desc.hour }
          );
        case 'to':
          return intl.formatMessage(
            { id: 'tellingtime.words.to', defaultMessage: '{minutes} to {hour}' },
            { minutes: desc.minutes, hour: desc.hour }
          );
      }
    },
    [intl]
  );

  const startRound = useCallback(() => {
    const questions = generateTimeQuestions(
      prefs.mode,
      prefs.difficulty,
      prefs.is24Hour,
      TOTAL_QUESTIONS
    );
    quiz.startSession(questions);
    const first = questions[0];
    if (prefs.mode === 'elapsed' && first?.startTime) {
      setUserClock(first.startTime);
    } else {
      setUserClock({ hours: 12, minutes: 0 });
    }
  }, [prefs.mode, prefs.difficulty, prefs.is24Hour, quiz]);

  const handleSelectChoice = useCallback(
    (choice: ClockTime) => {
      if (quiz.feedback || !quiz.currentQuestion) return;
      const isCorrect = isExactTimeEqual(
        choice,
        quiz.currentQuestion.target,
        prefs.is24Hour
      );
      quiz.recordAnswer(isCorrect, quiz.currentQuestion.target, {
        question: quiz.currentQuestion,
        userAnswer: choice,
        isCorrect,
      });
      if (isCorrect && quiz.score + 1 > prefs.bestScore) {
        setPrefs((prev) => ({ ...prev, bestScore: Math.max(prev.bestScore, quiz.score + 1) }));
      }
    },
    [quiz, prefs.is24Hour, prefs.bestScore, setPrefs]
  );

  const handleCheckClock = useCallback(() => {
    if (quiz.feedback || !quiz.currentQuestion) return;
    // Set & Elapsed use analogue clock face comparison (12-hour equality)
    const isCorrect = isExactTimeEqual(
      userClock,
      quiz.currentQuestion.target,
      false
    );
    quiz.recordAnswer(isCorrect, quiz.currentQuestion.target, {
      question: quiz.currentQuestion,
      userAnswer: userClock,
      isCorrect,
    });
    if (isCorrect && quiz.score + 1 > prefs.bestScore) {
      setPrefs((prev) => ({ ...prev, bestScore: Math.max(prev.bestScore, quiz.score + 1) }));
    }
  }, [quiz, userClock, prefs.bestScore, setPrefs]);

  const handleNext = useCallback(() => {
    const nextIdx = quiz.currentIndex + 1;
    const nextQ = quiz.questions[nextIdx];
    const hasMore = quiz.nextQuestion();
    if (hasMore && nextQ) {
      if (prefs.mode === 'elapsed' && nextQ.startTime) {
        setUserClock(nextQ.startTime);
      } else {
        setUserClock({ hours: 12, minutes: 0 });
      }
    }
  }, [quiz, prefs.mode]);

  const handleStep = useCallback(
    (deltaMinutes: number) => {
      if (quiz.feedback) return;
      setUserClock((prev) => addMinutes(prev, deltaMinutes));
      audioEngine.playTick(settings.soundTheme);
    },
    [quiz.feedback, settings.soundTheme]
  );

  const handleSpeakTarget = useCallback(() => {
    if (!quiz.currentQuestion) return;
    speak(formatWords(quiz.currentQuestion.target), 0.9, undefined, settings.language);
  }, [quiz.currentQuestion, formatWords, settings.language]);

  const handleReset = useCallback(() => {
    quiz.resetSession();
    setUserClock({ hours: 12, minutes: 0 });
  }, [quiz]);

  // Enter key checks or advances
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (quiz.gameState !== 'playing') return;
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (quiz.feedback) {
        handleNext();
      } else if (prefs.mode !== 'read') {
        handleCheckClock();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quiz.gameState, quiz.feedback, prefs.mode, handleNext, handleCheckClock]);

  const headerActions = useMemo(
    () =>
      quiz.gameState === 'menu' ? (
        prefs.bestScore > 0 ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-black">
            <Trophy className="w-3.5 h-3.5" />
            <FormattedMessage
              id="tellingtime.label.bestScore"
              defaultMessage="Best: {score}/{total}"
              values={{ score: prefs.bestScore, total: TOTAL_QUESTIONS }}
            />
          </span>
        ) : null
      ) : (
        <QuizProgressHeader
          isPlaying={quiz.gameState === 'playing'}
          showBack
          currentIndex={quiz.currentIndex}
          totalQuestions={quiz.totalQuestions}
          score={quiz.score}
          history={quiz.history}
          onBack={handleReset}
        />
      ),
    [
      quiz.gameState,
      quiz.currentIndex,
      quiz.totalQuestions,
      quiz.score,
      quiz.history,
      prefs.bestScore,
      handleReset,
    ]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  const sampleTime = useMemo(
    () => getSampleTimeForDifficulty(prefs.difficulty),
    [prefs.difficulty]
  );

  const currentQ = quiz.currentQuestion;
  const isWrongFeedback = Boolean(quiz.feedback && !quiz.feedback.isCorrect);

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'tellingtime.config.title',
          defaultMessage: 'Clock Settings',
        })}
      >
        <div className="space-y-3">
          <SettingsToggle
            label={intl.formatMessage({
              id: 'tellingtime.setting.minuteHelpers',
              defaultMessage: 'Minute Helpers (05–00)',
            })}
            isOn={prefs.showMinuteHelpers}
            onToggle={() =>
              setPrefs((prev) => ({ ...prev, showMinuteHelpers: !prev.showMinuteHelpers }))
            }
          />
          <SettingsToggle
            label={intl.formatMessage({
              id: 'tellingtime.setting.pastTo',
              defaultMessage: 'Past / To Shading',
            })}
            isOn={prefs.showPastTo}
            onToggle={() =>
              setPrefs((prev) => ({ ...prev, showPastTo: !prev.showPastTo }))
            }
          />
          <SettingsToggle
            label={intl.formatMessage({
              id: 'tellingtime.setting.words',
              defaultMessage: 'Show Words Prompt',
            })}
            isOn={prefs.showWords}
            onToggle={() =>
              setPrefs((prev) => ({ ...prev, showWords: !prev.showWords }))
            }
          />
          <SettingsToggle
            label={intl.formatMessage({
              id: 'tellingtime.setting.is24Hour',
              defaultMessage: '24-Hour Clock',
            })}
            isOn={prefs.is24Hour}
            onToggle={() =>
              setPrefs((prev) => ({ ...prev, is24Hour: !prev.is24Hour }))
            }
          />
          <SettingsToggle
            label={intl.formatMessage({
              id: 'tellingtime.setting.gearedHands',
              defaultMessage: 'Geared Clock Hands',
            })}
            isOn={prefs.gearedHands}
            onToggle={() =>
              setPrefs((prev) => ({ ...prev, gearedHands: !prev.gearedHands }))
            }
          />
        </div>
      </SettingsPanel>

      <ToolPanel scalable={false}>
        <div
          data-testid="tellingtime-stage"
          className={`flex-1 flex flex-col w-full h-full min-h-0 ${
            quiz.gameState === 'playing'
              ? 'overflow-hidden lg:overflow-y-auto p-2.5 sm:p-4 lg:p-6'
              : 'overflow-y-auto p-3 sm:p-5 lg:p-6'
          }`}
        >
        {quiz.gameState === 'menu' && (
          <div className="flex-1 flex flex-col lg:flex-row items-center justify-center gap-6 lg:gap-10 max-w-5xl mx-auto w-full">
            <div className="flex flex-col items-center gap-3 shrink-0">
              <PracticeClock
                time={sampleTime}
                interactive={false}
                gearedHands={prefs.gearedHands}
                showMinuteHelpers={prefs.showMinuteHelpers}
                showPastTo={prefs.showPastTo}
              />
              <div className="text-center">
                <div className="text-2xl font-black tabular-nums">
                  <span className="text-red-500">
                    {formatDigitalTime(sampleTime, prefs.is24Hour).split(':')[0]}
                  </span>
                  <span className="text-text-muted">:</span>
                  <span className="text-sky-600">
                    {formatDigitalTime(sampleTime, prefs.is24Hour).split(':')[1]}
                  </span>
                </div>
                {prefs.showWords && (
                  <div className="text-sm font-bold text-text-muted">
                    {formatWords(sampleTime)}
                  </div>
                )}
              </div>
            </div>

            <div className="flex-1 w-full max-w-md space-y-5">
              <div className="space-y-1">
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-text">
                  <FormattedMessage
                    id="tellingtime.menu.heading"
                    defaultMessage="Telling Time Practice"
                  />
                </h2>
                <p className="text-sm font-semibold text-text-muted">
                  <FormattedMessage
                    id="tellingtime.menu.subtitle"
                    defaultMessage="Choose a mode and level to start your 10-question round."
                  />
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-black uppercase tracking-wider text-text-muted">
                  <FormattedMessage id="tellingtime.label.mode" defaultMessage="Mode" />
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {TIME_MODES.map((m) => {
                    const Icon = MODE_ICONS[m];
                    const isActive = prefs.mode === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPrefs((prev) => ({ ...prev, mode: m }))}
                        className={`flex items-center gap-3 p-3.5 rounded-2xl border-2 text-left transition-colors ${
                          isActive
                            ? 'bg-primary/10 border-primary text-primary'
                            : 'bg-surface-muted border-border text-text hover:bg-background'
                        }`}
                      >
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            isActive ? 'bg-primary text-white' : 'bg-surface text-text-muted'
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="text-sm font-black">
                            <FormattedMessage id={`tellingtime.mode.${m}`} defaultMessage={m} />
                          </div>
                          <div className="text-xs font-semibold text-text-muted">
                            <FormattedMessage
                              id={`tellingtime.mode.${m}.desc`}
                              defaultMessage={m}
                            />
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-black uppercase tracking-wider text-text-muted">
                  <FormattedMessage id="tellingtime.label.level" defaultMessage="Level" />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {DIFFICULTY_LEVELS.map((lvl: TimeDifficulty) => {
                    const isActive = prefs.difficulty === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setPrefs((prev) => ({ ...prev, difficulty: lvl }))}
                        className={`px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                          isActive
                            ? 'bg-primary text-white border-primary'
                            : 'bg-surface-muted text-text border-border hover:bg-background'
                        }`}
                      >
                        <FormattedMessage
                          id={`tellingtime.difficulty.${lvl}`}
                          defaultMessage={lvl}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={startRound}
                className="w-full py-3.5 rounded-2xl bg-primary text-white font-black text-base flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.99] transition-all"
              >
                <Play className="w-5 h-5 fill-current" />
                <FormattedMessage id="tellingtime.action.start" defaultMessage="Start Practice" />
              </button>
            </div>
          </div>
        )}

        {quiz.gameState === 'playing' && currentQ && (
          <div
            data-testid="tellingtime-playing"
            className="flex-1 flex flex-col items-center justify-start lg:justify-center gap-2 sm:gap-4 lg:gap-5 max-w-5xl mx-auto w-full min-h-0"
          >
            {prefs.mode === 'read' && (
              <div className="flex flex-col lg:flex-row items-center justify-center gap-3 sm:gap-5 lg:gap-10 w-full">
                <div className="w-[196px] h-[196px] sm:w-[260px] sm:h-[260px] lg:w-[320px] lg:h-[320px] shrink-0">
                  <PracticeClock
                    time={currentQ.target}
                    interactive={false}
                    gearedHands={prefs.gearedHands}
                    showMinuteHelpers={prefs.showMinuteHelpers}
                    showPastTo={prefs.showPastTo}
                  />
                </div>

                <div className="w-full max-w-md space-y-2 sm:space-y-4">
                  <h3 className="text-base sm:text-xl lg:text-2xl font-black text-center lg:text-left leading-tight">
                    <FormattedMessage
                      id="tellingtime.prompt.read"
                      defaultMessage="What time is on the clock?"
                    />
                  </h3>

                  <div className="grid grid-cols-2 gap-2 sm:gap-3">
                    {(currentQ.choices ?? []).map((choice, idx) => {
                      const isTarget = isExactTimeEqual(
                        choice,
                        currentQ.target,
                        prefs.is24Hour
                      );
                      const isPicked = Boolean(
                        quiz.feedback &&
                          quiz.history[quiz.history.length - 1] &&
                          isExactTimeEqual(
                            choice,
                            quiz.history[quiz.history.length - 1].userAnswer,
                            prefs.is24Hour
                          )
                      );
                      const digital = formatDigitalTime(choice, prefs.is24Hour);
                      const [hh, mm] = digital.split(':');

                      let btnClass =
                        'bg-surface-muted border-border text-text hover:border-primary';
                      if (quiz.feedback) {
                        if (isTarget) {
                          btnClass =
                            'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300';
                        } else if (isPicked) {
                          btnClass =
                            'bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-300';
                        } else {
                          btnClass = 'bg-surface-muted border-border text-text-muted opacity-60';
                        }
                      }

                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={Boolean(quiz.feedback)}
                          data-testid={`time-choice-${idx}`}
                          onClick={() => handleSelectChoice(choice)}
                          className={`min-h-[62px] sm:min-h-[76px] p-2.5 sm:p-4 rounded-2xl border-2 transition-colors flex flex-col items-center justify-center gap-0.5 sm:gap-1 ${btnClass}`}
                        >
                          <span className="text-xl sm:text-3xl font-black tabular-nums leading-none">
                            {hh}:{mm}
                          </span>
                          {prefs.showWords && (
                            <span className="text-[11px] sm:text-xs font-bold opacity-80 truncate max-w-full">
                              {formatWords(choice)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {(prefs.mode === 'set' || prefs.mode === 'elapsed') && (
              <div className="flex flex-col lg:flex-row items-center justify-center gap-2.5 sm:gap-5 lg:gap-10 w-full">
                {/* Interactive Clock */}
                <div className="flex flex-col items-center gap-1.5 lg:gap-2 shrink-0">
                  <div className="w-[196px] h-[196px] sm:w-[260px] sm:h-[260px] lg:w-[320px] lg:h-[320px] shrink-0">
                    <PracticeClock
                      time={userClock}
                      interactive={!quiz.feedback}
                      gearedHands={prefs.gearedHands}
                      showMinuteHelpers={prefs.showMinuteHelpers}
                      showPastTo={prefs.showPastTo}
                      ghostTarget={isWrongFeedback ? currentQ.target : null}
                      onChange={setUserClock}
                      onTick={() => audioEngine.playTick(settings.soundTheme)}
                    />
                  </div>
                  <div className="flex items-center gap-3 text-xs font-bold">
                    <span className="inline-flex items-center gap-1.5 text-red-500">
                      <span className="w-3 h-1.5 rounded-full bg-red-500" />
                      <FormattedMessage id="tellingtime.label.hourHand" defaultMessage="Hour" />
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-sky-600">
                      <span className="w-3 h-1.5 rounded-full bg-sky-600" />
                      <FormattedMessage id="tellingtime.label.minuteHand" defaultMessage="Minute" />
                    </span>
                  </div>
                </div>

                {/* Target Prompt & Tactile Controls */}
                <div className="w-full max-w-md space-y-2 sm:space-y-4">
                  {prefs.mode === 'set' ? (
                    <div className="p-2.5 sm:p-4 rounded-2xl bg-surface-muted border-2 border-border text-center space-y-1 sm:space-y-2">
                      <div className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-text-muted">
                        <FormattedMessage
                          id="tellingtime.prompt.set"
                          defaultMessage="Set the clock to:"
                        />
                      </div>
                      <div className="flex items-center justify-center gap-3">
                        <div className="text-3xl sm:text-4xl font-black tabular-nums leading-none">
                          <span className="text-red-500">
                            {formatDigitalTime(currentQ.target, prefs.is24Hour).split(':')[0]}
                          </span>
                          <span className="text-text-muted">:</span>
                          <span className="text-sky-600">
                            {formatDigitalTime(currentQ.target, prefs.is24Hour).split(':')[1]}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleSpeakTarget}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-surface border border-border text-xs font-bold hover:border-primary transition-colors shrink-0"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          <FormattedMessage id="tellingtime.action.listen" defaultMessage="Listen" />
                        </button>
                      </div>
                      {prefs.showWords && (
                        <div className="text-xs sm:text-sm font-bold text-text-muted truncate">
                          {formatWords(currentQ.target)}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-2.5 sm:p-4 rounded-2xl bg-surface-muted border-2 border-border flex items-center justify-between gap-2 sm:gap-4">
                      {currentQ.startTime && (
                        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                          <PracticeClock
                            time={currentQ.startTime}
                            interactive={false}
                            gearedHands={false}
                            showMinuteHelpers={false}
                            showPastTo={false}
                            size="sm"
                            className="!w-16 !h-16 sm:!w-28 sm:!h-28"
                          />
                          <div className="min-w-0">
                            <div className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-text-muted">
                              <FormattedMessage
                                id="tellingtime.label.startTime"
                                defaultMessage="Start"
                              />
                            </div>
                            <div className="text-xl sm:text-2xl font-black tabular-nums leading-tight">
                              {formatDigitalTime(currentQ.startTime, prefs.is24Hour)}
                            </div>
                            {prefs.showWords && (
                              <div className="text-[11px] sm:text-xs font-bold text-text-muted truncate">
                                {formatWords(currentQ.startTime)}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                      {currentQ.deltaMinutes !== undefined && (
                        <div
                          data-testid="elapsed-jump-badge"
                          className={`px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl text-xs sm:text-sm font-black tabular-nums shrink-0 ${
                            currentQ.deltaMinutes >= 0
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                          }`}
                        >
                          {formatElapsedJump(currentQ.deltaMinutes)}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Quick Stepper Buttons */}
                  <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      disabled={Boolean(quiz.feedback)}
                      onClick={() => handleStep(-60)}
                      className="min-h-[40px] sm:min-h-[44px] py-2 rounded-xl border border-border bg-surface-muted text-red-500 text-xs font-black hover:bg-background disabled:opacity-40 transition-colors touch-manipulation"
                    >
                      −1h
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(quiz.feedback)}
                      onClick={() => handleStep(60)}
                      className="min-h-[40px] sm:min-h-[44px] py-2 rounded-xl border border-border bg-surface-muted text-red-500 text-xs font-black hover:bg-background disabled:opacity-40 transition-colors touch-manipulation"
                    >
                      +1h
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(quiz.feedback)}
                      onClick={() => handleStep(prefs.difficulty === 'quarter' ? -15 : -5)}
                      className="min-h-[40px] sm:min-h-[44px] py-2 rounded-xl border border-border bg-surface-muted text-sky-600 text-xs font-black hover:bg-background disabled:opacity-40 transition-colors touch-manipulation"
                    >
                      −{prefs.difficulty === 'quarter' ? '15' : '5'}m
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(quiz.feedback)}
                      onClick={() => handleStep(prefs.difficulty === 'quarter' ? 15 : 5)}
                      className="min-h-[40px] sm:min-h-[44px] py-2 rounded-xl border border-border bg-surface-muted text-sky-600 text-xs font-black hover:bg-background disabled:opacity-40 transition-colors touch-manipulation"
                    >
                      +{prefs.difficulty === 'quarter' ? '15' : '5'}m
                    </button>
                    {prefs.difficulty === 'minute' && (
                      <>
                        <button
                          type="button"
                          disabled={Boolean(quiz.feedback)}
                          onClick={() => handleStep(-1)}
                          className="col-span-2 min-h-[40px] sm:min-h-[44px] py-2 rounded-xl border border-border bg-surface-muted text-sky-600 text-xs font-black hover:bg-background disabled:opacity-40 transition-colors touch-manipulation"
                        >
                          −1m
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(quiz.feedback)}
                          onClick={() => handleStep(1)}
                          className="col-span-2 min-h-[40px] sm:min-h-[44px] py-2 rounded-xl border border-border bg-surface-muted text-sky-600 text-xs font-black hover:bg-background disabled:opacity-40 transition-colors touch-manipulation"
                        >
                          +1m
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Reserved Fixed-Height Action / Feedback Slot (prevents vertical jumping) */}
            <div
              data-testid="time-feedback-slot"
              className="w-full max-w-2xl min-h-[68px] sm:min-h-[72px] shrink-0 flex items-center justify-center"
            >
              {quiz.feedback ? (
                <div
                  data-testid="time-feedback-banner"
                  className={`w-full flex items-center justify-between gap-2 sm:gap-3 px-3.5 py-2.5 sm:px-5 sm:py-3.5 rounded-2xl border-2 ${
                    quiz.feedback.isCorrect
                      ? 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    {quiz.feedback.isCorrect ? (
                      <CheckCircle2 className="w-5 h-5 shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 shrink-0" />
                    )}
                    <span className="text-xs sm:text-sm font-black leading-tight">
                      {quiz.feedback.isCorrect ? (
                        <FormattedMessage
                          id="tellingtime.feedback.correct"
                          defaultMessage="Spot on! Great reading."
                        />
                      ) : (
                        <FormattedMessage
                          id="tellingtime.feedback.wrong"
                          defaultMessage="Almost! The time is {digital} ({words})."
                          values={{
                            digital: formatDigitalTime(currentQ.target, prefs.is24Hour),
                            words: formatWords(currentQ.target),
                          }}
                        />
                      )}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 sm:px-4 rounded-xl bg-surface text-text border border-border text-xs font-black hover:border-primary transition-colors"
                  >
                    <FormattedMessage id="tellingtime.action.next" defaultMessage="Next" />
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (prefs.mode === 'set' || prefs.mode === 'elapsed') ? (
                <button
                  type="button"
                  onClick={handleCheckClock}
                  className="w-full max-w-md py-3 sm:py-3.5 rounded-2xl bg-primary text-white font-black text-sm sm:text-base flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.99] transition-all"
                >
                  <Clock className="w-5 h-5" />
                  <FormattedMessage id="tellingtime.action.check" defaultMessage="Check Time" />
                </button>
              ) : null}
            </div>
          </div>
        )}

        {quiz.gameState === 'result' && (
          <div className="flex-1 flex flex-col items-center justify-center">
            <QuizResultCard
              score={quiz.score}
              totalQuestions={quiz.totalQuestions}
              onMenu={handleReset}
              onReplay={startRound}
            />
          </div>
        )}
        </div>
      </ToolPanel>
    </div>
  );
};

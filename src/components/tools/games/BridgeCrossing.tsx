import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Undo2,
  Lightbulb,
  ArrowRight,
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  AlertTriangle,
  Trophy,
  RotateCcw,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { FormattedMessage, useIntl } from 'react-intl';
import { ToolPanel, SettingsPanel, HelpSteps, SettingsToggle } from '@shared';
import { useLocalStorage, useIsMobile } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import {
  Side,
  PassengerId,
  ConflictType,
  CrossingState,
  CrossingHint,
  PASSENGERS,
  OPTIMAL_CROSSINGS,
  createInitialCrossingState,
  toggleCarry,
  crossBridge,
  isCrossingVictory,
  getCrossingHint,
} from './BridgeCrossing/logic';

interface PassengerMeta {
  emoji: string;
  labelId: string;
  defaultLabel: string;
}

const PASSENGER_META: Record<PassengerId, PassengerMeta> = {
  fox: { emoji: '🦊', labelId: 'bridgecrossing.item.fox', defaultLabel: 'Fox' },
  chicken: { emoji: '🐔', labelId: 'bridgecrossing.item.chicken', defaultLabel: 'Chicken' },
  food: { emoji: '🌾', labelId: 'bridgecrossing.item.food', defaultLabel: 'Food' },
};

const HELP_CONTENT = (
  <HelpSteps prefix="bridgecrossing" stepCount={3} />
);

export const BridgeCrossing: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [showRules, setShowRules] = useLocalStorage<boolean>('bridge_show_rules', true);
  const [allowUndo, setAllowUndo] = useLocalStorage<boolean>('bridge_allow_undo', true);

  const [state, setState] = useState<CrossingState>(() => createInitialCrossingState());
  const [history, setHistory] = useState<CrossingState[]>([]);
  const [conflict, setConflict] = useState<ConflictType>(null);
  const [isCrossingAnim, setIsCrossingAnim] = useState<boolean>(false);
  const [hint, setHint] = useState<CrossingHint | null>(null);

  const animTimeoutRef = useRef<number | null>(null);
  const hintTimeoutRef = useRef<number | null>(null);
  const soundThemeRef = useRef(settings.soundTheme);

  useEffect(() => {
    soundThemeRef.current = settings.soundTheme;
  }, [settings.soundTheme]);

  const clearTimers = useCallback(() => {
    if (animTimeoutRef.current !== null) {
      window.clearTimeout(animTimeoutRef.current);
      animTimeoutRef.current = null;
    }
    if (hintTimeoutRef.current !== null) {
      window.clearTimeout(hintTimeoutRef.current);
      hintTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const isVictory = conflict === null && isCrossingVictory(state);

  const handleReset = useCallback(() => {
    clearTimers();
    setState(createInitialCrossingState());
    setHistory([]);
    setConflict(null);
    setIsCrossingAnim(false);
    setHint(null);
    audioEngine.playTick(soundThemeRef.current);
  }, [clearTimers]);

  const handleSelectPassenger = useCallback(
    (item: PassengerId) => {
      if (isCrossingAnim || conflict !== null || isVictory) return;
      if (state.locations[item] !== state.farmer) return;
      setState((prev) => toggleCarry(prev, item));
      setHint(null);
      audioEngine.playTick(soundThemeRef.current);
    },
    [isCrossingAnim, conflict, isVictory, state.locations, state.farmer]
  );

  const handleCrossBridge = useCallback(() => {
    if (isCrossingAnim || conflict !== null || isVictory) return;

    const { nextState, conflict: nextConflict, isVictory: nextVictory } = crossBridge(state);
    setHistory((prev) => [...prev, state]);
    setState(nextState);
    setHint(null);
    setIsCrossingAnim(true);

    if (animTimeoutRef.current !== null) {
      window.clearTimeout(animTimeoutRef.current);
    }

    if (nextConflict) {
      audioEngine.playError(soundThemeRef.current);
      setConflict(nextConflict);
    } else if (nextVictory) {
      audioEngine.playSuccess(soundThemeRef.current);
      confetti({ particleCount: 90, spread: 70, origin: { y: 0.65 } });
    } else {
      audioEngine.playTick(soundThemeRef.current);
    }

    animTimeoutRef.current = window.setTimeout(() => {
      setIsCrossingAnim(false);
      animTimeoutRef.current = null;
    }, 320);
  }, [isCrossingAnim, conflict, isVictory, state]);

  const handleUndo = useCallback(() => {
    if (!allowUndo || history.length === 0 || isCrossingAnim) return;
    const prevState = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setState(prevState);
    setConflict(null);
    setHint(null);
    audioEngine.playTick(soundThemeRef.current);
  }, [allowUndo, history, isCrossingAnim]);

  const handleHint = useCallback(() => {
    if (conflict !== null || isVictory || isCrossingAnim) return;
    const nextHint = getCrossingHint(state);
    if (!nextHint) return;
    setHint(nextHint);
    if (nextHint.carrying !== null && state.carrying !== nextHint.carrying) {
      setState((prev) => ({ ...prev, carrying: nextHint.carrying }));
    } else if (nextHint.carrying === null && state.carrying !== null) {
      setState((prev) => ({ ...prev, carrying: null }));
    }
    audioEngine.playReady(soundThemeRef.current);
    if (hintTimeoutRef.current !== null) {
      window.clearTimeout(hintTimeoutRef.current);
    }
    hintTimeoutRef.current = window.setTimeout(() => {
      setHint(null);
      hintTimeoutRef.current = null;
    }, 2400);
  }, [conflict, isVictory, isCrossingAnim, state]);

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-2">
        {allowUndo && (
          <button
            onClick={handleUndo}
            disabled={history.length === 0 || isCrossingAnim}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface border-2 border-border text-text font-black text-xs uppercase tracking-wider disabled:opacity-40 hover:border-primary/40 transition-all active:scale-95"
          >
            <Undo2 size={14} aria-hidden="true" />
            <span className="hidden sm:inline">
              <FormattedMessage id="bridgecrossing.action.undo" defaultMessage="Undo" />
            </span>
          </button>
        )}

        <button
          onClick={handleHint}
          disabled={conflict !== null || isVictory || isCrossingAnim}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-info-bg border-2 border-info-border text-info font-black text-xs uppercase tracking-wider disabled:opacity-40 transition-all active:scale-95"
        >
          <Lightbulb size={14} aria-hidden="true" />
          <span className="hidden sm:inline">
            <FormattedMessage id="bridgecrossing.action.hint" defaultMessage="Hint" />
          </span>
        </button>
      </div>
    ),
    [allowUndo, handleUndo, handleHint, history.length, isCrossingAnim, conflict, isVictory]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  useEffect(() => {
    setIsConfigOpen(!isMobile);
  }, [isMobile, setIsConfigOpen]);

  const renderBank = (side: Side) => {
    const isFarmerHere = state.farmer === side;
    const bankItems = PASSENGERS.filter((p) => state.locations[p] === side);

    return (
      <div
        data-testid={`bridge-bank-${side}`}
        className={`flex flex-col justify-between gap-1.5 lg:gap-3 p-2 sm:p-3 lg:p-4 rounded-2xl lg:rounded-3xl border-2 transition-colors min-h-0 lg:min-h-[300px] ${
          isFarmerHere
            ? 'bg-success-bg/50 border-success-border'
            : 'bg-surface-muted/60 border-border'
        }`}
      >
        <div className="flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] sm:text-xs font-black uppercase tracking-widest text-slate-500">
            {side === 'left' ? (
              <FormattedMessage id="bridgecrossing.bank.start" defaultMessage="Start Bank" />
            ) : (
              <FormattedMessage id="bridgecrossing.bank.safe" defaultMessage="Safe Side" />
            )}
          </span>
          {isFarmerHere && (
            <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-primary text-white text-[10px] font-black uppercase tracking-wider">
              <FormattedMessage id="bridgecrossing.farmer.label" defaultMessage="Farmer" />
            </span>
          )}
        </div>

        <div
          data-testid={`bridge-bank-items-${side}`}
          className="flex-1 min-h-0 grid grid-cols-3 place-items-center gap-2 lg:flex lg:flex-col lg:items-stretch lg:justify-center lg:gap-2.5"
        >
          {bankItems.map((item) => {
            const meta = PASSENGER_META[item];
            const isCarried = isFarmerHere && state.carrying === item;
            const canTap = isFarmerHere && conflict === null && !isVictory && !isCrossingAnim;

            return (
              <button
                key={item}
                type="button"
                onClick={() => handleSelectPassenger(item)}
                disabled={!canTap}
                className={`aspect-square h-full max-h-[92px] sm:max-h-[108px] min-h-[68px] max-w-full flex flex-col items-center justify-center gap-0.5 p-1.5 sm:p-2 rounded-2xl border-2 font-black text-xs sm:text-sm touch-manipulation transition-all lg:aspect-auto lg:h-auto lg:max-h-none lg:min-h-[48px] lg:w-full lg:flex-row lg:justify-between lg:gap-2 lg:px-4 lg:py-3 lg:text-base ${
                  isCarried
                    ? 'bg-primary text-white border-primary scale-[1.02]'
                    : canTap
                      ? 'bg-surface text-text border-border hover:border-primary/50 active:scale-95'
                      : 'bg-surface/60 text-text/70 border-border cursor-default'
                }`}
              >
                <div className="flex flex-col lg:flex-row items-center gap-0.5 lg:gap-2.5 min-w-0 max-w-full">
                  <span className="text-2xl sm:text-3xl lg:text-2xl leading-none" aria-hidden="true">
                    {meta.emoji}
                  </span>
                  <span className="truncate max-w-full leading-tight">
                    <FormattedMessage id={meta.labelId} defaultMessage={meta.defaultLabel} />
                  </span>
                </div>
                {isCarried && (
                  <span className="text-[9px] lg:text-[10px] font-black uppercase tracking-wider px-1.5 lg:px-2 py-0.5 rounded-full bg-white/20 text-white leading-none">
                    <FormattedMessage
                      id="bridgecrossing.farmer.carrying"
                      defaultMessage="Ready"
                    />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 lg:gap-6 h-full w-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'bridgecrossing.config.title',
          defaultMessage: 'Puzzle Settings',
        })}
        compact
      >
        <div className="space-y-4">
          <SettingsToggle
            label={
              <FormattedMessage
                id="bridgecrossing.config.show_rules"
                defaultMessage="Show Rules"
              />
            }
            isOn={showRules}
            onToggle={() => setShowRules((prev) => !prev)}
          />
          <SettingsToggle
            label={
              <FormattedMessage
                id="bridgecrossing.config.allow_undo"
                defaultMessage="Allow Undo"
              />
            }
            isOn={allowUndo}
            onToggle={() => setAllowUndo((prev) => !prev)}
          />
        </div>
      </SettingsPanel>

      <ToolPanel scalable={false}>
        <div
          data-testid="bridgecrossing-stage"
          className="flex flex-col w-full h-full flex-1 min-h-0 overflow-hidden lg:overflow-y-auto justify-between gap-2 sm:gap-3 lg:gap-4 p-2 sm:p-4 lg:p-6"
        >
          {/* HUD & Visual Rules */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-1.5 sm:gap-3 shrink-0">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="px-2.5 py-1 sm:px-4 sm:py-2 rounded-xl sm:rounded-2xl bg-surface-muted border-2 border-border flex items-center gap-2">
                <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-slate-400">
                  <FormattedMessage
                    id="bridgecrossing.hud.crossings"
                    defaultMessage="Crossings"
                  />
                </span>
                <span className="text-base sm:text-xl font-black text-text tabular-nums">{state.moves}</span>
              </div>
              <div className="px-2.5 py-1 sm:px-4 sm:py-2 rounded-xl sm:rounded-2xl bg-info-bg border-2 border-info-border flex items-center gap-2">
                <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-info">
                  <FormattedMessage id="bridgecrossing.hud.best" defaultMessage="Best" />
                </span>
                <span className="text-base sm:text-xl font-black text-info tabular-nums">
                  {OPTIMAL_CROSSINGS}
                </span>
              </div>
            </div>

            {hint ? (
              <div className="px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl sm:rounded-2xl bg-info-bg border-2 border-info-border text-info text-[11px] sm:text-xs font-black flex items-center justify-center sm:justify-start gap-2">
                {hint.carrying ? (
                  <FormattedMessage
                    id="bridgecrossing.hint.carry"
                    defaultMessage="Carry {emoji} {arrow}"
                    values={{
                      emoji: PASSENGER_META[hint.carrying].emoji,
                      arrow: isMobile
                        ? hint.to === 'right'
                          ? '↓'
                          : '↑'
                        : hint.to === 'right'
                          ? '→'
                          : '←',
                    }}
                  />
                ) : (
                  <FormattedMessage
                    id="bridgecrossing.hint.alone"
                    defaultMessage="Cross alone {arrow}"
                    values={{
                      arrow: isMobile
                        ? hint.to === 'right'
                          ? '↓'
                          : '↑'
                        : hint.to === 'right'
                          ? '→'
                          : '←',
                    }}
                  />
                )}
              </div>
            ) : (
              showRules && (
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl sm:rounded-2xl bg-warning-bg border-2 border-warning-border text-warning text-[11px] sm:text-xs font-black">
                  <FormattedMessage
                    id="bridgecrossing.rules.dont_leave"
                    defaultMessage="Never leave alone:"
                  />
                  <span>🦊 + 🐔 ❌</span>
                  <span>🐔 + 🌾 ❌</span>
                </div>
              )
            )}
          </div>

          {/* River, Banks & Bridge Scene */}
          <div className="relative flex-1 min-h-0 flex flex-col justify-center gap-2 sm:gap-3 lg:gap-4">
            <div className="flex-1 min-h-0 grid grid-cols-1 grid-rows-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:flex-none lg:grid-rows-1 lg:grid-cols-3 gap-2 sm:gap-3 lg:gap-4 items-stretch">
              {renderBank('left')}

              {/* River & Wooden Bridge */}
              <div className="relative flex flex-row lg:flex-col items-center justify-between lg:justify-center gap-2.5 lg:gap-4 px-3 py-2 lg:p-4 rounded-2xl lg:rounded-3xl bg-info-bg/70 border-2 border-info-border overflow-hidden min-h-0 lg:min-h-[160px]">
                <svg
                  className="absolute inset-0 w-full h-full pointer-events-none opacity-40"
                  viewBox="0 0 200 200"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M 20 0 Q 45 50 20 100 T 20 200"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="6"
                    className="text-primary/40"
                  />
                  <path
                    d="M 100 0 Q 125 50 100 100 T 100 200"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="6"
                    className="text-primary/30"
                  />
                  <path
                    d="M 175 0 Q 150 50 175 100 T 175 200"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="6"
                    className="text-primary/40"
                  />
                </svg>

                {/* Animated Farmer Avatar */}
                <div className="relative z-10 flex-1 min-w-0 lg:flex-none lg:w-full lg:px-2">
                  <div className="w-full h-3 lg:h-5 rounded-lg lg:rounded-xl bg-amber-600/80 border-2 border-amber-800/40" />
                  <motion.div
                    animate={{
                      x: state.farmer === 'left' ? '-32%' : '32%',
                    }}
                    transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                    className="mt-1 lg:mt-2 flex items-center justify-center"
                  >
                    <div className="px-2.5 py-1 lg:px-3.5 lg:py-2 rounded-xl lg:rounded-2xl bg-surface border-2 border-primary flex items-center gap-1.5 lg:gap-2">
                      <span className="text-xl lg:text-2xl leading-none" aria-hidden="true">
                        🧑‍🌾
                      </span>
                      {state.carrying && (
                        <span className="text-xl lg:text-2xl leading-none" aria-hidden="true">
                          {PASSENGER_META[state.carrying].emoji}
                        </span>
                      )}
                    </div>
                  </motion.div>
                </div>

                {/* Cross Bridge Button */}
                <button
                  type="button"
                  onClick={handleCrossBridge}
                  disabled={isCrossingAnim || conflict !== null || isVictory}
                  className="relative z-10 flex items-center justify-center gap-2 px-3.5 py-2 lg:px-5 lg:py-3 rounded-xl lg:rounded-2xl bg-primary text-white font-black text-xs lg:text-sm uppercase tracking-wider disabled:opacity-40 active:scale-95 transition-transform min-h-[44px] lg:min-h-[48px] shrink-0 lg:w-full lg:max-w-[210px] touch-manipulation"
                >
                  {state.farmer === 'right' && (
                    <>
                      <ArrowUp size={16} aria-hidden="true" className="lg:hidden" />
                      <ArrowLeft size={18} aria-hidden="true" className="hidden lg:inline" />
                    </>
                  )}
                  <span>
                    <FormattedMessage
                      id="bridgecrossing.action.cross"
                      defaultMessage="Cross Bridge"
                    />
                  </span>
                  {state.farmer === 'left' && (
                    <>
                      <ArrowDown size={16} aria-hidden="true" className="lg:hidden" />
                      <ArrowRight size={18} aria-hidden="true" className="hidden lg:inline" />
                    </>
                  )}
                </button>
              </div>

              {renderBank('right')}
            </div>

            {/* Conflict Overlay */}
            <AnimatePresence>
              {conflict && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.94 }}
                  className="absolute inset-0 z-20 flex items-center justify-center bg-background/75 backdrop-blur-sm rounded-3xl p-4"
                >
                  <div className="bg-surface border-4 border-caution-border rounded-3xl p-5 sm:p-6 lg:p-8 max-w-md w-full max-h-full overflow-y-auto text-center space-y-5">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-caution-bg text-caution flex items-center justify-center">
                      <AlertTriangle size={30} aria-hidden="true" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-2xl font-black text-text">
                        <FormattedMessage
                          id="bridgecrossing.conflict.title"
                          defaultMessage="Oh no!"
                        />
                      </h3>
                      <p className="text-base font-bold text-slate-500">
                        {conflict === 'fox_chicken' ? (
                          <FormattedMessage
                            id="bridgecrossing.conflict.fox_chicken"
                            defaultMessage="The Fox ate the Chicken while you were away!"
                          />
                        ) : (
                          <FormattedMessage
                            id="bridgecrossing.conflict.chicken_food"
                            defaultMessage="The Chicken ate the Food while you were away!"
                          />
                        )}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      {allowUndo && history.length > 0 && (
                        <button
                          onClick={handleUndo}
                          className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-surface-muted border-2 border-border text-text font-black text-sm uppercase tracking-wider active:scale-95 transition-transform"
                        >
                          <Undo2 size={16} aria-hidden="true" />
                          <FormattedMessage
                            id="bridgecrossing.action.undo"
                            defaultMessage="Undo"
                          />
                        </button>
                      )}
                      <button
                        onClick={handleReset}
                        className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-primary text-white font-black text-sm uppercase tracking-wider active:scale-95 transition-transform"
                      >
                        <RotateCcw size={16} aria-hidden="true" />
                        <FormattedMessage
                          id="bridgecrossing.conflict.try_again"
                          defaultMessage="Try Again"
                        />
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Victory Overlay */}
            <AnimatePresence>
              {isVictory && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.94 }}
                  className="absolute inset-0 z-20 flex items-center justify-center bg-background/75 backdrop-blur-sm rounded-3xl p-4"
                >
                  <div className="bg-surface border-4 border-success-border rounded-3xl p-5 sm:p-6 lg:p-8 max-w-md w-full max-h-full overflow-y-auto text-center space-y-5">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-success-bg text-success flex items-center justify-center">
                      <Trophy size={30} aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-2xl font-black text-text">
                        <FormattedMessage
                          id="bridgecrossing.win.title"
                          defaultMessage="Everyone is Safe!"
                        />
                      </h3>
                      <p className="text-sm font-bold text-slate-500">
                        <FormattedMessage
                          id="bridgecrossing.win.summary"
                          defaultMessage="Crossed in {moves} trips (Best: {best})"
                          values={{ moves: state.moves, best: OPTIMAL_CROSSINGS }}
                        />
                      </p>
                    </div>
                    <button
                      onClick={handleReset}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-primary text-white font-black text-sm uppercase tracking-wider active:scale-95 transition-transform"
                    >
                      <RotateCcw size={16} aria-hidden="true" />
                      <FormattedMessage
                        id="bridgecrossing.win.again"
                        defaultMessage="Play Again"
                      />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </ToolPanel>
    </div>
  );
};

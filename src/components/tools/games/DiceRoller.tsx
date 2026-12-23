import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Dices, History as HistoryIcon, Trash2, X } from 'lucide-react';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { audioEngine, downloadCSV } from '@utils';
import { useLocalStorage, useIsMobile } from '@hooks';
import { ToolPanel, HistoryPanel, HelpSteps } from '@shared';
import { DieSVG, DiceSvgDefs } from './DiceRoller/DiceComponents';
import { DICE_TYPES } from './DiceRoller/diceData';

export const DiceRoller = () => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [activeDice, setActiveDice] = useLocalStorage<ActiveDie[]>(
    'dice_roller_active_pool',
    DEFAULT_DICE
  );
  const [isRolling, setIsRolling] = useState(false);
  const [rawHistory, setRawHistory] = useLocalStorage<Array<RollHistoryItem | number>>(
    'dice_roller_history_pool',
    []
  );
  const rollTimeoutRef = useRef<number | null>(null);

  const history = useMemo(() => rawHistory.map(normalizeHistoryItem), [rawHistory]);

  const clearRollTimer = useCallback(() => {
    if (rollTimeoutRef.current !== null) {
      window.clearTimeout(rollTimeoutRef.current);
      rollTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => clearRollTimer, [clearRollTimer]);

  const reset = useCallback(() => {
    clearRollTimer();
    setIsRolling(false);
    setActiveDice(DEFAULT_DICE);
    setRawHistory([]);
    audioEngine.playTick(settings.soundTheme);
  }, [clearRollTimer, settings.soundTheme, setActiveDice, setRawHistory]);

  useToolHeader({
    help: HELP_CONTENT,
    onReset: reset,
  });

  const addDie = (sides: number) => {
    if (isRolling || activeDice.length >= 24) return;
    const newDie: ActiveDie = {
      id: Date.now() + Math.random(),
      sides,
      value: 0,
    };
    setActiveDice((prev) => [...prev, newDie]);
    audioEngine.playTick(settings.soundTheme);
  };

  const removeDie = (id: number) => {
    if (isRolling) return;
    setActiveDice((prev) => prev.filter((d) => d.id !== id));
    audioEngine.playTick(settings.soundTheme);
  };

  const clearDice = () => {
    if (isRolling) return;
    setActiveDice([]);
    audioEngine.playTick(settings.soundTheme);
  };

  const rollDice = useCallback(() => {
    if (isRolling || activeDice.length === 0) return;

    clearRollTimer();
    setIsRolling(true);
    audioEngine.playTick(settings.soundTheme);

    rollTimeoutRef.current = window.setTimeout(() => {
      const rolledDice = activeDice.map((d) => ({
        ...d,
        value: Math.floor(Math.random() * d.sides) + 1,
      }));

      setActiveDice(rolledDice);

      const newTotal = rolledDice.reduce((sum, d) => sum + d.value, 0);
      const entry: RollHistoryItem = {
        total: newTotal,
        values: rolledDice.map((d) => d.value),
        time: new Date().toISOString(),
      };
      setRawHistory((prev) => [entry, ...prev].slice(0, 20));

      setIsRolling(false);
      rollTimeoutRef.current = null;
      audioEngine.playSuccess(settings.soundTheme);
    }, 600);
  }, [isRolling, activeDice, clearRollTimer, settings.soundTheme, setActiveDice, setRawHistory]);

  const handleDownloadHistory = useCallback(() => {
    downloadCSV(
      history.map((item) => ({
        total: item.total,
        values: item.values.join(' + '),
        time: item.time,
      })),
      'dice_rolls.csv'
    );
    audioEngine.playTick(settings.soundTheme);
  }, [history, settings.soundTheme]);

  const totalValue = useMemo(
    () => activeDice.reduce((sum, d) => sum + d.value, 0),
    [activeDice]
  );

  const formulaLabel = useMemo(() => formatDiceFormula(activeDice), [activeDice]);
  const dieSize = getDieSize(activeDice.length, isMobile);

  return (
    <div className="flex flex-col lg:flex-row gap-4 lg:gap-6 h-full w-full italic overflow-y-auto lg:overflow-hidden py-2 lg:py-0 custom-scrollbar">
      <DiceSvgDefs />

      <ToolPanel scalable={false} wrapperClassName="min-h-[440px] lg:min-h-0">
        <div
          data-testid="diceroller-stage"
          className="flex flex-col w-full h-full flex-1 min-h-0 justify-between"
        >
          {/* Top Summary Bar */}
          <div className="shrink-0 flex items-center justify-between gap-2 px-3 pt-3 sm:px-6 sm:pt-5">
            <div className="flex items-center gap-2 min-w-0">
              <div
                data-testid="diceroller-formula"
                className="px-3 py-1.5 rounded-xl bg-surface-muted border-2 border-border text-xs sm:text-sm font-black text-text truncate"
              >
                {formulaLabel || '0 dice'}
              </div>
              {activeDice.length > 0 && (
                <button
                  type="button"
                  onClick={clearDice}
                  disabled={isRolling}
                  aria-label="Clear dice"
                  className="p-2 rounded-xl border-2 border-border bg-surface text-text/60 hover:text-rose-500 hover:border-rose-300 transition-colors active:scale-95 disabled:opacity-40 shrink-0 touch-manipulation"
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="bg-surface/90 border-2 border-border rounded-2xl px-3.5 py-1.5 sm:px-4 sm:py-2 flex items-center gap-2.5 shrink-0">
              <span className="text-[10px] font-black text-neutral-400 uppercase tracking-widest">
                Total
              </span>
              <motion.span
                key={totalValue}
                data-testid="diceroller-total"
                initial={{ scale: 0.85, opacity: 0.5 }}
                animate={{ scale: 1, opacity: 1 }}
                className="text-2xl sm:text-3xl font-black text-primary leading-none tabular-nums"
              >
                {totalValue}
              </motion.span>
            </div>
          </div>

          {/* Center Dice Tray */}
          <div
            onClick={rollDice}
            className="flex-1 min-h-0 overflow-y-auto mx-3 sm:mx-6 my-2 sm:my-3 rounded-3xl bg-surface-muted/45 border-2 border-border/70 flex items-center justify-center p-4 sm:p-6 cursor-pointer custom-scrollbar"
          >
            <div className="flex flex-wrap justify-center items-center gap-4 sm:gap-6 w-full max-w-4xl">
              <AnimatePresence>
                {activeDice.length === 0 ? (
                  <motion.div
                    key="empty"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="flex flex-col items-center gap-3 text-text/35 py-8"
                  >
                    <Dices className="w-16 h-16 sm:w-20 sm:h-20" strokeWidth={1.3} aria-hidden="true" />
                    <span className="text-xs sm:text-sm font-black uppercase tracking-widest text-center">
                      Tap a die below to add
                    </span>
                  </motion.div>
                ) : (
                  activeDice.map((die, index) => (
                    <motion.div
                      key={die.id}
                      layout
                      initial={{ scale: 0, y: 24 }}
                      animate={{ scale: 1, y: 0 }}
                      exit={{ scale: 0, y: -24 }}
                      transition={{ type: 'spring', stiffness: 360, damping: 22 }}
                      className="relative group/die flex flex-col items-center gap-1"
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeDie(die.id);
                        }}
                        disabled={isRolling}
                        aria-label={`Remove D${die.sides}`}
                        className="absolute -top-2 -right-2 z-20 w-6 h-6 rounded-full bg-rose-500 text-white flex items-center justify-center border-2 border-surface opacity-100 lg:opacity-0 lg:group-hover/die:opacity-100 focus:opacity-100 transition-opacity active:scale-90 disabled:opacity-0 touch-manipulation"
                      >
                        <X size={12} strokeWidth={3} aria-hidden="true" />
                      </button>

                      <DieSVG
                        sides={die.sides}
                        value={die.value}
                        isRolling={isRolling}
                        size={dieSize}
                        delay={index * 0.04}
                      />

                      <span className="px-2 py-0.5 rounded-full bg-surface/90 border border-border text-[9px] font-black text-text/60 uppercase tracking-wider leading-none">
                        D{die.sides}
                      </span>
                    </motion.div>
                  ))
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Bottom Roll CTA & Single-Row 6-Die Selector */}
          <div className="shrink-0 flex flex-col items-center gap-2.5 sm:gap-3 px-3 pb-3 sm:px-6 sm:pb-5">
            <button
              type="button"
              disabled={isRolling || activeDice.length === 0}
              onClick={rollDice}
              className="min-h-[48px] px-8 sm:px-10 py-3 rounded-2xl bg-primary text-white font-black text-sm sm:text-base uppercase tracking-widest flex items-center gap-2.5 active:scale-95 disabled:opacity-50 transition-all touch-manipulation"
            >
              <Dices size={18} className={isRolling ? 'animate-spin' : ''} aria-hidden="true" />
              <span>{isRolling ? 'Rolling...' : 'Roll Dice'}</span>
            </button>

            <div className="grid grid-cols-6 gap-1.5 sm:gap-2.5 w-full max-w-xl">
              {DICE_TYPES.map((type) => (
                <button
                  key={type.sides}
                  type="button"
                  onClick={() => addDie(type.sides)}
                  disabled={isRolling || activeDice.length >= 24}
                  aria-label={`Add ${type.label}`}
                  className="group flex flex-col items-center justify-center gap-1 py-2 px-1 sm:py-2.5 rounded-2xl bg-surface border-2 border-border hover:border-primary/40 active:scale-95 disabled:opacity-40 transition-all touch-manipulation"
                >
                  <DieSVG
                    sides={type.sides}
                    value={type.sides}
                    isRolling={false}
                    size={isMobile ? 34 : 46}
                    showValue={false}
                    className="group-hover:scale-110 transition-transform"
                  />
                  <span className="text-[10px] sm:text-xs font-black text-text/75 uppercase tracking-wider leading-none">
                    {type.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </ToolPanel>

      {/* Side Panel */}
      <div className="w-full lg:w-[360px] shrink-0 flex flex-col gap-4 pb-6 lg:pb-0">
        <HistoryPanel
          title="Roll History"
          className="min-h-[220px] lg:min-h-0"
          items={history}
          onClear={() => setRawHistory([])}
          onDownload={handleDownloadHistory}
          emptyMessage="No rolls yet"
          icon={HistoryIcon}
          itemsPerPage={isMobile ? 4 : 12}
          reservePaginationSpace
          listClassName="grid grid-cols-3 sm:grid-cols-4 gap-2.5"
          renderItem={(item, i) => (
            <motion.div
              key={`${item.time}-${i}`}
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="min-h-[60px] px-2 py-2 rounded-2xl bg-surface border-2 border-border flex flex-col items-center justify-center gap-0.5 hover:border-primary/40 transition-colors"
            >
              <span className="text-xl font-black text-primary leading-none tabular-nums">
                {item.total}
              </span>
              {item.values.length > 0 && (
                <span className="text-[9px] font-bold text-text/50 truncate max-w-full tabular-nums leading-tight">
                  {item.values.join(' + ')}
                </span>
              )}
            </motion.div>
          )}
        />
      </div>
    </div>
  );
};

// Helpers
const normalizeHistoryItem = (entry: RollHistoryItem | number): RollHistoryItem => {
  if (typeof entry === 'number') {
    return { total: entry, values: [], time: '' };
  }
  return entry;
};

const formatDiceFormula = (dice: ActiveDie[]): string => {
  if (dice.length === 0) return '';
  const counts = new Map<number, number>();
  dice.forEach((d) => counts.set(d.sides, (counts.get(d.sides) ?? 0) + 1));
  return Array.from(counts.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([sides, count]) => `${count}×D${sides}`)
    .join(' + ');
};

const getDieSize = (count: number, isMobile: boolean): number => {
  if (count <= 2) return isMobile ? 96 : 132;
  if (count <= 6) return isMobile ? 80 : 108;
  if (count <= 12) return isMobile ? 68 : 88;
  return isMobile ? 56 : 72;
};

// Static content
const DEFAULT_DICE: ActiveDie[] = [{ id: 1, sides: 6, value: 6 }];
const HELP_CONTENT = <HelpSteps prefix="diceroller" stepCount={4} />;

// Types
interface ActiveDie {
  id: number;
  sides: number;
  value: number;
}

interface RollHistoryItem {
  total: number;
  values: number[];
  time: string;
}

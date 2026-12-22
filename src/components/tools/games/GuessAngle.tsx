import React, { useCallback, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Trophy } from 'lucide-react';
import confetti from 'canvas-confetti';
import { FormattedMessage, useIntl } from 'react-intl';
import { ToolPanel, SettingsPanel, SettingsToggle, HelpSteps } from '@shared';
import { useIsMobile, useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import { AngleDisplay } from './GuessAngle/AngleDisplay';
import { GuessEntryList } from './guessShared/GuessEntryList';
import {
  generateRandomAngle,
  GuessAngleMax,
  GuessEntry,
  GuessSortMode,
} from './guessShared/guessUtils';

export const GuessAngle: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [maxDegrees, setMaxDegrees] = useLocalStorage<GuessAngleMax>(
    'guessangle_max_degrees',
    180
  );
  const [randomRotation, setRandomRotation] = useLocalStorage<boolean>(
    'guessangle_rotate',
    true
  );

  const [targetAngle, setTargetAngle] = useState<number>(() =>
    generateRandomAngle(maxDegrees)
  );
  const [rotationOffset, setRotationOffset] = useState<number>(() =>
    pickRotation(randomRotation)
  );
  const [guesses, setGuesses] = useState<GuessEntry[]>([]);
  const [sortMode, setSortMode] = useState<GuessSortMode>('order');
  const [isRevealed, setIsRevealed] = useState(false);

  const nextOrderRef = useRef(1);

  const startNewAngle = useCallback(
    (nextMax: GuessAngleMax, rotate: boolean) => {
      setTargetAngle(generateRandomAngle(nextMax));
      setRotationOffset(pickRotation(rotate));
      setGuesses([]);
      setIsRevealed(false);
      nextOrderRef.current = 1;
    },
    []
  );

  const handleReset = useCallback(() => {
    startNewAngle(maxDegrees, randomRotation);
    audioEngine.playTick(settings.soundTheme);
  }, [maxDegrees, randomRotation, settings.soundTheme, startNewAngle]);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: null,
  });

  const handleAddGuess = (value: number) => {
    const order = nextOrderRef.current;
    nextOrderRef.current += 1;
    setGuesses((prev) => [
      ...prev,
      { id: `angle-guess-${order}-${Date.now()}`, order, value },
    ]);
    audioEngine.playTick(settings.soundTheme);
  };

  const handleRemoveGuess = (id: string) => {
    setGuesses((prev) => prev.filter((g) => g.id !== id));
    audioEngine.playTick(settings.soundTheme);
  };

  const handleShowAnswer = () => {
    setIsRevealed(true);
    audioEngine.playSuccess(settings.soundTheme);
    confetti({ particleCount: 70, spread: 75, origin: { y: 0.6 } });
  };

  const handleMaxDegreesChange = (nextMax: GuessAngleMax) => {
    setMaxDegrees(nextMax);
    startNewAngle(nextMax, randomRotation);
    audioEngine.playTick(settings.soundTheme);
  };

  const handleToggleRotation = () => {
    const nextRotate = !randomRotation;
    setRandomRotation(nextRotate);
    setRotationOffset(pickRotation(nextRotate));
    audioEngine.playTick(settings.soundTheme);
  };

  const inputPlaceholder = intl.formatMessage(
    {
      id: 'guessangle.input_placeholder',
      defaultMessage: 'Degrees (1 – {max})',
    },
    { max: maxDegrees }
  );

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel isOpen={isConfigOpen} onClose={() => setIsConfigOpen(false)}>
        <div className="space-y-3">
          <label className="text-[10px] font-black text-text/50 uppercase tracking-widest block">
            <FormattedMessage id="guessangle.settings.max_angle" defaultMessage="Max Angle" />
          </label>
          <div className="grid grid-cols-3 gap-2">
            {ANGLE_RANGE_OPTIONS.map((deg) => {
              const isActive = maxDegrees === deg;
              return (
                <button
                  key={deg}
                  type="button"
                  onClick={() => handleMaxDegreesChange(deg)}
                  aria-pressed={isActive}
                  className={`py-3 rounded-2xl border-2 font-black text-sm tabular-nums transition-all active:scale-95 ${
                    isActive
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text border-border hover:border-primary/30'
                  }`}
                >
                  {deg}°
                </button>
              );
            })}
          </div>
        </div>

        <SettingsToggle
          label={
            <FormattedMessage
              id="guessangle.settings.rotate"
              defaultMessage="Rotate Angle"
            />
          }
          isOn={randomRotation}
          onToggle={handleToggleRotation}
        />
      </SettingsPanel>

      <ToolPanel
        baseWidth={isMobile ? 640 : 1200}
        baseHeight={isMobile ? 1000 : 800}
        fluid={true}
      >
        <div className="w-full h-full flex flex-col lg:flex-row gap-4 md:gap-6 p-4 sm:p-5 md:p-6 min-h-0 overflow-hidden">
          {/* Angle Visual Stage */}
          <div className="flex flex-col items-center justify-center gap-3 shrink-0 lg:w-[340px] xl:w-[380px]">
            <AngleDisplay
              angle={targetAngle}
              rotationOffset={rotationOffset}
              isRevealed={isRevealed}
            />

            {isRevealed && (
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="px-5 py-2.5 rounded-2xl bg-success-bg border-4 border-success text-success flex items-center gap-2.5"
              >
                <Trophy size={22} aria-hidden="true" />
                <span className="text-sm md:text-base font-black uppercase tracking-wider">
                  <FormattedMessage
                    id="guessangle.answer_label"
                    defaultMessage="Actual Angle:"
                  />
                </span>
                <span
                  data-testid="guessangle-actual-answer"
                  className="text-2xl md:text-4xl font-black tabular-nums"
                >
                  {targetAngle}°
                </span>
              </motion.div>
            )}
          </div>

          {/* Guess List */}
          <div className="flex-1 min-w-0 min-h-0 flex flex-col">
            <GuessEntryList
              guesses={guesses}
              sortMode={sortMode}
              onSortModeChange={setSortMode}
              valueSortLabelId="guessgame.sort.angle"
              valueSortDefault="Angle Order"
              unit="°"
              decimals={0}
              minValue={1}
              maxValue={360}
              step={1}
              placeholder={inputPlaceholder}
              isRevealed={isRevealed}
              targetValue={targetAngle}
              onAddGuess={handleAddGuess}
              onRemoveGuess={handleRemoveGuess}
              onShowAnswer={handleShowAnswer}
              onNewRound={handleReset}
              newRoundLabelId="guessangle.action.new_angle"
              newRoundDefault="New Angle"
            />
          </div>
        </div>
      </ToolPanel>
    </div>
  );
};

// Helpers
const pickRotation = (rotate: boolean): number =>
  rotate ? Math.floor(Math.random() * 360) : 0;

// Static content
const ANGLE_RANGE_OPTIONS: readonly GuessAngleMax[] = [90, 180, 360];

const HELP_CONTENT = (
  <HelpSteps
    titleId="guessangle.help.title"
    titleDefault="How to Play"
    steps={[
      {
        id: 'guessangle.help.step1',
        defaultMessage: 'Look at the angle between the two lines.',
      },
      {
        id: 'guessangle.help.step2',
        defaultMessage: 'Type one or more guesses in degrees and add them to the list.',
      },
      {
        id: 'guessangle.help.step3',
        defaultMessage: 'Click <b>Show Answer</b> to see the exact angle and closest guess.',
      },
      {
        id: 'guessangle.help.step4',
        defaultMessage: 'Open <b>Settings</b> to change max degrees (90°, 180°, or 360°).',
      },
    ]}
  />
);

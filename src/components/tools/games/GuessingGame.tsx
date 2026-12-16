import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RotateCcw, Timer, ChevronRight, Target } from 'lucide-react';
import { useIntl, FormattedMessage } from 'react-intl';
import { audioEngine, shuffle } from '@utils';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { useIsMobile, useQuizSession } from '@hooks';
import { ToolPanel, HelpSteps, QuizResultCard } from '@shared';

export const GuessingGame = () => {
  const { settings } = useSettings();
  const intl = useIntl();
  const isMobile = useIsMobile();

  const [activeTopic, setActiveTopic] = useState<TopicKey | null>(null);
  const [timeLeft, setTimeLeft] = useState(TIME_PER_QUESTION);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);

  const handleSound = useCallback(
    (isCorrect?: boolean) => {
      if (isCorrect === false) {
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
    score,
    startSession,
    resetSession,
    recordAnswer,
    nextQuestion,
  } = useQuizSession<GuessingQuestion, string>({
    totalQuestions: QUESTIONS_PER_GAME,
    confettiThreshold: Math.ceil(QUESTIONS_PER_GAME * 0.7),
    onSound: handleSound,
  });

  const handleQuit = useCallback(() => {
    setIsEvaluating(false);
    setSelectedAnswer(null);
    setTimeLeft(TIME_PER_QUESTION);
    resetSession();
  }, [resetSession]);

  useToolHeader({
    help: HELP_CONTENT,
    onReset: gameState !== 'menu' ? handleQuit : null,
  });

  const topics = useMemo<Record<TopicKey, TopicConfig>>(
    () => ({
      animals: {
        id: 'animals',
        name: intl.formatMessage({ id: 'guessingGame.topic.animals', defaultMessage: 'Animals' }),
        icon: '🦁',
        color: 'emerald',
        items: TOPIC_ITEMS.animals,
      },
      fruits: {
        id: 'fruits',
        name: intl.formatMessage({ id: 'guessingGame.topic.fruits', defaultMessage: 'Fruits' }),
        icon: '🍎',
        color: 'rose',
        items: TOPIC_ITEMS.fruits,
      },
      space: {
        id: 'space',
        name: intl.formatMessage({ id: 'guessingGame.topic.space', defaultMessage: 'Space' }),
        icon: '🚀',
        color: 'indigo',
        items: TOPIC_ITEMS.space,
      },
      vehicles: {
        id: 'vehicles',
        name: intl.formatMessage({ id: 'guessingGame.topic.vehicles', defaultMessage: 'Vehicles' }),
        icon: '🚗',
        color: 'blue',
        items: TOPIC_ITEMS.vehicles,
      },
    }),
    [intl]
  );

  const initGame = useCallback(
    (key: TopicKey) => {
      const topic = topics[key];
      const selectedItems = shuffle(topic.items).slice(0, QUESTIONS_PER_GAME);

      const generatedQuestions: GuessingQuestion[] = selectedItems.map((item) => {
        const otherItems = topic.items.filter((i) => i.name !== item.name);
        const wrongItems = shuffle(otherItems).slice(0, 3);
        return {
          correctItem: item,
          options: shuffle([item, ...wrongItems]),
        };
      });

      setActiveTopic(key);
      setTimeLeft(TIME_PER_QUESTION);
      setIsEvaluating(false);
      setSelectedAnswer(null);
      startSession(generatedQuestions);
    },
    [topics, startSession]
  );

  useEffect(() => {
    if (gameState !== 'playing' || isEvaluating) return;

    if (timeLeft <= 0) {
      setIsEvaluating(true);
      audioEngine.playError(settings.soundTheme);
      return;
    }

    const timeoutId = setTimeout(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => clearTimeout(timeoutId);
  }, [gameState, isEvaluating, timeLeft, settings.soundTheme]);

  useEffect(() => {
    if (!isEvaluating || gameState !== 'playing') return;

    const timeoutId = setTimeout(() => {
      setIsEvaluating(false);
      setSelectedAnswer(null);
      setTimeLeft(TIME_PER_QUESTION);
      nextQuestion();
    }, 1500);

    return () => clearTimeout(timeoutId);
  }, [isEvaluating, gameState, nextQuestion]);

  const handleAnswerSelect = (optionName: string) => {
    if (isEvaluating || !currentQuestion) return;

    setSelectedAnswer(optionName);
    setIsEvaluating(true);

    const isCorrect = optionName === currentQuestion.correctItem.name;
    recordAnswer(isCorrect, currentQuestion.correctItem.name, {
      ...currentQuestion,
      userVal: optionName,
      isCorrect,
    });
  };

  const resultTitle =
    score === QUESTIONS_PER_GAME
      ? intl.formatMessage({ id: 'guessingGame.perfect', defaultMessage: 'Perfect Score!' })
      : score >= QUESTIONS_PER_GAME * 0.7
      ? intl.formatMessage({ id: 'guessingGame.great', defaultMessage: 'Great Job!' })
      : intl.formatMessage({ id: 'guessingGame.wellDone', defaultMessage: 'Well Done!' });

  const resultSubtitle = intl.formatMessage(
    { id: 'guessingGame.finalScore', defaultMessage: 'Your Score: {score} / {total}' },
    { score, total: QUESTIONS_PER_GAME }
  );

  return (
    <ToolPanel baseWidth={isMobile ? 600 : 1000} baseHeight={isMobile ? 800 : 650} fluid={!isMobile}>
      <AnimatePresence mode="wait">
        {gameState === 'menu' ? (
          <motion.div
            key="setup"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className={`flex-1 flex flex-col gap-6 items-center justify-center py-6 w-full ${isMobile ? 'px-4' : ''}`}
          >
            <div className="text-center space-y-2">
              <h2 className="text-5xl lg:text-6xl font-black text-text tracking-tighter uppercase leading-none italic">
                <FormattedMessage id="guessingGame.title" defaultMessage="Guessing Game" />
              </h2>
              <p className="text-[10px] font-black text-neutral-400 uppercase tracking-[0.4em] italic">
                <FormattedMessage id="guessingGame.subtitle" defaultMessage="Guess the emoji!" />
              </p>
            </div>

            <div className={`grid gap-6 w-full max-w-5xl ${isMobile ? 'grid-cols-1' : 'md:grid-cols-2'}`}>
              {(Object.entries(topics) as Array<[TopicKey, TopicConfig]>).map(([key, topic]) => (
                <button
                  key={key}
                  onClick={() => initGame(key)}
                  className={`group relative p-6 bg-surface border-4 border-border rounded-[2.5rem] transition-all flex items-center justify-between hover:border-primary/20 active:scale-95 overflow-hidden ${
                    isMobile ? 'h-32' : 'h-40'
                  }`}
                >
                  <div className="flex items-center gap-6 lg:gap-8 relative z-10">
                    <div
                      className={`w-16 h-16 lg:w-20 lg:h-20 rounded-[1.5rem] flex items-center justify-center text-3xl lg:text-4xl not-italic group-hover:scale-110 transition-transform ${getColorClasses(
                        topic.color
                      )}`}
                    >
                      {topic.icon}
                    </div>
                    <div className="text-left">
                      <div className="font-black text-2xl lg:text-3xl text-text uppercase tracking-tighter leading-none italic">
                        {topic.name}
                      </div>
                      <div className="text-neutral-400 font-black uppercase text-[10px] tracking-[0.4em] mt-2 italic">
                        <FormattedMessage
                          id="guessingGame.itemsCount"
                          defaultMessage="{count} Items"
                          values={{ count: topic.items.length }}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="bg-background p-4 rounded-2xl text-slate-300 group-hover:bg-primary/5 group-hover:text-primary transition-all relative z-10">
                    <ChevronRight size={24} />
                  </div>
                </button>
              ))}
            </div>
          </motion.div>
        ) : gameState === 'playing' && currentQuestion ? (
          <motion.div
            key="playing"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className={`flex-1 flex flex-col items-center justify-center gap-4 w-full max-w-4xl mx-auto ${
              isMobile ? 'px-0' : 'py-2'
            }`}
          >
            <div
              className={`flex justify-between items-center w-full bg-surface border-4 border-border ${
                isMobile ? 'rounded-none px-6 py-4' : 'rounded-[2.5rem] px-10 py-4'
              }`}
            >
              <div className="flex items-center gap-4">
                <span className="text-2xl lg:text-3xl font-black text-text tabular-nums leading-none italic">
                  {currentIndex + 1} / {QUESTIONS_PER_GAME}
                </span>
              </div>

              <div className="flex items-center gap-4 bg-background px-6 lg:px-10 py-3 lg:py-4 rounded-[1.5rem] border-4 border-white">
                <Timer className={`w-6 h-6 ${timeLeft <= 3 ? 'text-caution animate-pulse' : 'text-primary'}`} />
                <span
                  className={`text-2xl lg:text-3xl font-black tabular-nums leading-none ${
                    timeLeft <= 3 ? 'text-caution' : 'text-text'
                  }`}
                >
                  {timeLeft}s
                </span>
              </div>

              <div className="flex items-center gap-4">
                <Target size={24} className="text-emerald-400" />
                <span className="text-2xl lg:text-3xl font-black text-success tabular-nums leading-none italic">
                  {score}
                </span>
              </div>
            </div>

            <div
              className={`w-full bg-background border-4 border-white flex flex-col items-center gap-6 relative overflow-hidden ${
                isMobile ? 'rounded-none p-6' : 'rounded-[2.5rem] p-6 lg:p-8'
              }`}
            >
              <motion.div
                key={currentIndex}
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="w-48 h-48 lg:w-56 lg:h-56 bg-surface rounded-[3rem] border-4 border-border flex items-center justify-center relative"
              >
                <span className="text-[5rem] lg:text-[6rem] relative z-10 not-italic">
                  {currentQuestion.correctItem.emoji}
                </span>
              </motion.div>

              <div className={`grid gap-4 w-full max-w-3xl relative z-10 ${isMobile ? 'grid-cols-1' : 'sm:grid-cols-2'}`}>
                {currentQuestion.options.map((option) => {
                  const isSelected = selectedAnswer === option.name;
                  const isCorrectAnswer = option.name === currentQuestion.correctItem.name;

                  let buttonStyle = 'bg-surface text-text border-border hover:border-primary/20';

                  if (isEvaluating) {
                    if (isCorrectAnswer) {
                      buttonStyle = 'bg-emerald-500 text-white border-emerald-400 scale-105';
                    } else if (isSelected) {
                      buttonStyle = 'bg-rose-500 text-white border-rose-400 scale-95 opacity-80';
                    } else {
                      buttonStyle = 'bg-surface-muted text-slate-300 border-transparent opacity-30 grayscale scale-90';
                    }
                  }

                  return (
                    <button
                      key={option.id}
                      onClick={() => handleAnswerSelect(option.name)}
                      disabled={isEvaluating}
                      className={`py-6 lg:py-8 px-8 rounded-[2rem] border-4 font-black text-3xl lg:text-4xl transition-all uppercase tracking-tighter italic ${buttonStyle} disabled:cursor-default`}
                    >
                      {intl.formatMessage({ id: `guessingGame.item.${option.id}`, defaultMessage: option.name })}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              onClick={handleQuit}
              className="flex items-center gap-2 px-6 py-2 bg-surface border-2 border-border text-neutral-400 rounded-xl font-black text-[10px] uppercase tracking-[0.2em] hover:border-caution-border hover:text-caution transition-all active:scale-95 italic"
            >
              <RotateCcw size={14} /> <FormattedMessage id="guessingGame.quit" defaultMessage="Quit Game" />
            </button>
          </motion.div>
        ) : (
          <QuizResultCard
            score={score}
            totalQuestions={QUESTIONS_PER_GAME}
            title={resultTitle}
            subtitle={resultSubtitle}
            onMenu={handleQuit}
            onReplay={() => (activeTopic ? initGame(activeTopic) : handleQuit())}
          />
        )}
      </AnimatePresence>
    </ToolPanel>
  );
};

// Helpers
const getColorClasses = (color: TopicColor) => {
  const classes: Record<TopicColor, string> = {
    emerald: 'bg-success-bg text-success border-success-border',
    rose: 'bg-caution-bg text-caution border-caution-border',
    indigo: 'bg-primary/5 text-primary border-primary/20',
    blue: 'bg-blue-50 text-blue-600 border-blue-100',
  };
  return classes[color];
};

// Static content
const QUESTIONS_PER_GAME = 10;
const TIME_PER_QUESTION = 10;

const HELP_CONTENT = (
  <HelpSteps
    titleId="guessingGame.help.title"
    titleDefault="How to Play the Guessing Game"
    steps={[
      {
        id: 'guessingGame.help.step1',
        defaultMessage: 'Select a Topic to start.',
      },
      {
        id: 'guessingGame.help.step2',
        defaultMessage: 'Look at the Emoji and pick the correct name.',
      },
      {
        id: 'guessingGame.help.step3',
        defaultMessage: 'Be quick! You only have 10 seconds per question.',
        badgeClassName: 'bg-caution-bg text-caution',
      },
    ]}
  />
);

const TOPIC_ITEMS: Record<TopicKey, EmojiItem[]> = {
  animals: [
    { id: 'dog', emoji: '🐶', name: 'Dog' },
    { id: 'cat', emoji: '🐱', name: 'Cat' },
    { id: 'mouse', emoji: '🐭', name: 'Mouse' },
    { id: 'hamster', emoji: '🐹', name: 'Hamster' },
    { id: 'rabbit', emoji: '🐰', name: 'Rabbit' },
    { id: 'fox', emoji: '🦊', name: 'Fox' },
    { id: 'bear', emoji: '🐻', name: 'Bear' },
    { id: 'panda', emoji: '🐼', name: 'Panda' },
    { id: 'koala', emoji: '🐨', name: 'Koala' },
    { id: 'tiger', emoji: '🐯', name: 'Tiger' },
    { id: 'lion', emoji: '🦁', name: 'Lion' },
    { id: 'cow', emoji: '🐮', name: 'Cow' },
    { id: 'pig', emoji: '🐷', name: 'Pig' },
    { id: 'frog', emoji: '🐸', name: 'Frog' },
    { id: 'monkey', emoji: '🐵', name: 'Monkey' },
    { id: 'chicken', emoji: '🐔', name: 'Chicken' },
    { id: 'penguin', emoji: '🐧', name: 'Penguin' },
    { id: 'bird', emoji: '🐦', name: 'Bird' },
  ],
  fruits: [
    { id: 'apple', emoji: '🍎', name: 'Apple' },
    { id: 'banana', emoji: '🍌', name: 'Banana' },
    { id: 'watermelon', emoji: '🍉', name: 'Watermelon' },
    { id: 'grapes', emoji: '🍇', name: 'Grapes' },
    { id: 'strawberry', emoji: '🍓', name: 'Strawberry' },
    { id: 'cherries', emoji: '🍒', name: 'Cherries' },
    { id: 'pineapple', emoji: '🍍', name: 'Pineapple' },
    { id: 'kiwi', emoji: '🥝', name: 'Kiwi' },
    { id: 'mango', emoji: '🥭', name: 'Mango' },
    { id: 'peach', emoji: '🍑', name: 'Peach' },
    { id: 'orange', emoji: '🍊', name: 'Orange' },
    { id: 'lemon', emoji: '🍋', name: 'Lemon' },
    { id: 'melon', emoji: '🍈', name: 'Melon' },
    { id: 'green_apple', emoji: '🍏', name: 'Green Apple' },
    { id: 'pear', emoji: '🍐', name: 'Pear' },
  ],
  space: [
    { id: 'rocket', emoji: '🚀', name: 'Rocket' },
    { id: 'ufo', emoji: '🛸', name: 'UFO' },
    { id: 'satellite', emoji: '🛰', name: 'Satellite' },
    { id: 'planet', emoji: '🪐', name: 'Planet' },
    { id: 'star', emoji: '🌟', name: 'Star' },
    { id: 'comet', emoji: '☄️', name: 'Comet' },
    { id: 'moon', emoji: '🌙', name: 'Moon' },
    { id: 'sun', emoji: '🌞', name: 'Sun' },
    { id: 'earth', emoji: '🌍', name: 'Earth' },
    { id: 'astronaut', emoji: '👨‍🚀', name: 'Astronaut' },
    { id: 'telescope', emoji: '🔭', name: 'Telescope' },
    { id: 'milky_way', emoji: '🌌', name: 'Milky Way' },
  ],
  vehicles: [
    { id: 'car', emoji: '🚗', name: 'Car' },
    { id: 'taxi', emoji: '🚕', name: 'Taxi' },
    { id: 'suv', emoji: '🚙', name: 'SUV' },
    { id: 'bus', emoji: '🚌', name: 'Bus' },
    { id: 'race_car', emoji: '🏎️', name: 'Race Car' },
    { id: 'police_car', emoji: '🚓', name: 'Police Car' },
    { id: 'ambulance', emoji: '🚑', name: 'Ambulance' },
    { id: 'fire_engine', emoji: '🚒', name: 'Fire Engine' },
    { id: 'tractor', emoji: '🚜', name: 'Tractor' },
    { id: 'scooter', emoji: '🛴', name: 'Scooter' },
    { id: 'bicycle', emoji: '🚲', name: 'Bicycle' },
    { id: 'airplane', emoji: '✈️', name: 'Airplane' },
    { id: 'helicopter', emoji: '🚁', name: 'Helicopter' },
    { id: 'ship', emoji: '🚢', name: 'Ship' },
    { id: 'train', emoji: '🚂', name: 'Train' },
  ],
};

// Types
type TopicKey = 'animals' | 'fruits' | 'space' | 'vehicles';
type TopicColor = 'emerald' | 'rose' | 'indigo' | 'blue';

interface EmojiItem {
  id: string;
  emoji: string;
  name: string;
}

interface TopicConfig {
  id: TopicKey;
  name: string;
  icon: string;
  color: TopicColor;
  items: EmojiItem[];
}

interface GuessingQuestion {
  correctItem: EmojiItem;
  options: EmojiItem[];
}

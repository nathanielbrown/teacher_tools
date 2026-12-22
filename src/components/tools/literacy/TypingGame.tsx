import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  RotateCcw,
  Trophy,
  Play,
  Square,
  Fish,
  Keyboard,
  Settings2,
  SortAsc,
  Shuffle,
  BookOpen,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { FormattedMessage, useIntl } from 'react-intl';
import { audioEngine, shuffle } from '@utils';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { HelpSteps, SettingsPanel } from '@shared';
import { useLocalStorage, useWordLists, useIsMobile, useAnimationFrame } from '@hooks';
import {
  TypingSpeedLevel,
  FishObject,
  ROD_TIP_X,
  ROD_TIP_Y,
  IDLE_HOOK_X,
  IDLE_HOOK_Y,
  SPEED_PRESETS,
  GOAL_OPTIONS,
  DEFAULT_TYPING_LISTS,
  sanitizeWords,
  spawnFish,
  stepFishes,
  findTargetFish,
  calculateWpm,
  calculateAccuracy,
} from './TypingGame/gameLogic';

const FISH_THEMES = [
  { bg: 'bg-emerald-500', finColor: '#047857', border: 'border-emerald-700' },
  { bg: 'bg-purple-500', finColor: '#6d28d9', border: 'border-purple-700' },
  { bg: 'bg-pink-500', finColor: '#be185d', border: 'border-pink-700' },
  { bg: 'bg-orange-500', finColor: '#c2410c', border: 'border-orange-700' },
  { bg: 'bg-cyan-500', finColor: '#0369a1', border: 'border-cyan-700' },
];
const TARGET_THEME = { bg: 'bg-amber-400', finColor: '#b45309', border: 'border-amber-600' };
const ESCAPE_THEME = { bg: 'bg-rose-500', finColor: '#be123c', border: 'border-rose-700' };

const HELP_CONTENT = (
  <HelpSteps
    titleId="typinggame.help.title"
    titleDefault="How to Play"
    steps={[
      { id: 'typinggame.help.step1', defaultMessage: 'Pick a <b>Word List</b> and speed in Settings.' },
      { id: 'typinggame.help.step2', defaultMessage: 'Type the first letter of a fish to hook it!' },
      {
        id: 'typinggame.help.step3',
        defaultMessage: 'Type the rest of the word to catch the fish. A wrong letter lets it swim away!',
      },
    ]}
  />
);

export const TypingGame: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const {
    lists,
    selectedListId,
    setSelectedListId,
    handleWordsChange,
    handleManageLists,
  } = useWordLists({
    defaultLists: DEFAULT_TYPING_LISTS,
    selectedListStorageKey: 'typing_game_selected_list_id',
  });

  const [speedLevel, setSpeedLevel] = useLocalStorage<TypingSpeedLevel>('typing_game_speed', 'normal');
  const [goal, setGoal] = useLocalStorage<number>('typing_game_goal', 15);

  const [status, setStatus] = useState<'setup' | 'playing' | 'gameover' | 'win'>('setup');
  const [fishes, setFishes] = useState<FishObject[]>([]);
  const [score, setScore] = useState(0);
  const [userInput, setUserInput] = useState('');
  const [targetFishId, setTargetFishId] = useState<string | null>(null);
  const [correctKeys, setCorrectKeys] = useState(0);
  const [totalKeys, setTotalKeys] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  const currentList = useMemo(
    () => lists.find((l) => l.id === selectedListId) || lists[0],
    [lists, selectedListId]
  );
  const activeWords = useMemo(() => sanitizeWords(currentList?.words || []), [currentList]);
  const [localWordsText, setLocalWordsText] = useState(() => (currentList?.words || []).join('\n'));

  useEffect(() => {
    const words = currentList?.words || [];
    setLocalWordsText((prev) => {
      const parsed = prev
        .split('\n')
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      return JSON.stringify(parsed) === JSON.stringify(words) ? prev : words.join('\n');
    });
  }, [selectedListId, currentList?.words]);

  const mobileInputRef = useRef<HTMLInputElement>(null);
  const fishesRef = useRef<FishObject[]>([]);
  const targetFishIdRef = useRef<string | null>(null);
  const userInputRef = useRef<string>('');
  const scoreRef = useRef<number>(0);
  const correctKeysRef = useRef<number>(0);
  const totalKeysRef = useRef<number>(0);
  const streakRef = useRef<number>(0);
  const bestStreakRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);
  const lastSpawnAtRef = useRef<number>(0);
  const fishIdCounterRef = useRef<number>(0);
  const statusRef = useRef(status);
  const activeWordsRef = useRef(activeWords);
  const speedLevelRef = useRef(speedLevel);
  const goalRef = useRef(goal);
  const soundThemeRef = useRef(settings.soundTheme);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);
  useEffect(() => {
    activeWordsRef.current = activeWords;
  }, [activeWords]);
  useEffect(() => {
    speedLevelRef.current = speedLevel;
  }, [speedLevel]);
  useEffect(() => {
    goalRef.current = goal;
  }, [goal]);
  useEffect(() => {
    soundThemeRef.current = settings.soundTheme;
  }, [settings.soundTheme]);

  const setIsConfigOpenRef = useRef<(open: boolean) => void>(() => {});

  const resetToSetup = useCallback(() => {
    fishesRef.current = [];
    targetFishIdRef.current = null;
    userInputRef.current = '';
    setFishes([]);
    setTargetFishId(null);
    setUserInput('');
    setScore(0);
    setCorrectKeys(0);
    setTotalKeys(0);
    setBestStreak(0);
    setElapsedMs(0);
    setStatus('setup');
    setIsConfigOpenRef.current(!isMobile);
    audioEngine.playTick(soundThemeRef.current);
  }, [isMobile]);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: resetToSetup,
    hasConfig: true,
    actions: null,
  });

  useEffect(() => {
    setIsConfigOpenRef.current = setIsConfigOpen;
  }, [setIsConfigOpen]);

  useEffect(() => {
    setIsConfigOpen(!isMobile);
  }, [isMobile, setIsConfigOpen]);

  const startGame = useCallback(() => {
    const words = activeWordsRef.current;
    if (words.length === 0) return;

    const firstFish = spawnFish(
      words,
      [],
      speedLevelRef.current,
      0,
      `fish-${fishIdCounterRef.current++}`,
      24
    );
    const starterFishes: FishObject[] = firstFish ? [firstFish] : [];
    const secondFish = spawnFish(
      words,
      starterFishes,
      speedLevelRef.current,
      0,
      `fish-${fishIdCounterRef.current++}`,
      76
    );
    if (secondFish) starterFishes.push(secondFish);

    fishesRef.current = starterFishes;
    targetFishIdRef.current = null;
    userInputRef.current = '';
    scoreRef.current = 0;
    correctKeysRef.current = 0;
    totalKeysRef.current = 0;
    streakRef.current = 0;
    bestStreakRef.current = 0;
    const now = performance.now();
    startTimeRef.current = now;
    lastSpawnAtRef.current = now;

    setFishes(starterFishes);
    setTargetFishId(null);
    setUserInput('');
    setScore(0);
    setCorrectKeys(0);
    setTotalKeys(0);
    setBestStreak(0);
    setElapsedMs(0);
    setStatus('playing');
    setIsConfigOpen(false);
    audioEngine.playTick(soundThemeRef.current);

    if (isMobile) {
      setTimeout(() => mobileInputRef.current?.focus(), 60);
    }
  }, [isMobile, setIsConfigOpen]);

  const stopPlaying = useCallback(() => {
    if (scoreRef.current > 0 || totalKeysRef.current > 0) {
      setElapsedMs(Math.max(1000, performance.now() - startTimeRef.current));
      setStatus('gameover');
    } else {
      resetToSetup();
    }
    audioEngine.playTick(soundThemeRef.current);
  }, [resetToSetup]);

  const tick = useCallback((deltaMs: number) => {
    if (statusRef.current !== 'playing') return;

    const now = performance.now();
    const elapsed = now - startTimeRef.current;
    setElapsedMs(elapsed);

    const { fishes: movedFishes, droppedTarget } = stepFishes(
      fishesRef.current,
      deltaMs,
      targetFishIdRef.current
    );
    let nextFishes = movedFishes;

    if (droppedTarget) {
      targetFishIdRef.current = null;
      userInputRef.current = '';
      setTargetFishId(null);
      setUserInput('');
    }

    const spawnInterval = SPEED_PRESETS[speedLevelRef.current].spawnMs;
    const activeCount = nextFishes.filter((f) => !f.isCaught && !f.isEscaping).length;
    if ((now - lastSpawnAtRef.current >= spawnInterval && activeCount < 6) || activeCount < 2) {
      const spawned = spawnFish(
        activeWordsRef.current,
        nextFishes,
        speedLevelRef.current,
        scoreRef.current,
        `fish-${fishIdCounterRef.current++}`
      );
      if (spawned) {
        nextFishes = [...nextFishes, spawned];
        lastSpawnAtRef.current = now;
      }
    }

    fishesRef.current = nextFishes;
    setFishes(nextFishes);
  }, []);

  useAnimationFrame(tick, status === 'playing');

  const processTypedChar = useCallback((rawChar: string) => {
    if (statusRef.current !== 'playing') return;
    const char = rawChar.toUpperCase();
    if (char.length !== 1 || /\s/.test(char)) return;

    const nextTotal = totalKeysRef.current + 1;
    totalKeysRef.current = nextTotal;
    setTotalKeys(nextTotal);

    const currentTargetId = targetFishIdRef.current;
    if (!currentTargetId) {
      const match = findTargetFish(fishesRef.current, char);
      if (!match) {
        streakRef.current = 0;
        audioEngine.playError(soundThemeRef.current);
        return;
      }

      const nextCorrect = correctKeysRef.current + 1;
      correctKeysRef.current = nextCorrect;
      setCorrectKeys(nextCorrect);

      if (match.word.length === 1) {
        const nextFishes = fishesRef.current.map((f) =>
          f.id === match.id ? { ...f, isCaught: true } : f
        );
        fishesRef.current = nextFishes;
        setFishes(nextFishes);

        const nextScore = scoreRef.current + 1;
        const nextStreak = streakRef.current + 1;
        const nextBest = Math.max(bestStreakRef.current, nextStreak);
        scoreRef.current = nextScore;
        streakRef.current = nextStreak;
        bestStreakRef.current = nextBest;
        setScore(nextScore);
        setBestStreak(nextBest);
        audioEngine.playSuccess(soundThemeRef.current);

        if (nextScore >= goalRef.current) {
          setElapsedMs(Math.max(1000, performance.now() - startTimeRef.current));
          setStatus('win');
          confetti({ particleCount: 120, spread: 70, origin: { y: 0.6 } });
        }
      } else {
        targetFishIdRef.current = match.id;
        userInputRef.current = char;
        setTargetFishId(match.id);
        setUserInput(char);
        audioEngine.playTick(soundThemeRef.current);
      }
      return;
    }

    const targetFish = fishesRef.current.find((f) => f.id === currentTargetId);
    if (!targetFish || targetFish.isCaught || targetFish.isEscaping) {
      targetFishIdRef.current = null;
      userInputRef.current = '';
      setTargetFishId(null);
      setUserInput('');
      return;
    }

    const nextIdx = userInputRef.current.length;
    if (targetFish.word[nextIdx] === char) {
      const nextCorrect = correctKeysRef.current + 1;
      correctKeysRef.current = nextCorrect;
      setCorrectKeys(nextCorrect);

      const nextInput = userInputRef.current + char;
      if (nextInput === targetFish.word) {
        const nextFishes = fishesRef.current.map((f) =>
          f.id === targetFish.id ? { ...f, isCaught: true } : f
        );
        fishesRef.current = nextFishes;
        targetFishIdRef.current = null;
        userInputRef.current = '';
        setFishes(nextFishes);
        setTargetFishId(null);
        setUserInput('');

        const nextScore = scoreRef.current + 1;
        const nextStreak = streakRef.current + 1;
        const nextBest = Math.max(bestStreakRef.current, nextStreak);
        scoreRef.current = nextScore;
        streakRef.current = nextStreak;
        bestStreakRef.current = nextBest;
        setScore(nextScore);
        setBestStreak(nextBest);
        audioEngine.playSuccess(soundThemeRef.current);

        if (nextScore >= goalRef.current) {
          setElapsedMs(Math.max(1000, performance.now() - startTimeRef.current));
          setStatus('win');
          confetti({ particleCount: 120, spread: 70, origin: { y: 0.6 } });
        }
      } else {
        userInputRef.current = nextInput;
        setUserInput(nextInput);
        audioEngine.playTick(soundThemeRef.current);
      }
    } else {
      const nextFishes = fishesRef.current.map((f) =>
        f.id === targetFish.id ? { ...f, isEscaping: true } : f
      );
      fishesRef.current = nextFishes;
      targetFishIdRef.current = null;
      userInputRef.current = '';
      streakRef.current = 0;
      setFishes(nextFishes);
      setTargetFishId(null);
      setUserInput('');
      audioEngine.playError(soundThemeRef.current);
    }
  }, []);

  useEffect(() => {
    if (status !== 'playing') return;

    const handleWindowKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;

      if (e.key === 'Escape') {
        if (targetFishIdRef.current) {
          targetFishIdRef.current = null;
          userInputRef.current = '';
          setTargetFishId(null);
          setUserInput('');
        }
        return;
      }

      if (e.key.length === 1) {
        e.preventDefault();
        processTypedChar(e.key);
      }
    };

    window.addEventListener('keydown', handleWindowKeyDown);
    return () => window.removeEventListener('keydown', handleWindowKeyDown);
  }, [status, processTypedChar]);

  const handleMobileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    e.target.value = '';
    for (const ch of value) {
      processTypedChar(ch);
    }
  };

  const handleWordsTextarea = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setLocalWordsText(val);
    const list = val
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    handleWordsChange(list);
  };

  const wpm = calculateWpm(correctKeys, elapsedMs);
  const accuracy = calculateAccuracy(correctKeys, totalKeys);
  const currentTargetFish = fishes.find((f) => f.id === targetFishId);

  const mouthOffsetX = currentTargetFish
    ? currentTargetFish.direction === 1
      ? 4 + currentTargetFish.word.length * 0.9
      : -(4 + currentTargetFish.word.length * 0.9)
    : 0;
  const hookX = currentTargetFish ? Math.max(4, Math.min(96, currentTargetFish.x + mouthOffsetX)) : IDLE_HOOK_X;
  const hookY = currentTargetFish ? currentTargetFish.y : IDLE_HOOK_Y;
  const hookEyeY = hookY - 2;
  const hookPath =
    currentTargetFish?.direction === -1
      ? 'M 0 0 V 18 A 9 9 0 0 1 -18 18 L -13 13'
      : 'M 0 0 V 18 A 9 9 0 0 0 18 18 L 13 13';

  return (
    <div className="flex flex-col lg:flex-row gap-3 lg:gap-4 h-full w-full min-h-0 overflow-hidden select-none">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({ id: 'typinggame.settings.title', defaultMessage: 'Game Settings' })}
        compact
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-black text-text/60 uppercase tracking-widest flex items-center gap-1.5">
                <BookOpen size={12} />
                <FormattedMessage id="wordpanel.label.select" defaultMessage="Load List" />
              </label>
              <button
                type="button"
                onClick={handleManageLists}
                className="text-[10px] font-black text-primary hover:underline uppercase tracking-widest"
              >
                <FormattedMessage id="wordpanel.link.addRemove" defaultMessage="Add/Remove Lists" />
              </button>
            </div>
            <select
              value={selectedListId}
              onChange={(e) => {
                setSelectedListId(e.target.value);
                audioEngine.playTick(settings.soundTheme);
              }}
              className="w-full px-3 py-2.5 bg-surface border-2 border-border rounded-xl text-xs font-bold text-text outline-none focus:border-primary"
            >
              {lists.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                handleWordsChange([...(currentList?.words || [])].sort((a, b) => a.localeCompare(b)));
                audioEngine.playTick(settings.soundTheme);
              }}
              className="flex items-center justify-center gap-1.5 py-2 bg-surface border-2 border-border text-text/70 rounded-xl font-black text-[10px] uppercase tracking-wider hover:border-primary/40 hover:text-primary transition-all"
            >
              <SortAsc size={13} />
              <FormattedMessage id="wordpanel.button.sort" defaultMessage="Sort A-Z" />
            </button>
            <button
              type="button"
              onClick={() => {
                handleWordsChange(shuffle([...(currentList?.words || [])]));
                audioEngine.playTick(settings.soundTheme);
              }}
              className="flex items-center justify-center gap-1.5 py-2 bg-surface border-2 border-border text-text/70 rounded-xl font-black text-[10px] uppercase tracking-wider hover:border-primary/40 hover:text-primary transition-all"
            >
              <Shuffle size={13} />
              <FormattedMessage id="wordpanel.button.shuffle" defaultMessage="Shuffle" />
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black text-text/60 uppercase tracking-widest">
                <FormattedMessage id="wordpanel.label.words" defaultMessage="Words" />
              </span>
              <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-black">
                {activeWords.length}
              </span>
            </div>
            <textarea
              value={localWordsText}
              onChange={handleWordsTextarea}
              rows={4}
              placeholder={intl.formatMessage({
                id: 'wordpanel.placeholder.words',
                defaultMessage: 'Enter words...',
              })}
              className="w-full p-3 bg-surface border-2 border-border rounded-xl text-xs font-bold uppercase tracking-wider text-text outline-none focus:border-primary resize-none custom-scrollbar"
            />
          </div>

          <div className="space-y-1.5 pt-2 border-t border-border">
            <span className="text-[10px] font-black text-text/60 uppercase tracking-widest block">
              <FormattedMessage id="typinggame.settings.speed" defaultMessage="Swim Speed" />
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(['easy', 'normal', 'fast'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    setSpeedLevel(lvl);
                    audioEngine.playTick(settings.soundTheme);
                  }}
                  className={`py-2 rounded-xl text-[11px] font-black uppercase border-2 transition-all ${
                    speedLevel === lvl
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text/70 border-border hover:border-primary/40'
                  }`}
                >
                  {lvl === 'easy' && <FormattedMessage id="typinggame.speed.easy" defaultMessage="Easy" />}
                  {lvl === 'normal' && (
                    <FormattedMessage id="typinggame.speed.normal" defaultMessage="Normal" />
                  )}
                  {lvl === 'fast' && <FormattedMessage id="typinggame.speed.fast" defaultMessage="Fast" />}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-[10px] font-black text-text/60 uppercase tracking-widest block">
              <FormattedMessage id="typinggame.settings.goal" defaultMessage="Catch Goal" />
            </span>
            <div className="grid grid-cols-3 gap-2">
              {GOAL_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    setGoal(opt);
                    audioEngine.playTick(settings.soundTheme);
                  }}
                  className={`py-2 rounded-xl text-xs font-black border-2 transition-all ${
                    goal === opt
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text/70 border-border hover:border-primary/40'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        </div>
      </SettingsPanel>

      {/* Ocean Arena */}
      <main className="flex-1 min-w-0 min-h-0 flex flex-col relative overflow-hidden rounded-[var(--radius-card)] border-4 border-surface bg-gradient-to-b from-sky-300 via-blue-500 to-blue-700">
        {/* Surface & Waves */}
        <div className="absolute inset-x-0 top-0 h-[19%] bg-gradient-to-b from-sky-200 to-sky-300 pointer-events-none" />
        <div className="absolute inset-x-0 top-[18%] h-2 bg-white/40 pointer-events-none" />

        {status === 'setup' ? (
            <div
              key="setup"
              className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-5 z-10"
            >
              <div className="w-24 h-24 sm:w-28 sm:h-28 bg-surface rounded-3xl flex items-center justify-center text-blue-600 border-4 border-white/60">
                <Fish size={56} strokeWidth={2} />
              </div>

              <div className="space-y-2 max-w-md">
                <h2 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
                  <FormattedMessage id="typinggame.title" defaultMessage="Fishing Typing" />
                </h2>
                <p className="text-sm sm:text-base font-bold text-blue-50">
                  <FormattedMessage id="typinggame.subtitle" defaultMessage="Type words to catch the fish!" />
                </p>
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/20 text-white text-xs font-black">
                  <span>{currentList?.name}</span>
                  <span>•</span>
                  <span>
                    {activeWords.length}{' '}
                    <FormattedMessage id="typinggame.label.wordsCount" defaultMessage="words" />
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={startGame}
                  disabled={activeWords.length === 0}
                  className="px-10 py-4 bg-surface text-blue-600 rounded-2xl font-black text-xl sm:text-2xl hover:scale-105 active:scale-95 transition-all flex items-center gap-3 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Play size={26} fill="currentColor" strokeWidth={0} />
                  <FormattedMessage id="typinggame.label.start" defaultMessage="Play" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsConfigOpen(true)}
                  className="lg:hidden px-5 py-4 bg-white/20 text-white border-2 border-white/40 rounded-2xl font-black text-sm flex items-center gap-2"
                >
                  <Settings2 size={18} />
                  <FormattedMessage id="typinggame.settings.title" defaultMessage="Game Settings" />
                </button>
              </div>
            </div>
          ) : status === 'playing' ? (
            <div
              key="playing"
              className="flex-1 relative overflow-hidden"
              onClick={() => {
                if (isMobile) mobileInputRef.current?.focus();
              }}
            >
              <input
                ref={mobileInputRef}
                type="text"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="characters"
                spellCheck={false}
                aria-label="Type fish letters"
                onChange={handleMobileInputChange}
                className="sr-only"
              />

              {/* Compact Top HUD */}
              <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2 z-30">
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="px-3.5 py-2 bg-surface/90 rounded-2xl border-2 border-border flex items-baseline gap-1.5">
                    <span className="text-[10px] font-black text-text/60 uppercase tracking-wider">
                      <FormattedMessage id="typinggame.label.score" defaultMessage="Score" />
                    </span>
                    <span className="text-lg sm:text-xl font-black text-primary tabular-nums">
                      {score}/{goal}
                    </span>
                  </div>

                  <div className="px-3 py-2 bg-surface/90 rounded-2xl border-2 border-border flex items-baseline gap-1.5">
                    <span className="text-[10px] font-black text-text/60 uppercase tracking-wider">
                      <FormattedMessage id="typinggame.label.wpm" defaultMessage="WPM" />
                    </span>
                    <span className="text-base sm:text-lg font-black text-text tabular-nums">{wpm}</span>
                  </div>

                  <div className="hidden sm:flex px-3 py-2 bg-surface/90 rounded-2xl border-2 border-border items-baseline gap-1.5">
                    <span className="text-[10px] font-black text-text/60 uppercase tracking-wider">
                      <FormattedMessage id="typinggame.label.accuracy" defaultMessage="Accuracy" />
                    </span>
                    <span className="text-base sm:text-lg font-black text-success tabular-nums">
                      {accuracy}%
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={stopPlaying}
                  aria-label={intl.formatMessage({ id: 'typinggame.label.stop', defaultMessage: 'Stop' })}
                  className="px-3.5 py-2 bg-surface/90 rounded-2xl border-2 border-border text-caution font-black text-xs uppercase tracking-wider flex items-center gap-1.5 hover:bg-caution-bg transition-colors"
                >
                  <Square size={14} fill="currentColor" />
                  <span className="hidden sm:inline">
                    <FormattedMessage id="typinggame.label.stop" defaultMessage="Stop" />
                  </span>
                </button>
              </div>

              {/* Boat, Fisherman & Fishing Rod */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none z-10"
              >
                {/* Boat hull sitting on waterline y=19 */}
                <path d="M 38 14 L 54 14 L 51 20 L 41 20 Z" fill="#92400e" />
                <rect x="43" y="9" width="4" height="5" rx="1" fill="#f97316" />
                <circle cx="45" cy="7.2" r="1.8" fill="#fed7aa" />
                {/* Fishing rod from hand to rod tip */}
                <line
                  x1="46.5"
                  y1="11.5"
                  x2={ROD_TIP_X}
                  y2={ROD_TIP_Y}
                  stroke="#78350f"
                  strokeWidth="0.6"
                  strokeLinecap="round"
                />
                {/* Fishing line */}
                <line
                  x1={ROD_TIP_X}
                  y1={ROD_TIP_Y}
                  x2={hookX}
                  y2={hookEyeY}
                  stroke="rgba(255,255,255,0.85)"
                  strokeWidth="0.4"
                />
              </svg>

              {/* Hook */}
              <div
                className="absolute pointer-events-none z-20 -translate-x-1/2"
                style={{ left: `${hookX}%`, top: `${hookEyeY}%` }}
              >
                <svg className="overflow-visible" width="24" height="26" viewBox="-12 -2 24 26">
                  <circle cx="0" cy="0" r="3" fill="#e2e8f0" />
                  <path
                    d={hookPath}
                    fill="none"
                    stroke="#f8fafc"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              {/* Fishes */}
              {fishes.map((fish) => {
                const theme = fish.isEscaping
                  ? ESCAPE_THEME
                  : fish.id === targetFishId
                    ? TARGET_THEME
                    : FISH_THEMES[fish.colorTheme % FISH_THEMES.length];
                const isRight = fish.direction === 1;
                const isTargeted = fish.id === targetFishId && !fish.isCaught;

                return (
                  <div
                    key={fish.id}
                    data-testid="typing-fish"
                    className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                    style={{
                      left: `${fish.x}%`,
                      top: `${fish.y}%`,
                      zIndex: isTargeted ? 25 : 15,
                      transform: `translate(-50%, -50%) scale(${isTargeted ? 1.12 : 1}) rotate(${
                        fish.isCaught ? (isRight ? -75 : 75) : 0
                      }deg)`,
                      transition: 'transform 150ms ease-out',
                    }}
                  >
                    <div className="relative flex items-center">
                      {/* Tail */}
                      <svg
                        className={`w-7 h-10 shrink-0 ${isRight ? '-mr-2 order-first' : '-ml-2 order-last'}`}
                        viewBox="0 0 24 40"
                      >
                        <path
                          d={isRight ? 'M 24 20 L 2 4 L 8 20 L 2 36 Z' : 'M 0 20 L 22 4 L 16 20 L 22 36 Z'}
                          fill={theme.finColor}
                        />
                      </svg>

                      {/* Fish Body */}
                      <div
                        className={`h-12 sm:h-14 px-4 sm:px-5 rounded-full flex items-center gap-2 border-2 ${theme.bg} ${theme.border}`}
                      >
                        {!isRight && (
                          <span className="w-3.5 h-3.5 rounded-full bg-white flex items-center justify-center shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-900" />
                          </span>
                        )}

                        <span className="font-black text-lg sm:text-2xl tracking-wider whitespace-nowrap">
                          {fish.word.split('').map((char, index) => {
                            if (fish.id === targetFishId) {
                              if (index < userInput.length) {
                                return (
                                  <span key={index} className="text-emerald-900 bg-white/80 rounded px-0.5">
                                    {char}
                                  </span>
                                );
                              }
                              if (index === userInput.length) {
                                return (
                                  <span
                                    key={index}
                                    className="text-slate-950 underline decoration-4 underline-offset-4 px-0.5"
                                  >
                                    {char}
                                  </span>
                                );
                              }
                              return (
                                <span key={index} className="text-slate-900/75">
                                  {char}
                                </span>
                              );
                            }
                            return (
                              <span key={index} className="text-white">
                                {char}
                              </span>
                            );
                          })}
                        </span>

                        {isRight && (
                          <span className="w-3.5 h-3.5 rounded-full bg-white flex items-center justify-center shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-900" />
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Mobile Virtual Keyboard Trigger */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  mobileInputRef.current?.focus();
                }}
                className="lg:hidden absolute bottom-3 right-3 z-30 px-4 py-2.5 bg-surface/95 text-primary border-2 border-border rounded-2xl font-black text-xs uppercase tracking-wider flex items-center gap-2"
              >
                <Keyboard size={16} />
                <FormattedMessage id="typinggame.label.typeHere" defaultMessage="Type" />
              </button>
            </div>
          ) : (
            <div
              key="end"
              className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-5 z-10"
            >
              <div className="w-24 h-24 sm:w-28 sm:h-28 bg-surface/20 rounded-3xl flex items-center justify-center text-amber-300 border-4 border-white/30">
                <Trophy size={56} strokeWidth={1.8} />
              </div>

              <div className="space-y-1">
                <h2 className="text-4xl sm:text-6xl font-black text-white tracking-tight">
                  <FormattedMessage
                    id={status === 'win' ? 'typinggame.label.win' : 'typinggame.label.gameover'}
                    defaultMessage={status === 'win' ? 'Well Done!' : 'Great Job!'}
                  />
                </h2>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full max-w-xl">
                <div className="p-3 bg-surface/90 rounded-2xl border-2 border-border">
                  <div className="text-[10px] font-black text-text/60 uppercase">
                    <FormattedMessage id="typinggame.label.score" defaultMessage="Score" />
                  </div>
                  <div className="text-2xl font-black text-primary tabular-nums">{score}</div>
                </div>
                <div className="p-3 bg-surface/90 rounded-2xl border-2 border-border">
                  <div className="text-[10px] font-black text-text/60 uppercase">
                    <FormattedMessage id="typinggame.label.wpm" defaultMessage="WPM" />
                  </div>
                  <div className="text-2xl font-black text-text tabular-nums">{wpm}</div>
                </div>
                <div className="p-3 bg-surface/90 rounded-2xl border-2 border-border">
                  <div className="text-[10px] font-black text-text/60 uppercase">
                    <FormattedMessage id="typinggame.label.accuracy" defaultMessage="Accuracy" />
                  </div>
                  <div className="text-2xl font-black text-success tabular-nums">{accuracy}%</div>
                </div>
                <div className="p-3 bg-surface/90 rounded-2xl border-2 border-border">
                  <div className="text-[10px] font-black text-text/60 uppercase">
                    <FormattedMessage id="typinggame.label.streak" defaultMessage="Best Streak" />
                  </div>
                  <div className="text-2xl font-black text-amber-500 tabular-nums">{bestStreak}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={startGame}
                  className="px-8 py-4 bg-surface text-blue-600 rounded-2xl font-black text-lg sm:text-xl hover:scale-105 active:scale-95 transition-all flex items-center gap-2.5"
                >
                  <RotateCcw size={22} strokeWidth={2.5} />
                  <FormattedMessage id="typinggame.label.restart" defaultMessage="Play Again" />
                </button>
                <button
                  type="button"
                  onClick={resetToSetup}
                  className="px-6 py-4 bg-white/20 text-white border-2 border-white/40 rounded-2xl font-black text-sm uppercase tracking-wider"
                >
                  <FormattedMessage id="typinggame.label.changeList" defaultMessage="Change Words" />
                </button>
              </div>
            </div>
          )}
      </main>
    </div>
  );
};

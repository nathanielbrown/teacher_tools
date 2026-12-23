import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Pause,
  Eye,
  SkipForward,
  BookOpen
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { FormattedMessage } from 'react-intl';
import { useLocalStorage, useIsMobile } from '@hooks';
import { ToolPanel, HelpSteps, RangeSlider, WordPanel, WordList } from '@shared';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, shuffle, navigateTo } from '@utils';

// 1. Constants
const BLANK_LIST_ID = 'blank';
const BLANK_LIST: WordList = { id: BLANK_LIST_ID, name: '(BLANK)', words: [] };

const HELP_CONTENT = (
  <HelpSteps prefix="revealword" stepCount={4} />
);

// 2. Component
export const RevealWord = () => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [lists, setLists] = useLocalStorage<WordList[]>('word_manager_lists', []);
  const [sessionLists, setSessionLists] = useState<WordList[]>(lists);

  const [selectedListId, setSelectedListId] = useLocalStorage<string>('reveal_word_selected_list_id', BLANK_LIST_ID);
  const [currentWord, setCurrentWord] = useState('');
  const [queue, setQueue] = useState<string[]>([]);
  const [revealedIndices, setRevealedIndices] = useState<number[]>([]);
  const [isAutoRevealing, setIsAutoRevealing] = useState(false);
  const [revealSpeed, setRevealSpeed] = useLocalStorage<number>('reveal_word_speed', 2000);
  const [isPanelVisible, setIsPanelVisible] = useLocalStorage<boolean>('reveal_word_panel_visible', !isMobile);
  const [newlyCreatedIds, setNewlyCreatedIds] = useState<string[]>([]);

  // Sync session lists with stored lists
  useEffect(() => {
    setSessionLists(lists);
  }, [lists]);

  // Set default selection if none
  useEffect(() => {
    if (!selectedListId) {
      setSelectedListId(BLANK_LIST_ID);
    }
  }, [selectedListId, setSelectedListId]);

  // Initialize first word
  useEffect(() => {
    if (!currentWord && (sessionLists.length > 0 || selectedListId === BLANK_LIST_ID)) {
      const allLists = [BLANK_LIST, ...sessionLists];
      const list = allLists.find(l => l.id === selectedListId) || BLANK_LIST;
      if (list.words.length > 0) {
        const shuffled = shuffle(list.words);
        setCurrentWord(shuffled[0]);
        setQueue(shuffled.slice(1));
      } else {
        if (currentWord !== '') setCurrentWord('');
        if (queue.length > 0) setQueue([]);
      }
    }
  }, [currentWord, sessionLists, selectedListId, queue.length]);

  const resetToSetup = useCallback(() => {
    setIsAutoRevealing(false);
    setRevealedIndices([]);
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const headerActions = useMemo(
    () => (
      <button
        onClick={() => setIsPanelVisible(prev => !prev)}
        className={`p-2.5 rounded-[1rem] transition-all duration-300 ${isPanelVisible
          ? 'bg-primary text-white'
          : 'text-primary bg-primary/5 hover:bg-primary/10'}`}
        title="Toggle Sidebar"
      >
        <BookOpen size={20} strokeWidth={2.5} />
      </button>
    ),
    [isPanelVisible, setIsPanelVisible]
  );

  useToolHeader({
    help: HELP_CONTENT,
    onReset: resetToSetup,
    actions: headerActions,
  });

  const handleListChange = (id: string) => {
    setSelectedListId(id);
    const allLists = [BLANK_LIST, ...sessionLists];
    const list = allLists.find(l => l.id === id);
    if (list && list.words.length > 0) {
      const shuffled = shuffle(list.words);
      setCurrentWord(shuffled[0]);
      setQueue(shuffled.slice(1));
      setRevealedIndices([]);
      setIsAutoRevealing(false);
    } else {
      setCurrentWord('');
      setQueue([]);
      setRevealedIndices([]);
      setIsAutoRevealing(false);
    }
  };

  const handleWordsChange = (newWords: string[]) => {
    if (selectedListId === BLANK_LIST_ID) {
      if (newWords.length === 0) return;

      // Create a new list called "User List X"
      const userListPattern = /^User List (\d+)$/;
      let maxNum = 0;
      lists.forEach(l => {
        const match = l.name.match(userListPattern);
        if (match) {
          const num = parseInt(match[1], 10);
          if (num > maxNum) maxNum = num;
        }
      });
      
      const newId = Date.now().toString() + Math.random();
      const newList: WordList = {
        id: newId,
        name: `User List ${maxNum + 1}`,
        words: newWords
      };
      
      setLists([...lists, newList]);
      setSelectedListId(newId);
      setNewlyCreatedIds(prev => [...prev, newId]);
      
      // Update game with first word
      const shuffled = shuffle(newWords);
      setCurrentWord(shuffled[0]);
      setQueue(shuffled.slice(1));
      setRevealedIndices([]);
    } else {
      // Modify session list
      setSessionLists(prev => prev.map(l => 
        l.id === selectedListId ? { ...l, words: newWords } : l
      ));
      
      // If the list was created in this session, we update the global lists too
      if (newlyCreatedIds.includes(selectedListId)) {
        setLists(prev => prev.map(l => 
          l.id === selectedListId ? { ...l, words: newWords } : l
        ));
      }
    }
  };

  const handleManageLists = () => {
    navigateTo('/config/wordmanager');
  };

  const startNextWord = useCallback(() => {
    let nextWord = '';
    let nextQueue = [...queue];

    if (nextQueue.length === 0) {
      const allLists = [BLANK_LIST, ...sessionLists];
      const list = allLists.find(l => l.id === selectedListId);
      if (!list || list.words.length === 0) return;
      const shuffled = shuffle(list.words);
      nextWord = shuffled[0];
      nextQueue = shuffled.slice(1);
    } else {
      nextWord = nextQueue[0];
      nextQueue = nextQueue.slice(1);
    }
    setCurrentWord(nextWord);
    setQueue(nextQueue);
    setRevealedIndices([]);
    setIsAutoRevealing(false);
    audioEngine.playTick(settings.soundTheme);
  }, [sessionLists, queue, selectedListId, settings.soundTheme]);

  const revealIndex = useCallback((index: number) => {
    if (!currentWord || revealedIndices.includes(index)) return;
    const next = [...revealedIndices, index];
    setRevealedIndices(next);
    audioEngine.playTick(settings.soundTheme);
    if (next.length === currentWord.length) {
      setIsAutoRevealing(false);
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
      audioEngine.playSuccess(settings.soundTheme);
    }
  }, [currentWord, revealedIndices, settings.soundTheme]);

  const revealLetter = useCallback(() => {
    if (!currentWord) return;
    
    const unrevealed: number[] = [];
    for (let i = 0; i < currentWord.length; i++) {
      if (!revealedIndices.includes(i)) unrevealed.push(i);
    }

    if (unrevealed.length > 0) {
      const randomIndex = unrevealed[Math.floor(Math.random() * unrevealed.length)];
      setRevealedIndices(prev => [...prev, randomIndex]);
      audioEngine.playTick(settings.soundTheme);
      
      if (unrevealed.length === 1) {
        setIsAutoRevealing(false);
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
        audioEngine.playSuccess(settings.soundTheme);
      }
    }
  }, [currentWord, revealedIndices, settings.soundTheme]);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    if (isAutoRevealing) {
      timer = setInterval(() => {
        if (revealedIndices.length < currentWord.length) {
          revealLetter();
        } else {
          setIsAutoRevealing(false);
        }
      }, revealSpeed);
    }
    return () => clearInterval(timer);
  }, [isAutoRevealing, revealLetter, revealSpeed, currentWord.length, revealedIndices.length]);

  return (
    <div className="flex flex-col lg:flex-row h-full w-full italic overflow-hidden transition-all duration-500 ease-in-out gap-8">
      <AnimatePresence>
        {isPanelVisible && (
          <div className="flex flex-col gap-6 w-full lg:w-[400px] shrink-0 h-full overflow-hidden">
            <WordPanel
              isOpen={true}
              onClose={() => setIsPanelVisible(false)}
              selectedListId={selectedListId}
              onListChange={handleListChange}
              lists={[BLANK_LIST, ...sessionLists]}
              onWordsChange={handleWordsChange}
              onManageLists={handleManageLists}
              manageListsLabel={<FormattedMessage id="wordpanel.link.addRemove" defaultMessage="Add/Remove Lists" />}
              className="h-full min-h-0"
            >
              {isMobile && (
                <button
                  onClick={() => {
                    setIsPanelVisible(false);
                    audioEngine.playTick(settings.soundTheme);
                  }}
                  className="w-full py-6 bg-primary text-white rounded-[1.5rem] font-black text-xs uppercase tracking-[0.2em] active:scale-95 transition-all flex items-center justify-center gap-3 mb-2"
                >
                  <Play size={20} strokeWidth={3} fill="currentColor" />
                  <FormattedMessage id="revealword.play" defaultMessage="Play Game" />
                </button>
              )}
            </WordPanel>
          </div>
        )}
      </AnimatePresence>

      <ToolPanel 
        alignTop
        fluid
        baseWidth={isMobile ? 460 : (isPanelVisible ? 1200 : 1600)} 
        baseHeight={isMobile ? 900 : 800}
      >
        <div className={`w-full h-full flex-1 min-h-0 flex flex-col items-center justify-center ${isMobile ? 'p-4 pb-8' : 'p-8'} gap-8 relative overflow-y-auto group`}>
          <div className="flex-1 flex flex-col items-center justify-center w-full">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentWord}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center justify-center gap-12 z-10 w-full"
              >
                <div className="flex flex-wrap justify-center gap-4 md:gap-6 max-w-5xl">
                  {currentWord.split('').map((letter, idx) => {
                    const isRevealed = revealedIndices.includes(idx);
                    return (
                      <motion.button
                        key={`${currentWord}-${idx}`}
                        type="button"
                        onClick={() => revealIndex(idx)}
                        disabled={isRevealed}
                        aria-label={isRevealed ? letter.toUpperCase() : `Reveal letter ${idx + 1}`}
                        animate={{
                          scale: isRevealed ? [1, 1.1, 1] : 1,
                          rotateY: isRevealed ? 0 : 180,
                        }}
                        className={`w-16 h-24 sm:w-20 sm:h-28 md:w-28 md:h-40 lg:w-36 lg:h-48 rounded-card border-4 md:border-8 flex items-center justify-center text-4xl sm:text-5xl md:text-7xl lg:text-8xl font-black not-italic relative transition-colors touch-manipulation ${isRevealed ? 'bg-primary border-white text-white cursor-default' : 'bg-slate-200 border-border text-neutral-400 cursor-pointer active:scale-95 hover:border-primary/40'}`}
                      >
                        {isRevealed ? letter.toUpperCase() : '?'}
                      </motion.button>
                    );
                  })}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Controls Section */}
          <div className={`w-full ${isMobile ? 'max-w-none' : 'max-w-5xl'} bg-surface/40 backdrop-blur-md p-6 md:p-10 rounded-card border-4 border-white flex flex-col gap-6 md:gap-8 shrink-0`}>
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 md:gap-16">
              <div className="flex items-baseline gap-3 shrink-0">
                <span className="text-8xl md:text-9xl font-black text-primary italic tracking-tighter leading-none tabular-nums">
                  {revealedIndices.length}
                </span>
                <span className="text-3xl md:text-3xl font-black text-slate-300 uppercase">/ {currentWord.length || 0}</span>
              </div>

              <RangeSlider
                label={<FormattedMessage id="revealword.speed" defaultMessage="Speed" />}
                value={revealSpeed}
                min={500}
                max={5000}
                step={500}
                displayValue={`${(revealSpeed / 1000).toFixed(1)}s`}
                onChange={setRevealSpeed}
                className="flex-1 w-full"
              />
            </div>

            <div className="grid grid-cols-3 gap-4 md:gap-4 h-28 md:h-32">
              <button
                onClick={revealLetter}
                disabled={revealedIndices.length === currentWord.length}
                className="bg-surface border-4 border-border rounded-2xl md:rounded-3xl flex flex-col items-center justify-center gap-2 hover:border-primary/20 transition-all active:scale-95 disabled:opacity-50"
              >
                <Eye size={32} strokeWidth={3} className="text-primary" />
                <span className="text-sm md:text-sm font-black uppercase tracking-widest text-text">
                  <FormattedMessage id="revealword.action.reveal" defaultMessage="Reveal" />
                </span>
              </button>

              <button
                onClick={() => setIsAutoRevealing(!isAutoRevealing)}
                className={`rounded-2xl md:rounded-3xl border-4 flex flex-col items-center justify-center gap-2 transition-all active:scale-95 ${isAutoRevealing ? 'bg-amber-500 border-amber-400 text-white' : 'bg-primary border-indigo-400 text-white hover:bg-primary/90'}`}
              >
                {isAutoRevealing ? <Pause size={32} strokeWidth={3} /> : <Play size={32} strokeWidth={3} className="ml-1" />}
                <span className="text-sm md:text-sm font-black uppercase tracking-widest">
                  {isAutoRevealing ? <FormattedMessage id="revealword.action.stop" defaultMessage="Stop" /> : <FormattedMessage id="revealword.action.auto" defaultMessage="Auto" />}
                </span>
              </button>

              <button
                onClick={startNextWord}
                className="bg-surface border-4 border-border rounded-2xl md:rounded-3xl flex flex-col items-center justify-center gap-2 hover:border-primary/20 transition-all active:scale-95"
              >
                <SkipForward size={32} strokeWidth={3} className="text-neutral-400" />
                <span className="text-sm md:text-sm font-black uppercase tracking-widest text-text">
                  <FormattedMessage id="revealword.action.next" defaultMessage="Next Word" />
                </span>
              </button>
            </div>
          </div>
        </div>
      </ToolPanel>
    </div>
  );
};


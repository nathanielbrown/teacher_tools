import React, { useState, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  RotateCcw,
  Volume2,
  Trophy,
  Grid3X3,
  Play,
  BookOpen
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { audioEngine, speak } from '@utils';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';

import { useIntl, FormattedMessage } from 'react-intl';
import { ToolPanel, HelpSteps, WordPanel, WordList } from '@shared';
import { useIsMobile, useWordLists } from '@hooks';

// 1. Types
interface PlacedWord {
  word: string;
  r: number;
  c: number;
  dir: 'across' | 'down';
  number?: number;
}

interface CrosswordPuzzle {
  grid: string[][];
  placed: PlacedWord[];
  rows: number;
  cols: number;
}

// 2. Constants
const DEFAULT_CROSSWORD_LISTS: WordList[] = [
  { id: '1', name: 'Animals', words: ['CAT', 'DOG', 'LION', 'TIGER'] }
];

const HELP_CONTENT = (
  <HelpSteps prefix="crossword" stepCount={2} />
);

// Crossword generation logic (simplified version of the original)
const generateCrossword = (words: string[]): CrosswordPuzzle | null => {
  const MAX_DIM = 25;
  const grid = Array(MAX_DIM).fill(null).map(() => Array(MAX_DIM).fill(''));
  const placed: PlacedWord[] = [];

  const sortedWords = [...words]
    .map(w => w.toUpperCase().trim())
    .filter(w => w.length > 0)
    .sort((a, b) => b.length - a.length);

  if (sortedWords.length === 0) return null;

  const canPlace = (word: string, r: number, c: number, dir: 'across' | 'down') => {
    if (r < 0 || c < 0) return false;
    if (dir === 'across') {
      if (c + word.length > MAX_DIM) return false;
      for (let i = 0; i < word.length; i++) {
        const char = grid[r][c + i];
        if (char !== '' && char !== word[i]) return false;
        
        // Adjacency check
        if (char === '') {
          if (r > 0 && grid[r - 1][c + i] !== '') return false;
          if (r < MAX_DIM - 1 && grid[r + 1][c + i] !== '') return false;
          if (i === 0 && c > 0 && grid[r][c - 1] !== '') return false;
          if (i === word.length - 1 && c + word.length < MAX_DIM && grid[r][c + word.length] !== '') return false;
        }
      }
    } else {
      if (r + word.length > MAX_DIM) return false;
      for (let i = 0; i < word.length; i++) {
        const char = grid[r + i][c];
        if (char !== '' && char !== word[i]) return false;

        // Adjacency check
        if (char === '') {
          if (c > 0 && grid[r + i][c - 1] !== '') return false;
          if (c < MAX_DIM - 1 && grid[r + i][c + 1] !== '') return false;
          if (i === 0 && r > 0 && grid[r - 1][c] !== '') return false;
          if (i === word.length - 1 && r + word.length < MAX_DIM && grid[r + word.length][c] !== '') return false;
        }
      }
    }
    return true;
  };

  const placeAt = (word: string, r: number, c: number, dir: 'across' | 'down') => {
    for (let i = 0; i < word.length; i++) {
      if (dir === 'across') grid[r][c + i] = word[i];
      else grid[r + i][c] = word[i];
    }
    placed.push({ word, r, c, dir });
  };

  const tryToConnect = (word: string) => {
    for (const p of placed) {
      for (let i = 0; i < p.word.length; i++) {
        for (let j = 0; j < word.length; j++) {
          if (p.word[i] === word[j]) {
            const dir = p.dir === 'across' ? 'down' : 'across';
            const r = dir === 'down' ? p.r - j : p.r + i;
            const c = dir === 'down' ? p.c + i : p.c - j;
            if (canPlace(word, r, c, dir)) {
              placeAt(word, r, c, dir);
              return true;
            }
          }
        }
      }
    }
    return false;
  };

  const placeAsIsland = (word: string) => {
    // Try to pack islands near the center first
    for (let offset = 0; offset < MAX_DIM; offset++) {
      for (let r = 0; r < MAX_DIM; r++) {
        for (let c = 0; c < MAX_DIM; c++) {
          if (Math.max(Math.abs(r - MAX_DIM/2), Math.abs(c - MAX_DIM/2)) <= offset) {
            if (canPlace(word, r, c, 'across')) {
              placeAt(word, r, c, 'across');
              return true;
            }
          }
        }
      }
    }
    return false;
  };

  // Place first word
  const first = sortedWords.shift()!;
  placeAt(first, Math.floor(MAX_DIM/2), Math.floor((MAX_DIM - first.length)/2), 'across');

  for (const word of sortedWords) {
    if (!tryToConnect(word)) {
      placeAsIsland(word);
    }
  }

  // Trim
  let minR = MAX_DIM, maxR = 0, minC = MAX_DIM, maxC = 0;
  placed.forEach(p => {
    minR = Math.min(minR, p.r);
    minC = Math.min(minC, p.c);
    if (p.dir === 'across') {
      maxR = Math.max(maxR, p.r);
      maxC = Math.max(maxC, p.c + p.word.length - 1);
    } else {
      maxR = Math.max(maxR, p.r + p.word.length - 1);
      maxC = Math.max(maxC, p.c);
    }
  });

  const rows = maxR - minR + 1;
  const cols = maxC - minC + 1;
  const trimmedGrid = Array(rows).fill(null).map(() => Array(cols).fill(''));
  
  const finalPlaced = placed.map(p => ({
    ...p,
    r: p.r - minR,
    c: p.c - minC
  }));

  finalPlaced.forEach(p => {
    for (let i = 0; i < p.word.length; i++) {
      if (p.dir === 'across') trimmedGrid[p.r][p.c + i] = p.word[i];
      else trimmedGrid[p.r + i][p.c] = p.word[i];
    }
  });

  // Numbering logic
  let nextNumber = 1;
  const cellNumbers: Record<string, number> = {};
  
  // Sort placed words by position to assign numbers in typical crossword order
  const sortedByPos = [...finalPlaced].sort((a, b) => a.r - b.r || a.c - b.c);
  
  sortedByPos.forEach(p => {
    const key = `${p.r}-${p.c}`;
    if (!cellNumbers[key]) {
      cellNumbers[key] = nextNumber++;
    }
    p.number = cellNumbers[key];
  });

  return { grid: trimmedGrid, placed: finalPlaced, rows, cols };
};

export const Crossword = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();
  const {
    lists,
    selectedListId,
    setSelectedListId,
    handleWordsChange,
    handleManageLists,
  } = useWordLists({ defaultLists: DEFAULT_CROSSWORD_LISTS });

  const [status, setStatus] = useState<'setup' | 'playing' | 'finished'>('setup');
  const [puzzle, setPuzzle] = useState<CrosswordPuzzle | null>(null);
  const [userGrid, setUserGrid] = useState<string[][]>([]);
  const [selectedCell, setSelectedCell] = useState<{ r: number; c: number } | null>(null);
  const [direction, setDirection] = useState<'across' | 'down'>('across');
  const [isPanelVisible, setIsPanelVisible] = useState(true);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastInputValueRef = useRef('');

  const startPuzzle = () => {
    const list = lists.find(l => l.id === selectedListId);
    if (!list) return;
    
    const newPuzzle = generateCrossword(list.words);
    if (!newPuzzle) return;

    setPuzzle(newPuzzle);
    setUserGrid(Array(newPuzzle.rows).fill(null).map(() => Array(newPuzzle.cols).fill('')));
    setStatus('playing');
    setFeedbackBanner(null);
    setIsPanelVisible(false);
  };

  const resetPuzzle = useCallback(() => {
    setStatus('setup');
    setPuzzle(null);
    setSelectedCell(null);
    setFeedbackBanner(null);
    setIsPanelVisible(true);
  }, []);

  const headerActions = useMemo(
    () => (
      <button
        type="button"
        onClick={() => setIsPanelVisible((prev) => !prev)}
        aria-label={intl.formatMessage({ id: 'wordpanel.label.words', defaultMessage: 'Word Lists' })}
        className={`min-h-[36px] min-w-[36px] flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border-2 text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 ${
          isPanelVisible
            ? 'bg-primary text-white border-primary'
            : 'bg-surface text-text/80 border-border hover:border-primary/40'
        }`}
      >
        <BookOpen size={15} />
        <span className="hidden sm:inline">
          <FormattedMessage id="wordpanel.label.words" defaultMessage="Words" />
        </span>
      </button>
    ),
    [isPanelVisible, intl]
  );

  useToolHeader({
    help: HELP_CONTENT,
    onReset: resetPuzzle,
    actions: headerActions,
  });

  const handleCellClick = (r: number, c: number) => {
    if (!puzzle || puzzle.grid[r][c] === '') return;
    if (selectedCell?.r === r && selectedCell?.c === c) {
      setDirection(prev => prev === 'across' ? 'down' : 'across');
    } else {
      setSelectedCell({ r, c });
      // Determine logical direction based on word presence
      const hasAcross = puzzle.placed.some((p) => p.r === r && c >= p.c && c < p.c + p.word.length && p.dir === 'across');
      const hasDown = puzzle.placed.some((p) => p.c === c && r >= p.r && r < p.r + p.word.length && p.dir === 'down');
      
      if (hasAcross && !hasDown) setDirection('across');
      else if (hasDown && !hasAcross) setDirection('down');
    }
    inputRef.current?.focus();
  };

  const advanceCell = (r: number, c: number) => {
    if (!puzzle) return;
    const nextR = direction === 'down' ? r + 1 : r;
    const nextC = direction === 'across' ? c + 1 : c;
    
    if (nextR < puzzle.rows && nextC < puzzle.cols && puzzle.grid[nextR][nextC] !== '') {
      setSelectedCell({ r: nextR, c: nextC });
    }
  };

  const goBackCell = (r: number, c: number) => {
    if (!puzzle) return null;
    const prevR = direction === 'down' ? r - 1 : r;
    const prevC = direction === 'across' ? c - 1 : c;
    
    if (prevR >= 0 && prevC >= 0 && puzzle.grid[prevR][prevC] !== '') {
      setSelectedCell({ r: prevR, c: prevC });
      return { r: prevR, c: prevC };
    }
    return null;
  };

  const applyLetter = (rawChar: string) => {
    if (!selectedCell || !puzzle || status !== 'playing') return;
    const char = rawChar.toUpperCase();
    if (!/^[A-Z]$/.test(char)) return;
    const nextGrid = userGrid.map((row) => [...row]);
    nextGrid[selectedCell.r][selectedCell.c] = char;
    setUserGrid(nextGrid);
    setFeedbackBanner(null);
    advanceCell(selectedCell.r, selectedCell.c);
    audioEngine.playTick(settings.soundTheme);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!selectedCell || !puzzle || status !== 'playing') return;

    if (e.key === 'Backspace') {
      e.preventDefault();
      const nextGrid = userGrid.map((row) => [...row]);
      if (nextGrid[selectedCell.r][selectedCell.c] === '') {
        const prev = goBackCell(selectedCell.r, selectedCell.c);
        if (prev) {
          nextGrid[prev.r][prev.c] = '';
          setUserGrid(nextGrid);
        }
      } else {
        nextGrid[selectedCell.r][selectedCell.c] = '';
        setUserGrid(nextGrid);
      }
      setFeedbackBanner(null);
      return;
    }

    if (e.key === 'ArrowRight') setSelectedCell(p => p ? ({ ...p, c: Math.min(puzzle.cols - 1, p.c + 1) }) : p);
    if (e.key === 'ArrowLeft') setSelectedCell(p => p ? ({ ...p, c: Math.max(0, p.c - 1) }) : p);
    if (e.key === 'ArrowDown') setSelectedCell(p => p ? ({ ...p, r: Math.min(puzzle.rows - 1, p.r + 1) }) : p);
    if (e.key === 'ArrowUp') setSelectedCell(p => p ? ({ ...p, r: Math.max(0, p.r - 1) }) : p);

    if (e.key.length === 1 && /^[a-z]$/i.test(e.key)) {
      e.preventDefault();
      applyLetter(e.key);
    }
  };

  const handleHiddenInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (val.length > lastInputValueRef.current.length) {
      const added = val.slice(lastInputValueRef.current.length);
      const lastChar = added.slice(-1);
      if (/^[a-z]$/i.test(lastChar)) {
        applyLetter(lastChar);
      }
    }
    e.target.value = '';
    lastInputValueRef.current = '';
  };

  const checkSolution = () => {
    if (!puzzle) return;
    let complete = true;
    let correct = true;

    for (let r = 0; r < puzzle.rows; r++) {
      for (let c = 0; c < puzzle.cols; c++) {
        if (puzzle.grid[r][c] !== '') {
          if (userGrid[r][c] === '') complete = false;
          if (userGrid[r][c] !== puzzle.grid[r][c]) correct = false;
        }
      }
    }

    if (correct && complete) {
      setFeedbackBanner(null);
      setStatus('finished');
      audioEngine.playAlarm(settings.soundTheme);
      confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
    } else {
      audioEngine.playTick(settings.soundTheme);
      setFeedbackBanner(
        complete
          ? intl.formatMessage({ id: 'crossword.label.mistake' })
          : intl.formatMessage({ id: 'crossword.label.incomplete' })
      );
    }
  };

  return (
    <div className={`flex flex-col lg:flex-row h-full w-full overflow-hidden transition-all duration-500 ease-in-out ${isMobile ? 'gap-4' : 'gap-8'}`}>
      <input
        ref={inputRef}
        type="text"
        inputMode="text"
        aria-label="Crossword letter input"
        className="fixed left-0 top-0 w-px h-px text-[16px] opacity-0 pointer-events-none"
        onKeyDown={handleKeyDown}
        onChange={handleHiddenInputChange}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="characters"
        spellCheck={false}
      />
      <AnimatePresence>
        {isPanelVisible && (
          <div className="flex flex-col gap-6 w-full lg:w-[400px] shrink-0 h-full overflow-hidden">
            <WordPanel
              isOpen={true}
              onClose={() => setIsPanelVisible(false)}
              selectedListId={selectedListId}
              onListChange={setSelectedListId}
              lists={lists}
              onWordsChange={handleWordsChange}
              onManageLists={handleManageLists}
              manageListsLabel={<FormattedMessage id="wordpanel.link.addRemove" defaultMessage="Add/Remove Lists" />}
              className="h-full min-h-0"
            >
              {isMobile && (
                <button
                  onClick={startPuzzle}
                  className="w-full py-6 bg-primary text-white rounded-[1.5rem] font-black text-xs uppercase tracking-[0.2em] active:scale-95 transition-all flex items-center justify-center gap-3 mb-2"
                >
                  <Play size={20} strokeWidth={3} fill="currentColor" />
                  <FormattedMessage id="shared.button.play" />
                </button>
              )}
            </WordPanel>
          </div>
        )}
      </AnimatePresence>

      <ToolPanel 
        alignTop
        fluid
        baseWidth={isMobile ? 440 : (isPanelVisible ? 1200 : 1600)} 
        baseHeight={isMobile ? 900 : 800}
      >
        <div className="flex-1 w-full h-full min-h-0 flex flex-col items-center justify-center relative overflow-y-auto">
          <div className="tool-grid-bg opacity-20 pointer-events-none" />
          
          <AnimatePresence mode="wait">
            {status === 'setup' ? (
              <motion.div key="setup" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="flex flex-col items-center gap-12">
                 <div className="text-center">
                    <h2 className="text-6xl font-black text-text tracking-tighter uppercase leading-none">
                      <FormattedMessage id="crossword.title" />
                    </h2>
                 </div>
                  <button onClick={startPuzzle} className="px-12 py-6 bg-dark-bg text-white font-black text-sm uppercase tracking-widest hover:bg-slate-800 transition-all rounded-[2rem] active:scale-95">
                    <FormattedMessage id="crossword.label.make" />
                 </button>
              </motion.div>
            ) : (status === 'playing' && puzzle) ? (
              <div className={`flex-1 w-full flex ${isMobile ? 'flex-col' : ''} overflow-hidden`}>
                  <div 
                    className="flex-1 bg-dark-bg overflow-hidden relative grid min-h-0"
                    style={{ 
                      gridTemplateColumns: `repeat(${puzzle.cols}, 1fr)`,
                      gridTemplateRows: `repeat(${puzzle.rows}, 1fr)`
                    }}
                  >
                    <div className="tool-grid-bg opacity-10" />
                    {userGrid.map((row, r) => row.map((char, c) => {
                       const startOfWords = puzzle.placed.filter((p) => p.r === r && p.c === c);
                       const number = startOfWords.length > 0 ? startOfWords[0].number : null;
                       
                       return (
                         <div
                           key={`${r}-${c}`}
                           onClick={() => handleCellClick(r, c)}
                            className={`relative flex items-center justify-center text-2xl font-black transition-all cursor-pointer ${
                            puzzle.grid[r][c] === ''
                              ? 'bg-dark-bg'
                              : `bg-surface text-text border border-slate-900 ${
                                  selectedCell?.r === r && selectedCell?.c === c
                                    ? 'ring-4 ring-inset ring-indigo-600 z-10'
                                    : ''
                                }`
                          }`}
                         >
                           {number && (
                             <span className="absolute top-1 left-1 text-[10px] text-neutral-400 font-bold leading-none select-none">
                               {number}
                             </span>
                           )}
                           {char}
                         </div>
                       );
                    }))}
                  </div>

                  <div className={`${isMobile ? 'w-full h-1/2' : 'w-[320px] h-full'} flex flex-col border-t-4 lg:border-t-0 lg:border-l-4 border-slate-900 bg-surface overflow-hidden`}>
                    <div className={`flex-1 ${isMobile ? 'p-4' : 'p-8'} overflow-y-auto no-scrollbar space-y-8`}>
                       <section>
                          <h4 className="text-[10px] lg:text-xs font-black text-neutral-400 uppercase tracking-widest mb-4 lg:mb-6 flex items-center gap-2">
                             <BookOpen size={14} /> <FormattedMessage id="crossword.label.across" />
                          </h4>
                          <div className={`grid ${isMobile ? 'grid-cols-2' : 'grid-cols-1'} gap-3`}>
                             {puzzle.placed.filter((p) => p.dir === 'across').sort((a, b) => (a.number ?? 0) - (b.number ?? 0)).map((p, i) => (
                                <button key={i} onClick={() => { handleCellClick(p.r, p.c); setDirection('across'); speak(p.word); }} className="w-full p-3 lg:p-4 bg-background hover:bg-slate-100 text-left font-black text-text/80 transition-all flex items-center justify-between group rounded-xl">
                                   <span className="text-xs lg:text-sm">{p.number}. ???</span>
                                   <Volume2 size={14} className="text-slate-300 group-hover:text-slate-600" />
                                </button>
                             ))}
                          </div>
                       </section>
 
                       <section>
                          <h4 className="text-[10px] lg:text-xs font-black text-neutral-400 uppercase tracking-widest mb-4 lg:mb-6 flex items-center gap-2">
                             <Grid3X3 size={14} /> <FormattedMessage id="crossword.label.down" />
                          </h4>
                          <div className={`grid ${isMobile ? 'grid-cols-2' : 'grid-cols-1'} gap-3`}>
                             {puzzle.placed.filter((p) => p.dir === 'down').sort((a, b) => (a.number ?? 0) - (b.number ?? 0)).map((p, i) => (
                                <button key={i} onClick={() => { handleCellClick(p.r, p.c); setDirection('down'); speak(p.word); }} className="w-full p-3 lg:p-4 bg-background hover:bg-slate-100 text-left font-black text-text/80 transition-all flex items-center justify-between group rounded-xl">
                                   <span className="text-xs lg:text-sm">{p.number}. ???</span>
                                   <Volume2 size={14} className="text-slate-300 group-hover:text-slate-600" />
                                </button>
                             ))}
                          </div>
                       </section>
                    </div>
                    {feedbackBanner && (
                      <div
                        role="status"
                        className="px-4 py-2.5 bg-caution-bg border-t-2 border-caution-border text-caution text-xs font-black uppercase tracking-wider text-center"
                      >
                        {feedbackBanner}
                      </div>
                    )}
                    <button onClick={checkSolution} className="w-full py-5 lg:py-8 bg-dark-bg text-white font-black text-xs uppercase tracking-widest hover:bg-slate-800 transition-all active:bg-primary">
                       <FormattedMessage id="crossword.label.check" />
                    </button>
                  </div>
              </div>
            ) : (
              <motion.div key="win" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center gap-12">
                 <div className="w-40 h-40 bg-dark-bg flex items-center justify-center text-amber-400 border-8 border-white">
                    <Trophy size={100} strokeWidth={1.5} />
                 </div>
                 <h2 className="text-8xl font-black text-text tracking-tighter uppercase leading-none">
                   <FormattedMessage id="crossword.label.solved" />
                 </h2>
                 <button onClick={resetPuzzle} className="px-16 py-8 bg-dark-bg text-white font-black text-2xl uppercase tracking-widest hover:bg-slate-800 transition-all flex items-center gap-4">
                    <RotateCcw size={32} strokeWidth={3} /> <FormattedMessage id="typinggame.label.restart" />
                 </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </ToolPanel>
    </div>
  );
};


import React, { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  RotateCcw,
  Trophy,
  Play,
  BookOpen
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { audioEngine, speak } from '@utils';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';

import { FormattedMessage } from 'react-intl';
import { ToolPanel, HelpSteps, WordPanel, ModalDialog } from '@shared';
import { useIsMobile, useWordLists } from '@hooks';

// 1. Types
interface GridCell {
  r: number;
  c: number;
}

interface SelectionPath {
  start: GridCell;
  end: GridCell;
}

interface FoundPath extends SelectionPath {
  word: string;
}

// 2. Constants
const GRID_SIZE = 12;
const SVG_CELL_SIZE = 100;
const SVG_VIEWBOX_SIZE = GRID_SIZE * SVG_CELL_SIZE;
const PILL_THICKNESS = SVG_CELL_SIZE * 0.78;
const PILL_STROKE_WIDTH = 3.5;

const HELP_CONTENT = (
  <HelpSteps prefix="findtheword" stepCount={2} />
);

// Selection pill geometry in SVG viewBox coordinates (purely relative to the 12x12 letter grid)
const getSelectionPillGeometry = (start: GridCell, end: GridCell) => {
  const x1 = (start.c + 0.5) * SVG_CELL_SIZE;
  const y1 = (start.r + 0.5) * SVG_CELL_SIZE;
  const x2 = (end.c + 0.5) * SVG_CELL_SIZE;
  const y2 = (end.r + 0.5) * SVG_CELL_SIZE;
  const distance = Math.hypot(x2 - x1, y2 - y1);
  const angle = Math.atan2(y2 - y1, x2 - x1) * (180 / Math.PI);
  const halfThickness = PILL_THICKNESS / 2;

  return {
    x: -halfThickness,
    y: -halfThickness,
    width: distance + PILL_THICKNESS,
    height: PILL_THICKNESS,
    rx: halfThickness,
    transform: `translate(${x1} ${y1}) rotate(${angle})`,
  };
};

interface SelectionPillProps {
  start: GridCell;
  end: GridCell;
  isSuccess: boolean;
  testId: string;
}

const SelectionPill = ({ start, end, isSuccess, testId }: SelectionPillProps) => {
  const pill = getSelectionPillGeometry(start, end);
  return (
    <rect
      data-testid={testId}
      x={pill.x}
      y={pill.y}
      width={pill.width}
      height={pill.height}
      rx={pill.rx}
      ry={pill.rx}
      transform={pill.transform}
      fill={isSuccess ? 'rgba(16, 185, 129, 0.25)' : 'rgba(79, 70, 229, 0.25)'}
      stroke={isSuccess ? 'rgba(16, 185, 129, 0.6)' : 'rgba(79, 70, 229, 0.6)'}
      strokeWidth={PILL_STROKE_WIDTH}
    />
  );
};

// Functions
const canPlace = (word: string, r: number, c: number, dir: number[], g: string[][]) => {
  for (let i = 0; i < word.length; i++) {
    const nr = r + i * dir[0];
    const nc = c + i * dir[1];
    if (nr < 0 || nr >= GRID_SIZE || nc < 0 || nc >= GRID_SIZE) return false;
    if (g[nr][nc] !== '' && g[nr][nc] !== word[i]) return false;
  }
  return true;
};

const placeWord = (word: string, r: number, c: number, dir: number[], g: string[][]) => {
  for (let i = 0; i < word.length; i++) {
    const nr = r + i * dir[0];
    const nc = c + i * dir[1];
    g[nr][nc] = word[i];
  }
};

const generateGridData = (words: string[]) => {
  const newGrid = Array(GRID_SIZE).fill(null).map(() => Array(GRID_SIZE).fill(''));
  const placedWords: string[] = [];
  const directions = [
    [0, 1], [0, -1], [1, 0], [-1, 0], 
    [1, 1], [1, -1], [-1, 1], [-1, -1]
  ];

  const sortedWords = [...words]
    .map(w => w.toUpperCase())
    .filter(w => w.length <= GRID_SIZE)
    .sort((a, b) => b.length - a.length);

  for (const word of sortedWords) {
    let placed = false;
    let attempts = 0;
    while (!placed && attempts < 100) {
      const dir = directions[Math.floor(Math.random() * directions.length)];
      const r = Math.floor(Math.random() * GRID_SIZE);
      const c = Math.floor(Math.random() * GRID_SIZE);

      if (canPlace(word, r, c, dir, newGrid)) {
        placeWord(word, r, c, dir, newGrid);
        placedWords.push(word);
        placed = true;
      }
      attempts++;
    }
  }

  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (newGrid[r][c] === '') {
        newGrid[r][c] = letters[Math.floor(Math.random() * letters.length)];
      }
    }
  }

  return { grid: newGrid, placedWords };
};

export const FindTheWord = () => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();
  const {
    lists,
    selectedListId,
    setSelectedListId,
    handleWordsChange,
    handleManageLists,
  } = useWordLists();

  const [status, setStatus] = useState<'setup' | 'playing' | 'finished'>('setup');
  const [grid, setGrid] = useState<string[][]>([]);
  const [targetWords, setTargetWords] = useState<string[]>([]);
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [selection, setSelection] = useState<SelectionPath | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [foundPaths, setFoundPaths] = useState<FoundPath[]>([]);
  const [isPanelVisible, setIsPanelVisible] = useState(true);
  const [isBankOpen, setIsBankOpen] = useState(false);

  const letterGridRef = useRef<HTMLDivElement>(null);

  const startActivity = () => {
    const list = lists.find(l => l.id === selectedListId);
    if (!list) return;
    const { grid: newGrid, placedWords } = generateGridData(list.words);
    setGrid(newGrid);
    setTargetWords(placedWords);
    setFoundWords([]);
    setFoundPaths([]);
    setStatus('playing');
    setIsPanelVisible(false);
    audioEngine.playTick(settings.soundTheme);
  };

  const resetTool = useCallback(() => {
    setStatus('setup');
    setGrid([]);
    setTargetWords([]);
    setFoundWords([]);
    setFoundPaths([]);
    setIsPanelVisible(true);
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  useToolHeader({
    help: HELP_CONTENT,
    onReset: resetTool,
  });

  const getCellFromEvent = (e: React.PointerEvent<HTMLDivElement>): GridCell | null => {
    if (!letterGridRef.current) return null;
    const rect = letterGridRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const { clientX, clientY } = e;
    if (clientX === undefined || clientY === undefined) return null;

    const r = Math.floor(((clientY - rect.top) / rect.height) * GRID_SIZE);
    const c = Math.floor(((clientX - rect.left) / rect.width) * GRID_SIZE);

    return {
      r: Math.max(0, Math.min(GRID_SIZE - 1, r)),
      c: Math.max(0, Math.min(GRID_SIZE - 1, c)),
    };
  };

  const handleStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (status !== 'playing') return;
    const cell = getCellFromEvent(e);
    if (cell) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setSelection({ start: cell, end: cell });
      setIsDragging(true);
      audioEngine.playTick(settings.soundTheme);
    }
  };

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !selection) return;
    const cell = getCellFromEvent(e);
    if (cell && (cell.r !== selection.end.r || cell.c !== selection.end.c)) {
      const dr = cell.r - selection.start.r;
      const dc = cell.c - selection.start.c;
      if (dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc)) {
        setSelection(prev => (prev ? { ...prev, end: cell } : prev));
      }
    }
  };

  const getWordFromPath = (start: GridCell, end: GridCell) => {
    if (!start || !end) return '';
    const dr = Math.sign(end.r - start.r);
    const dc = Math.sign(end.c - start.c);
    const length = Math.max(Math.abs(end.r - start.r), Math.abs(end.c - start.c)) + 1;
    
    // Only allow horizontal, vertical, or diagonal
    const isHorizontal = dr === 0 && dc !== 0;
    const isVertical = dr !== 0 && dc === 0;
    const isDiagonal = Math.abs(dr) === Math.abs(dc) && dr !== 0;
    
    if (!isHorizontal && !isVertical && !isDiagonal) return '';

    let word = '';
    for (let i = 0; i < length; i++) {
      word += grid[start.r + i * dr][start.c + i * dc];
    }
    return word;
  };

  const handleEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    
    if (e.pointerId !== undefined) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if capture was already lost
      }
    }

    if (selection) {
      const selectedWord = getWordFromPath(selection.start, selection.end);
      if (selectedWord && targetWords.includes(selectedWord) && !foundWords.includes(selectedWord)) {
        const newFound = [...foundWords, selectedWord];
        setFoundWords(newFound);
        setFoundPaths(prev => [...prev, { ...selection, word: selectedWord }]);
        audioEngine.playSuccess(settings.soundTheme);
        speak(selectedWord);
        
        if (newFound.length === targetWords.length) {
          confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
          audioEngine.playAlarm(settings.soundTheme);
          setTimeout(() => setStatus('finished'), 1000);
        }
      }
    }
    setSelection(null);
  };

  const handleCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    if (e.pointerId !== undefined) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if capture was already lost
      }
    }
    setSelection(null);
  };

  return (
    <div className={`flex flex-col lg:flex-row h-full w-full italic overflow-hidden transition-all duration-500 ease-in-out ${isMobile ? 'gap-4' : 'gap-8'}`}>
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
                  onClick={startActivity}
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
        baseWidth={isMobile ? 460 : (isPanelVisible ? 1200 : 1600)} 
        baseHeight={isMobile ? 900 : 800}
      >
        <div className={`w-full h-full flex flex-col items-center justify-center relative overflow-hidden ${isMobile ? 'p-4' : 'p-12'}`}>
          <div className="tool-grid-bg opacity-20 pointer-events-none" />
          
          <AnimatePresence mode="wait">
            {status === 'setup' ? (
              <motion.div key="setup" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="flex flex-col items-center gap-12">
                 <div className="text-center">
                    <h2 className="text-6xl font-black text-text tracking-tighter uppercase leading-none italic">
                      <FormattedMessage id="findtheword.title" />
                    </h2>
                 </div>
                 <button onClick={startActivity} className="px-12 py-6 bg-dark-bg text-white rounded-card font-black text-sm uppercase tracking-widest hover:bg-primary transition-all ">
                    <Play size={24} fill="currentColor" strokeWidth={0} />
                 </button>
              </motion.div>
            ) : status === 'playing' ? (
              <div className={`flex-1 min-h-0 w-full flex ${isMobile ? 'flex-col items-center' : 'flex-row items-center'} gap-6 lg:gap-12 overflow-hidden`}>
                 <div
                   className="flex-1 self-stretch min-w-0 min-h-0 flex items-center justify-center"
                   style={{ containerType: 'size' }}
                 >
                   <div
                     className="bg-surface rounded-card border-4 lg:border-8 border-white overflow-hidden"
                     style={{ width: '100cqmin', height: '100cqmin' }}
                   >
                     <div
                       ref={letterGridRef}
                       data-testid="findtheword-letter-grid"
                       onPointerDown={handleStart}
                       onPointerMove={handleMove}
                       onPointerUp={handleEnd}
                       onPointerCancel={handleCancel}
                       className="relative w-full h-full grid touch-none select-none"
                       style={{
                         gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)`,
                         gridTemplateRows: `repeat(${GRID_SIZE}, 1fr)`,
                       }}
                     >
                       <svg
                         data-testid="findtheword-selection-overlay"
                         className="absolute inset-0 w-full h-full pointer-events-none z-[5]"
                         viewBox={`0 0 ${SVG_VIEWBOX_SIZE} ${SVG_VIEWBOX_SIZE}`}
                         aria-hidden="true"
                       >
                         {foundPaths.map((path, i) => (
                           <SelectionPill
                             key={`${path.word}-${i}`}
                             start={path.start}
                             end={path.end}
                             isSuccess={true}
                             testId="findtheword-found-pill"
                           />
                         ))}
                         {selection && (
                           <SelectionPill
                             start={selection.start}
                             end={selection.end}
                             isSuccess={false}
                             testId="findtheword-active-pill"
                           />
                         )}
                       </svg>
                       {grid.map((row, r) => row.map((letter, c) => (
                         <div
                           key={`${r}-${c}`}
                           className={`flex items-center justify-center font-black leading-none text-text z-10 pointer-events-none transition-opacity ${isDragging ? 'opacity-40' : ''}`}
                           style={{ fontSize: 'clamp(0.75rem, 4.8cqmin, 2.5rem)' }}
                         >
                           {letter}
                         </div>
                       )))}
                     </div>
                   </div>
                 </div>
  
                 {!isMobile ? (
                   <div className="w-[300px] shrink-0 h-full flex flex-col gap-4 lg:gap-6">
                      <div className="flex-1 bg-surface/80 backdrop-blur-md rounded-card p-4 lg:p-8 border-card border-border  flex flex-col overflow-hidden">
                         <div className="flex items-center justify-between mb-4 lg:mb-6 border-b-2 border-border pb-2 lg:pb-4">
                            <h4 className="text-[8px] lg:text-[10px] font-black text-primary/70 uppercase tracking-widest">
                              <FormattedMessage id="findtheword.label.bank" />
                            </h4>
                            <span className="px-2 lg:px-3 py-0.5 lg:py-1 bg-dark-bg text-white rounded-lg text-[8px] lg:text-[10px] font-black tabular-nums">{foundWords.length}/{targetWords.length}</span>
                         </div>
                         <div className={`flex-1 overflow-y-auto no-scrollbar grid grid-cols-1 gap-2`}>
                            {targetWords.map((word, i) => (
                              <div key={i} className={`p-2 lg:p-4 rounded-xl font-black text-[10px] lg:text-sm uppercase tracking-widest transition-all ${foundWords.includes(word) ? 'bg-emerald-500 text-white line-through opacity-50' : 'bg-surface text-neutral-400 border-2 border-border'}`}>
                                {word}
                              </div>
                            ))}
                         </div>
                      </div>
                   </div>
                 ) : (
                   <div className="w-full shrink-0">
                     <button 
                        onClick={() => setIsBankOpen(true)}
                        className="w-full flex items-center justify-between px-8 py-6 bg-surface border-4 border-border rounded-[2rem] active:scale-95 transition-all group"
                      >
                        <div className="flex items-center gap-3">
                           <div className="w-8 h-8 rounded-lg bg-primary/5 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                              <BookOpen size={18} strokeWidth={2.5} />
                           </div>
                           <h4 className="text-[10px] font-black text-text uppercase tracking-widest">
                              <FormattedMessage id="findtheword.label.bank" />
                           </h4>
                        </div>
                        <span className="px-3 py-1 bg-dark-bg text-white rounded-lg text-[10px] font-black tabular-nums">
                          {foundWords.length}/{targetWords.length}
                        </span>
                     </button>
                   </div>
                 )}
              </div>
            ) : (
              <motion.div key="win" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center gap-12">
                 <div className="w-40 h-40 bg-dark-bg rounded-card flex items-center justify-center text-emerald-400  border-8 border-white">
                    <Trophy size={100} strokeWidth={1.5} />
                 </div>
                 <div className="space-y-4 text-center">
                    <h2 className="text-8xl font-black text-text tracking-tighter uppercase leading-none italic">
                      <FormattedMessage id="findtheword.label.done" />
                    </h2>
                    <p className="text-2xl font-black text-primary/70 uppercase tracking-[0.4em]">
                       <FormattedMessage id="findtheword.label.found" />: {targetWords.length}
                    </p>
                 </div>
                 <button onClick={resetTool} className="px-16 py-8 bg-primary text-white rounded-card font-black text-2xl uppercase tracking-widest hover:bg-primary/90 transition-all  flex items-center gap-4 italic">
                    <RotateCcw size={32} strokeWidth={3} /> <FormattedMessage id="typinggame.label.restart" />
                 </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </ToolPanel>

      <ModalDialog
        isOpen={isMobile && isBankOpen}
        onClose={() => setIsBankOpen(false)}
        maxWidthClass="max-w-sm"
        title={
          <span className="text-sm font-black uppercase tracking-widest">
            <FormattedMessage id="findtheword.label.bank" /> ({foundWords.length}/{targetWords.length})
          </span>
        }
      >
        <div className="grid grid-cols-2 gap-2 max-h-[60vh] overflow-y-auto">
          {targetWords.map((word, i) => (
            <div
              key={i}
              className={`p-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all ${
                foundWords.includes(word)
                  ? 'bg-emerald-500 text-white line-through opacity-50'
                  : 'bg-background text-text/70 border-2 border-border'
              }`}
            >
              {word}
            </div>
          ))}
        </div>
      </ModalDialog>
    </div>
  );
};


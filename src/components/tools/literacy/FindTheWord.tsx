import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  RotateCcw,
  Trophy,
  Play,
  X,
  BookOpen
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { audioEngine, speak } from '@utils';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';

import { FormattedMessage } from 'react-intl';
import { ToolPanel, HelpSteps, WordPanel } from '@shared';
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

const HELP_CONTENT = (
  <HelpSteps
    titleId="findtheword.help.title"
    steps={[
      { id: 'findtheword.help.step1' },
      { id: 'findtheword.help.step2' }
    ]}
  />
);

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
  const [gridDimensions, setGridDimensions] = useState<{ width: number; height: number; left: number; top: number } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (status !== 'playing') {
      setGridDimensions(null);
      return;
    }
    
    let observer: ResizeObserver | null = null;
    
    const updateDimensions = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setGridDimensions({
          width: rect.width,
          height: rect.height,
          left: rect.left,
          top: rect.top
        });
      }
    };

    // Use a small delay to ensure AnimatePresence has mounted the component
    const timeoutId = setTimeout(() => {
      if (containerRef.current) {
        observer = new ResizeObserver(updateDimensions);
        observer.observe(containerRef.current);
        window.addEventListener('scroll', updateDimensions, true);
        updateDimensions();
      }
    }, 100);

    return () => {
      clearTimeout(timeoutId);
      observer?.disconnect();
      window.removeEventListener('scroll', updateDimensions, true);
    };
  }, [status]);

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
    if (!containerRef.current) return null;
    const rect = containerRef.current.getBoundingClientRect();

    const { clientX, clientY } = e;
    if (clientX === undefined || clientY === undefined) return null;

    const x = clientX - rect.left;
    const y = clientY - rect.top;
    
    // Account for the visual border size. 
    // Tailwind's border-4/8 are unscaled pixels. They get scaled by ToolPanel.
    // We can get the actual computed border width for maximum accuracy.
    const style = window.getComputedStyle(containerRef.current);
    const borderLeft = parseFloat(style.borderLeftWidth) || 0;
    const borderTop = parseFloat(style.borderTopWidth) || 0;
    const borderRight = parseFloat(style.borderRightWidth) || 0;
    const borderBottom = parseFloat(style.borderBottomWidth) || 0;

    const contentWidth = rect.width - borderLeft - borderRight;
    const contentHeight = rect.height - borderTop - borderBottom;
    
    const relativeX = x - borderLeft;
    const relativeY = y - borderTop;
    
    const cellWidth = contentWidth / GRID_SIZE;
    const cellHeight = contentHeight / GRID_SIZE;
    
    const r = Math.floor(relativeY / cellHeight);
    const c = Math.floor(relativeX / cellWidth);
    
    return { 
      r: Math.max(0, Math.min(GRID_SIZE - 1, r)), 
      c: Math.max(0, Math.min(GRID_SIZE - 1, c))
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

  const getLineStyles = (start: GridCell, end: GridCell, isSuccess = false): React.CSSProperties => {
    if (!start || !end) return {};
    
    const cellWidth = 100 / GRID_SIZE;
    const cellHeight = 100 / GRID_SIZE;
    
    const x1 = (start.c + 0.5) * cellWidth;
    const y1 = (start.r + 0.5) * cellHeight;
    const x2 = (end.c + 0.5) * cellWidth;
    const y2 = (end.r + 0.5) * cellHeight;
    
    // Calculate visually correct angle and distance
    // To handle non-square squashing, we adjust the dy by the aspect ratio of the container if needed
    // But better to ensure the container IS square.
    const dx = x2 - x1;
    const dy = y2 - y1;
    
    // Use actual visual dimensions for angle if available to prevent squashing effects
    let angle = Math.atan2(dy, dx) * (180 / Math.PI);
    let distancePercent = Math.sqrt(dx * dx + dy * dy);

    if (gridDimensions && gridDimensions.width > 0 && gridDimensions.height > 0) {
      const visualDx = dx * (gridDimensions.width / 100);
      const visualDy = dy * (gridDimensions.height / 100);
      angle = Math.atan2(visualDy, visualDx) * (180 / Math.PI);
      // Distance needs to be relative to the width for the horizontal line transform
      distancePercent = Math.sqrt(visualDx * visualDx + visualDy * visualDy) / (gridDimensions.width / 100);
    }
    
    const totalWidthPercent = distancePercent + cellWidth;
    const thicknessPercent = cellHeight * 0.8;

    return {
      left: `${x1}%`,
      top: `${y1}%`,
      width: `${totalWidthPercent}%`,
      transform: `rotate(${angle}deg) translateX(-${(cellWidth / 2) / totalWidthPercent * 100}%)`,
      height: `${thicknessPercent}%`,
      marginTop: `-${thicknessPercent / 2}%`,
      borderRadius: '999px',
      backgroundColor: isSuccess ? 'rgba(16, 185, 129, 0.25)' : 'rgba(79, 70, 229, 0.25)',
      border: isSuccess ? '2px solid rgba(16, 185, 129, 0.6)' : '2px solid rgba(79, 70, 229, 0.6)',
      pointerEvents: 'none',
      position: 'absolute' as const,
      transformOrigin: 'left center',
      zIndex: 5
    };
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
        baseWidth={isMobile ? (status === 'playing' ? 600 : 800) : (isPanelVisible ? 1200 : 1600)} 
        baseHeight={isMobile ? (status === 'playing' ? 1100 : 1000) : 800}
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
                 <button onClick={startActivity} className="px-12 py-6 bg-dark-bg text-white rounded-[2.5rem] font-black text-sm uppercase tracking-widest hover:bg-primary transition-all ">
                    <Play size={24} fill="currentColor" strokeWidth={0} />
                 </button>
              </motion.div>
            ) : status === 'playing' ? (
              <div className={`flex-1 w-full flex ${isMobile ? 'flex-col items-center' : 'flex-row'} gap-6 lg:gap-12 overflow-hidden`}>
                 <div 
                    ref={containerRef}
                    onPointerDown={handleStart}
                    onPointerMove={handleMove}
                    onPointerUp={handleEnd}
                    onPointerCancel={handleCancel}
                    onPointerLeave={handleCancel}
                    className="flex-1 aspect-square max-h-full max-w-full bg-surface rounded-[2rem] lg:rounded-[3rem] border-4 lg:border-8 border-white grid touch-none select-none relative overflow-hidden"
                    style={{ gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)`, gridTemplateRows: `repeat(${GRID_SIZE}, 1fr)` }}
                 >
                    {foundPaths.map((path, i) => (
                      <div key={i} style={getLineStyles(path.start, path.end, true)} />
                    ))}
                    {selection && <div style={getLineStyles(selection.start, selection.end, false)} />}
                    {grid.map((row, r) => row.map((letter, c) => (
                      <div key={`${r}-${c}`} className={`flex items-center justify-center font-black text-2xl lg:text-4xl text-text z-10 pointer-events-none transition-all ${isDragging ? 'opacity-40' : ''}`}>
                        {letter}
                      </div>
                    )))}

                 </div>
  
                 {/* Mobile Word Bank Overlay - Moved outside grid to avoid pointer event interference */}
                 <AnimatePresence>
                    {isMobile && isBankOpen && (
                      <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setIsBankOpen(false)}
                        className="absolute inset-0 z-50 bg-dark-bg/60 backdrop-blur-md flex items-center justify-center p-4"
                      >
                         <motion.div 
                           initial={{ scale: 0.9, y: 20 }}
                           animate={{ scale: 1, y: 0 }}
                           exit={{ scale: 0.9, y: 20 }}
                           className="bg-surface rounded-[2rem] p-6 w-full max-w-xs overflow-hidden flex flex-col"
                           onClick={e => e.stopPropagation()}
                         >
                           <div className="flex items-center justify-between mb-4 border-b-2 border-border pb-2">
                              <h4 className="text-[10px] font-black text-primary/70 uppercase tracking-widest">
                                <FormattedMessage id="findtheword.label.bank" />
                              </h4>
                              <button onClick={() => setIsBankOpen(false)} className="p-1 hover:bg-slate-50 rounded-lg transition-all">
                                <X size={20} className="text-neutral-400" />
                              </button>
                           </div>
                           <div className="flex-1 overflow-y-auto no-scrollbar grid grid-cols-2 gap-2">
                              {targetWords.map((word, i) => (
                                <div key={i} className={`p-3 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all ${foundWords.includes(word) ? 'bg-emerald-500 text-white line-through opacity-50' : 'bg-background text-neutral-400 border-2 border-border'}`}>
                                  {word}
                                </div>
                              ))}
                           </div>
                         </motion.div>
                      </motion.div>
                    )}
                 </AnimatePresence>

                 {!isMobile ? (
                   <div className="w-[300px] h-full flex flex-col gap-4 lg:gap-6">
                      <div className="flex-1 bg-surface/80 backdrop-blur-md rounded-[2rem] lg:rounded-[3rem] p-4 lg:p-8 border-4 border-border  flex flex-col overflow-hidden">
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
                   <div className="w-full">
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
                 <div className="w-40 h-40 bg-dark-bg rounded-[3rem] flex items-center justify-center text-emerald-400  border-8 border-white">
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
                 <button onClick={resetTool} className="px-16 py-8 bg-primary text-white rounded-[2.5rem] font-black text-2xl uppercase tracking-widest hover:bg-primary/90 transition-all  flex items-center gap-4 italic">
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


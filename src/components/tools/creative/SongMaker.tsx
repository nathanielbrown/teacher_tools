import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Play,
  Square,
  Clock,
  Paintbrush,
  Download,
  Minus,
  Plus,
} from 'lucide-react';
import { useIsMobile, useLocalStorage } from '@hooks';
import { ToolPanel, HelpSteps, SettingsPanel } from '@shared';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { audioEngine, exportMidi } from '@utils';
import { INSTRUMENTS, PERCUSSION } from './SongMaker/songData';
import { InstrumentIcon } from './SongMaker/InstrumentIcon';

// 1. Constants
const SCALES = {
  Major: [0, 2, 4, 5, 7, 9, 11],
  Minor: [0, 2, 3, 5, 7, 8, 10],
  Pentatonic: [0, 2, 4, 7, 9],
  Chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

// 2. Config (None)

const HELP_INFO = <HelpSteps italic prefix="songmaker" stepCount={4} />;

// 4. Local Storage (None)

// 5. Classes (None)

// 6. Functions
const midiToFreq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

// 7. Component
export const SongMaker = () => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [selectedInstrument, setSelectedInstrument] = useState(INSTRUMENTS[0]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeStep, setActiveStep] = useState(-1);
  const [activeBar, setActiveBar] = useState(0);
  const [pulseCounts, setPulseCounts] = useState<Record<string, number>>({});
  const gridRef = useRef<HTMLDivElement>(null);
  const isPaintingRef = useRef(false);
  const paintValueRef = useRef<string | null>(null);
  const stepRef = useRef(-1);

  const triggerPulse = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    const uniqueIds = Array.from(new Set(ids));
    setPulseCounts((prev) => {
      const next = { ...prev };
      uniqueIds.forEach((id) => {
        next[id] = (next[id] ?? 0) + 1;
      });
      return next;
    });
  }, []);
  const [config, setConfig] = useLocalStorage('song_maker_config', {
    bars: 2,
    beatsPerBar: 2,
    splits: 2,
    range: 2,
    startNote: 60,
    scale: 'Major'
  });

  const [tempo, setTempo] = useLocalStorage('song_maker_tempo', 120);

  const colsPerBar = config.beatsPerBar * config.splits;
  const cols = config.bars * colsPerBar;
  
  const notes = useMemo(() => {
    const n = [];
    const scaleIntervals = SCALES[config.scale as keyof typeof SCALES];
    for (let o = config.range - 1; o >= 0; o--) {
      for (let i = scaleIntervals.length - 1; i >= 0; i--) {
        n.push(config.startNote + (o * 12) + scaleIntervals[i]);
      }
    }
    return n;
  }, [config]);

  const rows = notes.length + PERCUSSION.length;
  
  const [grid, setGrid] = useLocalStorage<(string | null)[][]>('song_maker_grid', Array(rows).fill(null).map(() => Array(cols).fill(null)));

  // Persistence Effects (Handled by useLocalStorage)

  useEffect(() => {
    setGrid(prev => {
      const newGrid = Array(rows).fill(null).map(() => Array(cols).fill(null));
      for (let r = 0; r < Math.min(prev.length, rows); r++) {
        for (let c = 0; c < Math.min(prev[r].length, cols); c++) {
          newGrid[r][c] = prev[r][c];
        }
      }
      return newGrid;
    });
  }, [rows, cols, setGrid]);

  const resetGrid = useCallback(() => {
    // Reset Config and Tempo
    setConfig({
      bars: 2,
      beatsPerBar: 2,
      splits: 2,
      range: 2,
      startNote: 60,
      scale: 'Major'
    });
    setTempo(120);

    // Calculate default dimensions for immediate grid reset
    const defaultCols = 2 * (2 * 2);
    const defaultRows = (2 * 7) + 5;
    setGrid(Array(defaultRows).fill(null).map(() => Array(defaultCols).fill(null)));
    
    setIsPlaying(false);
    setActiveStep(-1);
    stepRef.current = -1;
    setPulseCounts({});
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme, setConfig, setTempo, setGrid]);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_INFO,
    onReset: resetGrid,
    hasConfig: true,
    actions: null,
  });

  useEffect(() => {
    setIsConfigOpen(false);
  }, [setIsConfigOpen]);

  const handleExportWav = async () => {
    try {
      await audioEngine.exportWav(grid, notes, tempo, config.splits, PERCUSSION);
    } catch (e) {
      console.error("Failed to export WAV", e);
    }
  };

  const handleExportMidi = () => {
    try {
      exportMidi(grid, notes, tempo, config.splits, config.beatsPerBar);
    } catch (e) {
      console.error("Failed to export MIDI", e);
    }
  };

  const applyCellPaint = useCallback(
    (r: number, c: number, value: string | null) => {
      setGrid((prev) => {
        if (!prev[r] || prev[r][c] === value) return prev;
        const newGrid = prev.map((row, idx) => (idx === r ? [...row] : row));
        newGrid[r][c] = value;
        return newGrid;
      });
    },
    [setGrid]
  );

  const handleCellPointerDown = (r: number, c: number) => {
    const isPercussionRow = r >= notes.length;
    const current = grid[r]?.[c] ?? null;
    let nextValue: string | null = null;

    if (isPercussionRow) {
      const perc = PERCUSSION[r - notes.length];
      if (current !== perc.id) {
        nextValue = perc.id;
        audioEngine.playDrum(perc.id);
        triggerPulse([perc.id]);
      }
    } else if (current !== selectedInstrument.id) {
      nextValue = selectedInstrument.id;
      audioEngine.playInstrument(midiToFreq(notes[r]), selectedInstrument.id);
      triggerPulse([selectedInstrument.id]);
    }

    isPaintingRef.current = true;
    paintValueRef.current = nextValue;
    applyCellPaint(r, c, nextValue);
  };

  const handleCellPointerEnter = (r: number, c: number) => {
    if (!isPaintingRef.current) return;
    const isPercussionRow = r >= notes.length;
    const value = paintValueRef.current;
    if (isPercussionRow) {
      const perc = PERCUSSION[r - notes.length];
      const nextPerc = value ? perc.id : null;
      if (grid[r]?.[c] !== nextPerc) {
        if (nextPerc) {
          audioEngine.playDrum(perc.id);
          triggerPulse([perc.id]);
        }
        applyCellPaint(r, c, nextPerc);
      }
    } else {
      const nextNote = value ? selectedInstrument.id : null;
      if (grid[r]?.[c] !== nextNote) {
        if (nextNote) {
          audioEngine.playInstrument(midiToFreq(notes[r]), selectedInstrument.id);
          triggerPulse([selectedInstrument.id]);
        }
        applyCellPaint(r, c, nextNote);
      }
    }
  };

  useEffect(() => {
    const endPaint = () => {
      isPaintingRef.current = false;
      paintValueRef.current = null;
    };
    window.addEventListener('pointerup', endPaint);
    window.addEventListener('pointercancel', endPaint);
    return () => {
      window.removeEventListener('pointerup', endPaint);
      window.removeEventListener('pointercancel', endPaint);
    };
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    if (isPlaying) {
      const stepSeconds = 60 / tempo / config.splits;
      const interval = stepSeconds * 1000;
      const noteDuration = Math.max(0.18, Math.min(0.85, stepSeconds * 0.92));
      timer = setInterval(() => {
        const next = (stepRef.current + 1) % cols;
        stepRef.current = next;
        setActiveStep(next);

        const triggeredIds: string[] = [];
        grid.forEach((row, rIdx) => {
          const cellVal = row[next];
          if (!cellVal) return;
          if (rIdx >= notes.length) {
            const perc = PERCUSSION[rIdx - notes.length];
            audioEngine.playDrum(perc.id);
            triggeredIds.push(perc.id);
          } else {
            audioEngine.playInstrument(midiToFreq(notes[rIdx]), cellVal, noteDuration);
            triggeredIds.push(cellVal);
          }
        });

        triggerPulse(triggeredIds);
      }, interval);
    }
    return () => clearInterval(timer);
  }, [isPlaying, tempo, grid, cols, config.splits, notes, triggerPulse]);

  useEffect(() => {
    if (!isPlaying && activeStep !== -1) {
      stepRef.current = -1;
      const timer = setTimeout(() => setActiveStep(-1), 0);
      return () => clearTimeout(timer);
    }
  }, [isPlaying, activeStep]);

  const scrollToBar = (barIdx: number) => {
    setActiveBar(barIdx);
    if (gridRef.current) {
      const barWidth = colsPerBar * 48;
      gridRef.current.scrollTo({
        left: barIdx * barWidth,
        behavior: 'smooth'
      });
    }
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title="Song Settings"
        className="h-full !rounded-main"
        compact
        side="left"
      >
        <div className="space-y-5">
          {/* Bars */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest ml-1">Bars</label>
            <input
              type="number" min="1" max="16" value={config.bars}
              onChange={(e) => setConfig(prev => ({ ...prev, bars: parseInt(e.target.value) || 1 }))}
              className="w-full p-2.5 bg-surface border-2 border-border rounded-xl font-black text-base sm:text-sm text-text outline-none focus:border-indigo-400 transition-colors"
            />
          </div>

          {/* Beats per Bar */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest ml-1">Beats / Bar</label>
            <input
              type="number" min="1" max="16" value={config.beatsPerBar}
              onChange={(e) => setConfig(prev => ({ ...prev, beatsPerBar: parseInt(e.target.value) || 1 }))}
              className="w-full p-2.5 bg-surface border-2 border-border rounded-xl font-black text-base sm:text-sm text-text outline-none focus:border-indigo-400 transition-colors"
            />
          </div>

          {/* Splits */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest ml-1">Splits</label>
            <select
              value={config.splits}
              onChange={(e) => setConfig(prev => ({ ...prev, splits: parseInt(e.target.value) }))}
              className="w-full p-2.5 bg-surface border-2 border-border rounded-xl font-black text-base sm:text-sm text-text outline-none focus:border-indigo-400 transition-colors cursor-pointer appearance-none"
            >
              {[1, 2, 3, 4].map(s => (
                <option key={s} value={s}>{s} {s === 1 ? 'Subdivision' : 'Subdivisions'}</option>
              ))}
            </select>
          </div>

          {/* Range */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest ml-1">Range</label>
            <select
              value={config.range}
              onChange={(e) => setConfig(prev => ({ ...prev, range: parseInt(e.target.value) }))}
              className="w-full p-2.5 bg-surface border-2 border-border rounded-xl font-black text-base sm:text-sm text-text outline-none focus:border-indigo-400 transition-colors cursor-pointer appearance-none"
            >
              {[1, 2, 3].map(o => (
                <option key={o} value={o}>{o} {o === 1 ? 'Octave' : 'Octaves'}</option>
              ))}
            </select>
          </div>

          {/* Start Note */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest ml-1">Start</label>
            <select
              value={config.startNote}
              onChange={(e) => setConfig(prev => ({ ...prev, startNote: parseInt(e.target.value) }))}
              className="w-full p-2.5 bg-surface border-2 border-border rounded-xl font-black text-base sm:text-sm text-text outline-none focus:border-indigo-400 transition-colors cursor-pointer appearance-none"
            >
              <option value={48}>Low</option>
              <option value={60}>Middle</option>
              <option value={72}>High</option>
            </select>
          </div>

          {/* Scale */}
          <div className="space-y-1.5 pb-2">
            <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest ml-1">Scale</label>
            <select
              value={config.scale}
              onChange={(e) => setConfig(prev => ({ ...prev, scale: e.target.value }))}
              className="w-full p-2.5 bg-surface border-2 border-border rounded-xl font-black text-base sm:text-sm text-text outline-none focus:border-indigo-400 transition-colors cursor-pointer appearance-none"
            >
              {Object.keys(SCALES).map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
      </SettingsPanel>

      <ToolPanel baseWidth={isMobile ? 500 : 1200} baseHeight={800} alignTop fluid>
        <div className="flex flex-col lg:flex-row w-full h-full gap-3 lg:gap-6 p-2 sm:p-4 lg:p-6 italic overflow-hidden">
          {/* Palette (Horizontal bar on mobile, Sidebar on desktop) */}
          <div className="w-full lg:w-24 shrink-0 flex flex-row lg:flex-col gap-3 lg:gap-4 p-1.5 lg:py-6 lg:px-2 items-center overflow-x-auto no-scrollbar">
            <div className="hidden lg:flex items-center justify-center mb-2 text-neutral-400">
              <Paintbrush size={24} />
            </div>
            <div className="flex flex-row lg:flex-col gap-2.5 lg:gap-5 shrink-0">
              {INSTRUMENTS.map((inst) => {
                const pulseCount = pulseCounts[inst.id] ?? 0;
                return (
                  <div key={inst.id} className="flex flex-col items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedInstrument(inst)}
                      data-testid={`instrument-btn-${inst.id}`}
                      data-pulse-count={pulseCount}
                      className={`relative w-12 h-12 lg:w-16 lg:h-16 rounded-2xl border-4 transition-all flex items-center justify-center group touch-manipulation ${selectedInstrument.id === inst.id ? 'bg-surface border-primary' : 'bg-surface border-white text-neutral-400 hover:border-primary/20'}`}
                      title={inst.label}
                      aria-label={inst.label}
                    >
                      {pulseCount > 0 && (
                        <motion.span
                          key={`ring-${pulseCount}`}
                          initial={{ scale: 0.92, opacity: 0.75 }}
                          animate={{ scale: 1.32, opacity: 0 }}
                          transition={{ duration: 0.3, ease: 'easeOut' }}
                          className="absolute inset-0 rounded-2xl border-2 pointer-events-none"
                          style={{ borderColor: inst.color }}
                          aria-hidden="true"
                        />
                      )}
                      <motion.div
                        key={pulseCount}
                        initial={pulseCount > 0 ? { scale: 1.26 } : false}
                        animate={{ scale: 1 }}
                        transition={{ type: 'spring', stiffness: 460, damping: 16 }}
                        className="w-8 h-8 lg:w-11 lg:h-11 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110"
                        style={{ backgroundColor: inst.color }}
                      >
                        <InstrumentIcon instrumentId={inst.id} className="text-white" size={isMobile ? 22 : 28} />
                      </motion.div>
                    </button>
                    <span className={`text-[8px] font-black uppercase tracking-[0.15em] text-center leading-none ${selectedInstrument.id === inst.id ? 'text-primary' : 'text-neutral-400'}`}>
                      {inst.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-row lg:flex-col gap-2 lg:mt-4 shrink-0 ml-auto lg:ml-0 lg:w-full">
              <button
                type="button"
                onClick={handleExportMidi}
                className="min-h-[44px] px-3 lg:w-full flex flex-col items-center justify-center py-2 bg-primary/5 text-primary rounded-2xl border-2 border-primary/20 hover:bg-primary/10 hover:border-primary/30 transition-all active:scale-95 group"
                title="Export as MIDI"
              >
                <Download size={16} className="mb-0.5 group-hover:-translate-y-0.5 transition-transform" />
                <span className="text-[8px] font-black uppercase tracking-widest">MIDI</span>
              </button>
              <button
                type="button"
                onClick={handleExportWav}
                className="min-h-[44px] px-3 lg:w-full flex flex-col items-center justify-center py-2 bg-primary/5 text-primary rounded-2xl border-2 border-primary/20 hover:bg-primary/10 hover:border-primary/30 transition-all active:scale-95 group"
                title="Export as WAV Audio"
              >
                <Download size={16} className="mb-0.5 group-hover:-translate-y-0.5 transition-transform" />
                <span className="text-[8px] font-black uppercase tracking-widest">WAV</span>
              </button>
            </div>
          </div>

          {/* Main Tool Area */}
          <div className="flex-1 flex flex-col relative h-full min-w-0 min-h-0 gap-3">
            {/* Top Bar Navigation (kept visible during playback) */}
            <div className="flex gap-2 justify-start sm:justify-center shrink-0 overflow-x-auto no-scrollbar py-1">
              {Array.from({ length: config.bars }).map((_, i) => (
                <button
                  type="button"
                  key={i}
                  onClick={() => scrollToBar(i)}
                  className={`min-h-[36px] px-4 sm:px-6 py-1.5 rounded-full font-black text-xs uppercase tracking-widest transition-all shrink-0 touch-manipulation ${activeBar === i ? 'bg-primary text-white' : 'bg-surface border border-border text-neutral-400 hover:bg-primary/5'}`}
                >
                  Bar {i + 1}
                </button>
              ))}
            </div>

            <div className="flex-1 bg-surface rounded-card border-4 border-white flex flex-col relative overflow-hidden min-h-0">
              {/* Timeline Viewport */}
              <div
                ref={gridRef}
                className="flex-1 overflow-x-auto overflow-y-auto custom-scrollbar relative z-10 select-none"
              >
                <div className="flex min-w-max min-h-full">
                  {/* Note Labels (Sticky Left) */}
                  <div className="w-16 sm:w-20 shrink-0 sticky left-0 z-30 bg-surface/95 backdrop-blur-md border-r-2 border-border flex flex-col py-4">
                    {notes.map((midi, i) => {
                      const name = NOTE_NAMES[midi % 12];
                      const octave = Math.floor(midi / 12) - 1;
                      return (
                        <div key={i} className="h-11 shrink-0 flex flex-col items-center justify-center leading-none">
                          <span className="text-[12px] font-black text-neutral-400">{name}</span>
                          <span className="text-[8px] font-bold text-slate-300 uppercase tracking-widest mt-0.5">{octave > 4 ? 'High' : octave < 4 ? 'Low' : 'Mid'}</span>
                        </div>
                      );
                    })}
                    {PERCUSSION.map((perc, i) => {
                      const percPulse = pulseCounts[perc.id] ?? 0;
                      return (
                        <div
                          key={perc.id}
                          data-testid={`percussion-label-${perc.id}`}
                          data-pulse-count={percPulse}
                          className={`h-11 shrink-0 flex items-center justify-center text-neutral-400
                            ${i === 0 ? 'border-t-4 border-black mt-1' : ''}
                          `}
                        >
                          <motion.div
                            key={percPulse}
                            initial={percPulse > 0 ? { scale: 1.24 } : false}
                            animate={{ scale: 1 }}
                            transition={{ type: 'spring', stiffness: 480, damping: 18 }}
                            className="flex flex-col items-center justify-center gap-0.5"
                          >
                            <InstrumentIcon instrumentId={perc.id} size={16} className="text-neutral-500" />
                            <span className="text-[8px] font-black uppercase tracking-wider leading-none">
                              {perc.label}
                            </span>
                          </motion.div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Music Grid */}
                  <div className="flex-1 flex py-4">
                    {grid[0]?.map((_, c) => {
                      const isBarStart = c % colsPerBar === 0;
                      const barIdx = Math.floor(c / colsPerBar);

                      return (
                        <div
                          key={c}
                          className={`flex flex-col min-w-[44px] sm:min-w-[54px] relative transition-colors duration-200
                            ${activeStep === c ? 'bg-primary/5' : (Math.floor(c / config.splits) % 2 === 1 ? 'bg-slate-100/30' : '')}
                            ${isBarStart && c !== 0 ? 'border-l-4 border-primary/20' : 'border-l border-border'}
                          `}
                        >
                          {isBarStart && (
                            <div className="absolute top-0 left-2 -translate-y-full pt-1 text-[8px] font-black text-indigo-300 uppercase tracking-widest whitespace-nowrap">
                              Bar {barIdx + 1}
                            </div>
                          )}
                          {grid.map((row, r) => {
                            const cellVal = row[c];
                            const isPercussion = r >= notes.length;
                            const isFirstPercussion = r === notes.length;
                            const item = isPercussion ? PERCUSSION[r - notes.length] : INSTRUMENTS.find(i => i.id === cellVal);
                            const isCellPlaying = isPlaying && activeStep === c && Boolean(cellVal);
                            const isLightCell = cellVal === 'hihat' || cellVal === 'symbol';

                            return (
                              <div
                                key={r}
                                data-testid={`song-cell-${r}-${c}`}
                                onPointerDown={(e) => {
                                  if (e.button !== 0 && e.pointerType === 'mouse') return;
                                  handleCellPointerDown(r, c);
                                }}
                                onPointerEnter={() => handleCellPointerEnter(r, c)}
                                className={`h-11 shrink-0 flex items-center justify-center border-b border-border cursor-pointer transition-all relative touch-manipulation
                                  ${!cellVal ? 'hover:bg-slate-50/50' : ''}
                                  ${isFirstPercussion ? 'border-t-4 border-black mt-1' : ''}
                                `}
                              >
                                {cellVal && (
                                  <motion.div
                                    initial={{ scale: 0 }}
                                    animate={isCellPlaying ? { scale: [1, 1.18, 1] } : { scale: 1 }}
                                    transition={
                                      isCellPlaying
                                        ? { duration: 0.22, ease: 'easeOut' }
                                        : { type: 'spring', stiffness: 420, damping: 24 }
                                    }
                                    data-playing={isCellPlaying ? 'true' : 'false'}
                                    className={`w-full h-full flex items-center justify-center ${isCellPlaying ? 'relative z-20 brightness-110' : ''}`}
                                    style={{ backgroundColor: item?.color }}
                                  >
                                    <InstrumentIcon
                                      instrumentId={cellVal}
                                      className={isLightCell ? 'text-slate-700/80' : 'text-white/85'}
                                      size={18}
                                    />
                                  </motion.div>
                                )}
                                {activeStep === c && !cellVal && (
                                  <div className="absolute inset-0 bg-primary/10 pointer-events-none" />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Control Bar */}
            <div className="bg-surface p-3 sm:p-4 rounded-card border-4 border-white flex flex-wrap sm:flex-nowrap items-center gap-3 sm:gap-6 shrink-0">
              {/* Play Button */}
              <button
                type="button"
                onClick={() => { setIsPlaying(!isPlaying); audioEngine.playTick(settings.soundTheme); }}
                className={`min-h-[44px] flex items-center gap-2 sm:gap-3 px-5 sm:px-8 py-2.5 sm:py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all active:scale-95 shrink-0 touch-manipulation ${isPlaying ? 'bg-rose-500 text-white' : 'bg-primary text-white hover:bg-primary/90'}`}
              >
                {isPlaying ? <><Square size={16} fill="currentColor" /> Stop</> : <><Play size={16} fill="currentColor" /> Play</>}
              </button>

              {/* Tempo Control */}
              <div className="flex-1 min-w-[200px] flex items-center gap-2 sm:gap-4 sm:border-l-2 sm:border-border sm:pl-6">
                <div className="hidden sm:flex items-center gap-2 text-neutral-400 uppercase tracking-widest text-[10px] font-black shrink-0">
                  <Clock size={16} />
                  Tempo
                </div>
                <button
                  type="button"
                  onClick={() => setTempo((prev) => Math.max(60, prev - 5))}
                  aria-label="Decrease tempo"
                  className="w-9 h-9 rounded-xl border-2 border-border bg-surface-muted flex items-center justify-center text-text/70 hover:border-primary/40 active:scale-95 shrink-0 touch-manipulation"
                >
                  <Minus size={14} />
                </button>
                <div className="flex-1 h-10 flex items-center">
                  <input
                    type="range" min="60" max="200" value={tempo}
                    onChange={(e) => setTempo(parseInt(e.target.value))}
                    aria-label="Tempo slider"
                    className="w-full h-2 bg-surface-muted rounded-full appearance-none cursor-pointer accent-indigo-600"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setTempo((prev) => Math.min(200, prev + 5))}
                  aria-label="Increase tempo"
                  className="w-9 h-9 rounded-xl border-2 border-border bg-surface-muted flex items-center justify-center text-text/70 hover:border-primary/40 active:scale-95 shrink-0 touch-manipulation"
                >
                  <Plus size={14} />
                </button>
                <span className="text-xl sm:text-2xl font-black text-primary italic tabular-nums leading-none w-10 sm:w-12 text-right shrink-0">{tempo}</span>
              </div>
            </div>
          </div>
        </div>
      </ToolPanel>
    </div>
  );
};


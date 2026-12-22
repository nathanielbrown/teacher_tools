import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import confetti from 'canvas-confetti';
import {
  Check,
  Download,
  FlipHorizontal2,
  LayoutGrid,
  Lightbulb,
  RotateCcw,
  RotateCw,
  Star,
  Undo2,
} from 'lucide-react';
import { HelpSteps, SettingsPanel, SettingsToggle, ToolPanel } from '@shared';
import { useIsMobile, useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, downloadDataUrl } from '@utils';
import { TangramCanvas } from './TangramBuilder/TangramCanvas';
import {
  BOARD_ORIGIN_X,
  BOARD_ORIGIN_Y,
  DEFAULT_TANGRAM_SETTINGS,
  PALETTES,
  PIECE_META,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  createTrayPieces,
  evaluatePuzzle,
  getTransformedVertices,
  normalizeAngle,
  unitToSvg,
} from './TangramBuilder/geometry';
import { TANGRAM_PUZZLES, getPuzzleById } from './TangramBuilder/puzzles';
import type {
  PaletteTheme,
  PieceId,
  PieceState,
  PuzzleDifficulty,
  SnapGridMode,
  SymmetryOverlay,
  TangramMode,
  TangramSettings,
} from './TangramBuilder/types';

const HELP_CONTENT = (
  <HelpSteps
    titleId="tangram.help.title"
    titleDefault="How to Use Tangram Builder"
    steps={[
      {
        id: 'tangram.help.step1',
        defaultMessage: 'Drag any of the <b>7 shapes</b> onto the board to start building.',
      },
      {
        id: 'tangram.help.step2',
        defaultMessage:
          'Drag the <b>round handle</b>, double-tap, or use the buttons to rotate and flip.',
      },
      {
        id: 'tangram.help.step3',
        defaultMessage: 'Tap <b>Hint</b> in Puzzle mode to highlight one piece outline.',
      },
      {
        id: 'tangram.help.step4',
        defaultMessage:
          'Open <b>Settings</b> for grids, symmetry lines, guided lines, and colours.',
      },
    ]}
  />
);

const DIFFICULTY_BADGE_CLASSES: Record<PuzzleDifficulty, string> = {
  starter: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  explorer: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  master: 'bg-purple-500/15 text-purple-700 dark:text-purple-300',
};

export const TangramBuilder: React.FC = () => {
  const intl = useIntl();
  const isMobile = useIsMobile();
  const { settings } = useSettings();

  const [prefs, setPrefs] = useLocalStorage<TangramSettings>(
    'tangram_settings',
    DEFAULT_TANGRAM_SETTINGS
  );
  const [pieces, setPieces] = useState<PieceState[]>(() => createTrayPieces(prefs.mode));
  const [selectedId, setSelectedId] = useState<PieceId | null>(null);
  const [history, setHistory] = useState<PieceState[][]>([]);
  const [hintPieceIndex, setHintPieceIndex] = useState<number | null>(null);
  const [hasCelebrated, setHasCelebrated] = useState(false);

  const zCounterRef = useRef<number>(10);
  const celebratedPuzzleRef = useRef<string | null>(null);

  const activePuzzle = useMemo(
    () => getPuzzleById(prefs.activePuzzleId),
    [prefs.activePuzzleId]
  );

  const evaluation = useMemo(() => {
    if (prefs.mode !== 'puzzle') {
      return {
        isSolved: false,
        coverage: 0,
        spillover: 0,
        overlap: 0,
        unplacedTargetIndex: null,
      };
    }
    return evaluatePuzzle(pieces, activePuzzle.solution);
  }, [prefs.mode, pieces, activePuzzle.solution]);

  const selectedPiece = useMemo(
    () => pieces.find((p) => p.id === selectedId) ?? null,
    [pieces, selectedId]
  );

  const stepDeg = prefs.fineRotation ? 15 : 45;

  const pushHistory = useCallback((snapshot: PieceState[]) => {
    setHistory((prev) => [...prev.slice(-29), snapshot]);
  }, []);

  // Celebrate once when a puzzle becomes solved
  useEffect(() => {
    if (prefs.mode !== 'puzzle' || !evaluation.isSolved) {
      return;
    }
    if (celebratedPuzzleRef.current === activePuzzle.id) return;
    celebratedPuzzleRef.current = activePuzzle.id;
    setHasCelebrated(true);
    setHintPieceIndex(null);

    if (!prefs.solvedIds.includes(activePuzzle.id)) {
      setPrefs((prev) =>
        prev.solvedIds.includes(activePuzzle.id)
          ? prev
          : { ...prev, solvedIds: [...prev.solvedIds, activePuzzle.id] }
      );
    }

    audioEngine.playSuccess(settings.soundTheme);
    confetti({ particleCount: 70, spread: 65, origin: { y: 0.65 } });
  }, [
    prefs.mode,
    prefs.solvedIds,
    evaluation.isSolved,
    activePuzzle.id,
    setPrefs,
    settings.soundTheme,
  ]);

  const handleSelectPiece = useCallback((id: PieceId | null) => {
    setSelectedId(id);
    if (!id) return;
    zCounterRef.current += 1;
    const nextZ = zCounterRef.current;
    setPieces((prev) => prev.map((p) => (p.id === id ? { ...p, zIndex: nextZ } : p)));
  }, []);

  const handleDragStart = useCallback(() => {
    setPieces((current) => {
      pushHistory(current);
      return current;
    });
  }, [pushHistory]);

  const handleMovePiece = useCallback((id: PieceId, x: number, y: number) => {
    setPieces((prev) => prev.map((p) => (p.id === id ? { ...p, x, y } : p)));
  }, []);

  const handleRotatePiece = useCallback((id: PieceId, rotation: number) => {
    setPieces((prev) =>
      prev.map((p) => (p.id === id ? { ...p, rotation: normalizeAngle(rotation) } : p))
    );
  }, []);

  const handleRotateBy = useCallback(
    (id: PieceId, delta: number) => {
      setPieces((prev) => {
        pushHistory(prev);
        return prev.map((p) =>
          p.id === id ? { ...p, rotation: normalizeAngle(p.rotation + delta) } : p
        );
      });
      audioEngine.playTick(settings.soundTheme);
    },
    [pushHistory, settings.soundTheme]
  );

  const handleQuickRotatePiece = useCallback(
    (id: PieceId) => {
      handleRotateBy(id, stepDeg);
    },
    [handleRotateBy, stepDeg]
  );

  const handleFlipPiece = useCallback(
    (id: PieceId) => {
      setPieces((prev) => {
        pushHistory(prev);
        return prev.map((p) => (p.id === id ? { ...p, flipped: !p.flipped } : p));
      });
      audioEngine.playTick(settings.soundTheme);
    },
    [pushHistory, settings.soundTheme]
  );

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setPieces(last);
      audioEngine.playTick(settings.soundTheme);
      return prev.slice(0, -1);
    });
  }, [settings.soundTheme]);

  const handleTidyTray = useCallback(() => {
    setPieces((prev) => {
      pushHistory(prev);
      return createTrayPieces(prefs.mode);
    });
    setSelectedId(null);
    setHintPieceIndex(null);
    setHasCelebrated(false);
    celebratedPuzzleRef.current = null;
    audioEngine.playTick(settings.soundTheme);
  }, [prefs.mode, pushHistory, settings.soundTheme]);

  const handleReset = useCallback(() => {
    setPieces(createTrayPieces(prefs.mode));
    setSelectedId(null);
    setHistory([]);
    setHintPieceIndex(null);
    setHasCelebrated(false);
    celebratedPuzzleRef.current = null;
    audioEngine.playTick(settings.soundTheme);
  }, [prefs.mode, settings.soundTheme]);

  const handleSwitchMode = useCallback(
    (nextMode: TangramMode) => {
      if (nextMode === prefs.mode) return;
      setPrefs((prev) => ({ ...prev, mode: nextMode }));
      setPieces(createTrayPieces(nextMode));
      setSelectedId(null);
      setHistory([]);
      setHintPieceIndex(null);
      setHasCelebrated(false);
      celebratedPuzzleRef.current = null;
      audioEngine.playTick(settings.soundTheme);
    },
    [prefs.mode, setPrefs, settings.soundTheme]
  );

  const handleSelectPuzzle = useCallback(
    (puzzleId: string) => {
      setPrefs((prev) => ({ ...prev, activePuzzleId: puzzleId, mode: 'puzzle' }));
      setPieces(createTrayPieces('puzzle'));
      setSelectedId(null);
      setHistory([]);
      setHintPieceIndex(null);
      setHasCelebrated(false);
      celebratedPuzzleRef.current = null;
      audioEngine.playTick(settings.soundTheme);
    },
    [setPrefs, settings.soundTheme]
  );

  const handleNextPuzzle = useCallback(() => {
    const idx = TANGRAM_PUZZLES.findIndex((p) => p.id === activePuzzle.id);
    const next = TANGRAM_PUZZLES[(idx + 1) % TANGRAM_PUZZLES.length];
    handleSelectPuzzle(next.id);
  }, [activePuzzle.id, handleSelectPuzzle]);

  const handleToggleHint = useCallback(() => {
    if (prefs.mode !== 'puzzle') return;
    if (hintPieceIndex !== null) {
      setHintPieceIndex(null);
      return;
    }
    const targetIdx = evaluation.unplacedTargetIndex ?? 0;
    setHintPieceIndex(targetIdx);
    audioEngine.playTick(settings.soundTheme);
  }, [prefs.mode, hintPieceIndex, evaluation.unplacedTargetIndex, settings.soundTheme]);

  const handleExportPng = useCallback(() => {
    const canvas = document.createElement('canvas');
    canvas.width = STAGE_WIDTH * 2;
    canvas.height = STAGE_HEIGHT * 2;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

    if (prefs.symmetry === 'vertical') {
      ctx.save();
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = '#ec4899';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(BOARD_ORIGIN_X, 16);
      ctx.lineTo(BOARD_ORIGIN_X, STAGE_HEIGHT - 16);
      ctx.stroke();
      ctx.restore();
    } else if (prefs.symmetry === 'horizontal') {
      ctx.save();
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = '#ec4899';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(16, BOARD_ORIGIN_Y);
      ctx.lineTo(STAGE_WIDTH - 16, BOARD_ORIGIN_Y);
      ctx.stroke();
      ctx.restore();
    }

    const paletteColors = PALETTES[prefs.palette];
    const ordered = [...pieces].sort((a, b) => a.zIndex - b.zIndex);
    for (const p of ordered) {
      const verts = getTransformedVertices(p.id, p.x, p.y, p.rotation, p.flipped).map(
        unitToSvg
      );
      if (verts.length === 0) continue;
      ctx.beginPath();
      ctx.moveTo(verts[0].x, verts[0].y);
      for (let i = 1; i < verts.length; i++) ctx.lineTo(verts[i].x, verts[i].y);
      ctx.closePath();
      ctx.fillStyle = paletteColors[p.id];
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    downloadDataUrl(canvas.toDataURL('image/png'), 'tangram-design.png');
    audioEngine.playTick(settings.soundTheme);
  }, [pieces, prefs.palette, prefs.symmetry, settings.soundTheme]);

  // Keyboard shortcuts: Q/Left (-deg), E/Right (+deg), F (flip), Ctrl/Cmd+Z (undo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }

      if (!selectedId) return;
      const lower = e.key.toLowerCase();
      if (lower === 'q' || e.key === 'ArrowLeft') {
        e.preventDefault();
        handleRotateBy(selectedId, -stepDeg);
      } else if (lower === 'e' || e.key === 'ArrowRight') {
        e.preventDefault();
        handleRotateBy(selectedId, stepDeg);
      } else if (lower === 'f') {
        e.preventDefault();
        handleFlipPiece(selectedId);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, stepDeg, handleRotateBy, handleFlipPiece, handleUndo]);

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-2">
        <div className="flex items-center bg-surface-muted border border-border rounded-xl p-0.5">
          <button
            type="button"
            onClick={() => handleSwitchMode('puzzle')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
              prefs.mode === 'puzzle'
                ? 'bg-primary text-white'
                : 'text-text-muted hover:text-text'
            }`}
          >
            <FormattedMessage id="tangram.mode.puzzle" defaultMessage="Puzzles" />
          </button>
          <button
            type="button"
            onClick={() => handleSwitchMode('free')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
              prefs.mode === 'free'
                ? 'bg-primary text-white'
                : 'text-text-muted hover:text-text'
            }`}
          >
            <FormattedMessage id="tangram.mode.free" defaultMessage="Free Build" />
          </button>
        </div>
        {prefs.mode === 'puzzle' && (
          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-black">
            <Star className="w-3.5 h-3.5 fill-current" />
            {prefs.solvedIds.length} / {TANGRAM_PUZZLES.length}
          </span>
        )}
      </div>
    ),
    [prefs.mode, prefs.solvedIds.length, handleSwitchMode]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  const handleSnapFeedback = useCallback(() => {
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const selectedMeta = selectedPiece ? PIECE_META[selectedPiece.id] : null;

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'tangram.config.title',
          defaultMessage: 'Tangram Settings',
        })}
      >
        <div className="space-y-5">
          <div className="space-y-2.5">
            <SettingsToggle
              label={intl.formatMessage({
                id: 'tangram.setting.snap',
                defaultMessage: 'Magnetic Edge Snap',
              })}
              isOn={prefs.snapEnabled}
              onToggle={() => setPrefs((prev) => ({ ...prev, snapEnabled: !prev.snapEnabled }))}
            />
            <SettingsToggle
              label={intl.formatMessage({
                id: 'tangram.setting.guided',
                defaultMessage: 'Show Guided Lines',
              })}
              isOn={prefs.guidedLines}
              onToggle={() => setPrefs((prev) => ({ ...prev, guidedLines: !prev.guidedLines }))}
            />
            <SettingsToggle
              label={intl.formatMessage({
                id: 'tangram.setting.fineRotation',
                defaultMessage: 'Fine Rotation (15°)',
              })}
              isOn={prefs.fineRotation}
              onToggle={() => setPrefs((prev) => ({ ...prev, fineRotation: !prev.fineRotation }))}
            />
          </div>

          <div className="space-y-2">
            <div className="text-xs font-black uppercase tracking-wider text-text-muted">
              <FormattedMessage id="tangram.setting.grid" defaultMessage="Background Grid" />
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['off', 'square', 'triangle'] as SnapGridMode[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setPrefs((prev) => ({ ...prev, grid: g }))}
                  className={`py-2 rounded-xl border text-xs font-bold transition-colors ${
                    prefs.grid === g
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface-muted text-text border-border hover:bg-background'
                  }`}
                >
                  <FormattedMessage
                    id={`tangram.grid.${g}`}
                    defaultMessage={g === 'off' ? 'Off' : g === 'square' ? 'Square' : '45°'}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-black uppercase tracking-wider text-text-muted">
              <FormattedMessage id="tangram.setting.symmetry" defaultMessage="Symmetry Line" />
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['none', 'vertical', 'horizontal'] as SymmetryOverlay[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setPrefs((prev) => ({ ...prev, symmetry: s }))}
                  className={`py-2 rounded-xl border text-xs font-bold transition-colors ${
                    prefs.symmetry === s
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface-muted text-text border-border hover:bg-background'
                  }`}
                >
                  <FormattedMessage
                    id={`tangram.symmetry.${s}`}
                    defaultMessage={
                      s === 'none' ? 'Off' : s === 'vertical' ? 'Vertical' : 'Horizontal'
                    }
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-black uppercase tracking-wider text-text-muted">
              <FormattedMessage id="tangram.setting.palette" defaultMessage="Piece Colours" />
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['bright', 'wood', 'contrast'] as PaletteTheme[]).map((pal) => (
                <button
                  key={pal}
                  type="button"
                  onClick={() => setPrefs((prev) => ({ ...prev, palette: pal }))}
                  className={`py-2 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition-colors ${
                    prefs.palette === pal
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface-muted text-text border-border hover:bg-background'
                  }`}
                >
                  <span className="flex gap-0.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: PALETTES[pal].lt1 }}
                    />
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: PALETTES[pal].mt }}
                    />
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: PALETTES[pal].sq }}
                    />
                  </span>
                  <FormattedMessage
                    id={`tangram.palette.${pal}`}
                    defaultMessage={
                      pal === 'bright' ? 'Bright' : pal === 'wood' ? 'Wood' : 'Contrast'
                    }
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      </SettingsPanel>

      <ToolPanel
        alignTop
        fluid
        baseWidth={isMobile ? 540 : 1200}
        padding={16}
        className="bg-surface text-text border-border"
      >
        <div className="flex-1 flex flex-col w-full h-full min-h-0 overflow-y-auto gap-3 p-3 sm:p-4">
        {/* Puzzle selector strip */}
        {prefs.mode === 'puzzle' && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 shrink-0">
            {TANGRAM_PUZZLES.map((puz) => {
              const isActive = puz.id === activePuzzle.id;
              const isDone = prefs.solvedIds.includes(puz.id);
              return (
                <button
                  key={puz.id}
                  type="button"
                  onClick={() => handleSelectPuzzle(puz.id)}
                  className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
                    isActive
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface-muted text-text border-border hover:bg-background'
                  }`}
                >
                  {isDone && (
                    <Check
                      className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-emerald-500'}`}
                    />
                  )}
                  <FormattedMessage id={`tangram.puzzle.${puz.id}`} defaultMessage={puz.id} />
                  {!isActive && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-black uppercase ${DIFFICULTY_BADGE_CLASSES[puz.difficulty]}`}
                    >
                      <FormattedMessage
                        id={`tangram.difficulty.${puz.difficulty}`}
                        defaultMessage={puz.difficulty}
                      />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Main SVG Stage */}
        <div className="relative flex-1 min-h-[260px] rounded-2xl border border-border bg-background overflow-hidden">
          <TangramCanvas
            pieces={pieces}
            mode={prefs.mode}
            solution={activePuzzle.solution}
            selectedId={selectedId}
            palette={prefs.palette}
            snapEnabled={prefs.snapEnabled}
            guidedLines={prefs.guidedLines}
            fineRotation={prefs.fineRotation}
            grid={prefs.grid}
            symmetry={prefs.symmetry}
            hintPieceIndex={hintPieceIndex}
            isSolved={evaluation.isSolved}
            onSelectPiece={handleSelectPiece}
            onDragStart={handleDragStart}
            onMovePiece={handleMovePiece}
            onRotatePiece={handleRotatePiece}
            onQuickRotatePiece={handleQuickRotatePiece}
            onSnapFeedback={handleSnapFeedback}
          />

          {/* Non-blocking Solved celebration banner */}
          {prefs.mode === 'puzzle' && hasCelebrated && evaluation.isSolved && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-surface border-2 border-emerald-500">
              <Star className="w-5 h-5 text-amber-500 fill-amber-500 shrink-0" />
              <span className="text-sm font-black text-text whitespace-nowrap">
                <FormattedMessage id="tangram.status.solved" defaultMessage="Puzzle Solved!" />
              </span>
              <button
                type="button"
                onClick={handleNextPuzzle}
                className="px-3 py-1 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors whitespace-nowrap"
              >
                <FormattedMessage id="tangram.action.next" defaultMessage="Next Puzzle" />
              </button>
            </div>
          )}
        </div>

        {/* Bottom Control Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          {/* Selected piece math pill */}
          <div className="flex items-center gap-2 min-h-[36px]">
            {selectedMeta ? (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface-muted border border-border text-xs font-bold">
                <span
                  className="w-3 h-3 rounded-sm shrink-0"
                  style={{ backgroundColor: PALETTES[prefs.palette][selectedId!] }}
                />
                <span>
                  <FormattedMessage
                    id={`tangram.piece.${selectedMeta.kind}`}
                    defaultMessage={selectedMeta.kind}
                  />
                </span>
                <span className="text-text-muted">•</span>
                <span className="text-primary font-black">
                  <FormattedMessage
                    id="tangram.label.fraction"
                    defaultMessage="{fraction} of square"
                    values={{ fraction: selectedMeta.fractionLabel }}
                  />
                </span>
              </div>
            ) : (
              <span className="text-xs font-semibold text-text-muted px-2">
                <FormattedMessage
                  id="tangram.label.selectPrompt"
                  defaultMessage="Tap a piece to rotate or flip"
                />
              </span>
            )}
          </div>

          {/* Piece manipulation & tool actions */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={!selectedId}
              onClick={() => selectedId && handleRotateBy(selectedId, -stepDeg)}
              className="flex items-center gap-1 px-2.5 py-2 rounded-xl border border-border bg-surface-muted text-text text-xs font-bold hover:bg-background disabled:opacity-40 transition-colors"
              aria-label={intl.formatMessage({
                id: 'tangram.action.rotateLeft',
                defaultMessage: 'Rotate Left',
              })}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>-{stepDeg}°</span>
            </button>
            <button
              type="button"
              disabled={!selectedId}
              onClick={() => selectedId && handleRotateBy(selectedId, stepDeg)}
              className="flex items-center gap-1 px-2.5 py-2 rounded-xl border border-border bg-surface-muted text-text text-xs font-bold hover:bg-background disabled:opacity-40 transition-colors"
              aria-label={intl.formatMessage({
                id: 'tangram.action.rotateRight',
                defaultMessage: 'Rotate Right',
              })}
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>+{stepDeg}°</span>
            </button>
            <button
              type="button"
              disabled={!selectedId}
              onClick={() => selectedId && handleFlipPiece(selectedId)}
              className="flex items-center gap-1 px-2.5 py-2 rounded-xl border border-border bg-surface-muted text-text text-xs font-bold hover:bg-background disabled:opacity-40 transition-colors"
            >
              <FlipHorizontal2 className="w-3.5 h-3.5" />
              <FormattedMessage id="tangram.action.flip" defaultMessage="Flip" />
            </button>

            {prefs.mode === 'puzzle' && (
              <button
                type="button"
                onClick={handleToggleHint}
                className={`flex items-center gap-1 px-2.5 py-2 rounded-xl border text-xs font-bold transition-colors ${
                  hintPieceIndex !== null
                    ? 'bg-amber-500 text-white border-amber-500'
                    : 'bg-surface-muted text-text border-border hover:bg-background'
                }`}
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <FormattedMessage id="tangram.action.hint" defaultMessage="Hint" />
              </button>
            )}

            <button
              type="button"
              onClick={handleTidyTray}
              className="flex items-center gap-1 px-2.5 py-2 rounded-xl border border-border bg-surface-muted text-text text-xs font-bold hover:bg-background transition-colors"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <FormattedMessage id="tangram.action.tidy" defaultMessage="Tidy" />
            </button>

            <button
              type="button"
              disabled={history.length === 0}
              onClick={handleUndo}
              className="flex items-center gap-1 px-2.5 py-2 rounded-xl border border-border bg-surface-muted text-text text-xs font-bold hover:bg-background disabled:opacity-40 transition-colors"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <FormattedMessage id="tangram.action.undo" defaultMessage="Undo" />
            </button>

            {prefs.mode === 'free' && (
              <button
                type="button"
                onClick={handleExportPng}
                className="flex items-center gap-1 px-3 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:opacity-90 transition-opacity"
              >
                <Download className="w-3.5 h-3.5" />
                <FormattedMessage id="tangram.action.export" defaultMessage="Export PNG" />
              </button>
            )}
          </div>
        </div>
        </div>
      </ToolPanel>
    </div>
  );
};

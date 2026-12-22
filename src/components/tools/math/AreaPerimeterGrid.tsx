import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import confetti from 'canvas-confetti';
import {
  Check,
  Eraser,
  Eye,
  EyeOff,
  Star,
  Trash2,
  Undo2,
} from 'lucide-react';
import {
  HelpSteps,
  RangeSlider,
  SettingsPanel,
  SettingsToggle,
  ToolPanel,
} from '@shared';
import { useIsMobile, useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import { GridBoard } from './AreaPerimeterGrid/GridBoard';
import {
  DEFAULT_AREA_PERIMETER_SETTINGS,
  GRID_CHALLENGES,
  GRID_DIMENSIONS,
  cloneGrid,
  computeShapeMetrics,
  createArrayGrid,
  createEmptyGrid,
  createPresetGrid,
  createStarterGrid,
  getChallengeById,
} from './AreaPerimeterGrid/gridLogic';
import type {
  AreaPerimeterSettings,
  CellValue,
  GridMode,
  GridPresetSize,
  PaintBrush,
  ShapePreset,
  UnitLabel,
} from './AreaPerimeterGrid/types';

const HELP_CONTENT = (
  <HelpSteps
    titleId="areaperimeter.help.title"
    titleDefault="How to Use Area & Perimeter Grid"
    steps={[
      {
        id: 'areaperimeter.help.step1',
        defaultMessage:
          'Tap or drag squares on the grid to paint shapes with <b>Shape A</b> or <b>Shape B</b>.',
      },
      {
        id: 'areaperimeter.help.step2',
        defaultMessage:
          'Watch the bold border and live <b>Area</b> and <b>Perimeter</b> readouts update.',
      },
      {
        id: 'areaperimeter.help.step3',
        defaultMessage:
          'Switch to <b>Challenges</b> for guided goals, or <b>Arrays</b> to split multiplication facts.',
      },
      {
        id: 'areaperimeter.help.step4',
        defaultMessage:
          'Open <b>Settings</b> to change grid size, units, side lengths, or square numbers.',
      },
    ]}
  />
);

export const AreaPerimeterGrid: React.FC = () => {
  const intl = useIntl();
  const isMobile = useIsMobile();
  const { settings } = useSettings();

  const [prefs, setPrefs] = useLocalStorage<AreaPerimeterSettings>(
    'area_perimeter_settings',
    DEFAULT_AREA_PERIMETER_SETTINGS
  );

  const dims = GRID_DIMENSIONS[prefs.gridSize];
  const [grid, setGrid] = useState<CellValue[][]>(() =>
    createStarterGrid(dims.rows, dims.cols)
  );
  const [brush, setBrush] = useState<PaintBrush>(1);
  const [history, setHistory] = useState<CellValue[][][]>([]);
  const [hideAnswers, setHideAnswers] = useState(false);

  // Array & Distributive Lab state
  const [arrayRows, setArrayRows] = useState(4);
  const [arrayCols, setArrayCols] = useState(7);
  const [splitCol, setSplitCol] = useState(5);

  const celebratedRef = useRef<string | null>(null);

  const effectiveGrid = useMemo(() => {
    if (prefs.mode === 'array') {
      const safeSplit = Math.min(arrayCols - 1, splitCol);
      return createArrayGrid(dims.rows, dims.cols, arrayRows, arrayCols, safeSplit);
    }
    return grid;
  }, [prefs.mode, grid, dims.rows, dims.cols, arrayRows, arrayCols, splitCol]);

  const combined = useMemo(
    () => computeShapeMetrics(effectiveGrid, 'all'),
    [effectiveGrid]
  );
  const shapeA = useMemo(() => computeShapeMetrics(effectiveGrid, 1), [effectiveGrid]);
  const shapeB = useMemo(() => computeShapeMetrics(effectiveGrid, 2), [effectiveGrid]);

  const activeChallenge = useMemo(
    () => getChallengeById(prefs.activeChallengeId),
    [prefs.activeChallengeId]
  );

  const isChallengeSolved = useMemo(() => {
    if (prefs.mode !== 'challenge') return false;
    return activeChallenge.check(combined, shapeA, shapeB);
  }, [prefs.mode, activeChallenge, combined, shapeA, shapeB]);

  useEffect(() => {
    if (prefs.mode !== 'challenge' || !isChallengeSolved) return;
    if (celebratedRef.current === activeChallenge.id) return;
    celebratedRef.current = activeChallenge.id;

    if (!prefs.solvedIds.includes(activeChallenge.id)) {
      setPrefs((prev) =>
        prev.solvedIds.includes(activeChallenge.id)
          ? prev
          : { ...prev, solvedIds: [...prev.solvedIds, activeChallenge.id] }
      );
    }

    audioEngine.playSuccess(settings.soundTheme);
    confetti({ particleCount: 65, spread: 60, origin: { y: 0.65 } });
  }, [
    prefs.mode,
    prefs.solvedIds,
    isChallengeSolved,
    activeChallenge.id,
    setPrefs,
    settings.soundTheme,
  ]);

  const unitSuffix =
    prefs.unit === 'units'
      ? intl.formatMessage({ id: 'areaperimeter.unit.short.units', defaultMessage: 'u' })
      : prefs.unit;

  const pushHistory = useCallback((snapshot: CellValue[][]) => {
    setHistory((prev) => [...prev.slice(-24), cloneGrid(snapshot)]);
  }, []);

  const handlePaintStart = useCallback(() => {
    setGrid((current) => {
      pushHistory(current);
      return current;
    });
  }, [pushHistory]);

  const handlePaintCell = useCallback((row: number, col: number, value: CellValue) => {
    setGrid((prev) => {
      if (prev[row]?.[col] === value) return prev;
      const next = cloneGrid(prev);
      next[row][col] = value;
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setGrid(last);
      audioEngine.playTick(settings.soundTheme);
      return prev.slice(0, -1);
    });
  }, [settings.soundTheme]);

  const handleClear = useCallback(() => {
    setGrid((prev) => {
      pushHistory(prev);
      return createEmptyGrid(dims.rows, dims.cols);
    });
    celebratedRef.current = null;
    audioEngine.playTick(settings.soundTheme);
  }, [dims.rows, dims.cols, pushHistory, settings.soundTheme]);

  const handleStampPreset = useCallback(
    (preset: ShapePreset) => {
      setGrid((prev) => {
        pushHistory(prev);
        return createPresetGrid(preset, dims.rows, dims.cols);
      });
      audioEngine.playTick(settings.soundTheme);
    },
    [dims.rows, dims.cols, pushHistory, settings.soundTheme]
  );

  const handleGridSizeChange = useCallback(
    (size: GridPresetSize) => {
      const nextDims = GRID_DIMENSIONS[size];
      setPrefs((prev) => ({ ...prev, gridSize: size }));
      setGrid(
        prefs.mode === 'challenge'
          ? createEmptyGrid(nextDims.rows, nextDims.cols)
          : createStarterGrid(nextDims.rows, nextDims.cols)
      );
      setHistory([]);
      celebratedRef.current = null;
    },
    [prefs.mode, setPrefs]
  );

  const handleSwitchMode = useCallback(
    (nextMode: GridMode) => {
      if (nextMode === prefs.mode) return;
      setPrefs((prev) => ({ ...prev, mode: nextMode }));
      setHistory([]);
      celebratedRef.current = null;
      if (nextMode === 'challenge') {
        setGrid(createEmptyGrid(dims.rows, dims.cols));
        setBrush(1);
        setHideAnswers(false);
      } else if (nextMode === 'explore') {
        setGrid(createStarterGrid(dims.rows, dims.cols));
      }
      audioEngine.playTick(settings.soundTheme);
    },
    [prefs.mode, dims.rows, dims.cols, setPrefs, settings.soundTheme]
  );

  const handleSelectChallenge = useCallback(
    (challengeId: string) => {
      setPrefs((prev) => ({ ...prev, activeChallengeId: challengeId, mode: 'challenge' }));
      setGrid(createEmptyGrid(dims.rows, dims.cols));
      setBrush(1);
      setHistory([]);
      celebratedRef.current = null;
      audioEngine.playTick(settings.soundTheme);
    },
    [dims.rows, dims.cols, setPrefs, settings.soundTheme]
  );

  const handleNextChallenge = useCallback(() => {
    const idx = GRID_CHALLENGES.findIndex((ch) => ch.id === activeChallenge.id);
    const next = GRID_CHALLENGES[(idx + 1) % GRID_CHALLENGES.length];
    handleSelectChallenge(next.id);
  }, [activeChallenge.id, handleSelectChallenge]);

  const handleReset = useCallback(() => {
    setHistory([]);
    celebratedRef.current = null;
    setHideAnswers(false);
    setBrush(1);
    if (prefs.mode === 'explore') {
      setGrid(createStarterGrid(dims.rows, dims.cols));
    } else if (prefs.mode === 'challenge') {
      setGrid(createEmptyGrid(dims.rows, dims.cols));
    } else {
      setArrayRows(4);
      setArrayCols(7);
      setSplitCol(5);
    }
    audioEngine.playTick(settings.soundTheme);
  }, [prefs.mode, dims.rows, dims.cols, settings.soundTheme]);

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-2">
        <div className="flex items-center bg-surface-muted border border-border rounded-xl p-0.5">
          {(['explore', 'challenge', 'array'] as GridMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => handleSwitchMode(m)}
              className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                prefs.mode === m
                  ? 'bg-primary text-white'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              <FormattedMessage id={`areaperimeter.mode.${m}`} defaultMessage={m} />
            </button>
          ))}
        </div>
        {prefs.mode === 'challenge' && (
          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-black">
            <Star className="w-3.5 h-3.5 fill-current" />
            {prefs.solvedIds.length} / {GRID_CHALLENGES.length}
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

  const safeSplit = Math.min(arrayCols - 1, splitCol);
  const leftArea = arrayRows * (safeSplit > 0 ? safeSplit : arrayCols);
  const rightArea = safeSplit > 0 ? arrayRows * (arrayCols - safeSplit) : 0;

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'areaperimeter.config.title',
          defaultMessage: 'Grid Settings',
        })}
      >
        <div className="space-y-5">
          <div className="space-y-2">
            <div className="text-xs font-black uppercase tracking-wider text-text-muted">
              <FormattedMessage id="areaperimeter.setting.size" defaultMessage="Grid Size" />
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['small', 'medium', 'large'] as GridPresetSize[]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => handleGridSizeChange(sz)}
                  className={`py-2 rounded-xl border text-xs font-bold transition-colors ${
                    prefs.gridSize === sz
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface-muted text-text border-border hover:bg-background'
                  }`}
                >
                  <FormattedMessage
                    id={`areaperimeter.size.${sz}`}
                    defaultMessage={`${GRID_DIMENSIONS[sz].cols}×${GRID_DIMENSIONS[sz].rows}`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-black uppercase tracking-wider text-text-muted">
              <FormattedMessage id="areaperimeter.setting.unit" defaultMessage="Units" />
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['units', 'cm', 'm'] as UnitLabel[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setPrefs((prev) => ({ ...prev, unit: u }))}
                  className={`py-2 rounded-xl border text-xs font-bold transition-colors ${
                    prefs.unit === u
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface-muted text-text border-border hover:bg-background'
                  }`}
                >
                  <FormattedMessage id={`areaperimeter.unit.${u}`} defaultMessage={u} />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <SettingsToggle
              label={intl.formatMessage({
                id: 'areaperimeter.setting.dimensions',
                defaultMessage: 'Show Side Lengths',
              })}
              isOn={prefs.showDimensions}
              onToggle={() =>
                setPrefs((prev) => ({ ...prev, showDimensions: !prev.showDimensions }))
              }
            />
            <SettingsToggle
              label={intl.formatMessage({
                id: 'areaperimeter.setting.cellNumbers',
                defaultMessage: 'Number Each Square',
              })}
              isOn={prefs.showCellNumbers}
              onToggle={() =>
                setPrefs((prev) => ({ ...prev, showCellNumbers: !prev.showCellNumbers }))
              }
            />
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
        {/* Challenge Selector Strip */}
        {prefs.mode === 'challenge' && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 shrink-0">
            {GRID_CHALLENGES.map((ch, idx) => {
              const isActive = ch.id === activeChallenge.id;
              const isDone = prefs.solvedIds.includes(ch.id);
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => handleSelectChallenge(ch.id)}
                  className={`shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs font-black transition-colors ${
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
                  <span>#{idx + 1}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Challenge Prompt Banner */}
        {prefs.mode === 'challenge' && (
          <div
            data-testid="challenge-banner"
            className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl border-2 shrink-0 ${
              isChallengeSolved
                ? 'bg-emerald-500/15 border-emerald-500'
                : 'bg-surface-muted border-border'
            }`}
          >
            <div className="text-sm font-bold text-text">
              <FormattedMessage
                id={`areaperimeter.challenge.${activeChallenge.id}`}
                defaultMessage={activeChallenge.id}
              />
            </div>
            {isChallengeSolved ? (
              <button
                type="button"
                onClick={handleNextChallenge}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-black hover:bg-emerald-700 transition-colors"
              >
                <Star className="w-3.5 h-3.5 fill-current" />
                <FormattedMessage
                  id="areaperimeter.action.nextChallenge"
                  defaultMessage="Next Challenge"
                />
              </button>
            ) : (
              <div className="flex items-center gap-2 text-xs font-black tabular-nums">
                <span className="px-2.5 py-1 rounded-lg bg-surface border border-border">
                  A: {combined.area} {unitSuffix}²
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-surface border border-border">
                  P: {combined.perimeter} {unitSuffix}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Explore & Challenge Toolbar */}
        {prefs.mode !== 'array' && (
          <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setBrush(1)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
                  brush === 1
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-surface-muted text-text border-border'
                }`}
              >
                <span className="w-3 h-3 rounded-sm bg-emerald-400 border border-white/60" />
                <FormattedMessage id="areaperimeter.brush.a" defaultMessage="Shape A" />
              </button>
              {(prefs.mode === 'explore' || activeChallenge.allowTwoColors) && (
                <button
                  type="button"
                  onClick={() => setBrush(2)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
                    brush === 2
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-surface-muted text-text border-border'
                  }`}
                >
                  <span className="w-3 h-3 rounded-sm bg-indigo-400 border border-white/60" />
                  <FormattedMessage id="areaperimeter.brush.b" defaultMessage="Shape B" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setBrush(0)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
                  brush === 0
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-surface-muted text-text border-border'
                }`}
              >
                <Eraser className="w-3.5 h-3.5" />
                <FormattedMessage id="areaperimeter.brush.erase" defaultMessage="Erase" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {prefs.mode === 'explore' && (
                <>
                  {(['rect4x3', 'square5x5', 'lshape'] as ShapePreset[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handleStampPreset(p)}
                      className="px-2.5 py-1.5 rounded-xl border border-border bg-surface-muted text-text text-xs font-bold hover:bg-background transition-colors"
                    >
                      <FormattedMessage
                        id={`areaperimeter.preset.${p}`}
                        defaultMessage={p}
                      />
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setHideAnswers((h) => !h)}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
                      hideAnswers
                        ? 'bg-amber-500 text-white border-amber-500'
                        : 'bg-surface-muted text-text border-border hover:bg-background'
                    }`}
                  >
                    {hideAnswers ? (
                      <Eye className="w-3.5 h-3.5" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5" />
                    )}
                    <FormattedMessage
                      id={hideAnswers ? 'areaperimeter.action.show' : 'areaperimeter.action.hide'}
                      defaultMessage={hideAnswers ? 'Show' : 'Hide'}
                    />
                  </button>
                </>
              )}
              <button
                type="button"
                disabled={history.length === 0}
                onClick={handleUndo}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-border bg-surface-muted text-text text-xs font-bold hover:bg-background disabled:opacity-40 transition-colors"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <FormattedMessage id="areaperimeter.action.undo" defaultMessage="Undo" />
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-border bg-surface-muted text-text text-xs font-bold hover:bg-background transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <FormattedMessage id="areaperimeter.action.clear" defaultMessage="Clear" />
              </button>
            </div>
          </div>
        )}

        {/* Main Grid Canvas */}
        <div className="flex-1 min-h-[240px] rounded-2xl border border-border bg-background p-2 flex items-center justify-center">
          <GridBoard
            grid={effectiveGrid}
            brush={brush}
            interactive={prefs.mode !== 'array'}
            showDimensions={prefs.showDimensions}
            showCellNumbers={prefs.showCellNumbers}
            hideAnswers={hideAnswers}
            segments={combined.segments}
            onPaintStart={handlePaintStart}
            onPaintCell={handlePaintCell}
          />
        </div>

        {/* Bottom Readouts (Explore & Challenge) */}
        {prefs.mode !== 'array' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
            <div className="p-3 rounded-2xl border border-border bg-surface-muted text-center">
              <div className="text-[11px] font-black uppercase tracking-wider text-text-muted">
                <FormattedMessage id="areaperimeter.label.area" defaultMessage="Area" />
              </div>
              <div
                data-testid="readout-area"
                className="text-2xl font-black tabular-nums text-emerald-600"
              >
                {hideAnswers ? '?' : `${combined.area} ${unitSuffix}²`}
              </div>
            </div>
            <div className="p-3 rounded-2xl border border-border bg-surface-muted text-center">
              <div className="text-[11px] font-black uppercase tracking-wider text-text-muted">
                <FormattedMessage id="areaperimeter.label.perimeter" defaultMessage="Perimeter" />
              </div>
              <div
                data-testid="readout-perimeter"
                className="text-2xl font-black tabular-nums text-primary"
              >
                {hideAnswers ? '?' : `${combined.perimeter} ${unitSuffix}`}
              </div>
            </div>
            {shapeA.area > 0 && shapeB.area > 0 ? (
              <>
                <div className="p-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-center">
                  <div className="text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    <FormattedMessage id="areaperimeter.brush.a" defaultMessage="Shape A" />
                  </div>
                  <div className="text-lg font-black tabular-nums">
                    {hideAnswers ? '?' : `A ${shapeA.area} • P ${shapeA.perimeter}`}
                  </div>
                </div>
                <div className="p-3 rounded-2xl border border-indigo-500/30 bg-indigo-500/10 text-center">
                  <div className="text-[11px] font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                    <FormattedMessage id="areaperimeter.brush.b" defaultMessage="Shape B" />
                  </div>
                  <div className="text-lg font-black tabular-nums">
                    {hideAnswers ? '?' : `A ${shapeB.area} • P ${shapeB.perimeter}`}
                  </div>
                </div>
              </>
            ) : (
              <div className="col-span-2 p-3 rounded-2xl border border-border bg-surface-muted flex items-center justify-center text-center">
                {hideAnswers ? (
                  <span className="text-sm font-black text-text-muted">? × ? = ?</span>
                ) : combined.isRectangle ? (
                  <span className="text-sm sm:text-base font-black text-text tabular-nums">
                    <FormattedMessage
                      id="areaperimeter.label.rectFormula"
                      defaultMessage="Rectangle: {w} × {h} = {area} {unit}²"
                      values={{
                        w: combined.width,
                        h: combined.height,
                        area: combined.area,
                        unit: unitSuffix,
                      }}
                    />
                  </span>
                ) : (
                  <span className="text-xs font-bold text-text-muted">
                    <FormattedMessage
                      id={
                        combined.area === 0
                          ? 'areaperimeter.label.emptyHint'
                          : combined.isConnected
                          ? 'areaperimeter.label.customShape'
                          : 'areaperimeter.label.disconnected'
                      }
                      defaultMessage={
                        combined.area === 0
                          ? 'Paint squares to measure area & perimeter'
                          : combined.isConnected
                          ? 'Composite shape'
                          : 'Shapes are separate'
                      }
                    />
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Array & Distributive Law Controls */}
        {prefs.mode === 'array' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 shrink-0 items-center">
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-2xl border border-border bg-surface-muted">
              <RangeSlider
                label={intl.formatMessage({
                  id: 'areaperimeter.array.rows',
                  defaultMessage: 'Rows',
                })}
                value={arrayRows}
                min={1}
                max={dims.rows}
                step={1}
                displayValue={arrayRows}
                onChange={setArrayRows}
              />
              <RangeSlider
                label={intl.formatMessage({
                  id: 'areaperimeter.array.cols',
                  defaultMessage: 'Columns',
                })}
                value={arrayCols}
                min={1}
                max={dims.cols}
                step={1}
                displayValue={arrayCols}
                onChange={(val) => {
                  setArrayCols(val);
                  if (splitCol >= val) setSplitCol(Math.max(0, val - 1));
                }}
              />
              <RangeSlider
                label={intl.formatMessage({
                  id: 'areaperimeter.array.split',
                  defaultMessage: 'Split',
                })}
                value={safeSplit}
                min={0}
                max={Math.max(0, arrayCols - 1)}
                step={1}
                displayValue={safeSplit === 0 ? 'Off' : `${safeSplit} | ${arrayCols - safeSplit}`}
                onChange={setSplitCol}
              />
            </div>

            <div
              data-testid="distributive-equation"
              className="lg:col-span-5 p-3.5 rounded-2xl border-2 border-primary bg-primary/5 text-center space-y-1"
            >
              <div className="text-[11px] font-black uppercase tracking-wider text-text-muted">
                <FormattedMessage
                  id="areaperimeter.array.equationLabel"
                  defaultMessage="Distributive Split"
                />
              </div>
              {safeSplit > 0 ? (
                <div className="text-sm sm:text-base font-black tabular-nums">
                  {arrayRows} × {arrayCols} ={' '}
                  <span className="text-emerald-600">
                    ({arrayRows} × {safeSplit})
                  </span>{' '}
                  +{' '}
                  <span className="text-indigo-600">
                    ({arrayRows} × {arrayCols - safeSplit})
                  </span>{' '}
                  = {leftArea} + {rightArea} = {arrayRows * arrayCols}
                </div>
              ) : (
                <div className="text-base font-black tabular-nums">
                  {arrayRows} × {arrayCols} = {arrayRows * arrayCols}
                </div>
              )}
              <div className="text-xs font-bold text-text-muted tabular-nums">
                <FormattedMessage
                  id="areaperimeter.array.perimeter"
                  defaultMessage="Perimeter: 2 × ({r} + {c}) = {p} {unit}"
                  values={{
                    r: arrayRows,
                    c: arrayCols,
                    p: 2 * (arrayRows + arrayCols),
                    unit: unitSuffix,
                  }}
                />
              </div>
            </div>
          </div>
        )}
        </div>
      </ToolPanel>
    </div>
  );
};

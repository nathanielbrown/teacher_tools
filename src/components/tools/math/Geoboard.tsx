import React, { useCallback, useMemo, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Eye, EyeOff, Minus, Plus, Trash2, Undo2 } from 'lucide-react';
import { HelpSteps, SettingsSection, SettingsToggle, ToolShell } from '@shared';
import { useLocalStorage } from '@hooks';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import { GeoboardCanvas } from './Geoboard/GeoboardCanvas';
import {
  BAND_COLORS,
  buildPegs,
  computeBandMetrics,
  createAddedBand,
  createDefaultGeoboardState,
  createStarterBand,
  formatMetricValue,
} from './Geoboard/geometry';
import type {
  BoardShape,
  GeoboardState,
  GridSize,
  PolygonKind,
  RubberBand,
  SymmetryAxis,
} from './Geoboard/types';

const HELP_CONTENT = (
  <HelpSteps prefix="geoboard" stepCount={4} />
);

const SHAPE_LABELS: Record<PolygonKind, { id: string; defaultMessage: string }> = {
  point: { id: 'geoboard.shape.point', defaultMessage: 'Point' },
  line: { id: 'geoboard.shape.line', defaultMessage: 'Line' },
  crossed: { id: 'geoboard.shape.crossed', defaultMessage: 'Crossed Shape' },
  triangle: { id: 'geoboard.shape.triangle', defaultMessage: 'Triangle' },
  square: { id: 'geoboard.shape.square', defaultMessage: 'Square' },
  rectangle: { id: 'geoboard.shape.rectangle', defaultMessage: 'Rectangle' },
  quad: { id: 'geoboard.shape.quad', defaultMessage: 'Quadrilateral' },
  pentagon: { id: 'geoboard.shape.pentagon', defaultMessage: 'Pentagon' },
  hexagon: { id: 'geoboard.shape.hexagon', defaultMessage: 'Hexagon' },
  polygon: { id: 'geoboard.shape.polygon', defaultMessage: 'Polygon' },
};

const SYMMETRY_LABELS: Record<SymmetryAxis, { id: string; defaultMessage: string }> = {
  none: { id: 'geoboard.symmetry.none', defaultMessage: 'Off' },
  vertical: { id: 'geoboard.symmetry.vertical', defaultMessage: 'Vertical' },
  horizontal: { id: 'geoboard.symmetry.horizontal', defaultMessage: 'Horizontal' },
};

export const Geoboard: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();

  const [state, setState] = useLocalStorage<GeoboardState>(
    'geoboard_state',
    createDefaultGeoboardState()
  );
  const [selectedBandId, setSelectedBandId] = useState<string | null>(
    () => state.bands[0]?.id ?? null
  );
  const [activeColor, setActiveColor] = useState<string>(BAND_COLORS[0]);
  const [history, setHistory] = useState<RubberBand[][]>([]);

  const pegs = useMemo(
    () => buildPegs(state.boardShape, state.gridSize),
    [state.boardShape, state.gridSize]
  );

  const effectiveSelectedId = useMemo(() => {
    if (selectedBandId && state.bands.some((b) => b.id === selectedBandId)) {
      return selectedBandId;
    }
    return state.bands[0]?.id ?? null;
  }, [selectedBandId, state.bands]);

  const selectedBand = useMemo(
    () => state.bands.find((b) => b.id === effectiveSelectedId) ?? null,
    [state.bands, effectiveSelectedId]
  );

  const selectedMetrics = useMemo(() => {
    if (!selectedBand) return null;
    return computeBandMetrics(selectedBand, pegs, state.boardShape, state.gridSize);
  }, [selectedBand, pegs, state.boardShape, state.gridSize]);

  const commitBands = useCallback(
    (updater: (bands: RubberBand[]) => RubberBand[]) => {
      setState((prev) => {
        setHistory((h) => [...h.slice(-29), prev.bands]);
        return { ...prev, bands: updater(prev.bands) };
      });
    },
    [setState]
  );

  const handleUndo = useCallback(() => {
    setHistory((prevHistory) => {
      if (prevHistory.length === 0) return prevHistory;
      const previousBands = prevHistory[prevHistory.length - 1];
      setState((prev) => ({ ...prev, bands: previousBands }));
      return prevHistory.slice(0, -1);
    });
    audioEngine.playTick(settings.soundTheme);
  }, [setState, settings.soundTheme]);

  const handleClearBands = useCallback(() => {
    if (state.bands.length === 0) return;
    commitBands(() => []);
    setSelectedBandId(null);
    audioEngine.playTick(settings.soundTheme);
  }, [state.bands.length, commitBands, settings.soundTheme]);

  const handleReset = useCallback(() => {
    const fresh = createDefaultGeoboardState();
    setState(fresh);
    setHistory([]);
    setSelectedBandId(fresh.bands[0]?.id ?? null);
    setActiveColor(BAND_COLORS[0]);
    audioEngine.playTick(settings.soundTheme);
  }, [setState, settings.soundTheme]);

  const handleBoardModeChange = (boardShape: BoardShape, gridSize: GridSize) => {
    const starter = createStarterBand(boardShape, gridSize, activeColor);
    setState((prev) => ({
      ...prev,
      boardShape,
      gridSize,
      bands: [starter],
    }));
    setHistory([]);
    setSelectedBandId(starter.id);
    audioEngine.playTick(settings.soundTheme);
  };

  const handleAddBand = () => {
    const newBand = createAddedBand(
      state.boardShape,
      state.gridSize,
      activeColor,
      state.bands.length
    );
    commitBands((bands) => [...bands, newBand]);
    setSelectedBandId(newBand.id);
    audioEngine.playTick(settings.soundTheme);
  };

  const handleCreateBandFromDrag = useCallback(
    (bandPegs: number[]) => {
      const newBand: RubberBand = {
        id: `band-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        pegs: bandPegs,
        color: activeColor,
      };
      commitBands((bands) => [...bands, newBand]);
      setSelectedBandId(newBand.id);
    },
    [activeColor, commitBands]
  );

  const handleUpdateBandPegs = useCallback(
    (bandId: string, nextPegs: number[]) => {
      commitBands((bands) =>
        bands.map((b) => (b.id === bandId ? { ...b, pegs: nextPegs } : b))
      );
    },
    [commitBands]
  );

  const handleDeleteSelected = () => {
    if (!selectedBand) return;
    commitBands((bands) => bands.filter((b) => b.id !== selectedBand.id));
    audioEngine.playTick(settings.soundTheme);
  };

  const handleRemoveCorner = () => {
    if (!selectedBand || selectedBand.pegs.length <= 2) return;
    commitBands((bands) =>
      bands.map((b) =>
        b.id === selectedBand.id ? { ...b, pegs: b.pegs.slice(0, -1) } : b
      )
    );
    audioEngine.playTick(settings.soundTheme);
  };

  const handleRecolorSelected = (color: string) => {
    setActiveColor(color);
    if (!selectedBand) return;
    commitBands((bands) =>
      bands.map((b) => (b.id === selectedBand.id ? { ...b, color } : b))
    );
    audioEngine.playTick(settings.soundTheme);
  };

  const canUndo = history.length > 0;
  const hasBands = state.bands.length > 0;

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-2">
        {canUndo && (
          <button
            type="button"
            onClick={handleUndo}
            className="min-h-[36px] flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl font-black text-[10px] uppercase tracking-widest border-2 border-border bg-surface text-text/80 hover:border-primary/40 transition-all active:scale-95"
            aria-label={intl.formatMessage({ id: 'geoboard.action.undo', defaultMessage: 'Undo' })}
          >
            <Undo2 size={14} />
            <span className="hidden sm:inline"><FormattedMessage id="geoboard.action.undo" defaultMessage="Undo" /></span>
          </button>
        )}
        {hasBands && (
          <button
            type="button"
            onClick={handleClearBands}
            className="min-h-[36px] flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl font-black text-[10px] uppercase tracking-widest border-2 border-border bg-surface text-text/80 hover:border-rose-300 hover:text-rose-500 transition-all active:scale-95"
            aria-label={intl.formatMessage({ id: 'geoboard.action.clear', defaultMessage: 'Clear' })}
          >
            <Trash2 size={14} />
            <span className="hidden sm:inline"><FormattedMessage id="geoboard.action.clear" defaultMessage="Clear" /></span>
          </button>
        )}
      </div>
    ),
    [canUndo, hasBands, handleUndo, handleClearBands, intl]
  );

  return (
    <ToolShell
      help={HELP_CONTENT}
      onReset={handleReset}
      actions={headerActions}
      settingsTitle={intl.formatMessage({ id: 'geoboard.settings.title', defaultMessage: 'Settings' })}
      mobileBaseWidth={480}
      desktopBaseWidth={1140}
      padding={24}
      settings={
        <div className="space-y-6">
          {/* Board Type & Size */}
          <SettingsSection
            label={<FormattedMessage id="geoboard.settings.board_size" defaultMessage="Board Size" />}
          >
            <div className="grid grid-cols-2 gap-2">
              {([5, 7, 10] as GridSize[]).map((size) => {
                const active = state.boardShape === 'square' && state.gridSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => handleBoardModeChange('square', size)}
                    className={`py-2.5 rounded-xl border-2 text-xs font-black transition-all ${
                      active
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface text-text/80 border-border hover:border-primary/40'
                    }`}
                  >
                    {size}×{size}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => handleBoardModeChange('circle', 5)}
                className={`py-2.5 rounded-xl border-2 text-xs font-black transition-all ${
                  state.boardShape === 'circle'
                    ? 'bg-primary text-white border-primary'
                    : 'bg-surface text-text/80 border-border hover:border-primary/40'
                }`}
              >
                <FormattedMessage id="geoboard.board.circle" defaultMessage="Circle" />
              </button>
            </div>
          </SettingsSection>

          {/* Symmetry Line */}
          <SettingsSection
            label={<FormattedMessage id="geoboard.settings.symmetry" defaultMessage="Symmetry Line" />}
          >
            <div className="grid grid-cols-3 gap-2">
              {(['none', 'vertical', 'horizontal'] as SymmetryAxis[]).map((axis) => {
                const active = state.symmetryAxis === axis;
                return (
                  <button
                    key={axis}
                    type="button"
                    onClick={() => setState((prev) => ({ ...prev, symmetryAxis: axis }))}
                    className={`py-2 px-1.5 rounded-xl border-2 text-[10px] font-black uppercase tracking-wider transition-all ${
                      active
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface text-text/80 border-border hover:border-primary/40'
                    }`}
                  >
                    <FormattedMessage {...SYMMETRY_LABELS[axis]} />
                  </button>
                );
              })}
            </div>
          </SettingsSection>

          {/* Toggles */}
          <div className="space-y-3">
            <SettingsToggle
              label={<FormattedMessage id="geoboard.settings.grid" defaultMessage="Grid Lines" />}
              isOn={state.showGrid}
              onToggle={() => setState((prev) => ({ ...prev, showGrid: !prev.showGrid }))}
            />
            <SettingsToggle
              label={<FormattedMessage id="geoboard.settings.numbers" defaultMessage="Peg Numbers" />}
              isOn={state.showCoordinates}
              onToggle={() =>
                setState((prev) => ({ ...prev, showCoordinates: !prev.showCoordinates }))
              }
            />
            <SettingsToggle
              label={
                <FormattedMessage
                  id="geoboard.settings.measurements"
                  defaultMessage="Area & Perimeter"
                />
              }
              isOn={state.showMeasurements}
              onToggle={() =>
                setState((prev) => ({ ...prev, showMeasurements: !prev.showMeasurements }))
              }
            />
            <SettingsToggle
              label={<FormattedMessage id="geoboard.settings.fill" defaultMessage="Fill Shapes" />}
              isOn={state.fillBands}
              onToggle={() => setState((prev) => ({ ...prev, fillBands: !prev.fillBands }))}
            />
          </div>
        </div>
      }
    >
        <div className="w-full h-full min-h-0 flex flex-col lg:flex-row gap-4 p-3 sm:p-5 overflow-y-auto lg:overflow-hidden">
          {/* Interactive Board */}
          <div className="flex-1 min-h-0 flex items-center justify-center">
            <GeoboardCanvas
              boardShape={state.boardShape}
              gridSize={state.gridSize}
              pegs={pegs}
              bands={state.bands}
              selectedBandId={effectiveSelectedId}
              activeColor={activeColor}
              showGrid={state.showGrid}
              showCoordinates={state.showCoordinates}
              fillBands={state.fillBands}
              symmetryAxis={state.symmetryAxis}
              onSelectBand={setSelectedBandId}
              onUpdateBandPegs={handleUpdateBandPegs}
              onCreateBand={handleCreateBandFromDrag}
              onPlayTick={() => audioEngine.playTick(settings.soundTheme)}
            />
          </div>

          {/* Side / Bottom Control Dock */}
          <div className="w-full lg:w-72 shrink-0 flex flex-col gap-3">
            {/* Add Band Card */}
            <div className="p-3.5 rounded-2xl bg-surface-muted border-2 border-border space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-text/60">
                  <FormattedMessage id="geoboard.band.color" defaultMessage="Band Color" />
                </span>
                <div className="flex items-center gap-1.5">
                  {BAND_COLORS.map((color) => {
                    const active = (selectedBand?.color ?? activeColor) === color;
                    return (
                      <button
                        key={color}
                        type="button"
                        onClick={() => handleRecolorSelected(color)}
                        aria-label={`Band color ${color}`}
                        style={{ backgroundColor: color }}
                        className={`w-9 h-9 rounded-full border-2 transition-transform ${
                          active ? 'border-text scale-110' : 'border-transparent opacity-80 hover:opacity-100'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={handleAddBand}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-primary text-white text-xs font-black uppercase tracking-wider transition-all active:scale-95"
              >
                <Plus size={16} />
                <FormattedMessage id="geoboard.action.add_band" defaultMessage="Add Band" />
              </button>
            </div>

            {/* Band Selector Chips */}
            {state.bands.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                {state.bands.map((band, idx) => {
                  const active = band.id === effectiveSelectedId;
                  return (
                    <button
                      key={band.id}
                      type="button"
                      onClick={() => setSelectedBandId(band.id)}
                      className={`px-2.5 py-1 rounded-xl border-2 text-xs font-black flex items-center gap-1.5 transition-all ${
                        active
                          ? 'bg-surface border-primary text-text'
                          : 'bg-surface-muted border-border text-text/70'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: band.color }}
                      />
                      <span>#{idx + 1}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Selected Band Measurements */}
            {selectedBand && selectedMetrics ? (
              <div className="p-3.5 rounded-2xl bg-surface-muted border-2 border-border space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: selectedBand.color }}
                    />
                    <span className="text-sm font-black text-text" data-testid="geoboard-shape-name">
                      <FormattedMessage {...SHAPE_LABELS[selectedMetrics.kind]} />
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleDeleteSelected}
                    aria-label={intl.formatMessage({
                      id: 'geoboard.action.delete_band',
                      defaultMessage: 'Delete band',
                    })}
                    className="p-1.5 rounded-lg text-text/50 hover:text-rose-500 hover:bg-surface transition-colors"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                {selectedBand.pegs.length > 2 && (
                  <button
                    type="button"
                    onClick={handleRemoveCorner}
                    className="w-full min-h-[40px] flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-surface border border-border text-xs font-bold text-text/80 hover:border-rose-300 hover:text-rose-500 transition-colors active:scale-95"
                  >
                    <Minus size={14} />
                    <FormattedMessage
                      id="geoboard.action.remove_corner"
                      defaultMessage="Remove Corner"
                    />
                  </button>
                )}

                {state.showMeasurements ? (
                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-2.5 rounded-xl bg-surface border border-border">
                      <span className="text-[10px] font-black uppercase tracking-wider text-text/50 block">
                        <FormattedMessage id="geoboard.metric.area" defaultMessage="Area" />
                      </span>
                      <span className="text-lg font-black text-primary tabular-nums" data-testid="geoboard-area">
                        {selectedMetrics.area === null ? '—' : formatMetricValue(selectedMetrics.area)}
                      </span>
                      {selectedMetrics.area !== null && (
                        <span className="ml-1 text-[10px] font-bold text-text/60">
                          <FormattedMessage id="geoboard.metric.sq" defaultMessage="sq" />
                        </span>
                      )}
                    </div>
                    <div className="p-2.5 rounded-xl bg-surface border border-border">
                      <span className="text-[10px] font-black uppercase tracking-wider text-text/50 block">
                        <FormattedMessage id="geoboard.metric.perimeter" defaultMessage="Perimeter" />
                      </span>
                      <span className="text-lg font-black text-text tabular-nums" data-testid="geoboard-perimeter">
                        {formatMetricValue(selectedMetrics.perimeter)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setState((prev) => ({ ...prev, showMeasurements: true }))
                    }
                    className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-surface border border-border text-xs font-bold text-text/70 hover:text-primary transition-colors"
                  >
                    <Eye size={14} />
                    <FormattedMessage
                      id="geoboard.action.show_measurements"
                      defaultMessage="Show Area & Perimeter"
                    />
                  </button>
                )}

                {state.showMeasurements && (
                  <button
                    type="button"
                    onClick={() =>
                      setState((prev) => ({ ...prev, showMeasurements: false }))
                    }
                    className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-[11px] font-bold text-text/55 hover:text-text transition-colors"
                  >
                    <EyeOff size={13} />
                    <FormattedMessage
                      id="geoboard.action.hide_measurements"
                      defaultMessage="Hide Answers"
                    />
                  </button>
                )}
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-surface-muted border-2 border-border text-center text-xs font-bold text-text/60">
                <FormattedMessage
                  id="geoboard.empty_hint"
                  defaultMessage="Drag between pegs or click Add Band to start."
                />
              </div>
            )}
          </div>
        </div>
    </ToolShell>
  );
};

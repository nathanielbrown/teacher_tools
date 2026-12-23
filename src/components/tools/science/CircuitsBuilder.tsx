import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import confetti from 'canvas-confetti';
import {
  AlertTriangle,
  ArrowLeftRight,
  Battery,
  Check,
  Eraser,
  Fan,
  Gauge,
  Lightbulb,
  Minus,
  MousePointer2,
  ShieldAlert,
  Sparkles,
  Star,
  ToggleRight,
  Trash2,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  HelpSteps,
  RangeSlider,
  SettingsPanel,
  SettingsToggle,
  ToolPanel,
} from '@shared';
import { useAnimationFrame, useIsMobile, useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import { CircuitBoard } from './CircuitsBuilder/CircuitBoard';
import {
  CIRCUIT_CHALLENGES,
  DEFAULT_CIRCUITS_SETTINGS,
  STANDARD_RESISTOR_VALUES,
  createPresetCircuit,
  edgeKey,
  formatResistance,
  getChallengeById,
  makeComponent,
  solveCircuit,
} from './CircuitsBuilder/solver';
import type {
  CircuitComponent,
  CircuitExplosion,
  CircuitLevel,
  CircuitPresetId,
  CircuitTabMode,
  CircuitsSettings,
  ComponentKind,
  EdgeOrientation,
  FlowDirection,
  PaletteTool,
  VisualStyle,
} from './CircuitsBuilder/types';

const HELP_CONTENT = (
  <HelpSteps prefix="circuits" stepCount={4} />
);

const PALETTE_TOOLS: Array<{ id: PaletteTool; icon: React.FC<{ className?: string }> }> = [
  { id: 'select', icon: MousePointer2 },
  { id: 'wire', icon: Minus },
  { id: 'battery', icon: Battery },
  { id: 'bulb', icon: Lightbulb },
  { id: 'led', icon: Sparkles },
  { id: 'motor', icon: Fan },
  { id: 'switch', icon: ToggleRight },
  { id: 'buzzer', icon: Volume2 },
  { id: 'resistor', icon: Zap },
  { id: 'ammeter', icon: Gauge },
  { id: 'voltmeter', icon: Gauge },
  { id: 'fuse', icon: ShieldAlert },
  { id: 'erase', icon: Eraser },
];

const SIMPLE_PRESETS: CircuitPresetId[] = ['simple', 'series', 'parallel'];
const ADVANCED_PRESETS: CircuitPresetId[] = ['simple', 'series', 'parallel', 'divider', 'fuse'];

export const CircuitsBuilder: React.FC = () => {
  const intl = useIntl();
  const isMobile = useIsMobile();
  const { settings } = useSettings();

  const [prefs, setPrefs] = useLocalStorage<CircuitsSettings>(
    'circuits_settings',
    DEFAULT_CIRCUITS_SETTINGS
  );
  const [components, setComponents] = useState<CircuitComponent[]>(() =>
    createPresetCircuit('simple')
  );
  const [activeTool, setActiveTool] = useState<PaletteTool>('select');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [flowPhase, setFlowPhase] = useState(0);
  const [explosions, setExplosions] = useState<CircuitExplosion[]>([]);

  const celebratedRef = useRef<string | null>(null);
  const explosionSeqRef = useRef(0);

  const solution = useMemo(() => solveCircuit(components), [components]);

  const spawnExplosions = useCallback((ids: string[]) => {
    setComponents((prev) => {
      const idSet = new Set(ids);
      const added: CircuitExplosion[] = [];
      for (const c of prev) {
        if (!idSet.has(c.id)) continue;
        added.push({
          id: `exp-${++explosionSeqRef.current}`,
          col: c.col,
          row: c.row,
          orientation: c.orientation,
          age: 0,
        });
      }
      if (added.length > 0) {
        setExplosions((ex) => [...ex, ...added]);
      }
      return prev;
    });
  }, []);

  // Auto-blow fuses when current exceeds rating
  useEffect(() => {
    if (solution.newlyBlownIds.length === 0) return;
    const blownSet = new Set(solution.newlyBlownIds);
    spawnExplosions(solution.newlyBlownIds);
    setComponents((prev) =>
      prev.map((c) => (blownSet.has(c.id) ? { ...c, isBlown: true } : c))
    );
    audioEngine.playError(settings.soundTheme);
  }, [solution.newlyBlownIds, settings.soundTheme, spawnExplosions]);

  // Auto-burn out bulbs/LEDs when voltage or current exceeds safe rating
  useEffect(() => {
    if (solution.newlyBurnedOutIds.length === 0) return;
    const burnedSet = new Set(solution.newlyBurnedOutIds);
    spawnExplosions(solution.newlyBurnedOutIds);
    setComponents((prev) =>
      prev.map((c) => (burnedSet.has(c.id) ? { ...c, isBurnedOut: true } : c))
    );
    audioEngine.playError(settings.soundTheme);
  }, [solution.newlyBurnedOutIds, settings.soundTheme, spawnExplosions]);

  // Delete or Backspace removes the currently selected component
  useEffect(() => {
    if (!selectedId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      e.preventDefault();
      setComponents((prev) => prev.filter((c) => c.id !== selectedId));
      setSelectedId(null);
      audioEngine.playTick(settings.soundTheme);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, settings.soundTheme]);

  const hasActiveCurrent = solution.totalBatteryCurrentA >= 0.02;

  useAnimationFrame(
    (deltaMs) => {
      const dtSec = Math.min(deltaMs / 1000, 0.05);
      if (prefs.showCurrentFlow && hasActiveCurrent) {
        setFlowPhase((p) => (p + dtSec) % 1000);
      }
      if (explosions.length > 0) {
        setExplosions((prev) =>
          prev
            .map((ex) => ({ ...ex, age: ex.age + dtSec }))
            .filter((ex) => ex.age < 0.8)
        );
      }
    },
    (prefs.showCurrentFlow && hasActiveCurrent) || explosions.length > 0
  );

  const activeChallenge = useMemo(
    () => getChallengeById(prefs.activeChallengeId),
    [prefs.activeChallengeId]
  );

  const isChallengeSolved = useMemo(() => {
    if (prefs.tabMode !== 'challenge') return false;
    return activeChallenge.check(components, solution);
  }, [prefs.tabMode, activeChallenge, components, solution]);

  useEffect(() => {
    if (prefs.tabMode !== 'challenge' || !isChallengeSolved) return;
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
    prefs.tabMode,
    prefs.solvedIds,
    isChallengeSolved,
    activeChallenge.id,
    setPrefs,
    settings.soundTheme,
  ]);

  const handleEdgeAction = useCallback(
    (col: number, row: number, orientation: EdgeOrientation) => {
      const targetKey = edgeKey(col, row, orientation);

      if (activeTool === 'erase') {
        setComponents((prev) =>
          prev.filter((c) => edgeKey(c.col, c.row, c.orientation) !== targetKey)
        );
        audioEngine.playTick(settings.soundTheme);
        return;
      }

      if (activeTool === 'select') {
        const hit = components.find(
          (c) => edgeKey(c.col, c.row, c.orientation) === targetKey
        );
        setSelectedId(hit ? hit.id : null);
        return;
      }

      const kind = activeTool as ComponentKind;
      const newComp = makeComponent(kind, col, row, orientation);
      setComponents((prev) => {
        const withoutSame = prev.filter(
          (c) => edgeKey(c.col, c.row, c.orientation) !== targetKey
        );
        return [...withoutSame, newComp];
      });
      setSelectedId(newComp.id);
      audioEngine.playTick(settings.soundTheme);
    },
    [activeTool, components, settings.soundTheme]
  );

  const handleComponentClick = useCallback(
    (comp: CircuitComponent) => {
      setSelectedId(comp.id);
      if (comp.kind === 'switch') {
        setComponents((prev) =>
          prev.map((c) => (c.id === comp.id ? { ...c, isClosed: !c.isClosed } : c))
        );
        audioEngine.playTick(settings.soundTheme);
      } else if (comp.kind === 'fuse' && comp.isBlown) {
        setComponents((prev) =>
          prev.map((c) => (c.id === comp.id ? { ...c, isBlown: false } : c))
        );
        audioEngine.playTick(settings.soundTheme);
      } else if ((comp.kind === 'bulb' || comp.kind === 'led') && comp.isBurnedOut) {
        setComponents((prev) =>
          prev.map((c) => (c.id === comp.id ? { ...c, isBurnedOut: false } : c))
        );
        audioEngine.playTick(settings.soundTheme);
      } else if (comp.kind !== 'wire') {
        // Clicking any non-switch component flips it around by default
        setComponents((prev) =>
          prev.map((c) => (c.id === comp.id ? { ...c, reversed: !c.reversed } : c))
        );
        audioEngine.playTick(settings.soundTheme);
      }
    },
    [settings.soundTheme]
  );

  const handleMoveComponent = useCallback(
    (id: string, col: number, row: number, orientation: EdgeOrientation) => {
      const destKey = edgeKey(col, row, orientation);
      setComponents((prev) => {
        const source = prev.find((c) => c.id === id);
        if (!source) return prev;
        const occupant = prev.find(
          (c) => c.id !== id && edgeKey(c.col, c.row, c.orientation) === destKey
        );
        return prev.map((c) => {
          if (c.id === id) return { ...c, col, row, orientation };
          if (occupant && c.id === occupant.id) {
            return {
              ...c,
              col: source.col,
              row: source.row,
              orientation: source.orientation,
            };
          }
          return c;
        });
      });
      audioEngine.playTick(settings.soundTheme);
    },
    [settings.soundTheme]
  );

  const updateSelected = useCallback(
    (updater: (c: CircuitComponent) => CircuitComponent) => {
      if (!selectedId) return;
      setComponents((prev) =>
        prev.map((c) => (c.id === selectedId ? updater(c) : c))
      );
    },
    [selectedId]
  );

  const handleLoadPreset = useCallback(
    (preset: CircuitPresetId) => {
      setComponents(createPresetCircuit(preset));
      setSelectedId(null);
      celebratedRef.current = null;
      audioEngine.playTick(settings.soundTheme);
    },
    [settings.soundTheme]
  );

  const handleClear = useCallback(() => {
    setComponents([]);
    setSelectedId(null);
    celebratedRef.current = null;
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const handleReset = useCallback(() => {
    setComponents(prefs.tabMode === 'challenge' ? [] : createPresetCircuit('simple'));
    setSelectedId(null);
    setActiveTool('select');
    celebratedRef.current = null;
    audioEngine.playTick(settings.soundTheme);
  }, [prefs.tabMode, settings.soundTheme]);

  const handleSwitchLevel = useCallback(
    (level: CircuitLevel) => {
      setPrefs((prev) => ({
        ...prev,
        level,
        showValues: level === 'advanced' ? true : prev.showValues,
      }));
      audioEngine.playTick(settings.soundTheme);
    },
    [setPrefs, settings.soundTheme]
  );

  const handleSwitchTabMode = useCallback(
    (tabMode: CircuitTabMode) => {
      if (tabMode === prefs.tabMode) return;
      setPrefs((prev) => ({ ...prev, tabMode }));
      celebratedRef.current = null;
      setSelectedId(null);
      if (tabMode === 'challenge') {
        setComponents([]);
        setActiveTool('wire');
      } else {
        setComponents(createPresetCircuit('simple'));
        setActiveTool('select');
      }
      audioEngine.playTick(settings.soundTheme);
    },
    [prefs.tabMode, setPrefs, settings.soundTheme]
  );

  const handleSelectChallenge = useCallback(
    (id: string) => {
      const ch = getChallengeById(id);
      setPrefs((prev) => ({
        ...prev,
        activeChallengeId: id,
        tabMode: 'challenge',
        level: ch.advanced ? 'advanced' : prev.level,
      }));
      setComponents([]);
      setSelectedId(null);
      celebratedRef.current = null;
      setActiveTool('wire');
      audioEngine.playTick(settings.soundTheme);
    },
    [setPrefs, settings.soundTheme]
  );

  const handleNextChallenge = useCallback(() => {
    const idx = CIRCUIT_CHALLENGES.findIndex((c) => c.id === activeChallenge.id);
    const next = CIRCUIT_CHALLENGES[(idx + 1) % CIRCUIT_CHALLENGES.length];
    handleSelectChallenge(next.id);
  }, [activeChallenge.id, handleSelectChallenge]);

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-2">
        {!isMobile && (
          <div className="flex items-center bg-surface-muted border border-border rounded-xl p-0.5">
            {(['simple', 'advanced'] as CircuitLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => handleSwitchLevel(lvl)}
                className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                  prefs.level === lvl
                    ? 'bg-primary text-white'
                    : 'text-text-muted hover:text-text'
                }`}
              >
                <FormattedMessage id={`circuits.level.${lvl}`} defaultMessage={lvl} />
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center bg-surface-muted border border-border rounded-xl p-0.5">
          {(['build', 'challenge'] as CircuitTabMode[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => handleSwitchTabMode(tab)}
              className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                prefs.tabMode === tab
                  ? 'bg-primary text-white'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              <FormattedMessage id={`circuits.tab.${tab}`} defaultMessage={tab} />
            </button>
          ))}
        </div>
      </div>
    ),
    [isMobile, prefs.level, prefs.tabMode, handleSwitchLevel, handleSwitchTabMode]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  const paletteTools = PALETTE_TOOLS;

  const presetList = prefs.level === 'advanced' ? ADVANCED_PRESETS : SIMPLE_PRESETS;
  const selectedComp = components.find((c) => c.id === selectedId) ?? null;
  const selectedSol = selectedComp ? solution.byId[selectedComp.id] : null;
  const litBulbCount = components.filter(
    (c) => c.kind === 'bulb' && solution.byId[c.id]?.isActive
  ).length;
  const showReadouts = prefs.level === 'advanced' || prefs.showValues;

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'circuits.config.title',
          defaultMessage: 'Circuit Settings',
        })}
      >
        <div className="space-y-5">
          <div className="space-y-2">
            <div className="text-xs font-black uppercase tracking-wider text-text-muted">
              <FormattedMessage id="circuits.setting.style" defaultMessage="Symbol Style" />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(['illustrated', 'schematic'] as VisualStyle[]).map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => setPrefs((prev) => ({ ...prev, visualStyle: style }))}
                  className={`py-2 rounded-xl border text-xs font-bold transition-colors ${
                    prefs.visualStyle === style
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface-muted text-text border-border hover:bg-background'
                  }`}
                >
                  <FormattedMessage id={`circuits.style.${style}`} defaultMessage={style} />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-black uppercase tracking-wider text-text-muted">
              <FormattedMessage id="circuits.setting.flow" defaultMessage="Current Direction" />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(['conventional', 'electron'] as FlowDirection[]).map((flow) => (
                <button
                  key={flow}
                  type="button"
                  onClick={() => setPrefs((prev) => ({ ...prev, flowDirection: flow }))}
                  className={`py-2 rounded-xl border text-xs font-bold transition-colors ${
                    prefs.flowDirection === flow
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface-muted text-text border-border hover:bg-background'
                  }`}
                >
                  <FormattedMessage id={`circuits.flow.${flow}`} defaultMessage={flow} />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <SettingsToggle
              label={intl.formatMessage({
                id: 'circuits.setting.animate',
                defaultMessage: 'Animate Current Flow',
              })}
              isOn={prefs.showCurrentFlow}
              onToggle={() =>
                setPrefs((prev) => ({
                  ...prev,
                  showCurrentFlow: !prev.showCurrentFlow,
                }))
              }
            />
            <SettingsToggle
              label={intl.formatMessage({
                id: 'circuits.setting.values',
                defaultMessage: 'Show Values (V, A, Ω)',
              })}
              isOn={prefs.showValues}
              onToggle={() =>
                setPrefs((prev) => ({ ...prev, showValues: !prev.showValues }))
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
      >
        <div className="flex-1 flex flex-col w-full h-full min-h-0 overflow-y-auto gap-2.5 p-3 sm:p-4">
        {/* Mobile Level Toggle */}
        {isMobile && (
          <div className="flex items-center justify-center shrink-0">
            <div className="inline-flex items-center bg-surface-muted border border-border rounded-xl p-0.5">
              {(['simple', 'advanced'] as CircuitLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => handleSwitchLevel(lvl)}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                    prefs.level === lvl
                      ? 'bg-primary text-white'
                      : 'text-text-muted hover:text-text'
                  }`}
                >
                  <FormattedMessage id={`circuits.level.${lvl}`} defaultMessage={lvl} />
                </button>
              ))}
            </div>
          </div>
        )}
        {/* Presets OR Challenges Strip */}
        {prefs.tabMode === 'build' ? (
          <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-1.5">
              {presetList.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleLoadPreset(preset)}
                  className="px-2.5 py-1.5 rounded-xl border border-border bg-surface-muted text-text text-xs font-bold hover:bg-background transition-colors"
                >
                  <FormattedMessage id={`circuits.preset.${preset}`} defaultMessage={preset} />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleClear}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-border bg-surface-muted text-text text-xs font-bold hover:bg-background transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <FormattedMessage id="circuits.action.clear" defaultMessage="Clear" />
            </button>
          </div>
        ) : (
          <div className="space-y-2 shrink-0">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {CIRCUIT_CHALLENGES.map((ch, idx) => {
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
            <div
              className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2 rounded-2xl border-2 text-xs sm:text-sm font-bold ${
                isChallengeSolved
                  ? 'bg-emerald-500/15 border-emerald-500'
                  : 'bg-surface-muted border-border'
              }`}
            >
              <FormattedMessage
                id={`circuits.challenge.${activeChallenge.id}`}
                defaultMessage={activeChallenge.id}
              />
              {isChallengeSolved && (
                <button
                  type="button"
                  onClick={handleNextChallenge}
                  className="flex items-center gap-1 px-3 py-1 rounded-xl bg-emerald-600 text-white text-xs font-black hover:bg-emerald-700 transition-colors"
                >
                  <Star className="w-3.5 h-3.5 fill-current" />
                  <FormattedMessage
                    id="circuits.action.nextChallenge"
                    defaultMessage="Next"
                  />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Component Palette */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 shrink-0">
          {paletteTools.map(({ id, icon: Icon }) => {
            const isActive = activeTool === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`palette-${id}`}
                onClick={() => setActiveTool(id)}
                className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
                  isActive
                    ? id === 'erase'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-primary text-white border-primary'
                    : 'bg-surface-muted text-text border-border hover:bg-background'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <FormattedMessage id={`circuits.tool.${id}`} defaultMessage={id} />
              </button>
            );
          })}
        </div>

        {/* Main Circuit Board */}
        <div className="relative flex-1 min-h-[260px] rounded-2xl border border-border bg-background p-2 flex items-center justify-center">
          <CircuitBoard
            components={components}
            solution={solution}
            explosions={explosions}
            activeTool={activeTool}
            selectedId={selectedId}
            visualStyle={prefs.visualStyle}
            flowDirection={prefs.flowDirection}
            showValues={showReadouts}
            showCurrentFlow={prefs.showCurrentFlow}
            flowPhase={flowPhase}
            onEdgeAction={handleEdgeAction}
            onComponentClick={handleComponentClick}
            onMoveComponent={handleMoveComponent}
          />

          {solution.hasShortCircuit && (
            <div
              data-testid="short-circuit-warning"
              className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-2 px-4 py-2 rounded-2xl bg-rose-600 text-white text-xs font-black"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <FormattedMessage
                id="circuits.warning.short"
                defaultMessage="Short Circuit! Add a bulb or resistor."
              />
            </div>
          )}
        </div>

        {/* Bottom Inspector & Summary Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0 min-h-[48px]">
          <div className="flex flex-wrap items-center gap-2">
            {selectedComp ? (
              <div className="flex flex-wrap items-center gap-3 px-3 py-2 rounded-2xl bg-surface-muted border border-border text-xs font-bold">
                <span className="font-black text-primary">
                  <FormattedMessage
                    id={`circuits.tool.${selectedComp.kind}`}
                    defaultMessage={selectedComp.kind}
                  />
                </span>

                {selectedComp.kind === 'switch' && (
                  <button
                    type="button"
                    onClick={() =>
                      updateSelected((c) => ({ ...c, isClosed: !c.isClosed }))
                    }
                    className="px-2.5 py-1 rounded-lg bg-surface border border-border hover:border-primary"
                  >
                    {selectedComp.isClosed ? 'Open' : 'Close'}
                  </button>
                )}

                {selectedComp.kind === 'fuse' && selectedComp.isBlown && (
                  <button
                    type="button"
                    onClick={() => updateSelected((c) => ({ ...c, isBlown: false }))}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white"
                  >
                    <FormattedMessage
                      id="circuits.action.replaceFuse"
                      defaultMessage="Replace Fuse"
                    />
                  </button>
                )}

                {(selectedComp.kind === 'bulb' || selectedComp.kind === 'led') &&
                  selectedComp.isBurnedOut && (
                    <button
                      type="button"
                      onClick={() =>
                        updateSelected((c) => ({ ...c, isBurnedOut: false }))
                      }
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white"
                    >
                      <FormattedMessage
                        id="circuits.action.replacePart"
                        defaultMessage="Replace"
                      />
                    </button>
                  )}

                {selectedComp.kind === 'battery' && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        updateSelected((c) => ({ ...c, reversed: !c.reversed }))
                      }
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface border border-border hover:border-primary"
                    >
                      <ArrowLeftRight className="w-3 h-3" />
                      <FormattedMessage id="circuits.action.flip" defaultMessage="Flip" />
                    </button>
                    <div className="w-36">
                      <RangeSlider
                        label="V"
                        value={selectedComp.voltage ?? 6}
                        min={1.5}
                        max={24}
                        step={0.5}
                        displayValue={`${(selectedComp.voltage ?? 6).toFixed(1)} V`}
                        onChange={(val) =>
                          updateSelected((c) => ({ ...c, voltage: val }))
                        }
                      />
                    </div>
                  </>
                )}

                {selectedComp.kind === 'resistor' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="w-32">
                      <RangeSlider
                        label="Ω"
                        value={Math.min(1000, selectedComp.resistance ?? 10)}
                        min={1}
                        max={1000}
                        step={1}
                        displayValue={formatResistance(selectedComp.resistance ?? 10)}
                        onChange={(val) =>
                          updateSelected((c) => ({ ...c, resistance: val }))
                        }
                      />
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {STANDARD_RESISTOR_VALUES.map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() =>
                            updateSelected((c) => ({ ...c, resistance: val }))
                          }
                          className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${
                            (selectedComp.resistance ?? 10) === val
                              ? 'bg-primary text-white border-primary'
                              : 'bg-surface border-border text-text hover:border-primary'
                          }`}
                        >
                          {formatResistance(val)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {selectedComp.kind === 'bulb' && prefs.level === 'advanced' && (
                  <div className="w-36">
                    <RangeSlider
                      label="Ω"
                      value={selectedComp.resistance ?? 12}
                      min={2}
                      max={100}
                      step={1}
                      displayValue={`${selectedComp.resistance ?? 12} Ω`}
                      onChange={(val) =>
                        updateSelected((c) => ({ ...c, resistance: val }))
                      }
                    />
                  </div>
                )}

                <button
                  type="button"
                  aria-label="Delete selected component"
                  onClick={() => {
                    setComponents((prev) => prev.filter((c) => c.id !== selectedComp.id));
                    setSelectedId(null);
                    audioEngine.playTick(settings.soundTheme);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-700 dark:text-rose-300 hover:bg-rose-600 hover:text-white transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                  <FormattedMessage id="circuits.action.delete" defaultMessage="Delete" />
                </button>

                {showReadouts && selectedSol && (
                  <span className="tabular-nums text-text-muted">
                    {Math.abs(selectedSol.voltageDropV).toFixed(2)} V •{' '}
                    {Math.abs(selectedSol.currentA).toFixed(2)} A •{' '}
                    {selectedSol.powerW.toFixed(2)} W
                  </span>
                )}
              </div>
            ) : (
              <span className="text-xs font-semibold text-text-muted px-2">
                <FormattedMessage
                  id="circuits.label.hint"
                  defaultMessage="Tap a switch to toggle it, or pick a part above"
                />
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs font-black tabular-nums">
            <span
              data-testid="lit-bulbs-count"
              className="px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300"
            >
              <FormattedMessage
                id="circuits.label.litBulbs"
                defaultMessage="Lit Bulbs: {count}"
                values={{ count: litBulbCount }}
              />
            </span>
            {showReadouts && (
              <span
                data-testid="total-current-readout"
                className="px-3 py-1.5 rounded-xl bg-sky-500/15 text-sky-700 dark:text-sky-300"
              >
                I = {solution.totalBatteryCurrentA.toFixed(2)} A
              </span>
            )}
          </div>
        </div>
        </div>
      </ToolPanel>
    </div>
  );
};

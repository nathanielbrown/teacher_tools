import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronRight,
  Lock,
  RotateCcw,
  RotateCw,
  Star,
  Trash2,
  Zap,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  HelpSteps,
  PlayPauseHeaderButton,
  RangeSlider,
  SettingsPanel,
  SettingsToggle,
  ToolPanel,
} from '@shared';
import { useAnimationFrame, useIsMobile, useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, getSvgPoint } from '@utils';
import { TOOL_PALETTE } from '@data/palettes';
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  TOOTH_OPTIONS,
  buildGearPath,
  findFreeSpawnPosition,
  findSnapPosition,
  formatRatio,
  getOuterRadius,
  getPitchRadius,
  getRootRadius,
  propagateLiveAngles,
  solveGearTrain,
} from './GearSimulator/physics';
import { GEAR_CHALLENGES, SANDBOX_PRESETS } from './GearSimulator/presets';
import { Gear, GearMode, SolvedGearState, ToothCount } from './GearSimulator/types';

export const GearSimulator: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [mode, setMode] = useState<GearMode>('sandbox');
  const [activePresetId, setActivePresetId] = useState<string>(SANDBOX_PRESETS[0].id);
  const [activeChallengeIndex, setActiveChallengeIndex] = useState<number>(0);
  const [completedChallenges, setCompletedChallenges] = useLocalStorage<string[]>(
    'gear_simulator_completed',
    []
  );
  const [motorRpm, setMotorRpm] = useLocalStorage<number>('gear_simulator_rpm', 12);
  const [motorDirection, setMotorDirection] = useLocalStorage<1 | -1>('gear_simulator_dir', 1);
  const [showLabels, setShowLabels] = useLocalStorage<boolean>('gear_simulator_labels', true);
  const [showArrows, setShowArrows] = useLocalStorage<boolean>('gear_simulator_arrows', true);

  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [gears, setGears] = useState<Gear[]>(() => cloneGears(SANDBOX_PRESETS[0].gears));
  const [selectedGearId, setSelectedGearId] = useState<string | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [crankState, setCrankState] = useState<CrankState | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const anglesRef = useRef<Record<string, number>>(buildAngleMap(SANDBOX_PRESETS[0].gears));
  const gearGroupRefs = useRef<Record<string, SVGGElement | null>>({});
  const nextGearIdRef = useRef<number>(1);
  const soundThemeRef = useRef(settings.soundTheme);
  const celebratedChallengeRef = useRef<string | null>(null);

  useEffect(() => {
    soundThemeRef.current = settings.soundTheme;
  }, [settings.soundTheme]);

  const activeChallenge = GEAR_CHALLENGES[activeChallengeIndex] ?? GEAR_CHALLENGES[0];

  const displayGears = useMemo(() => {
    if (!dragState) return gears;
    return gears.map((g) =>
      g.id === dragState.gearId
        ? { ...g, x: dragState.previewX, y: dragState.previewY, angle: dragState.previewAngle }
        : g
    );
  }, [gears, dragState]);

  const solution = useMemo(
    () => solveGearTrain(displayGears, motorRpm, motorDirection),
    [displayGears, motorRpm, motorDirection]
  );

  const isChallengeSolved = useMemo(() => {
    if (mode !== 'challenges' || dragState) return false;
    return activeChallenge.checkSolved(gears, solution);
  }, [mode, dragState, activeChallenge, gears, solution]);

  const allChallengesDone =
    mode === 'challenges' &&
    GEAR_CHALLENGES.every((c) => completedChallenges.includes(c.id));

  // Sync DOM rotation transforms whenever gears list changes.
  useEffect(() => {
    const baseMap: Record<string, number> = {};
    for (const g of displayGears) {
      if (dragState && dragState.gearId === g.id && dragState.snappedToIds.length === 0) {
        baseMap[g.id] = dragState.previewAngle;
      } else {
        baseMap[g.id] = anglesRef.current[g.id] ?? g.angle;
      }
    }
    anglesRef.current = propagateLiveAngles(
      displayGears,
      solution,
      baseMap,
      dragState?.snappedToIds[0]
    );
    applyAngleTransforms(displayGears, anglesRef.current, gearGroupRefs.current);
  }, [displayGears, dragState, solution]);

  // Animate gear rotation smoothly at 60fps without React re-renders.
  useAnimationFrame(
    useCallback(
      (deltaMs: number) => {
        const clampedMs = Math.min(deltaMs, 50);
        const seconds = clampedMs / 1000;

        for (const g of displayGears) {
          if (!g.isMotor) continue;
          if (dragState && dragState.gearId === g.id) continue;
          const state = solution.states[g.id];
          if (!state || !state.isDriven || state.isJammed || state.rpm === 0) continue;

          const omegaRadPerSec = (state.rpm * 2 * Math.PI) / 60;
          anglesRef.current[g.id] = (anglesRef.current[g.id] ?? g.angle) + omegaRadPerSec * seconds;
        }

        anglesRef.current = propagateLiveAngles(
          displayGears,
          solution,
          anglesRef.current,
          dragState?.snappedToIds[0]
        );
        applyAngleTransforms(displayGears, anglesRef.current, gearGroupRefs.current);
      },
      [displayGears, dragState, solution]
    ),
    isRunning && !crankState
  );

  // Trigger confetti & completion tracking when a challenge is solved.
  useEffect(() => {
    if (mode !== 'challenges' || !isChallengeSolved) return;
    if (celebratedChallengeRef.current === activeChallenge.id) return;

    celebratedChallengeRef.current = activeChallenge.id;
    audioEngine.playSuccess(soundThemeRef.current);
    confetti({ particleCount: 55, spread: 60, origin: { y: 0.6 } });

    setCompletedChallenges((prev) =>
      prev.includes(activeChallenge.id) ? prev : [...prev, activeChallenge.id]
    );
  }, [mode, isChallengeSolved, activeChallenge.id, setCompletedChallenges]);

  const loadBoardGears = useCallback((nextGears: Gear[]) => {
    const cloned = cloneGears(nextGears);
    anglesRef.current = buildAngleMap(cloned);
    setGears(cloned);
    setSelectedGearId(null);
    setDragState(null);
    setCrankState(null);
  }, []);

  const handleSelectPreset = useCallback(
    (presetId: string) => {
      const preset = SANDBOX_PRESETS.find((p) => p.id === presetId) ?? SANDBOX_PRESETS[0];
      setMode('sandbox');
      setActivePresetId(preset.id);
      loadBoardGears(preset.gears);
      audioEngine.playTick(soundThemeRef.current);
    },
    [loadBoardGears]
  );

  const handleSelectChallenge = useCallback(
    (index: number) => {
      const clampedIdx = Math.max(0, Math.min(GEAR_CHALLENGES.length - 1, index));
      const challenge = GEAR_CHALLENGES[clampedIdx];
      celebratedChallengeRef.current = null;
      setMode('challenges');
      setActiveChallengeIndex(clampedIdx);
      loadBoardGears(challenge.gears);
      audioEngine.playTick(soundThemeRef.current);
    },
    [loadBoardGears]
  );

  const handleModeChange = useCallback(
    (nextMode: GearMode) => {
      if (nextMode === mode) return;
      if (nextMode === 'sandbox') {
        handleSelectPreset(activePresetId);
      } else {
        handleSelectChallenge(activeChallengeIndex);
      }
    },
    [mode, activePresetId, activeChallengeIndex, handleSelectPreset, handleSelectChallenge]
  );

  const handleReset = useCallback(() => {
    if (mode === 'sandbox') {
      const preset = SANDBOX_PRESETS.find((p) => p.id === activePresetId) ?? SANDBOX_PRESETS[0];
      loadBoardGears(preset.gears);
    } else {
      celebratedChallengeRef.current = null;
      loadBoardGears(activeChallenge.gears);
    }
    setIsRunning(true);
    audioEngine.playTick(soundThemeRef.current);
  }, [mode, activePresetId, activeChallenge, loadBoardGears]);

  const handleToggleRunning = useCallback(() => {
    setIsRunning((prev) => !prev);
    audioEngine.playTick(soundThemeRef.current);
  }, []);

  const handleToggleDirection = useCallback(() => {
    setMotorDirection((prev) => (prev === 1 ? -1 : 1));
    audioEngine.playTick(soundThemeRef.current);
  }, [setMotorDirection]);

  const handleAddGear = useCallback(
    (teeth: ToothCount) => {
      if (gears.length >= MAX_GEARS) {
        audioEngine.playError(soundThemeRef.current);
        return;
      }

      const spawn = findFreeSpawnPosition(teeth, gears, anglesRef.current);
      const id = `gear-${Date.now()}-${nextGearIdRef.current++}`;
      const color = TOOL_PALETTE[(gears.length + nextGearIdRef.current) % TOOL_PALETTE.length];
      const shouldBecomeMotor = mode === 'sandbox' && !gears.some((g) => g.isMotor);

      const newGear: Gear = {
        id,
        x: spawn.x,
        y: spawn.y,
        teeth,
        color,
        angle: spawn.angle,
        isMotor: shouldBecomeMotor,
      };

      anglesRef.current[id] = spawn.angle;
      setGears((prev) => [...prev, newGear]);
      setSelectedGearId(id);
      audioEngine.playTick(soundThemeRef.current);
    },
    [gears, mode]
  );

  const handleDeleteSelected = useCallback(() => {
    if (!selectedGearId) return;
    const target = gears.find((g) => g.id === selectedGearId);
    if (!target || target.locked) return;

    setGears((prev) => {
      const remaining = prev.filter((g) => g.id !== selectedGearId);
      if (mode === 'sandbox' && remaining.length > 0 && !remaining.some((g) => g.isMotor)) {
        return remaining.map((g, idx) => (idx === 0 ? { ...g, isMotor: true } : g));
      }
      return remaining;
    });
    setSelectedGearId(null);
    audioEngine.playTick(soundThemeRef.current);
  }, [selectedGearId, gears, mode]);

  const handleClearUnlocked = useCallback(() => {
    setGears((prev) => {
      const kept = prev.filter((g) => g.locked);
      if (mode === 'sandbox') return [];
      return kept;
    });
    setSelectedGearId(null);
    audioEngine.playTick(soundThemeRef.current);
  }, [mode]);

  const handleMakeMotor = useCallback(() => {
    if (mode !== 'sandbox' || !selectedGearId) return;
    setGears((prev) =>
      prev.map((g) => ({
        ...g,
        isMotor: g.id === selectedGearId,
      }))
    );
    audioEngine.playTick(soundThemeRef.current);
  }, [mode, selectedGearId]);

  const handleGearPointerDown = useCallback(
    (e: React.PointerEvent<SVGGElement>, gear: Gear) => {
      e.stopPropagation();
      const svg = svgRef.current;
      if (!svg) return;

      const pt = getSvgPoint(svg, e.clientX, e.clientY);
      if (!pt) return;

      setSelectedGearId(gear.id);

      if (gear.locked) return;

      svg.setPointerCapture?.(e.pointerId);
      const currentAngle = anglesRef.current[gear.id] ?? gear.angle;
      setDragState({
        pointerId: e.pointerId,
        gearId: gear.id,
        startX: gear.x,
        startY: gear.y,
        startAngle: currentAngle,
        offsetX: gear.x - pt.x,
        offsetY: gear.y - pt.y,
        previewX: gear.x,
        previewY: gear.y,
        previewAngle: currentAngle,
        snappedToIds: [],
        isOverlapping: false,
        hasMoved: false,
      });
    },
    []
  );

  const handleCrankPointerDown = useCallback(
    (e: React.PointerEvent<SVGGElement>, motorGear: Gear) => {
      e.stopPropagation();
      const svg = svgRef.current;
      if (!svg) return;

      const pt = getSvgPoint(svg, e.clientX, e.clientY);
      if (!pt) return;

      svg.setPointerCapture?.(e.pointerId);
      setSelectedGearId(motorGear.id);
      const lastAngle = Math.atan2(pt.y - motorGear.y, pt.x - motorGear.x);
      setCrankState({
        pointerId: e.pointerId,
        motorId: motorGear.id,
        centerX: motorGear.x,
        centerY: motorGear.y,
        lastPointerAngle: lastAngle,
      });
    },
    []
  );

  const handleSvgPointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const svg = svgRef.current;
      if (!svg) return;
      const pt = getSvgPoint(svg, e.clientX, e.clientY);
      if (!pt) return;

      if (crankState && crankState.pointerId === e.pointerId) {
        const nextPointerAngle = Math.atan2(
          pt.y - crankState.centerY,
          pt.x - crankState.centerX
        );
        const dTheta = normalizeAngleDelta(nextPointerAngle - crankState.lastPointerAngle);
        setCrankState((prev) =>
          prev ? { ...prev, lastPointerAngle: nextPointerAngle } : null
        );

        const motorState = solution.states[crankState.motorId];
        if (!motorState || motorState.isJammed || motorState.direction === 0) return;

        anglesRef.current[crankState.motorId] =
          (anglesRef.current[crankState.motorId] ?? 0) + dTheta;
        anglesRef.current = propagateLiveAngles(displayGears, solution, anglesRef.current);
        applyAngleTransforms(displayGears, anglesRef.current, gearGroupRefs.current);
        return;
      }

      if (dragState && dragState.pointerId === e.pointerId) {
        const dragged = gears.find((g) => g.id === dragState.gearId);
        if (!dragged) return;

        const rawX = pt.x + dragState.offsetX;
        const rawY = pt.y + dragState.offsetY;
        const others = gears.filter((g) => g.id !== dragged.id);
        const snap = findSnapPosition(
          rawX,
          rawY,
          dragged.teeth,
          dragState.startAngle,
          others,
          anglesRef.current
        );

        const movedDist = Math.hypot(snap.x - dragState.startX, snap.y - dragState.startY);
        setDragState((prev) =>
          prev
            ? {
                ...prev,
                previewX: snap.x,
                previewY: snap.y,
                previewAngle: snap.angle,
                snappedToIds: snap.snappedToIds,
                isOverlapping: snap.isOverlapping,
                hasMoved: prev.hasMoved || movedDist > 5,
              }
            : null
        );
      }
    },
    [crankState, dragState, displayGears, gears, solution]
  );

  const handleSvgPointerUp = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const svg = svgRef.current;
      if (svg?.hasPointerCapture?.(e.pointerId)) {
        svg.releasePointerCapture(e.pointerId);
      }

      if (crankState && crankState.pointerId === e.pointerId) {
        setCrankState(null);
        return;
      }

      if (dragState && dragState.pointerId === e.pointerId) {
        if (dragState.hasMoved) {
          if (dragState.isOverlapping) {
            anglesRef.current[dragState.gearId] = dragState.startAngle;
            audioEngine.playError(soundThemeRef.current);
          } else {
            const committedAngle = anglesRef.current[dragState.gearId] ?? dragState.previewAngle;
            anglesRef.current[dragState.gearId] = committedAngle;
            setGears((prev) =>
              prev.map((g) =>
                g.id === dragState.gearId
                  ? {
                      ...g,
                      x: dragState.previewX,
                      y: dragState.previewY,
                      angle: committedAngle,
                    }
                  : g
              )
            );
            if (dragState.snappedToIds.length > 0) {
              audioEngine.playTick(soundThemeRef.current);
            }
          }
        }
        setDragState(null);
      }
    },
    [crankState, dragState]
  );

  const selectedGear = gears.find((g) => g.id === selectedGearId) ?? null;
  const selectedState: SolvedGearState | null = selectedGear
    ? solution.states[selectedGear.id] ?? null
    : null;
  const canDeleteSelected = Boolean(selectedGear && !selectedGear.locked);
  const hasClearableGears =
    mode === 'sandbox' ? gears.length > 0 : gears.some((g) => !g.locked);

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-2">
        <PlayPauseHeaderButton
          isPaused={!isRunning}
          onToggle={handleToggleRunning}
          pausedLabel={<FormattedMessage id="gears.action.play" defaultMessage="Play" />}
          runningLabel={<FormattedMessage id="gears.action.pause" defaultMessage="Pause" />}
        />
        <button
          onClick={handleToggleDirection}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest border-2 bg-surface border-border text-text hover:border-primary/40 transition-all active:scale-95"
          aria-label={intl.formatMessage({
            id: 'gears.settings.direction',
            defaultMessage: 'Direction',
          })}
        >
          {motorDirection === 1 ? <RotateCw size={14} /> : <RotateCcw size={14} />}
          <span className="hidden sm:inline">
            {motorDirection === 1 ? (
              <FormattedMessage id="gears.action.cw" defaultMessage="CW" />
            ) : (
              <FormattedMessage id="gears.action.ccw" defaultMessage="CCW" />
            )}
          </span>
        </button>
      </div>
    ),
    [isRunning, handleToggleRunning, handleToggleDirection, motorDirection, intl]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel isOpen={isConfigOpen} onClose={() => setIsConfigOpen(false)}>
        <div className="space-y-5">
          <RangeSlider
            label={<FormattedMessage id="gears.settings.speed" defaultMessage="Motor Speed" />}
            value={motorRpm}
            min={4}
            max={30}
            step={2}
            displayValue={`${motorRpm} RPM`}
            onChange={(val) => setMotorRpm(val)}
          />

          <div className="space-y-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">
              <FormattedMessage id="gears.settings.direction" defaultMessage="Direction" />
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setMotorDirection(1)}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-black border-2 transition-all active:scale-95 ${
                  motorDirection === 1
                    ? 'bg-primary text-white border-primary'
                    : 'bg-surface text-text border-border hover:border-primary/30'
                }`}
              >
                <RotateCw size={15} />
                <FormattedMessage id="gears.action.cw" defaultMessage="CW" />
              </button>
              <button
                onClick={() => setMotorDirection(-1)}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-black border-2 transition-all active:scale-95 ${
                  motorDirection === -1
                    ? 'bg-primary text-white border-primary'
                    : 'bg-surface text-text border-border hover:border-primary/30'
                }`}
              >
                <RotateCcw size={15} />
                <FormattedMessage id="gears.action.ccw" defaultMessage="CCW" />
              </button>
            </div>
          </div>

          <SettingsToggle
            label={<FormattedMessage id="gears.settings.show_labels" defaultMessage="Show Labels" />}
            isOn={showLabels}
            onToggle={() => setShowLabels((prev) => !prev)}
          />

          <SettingsToggle
            label={<FormattedMessage id="gears.settings.show_arrows" defaultMessage="Show Arrows" />}
            isOn={showArrows}
            onToggle={() => setShowArrows((prev) => !prev)}
          />

          {mode === 'sandbox' && (
            <div className="space-y-2 pt-2 border-t border-border">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">
                <FormattedMessage id="gears.settings.presets" defaultMessage="Starter Boards" />
              </span>
              <div className="grid grid-cols-1 gap-2">
                {SANDBOX_PRESETS.map((preset) => {
                  const isActive = preset.id === activePresetId;
                  return (
                    <button
                      key={preset.id}
                      onClick={() => handleSelectPreset(preset.id)}
                      className={`w-full text-left px-4 py-2.5 rounded-xl text-xs font-black border-2 transition-all active:scale-95 ${
                        isActive
                          ? 'bg-primary/10 border-primary text-primary'
                          : 'bg-surface border-border text-text hover:border-primary/30'
                      }`}
                    >
                      <FormattedMessage id={preset.labelId} defaultMessage={preset.defaultLabel} />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </SettingsPanel>

      <ToolPanel
        alignTop
        fluid
        baseWidth={isMobile ? 540 : 1200}
        padding={16}
        className="bg-surface text-text border-border"
      >
        <div className="flex-1 flex flex-col w-full h-full min-h-0 gap-2.5 p-2 sm:p-3">
          {/* Top Mode & Status Bar */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex p-1 rounded-xl bg-surface-muted border border-border">
            <button
              onClick={() => handleModeChange('sandbox')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                mode === 'sandbox'
                  ? 'bg-primary text-white'
                  : 'text-text/70 hover:text-text'
              }`}
            >
              <FormattedMessage id="gears.mode.sandbox" defaultMessage="Sandbox" />
            </button>
            <button
              onClick={() => handleModeChange('challenges')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                mode === 'challenges'
                  ? 'bg-primary text-white'
                  : 'text-text/70 hover:text-text'
              }`}
            >
              <FormattedMessage id="gears.mode.challenges" defaultMessage="Challenges" />
            </button>
          </div>

          {mode === 'sandbox' ? (
            <div className="flex flex-wrap items-center gap-2">
              {solution.isAnyJammed && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-caution-bg border border-caution-border text-caution text-xs font-black">
                  <AlertTriangle size={14} />
                  <FormattedMessage id="gears.status.jammed" defaultMessage="Jammed!" />
                </span>
              )}

              {selectedGear && (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface-muted border border-border text-xs font-bold">
                  <span>
                    {selectedGear.teeth}{' '}
                    <FormattedMessage id="gears.status.teeth" defaultMessage="teeth" />
                  </span>
                  {selectedState && selectedState.isDriven && !selectedState.isJammed && (
                    <span className="text-primary font-black">
                      {formatRatio(selectedState.ratio)}
                    </span>
                  )}
                  {!selectedGear.isMotor && (
                    <button
                      onClick={handleMakeMotor}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-warning-bg border border-warning-border text-warning text-[11px] font-black hover:opacity-90 active:scale-95"
                    >
                      <Zap size={12} />
                      <FormattedMessage id="gears.action.make_motor" defaultMessage="Motor" />
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1">
                {GEAR_CHALLENGES.map((challenge, idx) => {
                  const isCurrent = idx === activeChallengeIndex;
                  const isDone = completedChallenges.includes(challenge.id);
                  return (
                    <button
                      key={challenge.id}
                      onClick={() => handleSelectChallenge(idx)}
                      aria-label={intl.formatMessage({
                        id: challenge.titleId,
                        defaultMessage: challenge.defaultTitle,
                      })}
                      className={`w-7 h-7 rounded-lg text-xs font-black flex items-center justify-center border-2 transition-all active:scale-95 ${
                        isCurrent
                          ? 'bg-primary text-white border-primary'
                          : isDone
                            ? 'bg-success-bg text-success border-success-border'
                            : 'bg-surface border-border text-text/70 hover:border-primary/40'
                      }`}
                    >
                      {isDone && !isCurrent ? <Check size={13} strokeWidth={3} /> : idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Challenge Goal Banner */}
        {mode === 'challenges' && (
          <div
            className={`shrink-0 px-3.5 py-2 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-2 ${
              isChallengeSolved
                ? 'bg-success-bg border-success-border text-success'
                : solution.isAnyJammed
                  ? 'bg-caution-bg border-caution-border text-caution'
                  : 'bg-surface-muted border-border text-text'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Star size={16} className="shrink-0" fill={isChallengeSolved ? 'currentColor' : 'none'} />
              <div className="text-xs sm:text-sm font-black truncate">
                <FormattedMessage
                  id={activeChallenge.titleId}
                  defaultMessage={activeChallenge.defaultTitle}
                />
                <span className="mx-1.5 opacity-50">·</span>
                <span className="font-bold">
                  <FormattedMessage
                    id={activeChallenge.goalId}
                    defaultMessage={activeChallenge.defaultGoal}
                  />
                </span>
              </div>
            </div>

            {isChallengeSolved && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider">
                  {allChallengesDone ? (
                    <FormattedMessage id="gears.status.all_done" defaultMessage="All Done!" />
                  ) : (
                    <FormattedMessage id="gears.status.solved" defaultMessage="Solved!" />
                  )}
                </span>
                {activeChallengeIndex < GEAR_CHALLENGES.length - 1 && (
                  <button
                    onClick={() => handleSelectChallenge(activeChallengeIndex + 1)}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-success text-white text-xs font-black transition-all active:scale-95"
                  >
                    <FormattedMessage id="gears.action.next" defaultMessage="Next" />
                    <ChevronRight size={14} />
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Interactive SVG Gear Board */}
        <div className="flex-1 w-full min-h-[280px] relative rounded-2xl bg-background border-2 border-border overflow-hidden">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${BOARD_WIDTH} ${BOARD_HEIGHT}`}
            preserveAspectRatio="xMidYMid meet"
            onPointerDown={() => setSelectedGearId(null)}
            onPointerMove={handleSvgPointerMove}
            onPointerUp={handleSvgPointerUp}
            onPointerCancel={handleSvgPointerUp}
            className="w-full h-full touch-none select-none block"
          >
            <defs>
              <pattern
                id="gear-board-dots"
                width="28"
                height="28"
                patternUnits="userSpaceOnUse"
              >
                <circle cx="14" cy="14" r="1.5" fill="currentColor" opacity="0.16" />
              </pattern>
            </defs>

            <rect
              x={-600}
              y={-400}
              width={BOARD_WIDTH + 1200}
              height={BOARD_HEIGHT + 800}
              fill="url(#gear-board-dots)"
            />

            {/* Snap guides for meshed neighbors while dragging */}
            {dragState &&
              dragState.snappedToIds.map((neighborId) => {
                const neighbor = gears.find((g) => g.id === neighborId);
                if (!neighbor) return null;
                return (
                  <circle
                    key={`snap-${neighborId}`}
                    cx={neighbor.x}
                    cy={neighbor.y}
                    r={getOuterRadius(neighbor.teeth) + 6}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth={3}
                    strokeDasharray="6 5"
                  />
                );
              })}

            {displayGears.map((gear) => {
              const state = solution.states[gear.id];
              const isSelected = gear.id === selectedGearId;
              const isDraggingThis = dragState?.gearId === gear.id;
              const isInvalidOverlap = isDraggingThis && dragState.isOverlapping;
              const pitchR = getPitchRadius(gear.teeth);
              const rootR = getRootRadius(gear.teeth);
              const outerR = getOuterRadius(gear.teeth);
              const gearPath = GEAR_PATHS[gear.teeth];

              return (
                <g
                  key={gear.id}
                  transform={`translate(${gear.x}, ${gear.y})`}
                  onPointerDown={(e) => handleGearPointerDown(e, gear)}
                  className={gear.locked ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'}
                >
                  {/* Rotating gear body */}
                  <g
                    ref={(el) => {
                      gearGroupRefs.current[gear.id] = el;
                    }}
                  >
                    <path
                      d={gearPath}
                      fill={gear.color}
                      stroke="rgba(15, 23, 42, 0.25)"
                      strokeWidth={2}
                      opacity={isInvalidOverlap ? 0.55 : 1}
                    />

                    {/* Inner rim & cutouts so rotation is easy to follow */}
                    <circle
                      cx={0}
                      cy={0}
                      r={Math.max(12, rootR * 0.72)}
                      fill="rgba(255, 255, 255, 0.16)"
                      stroke="rgba(15, 23, 42, 0.15)"
                      strokeWidth={1.5}
                    />

                    {gear.teeth >= 12 &&
                      SPOKE_ANGLES.map((ang, idx) => {
                        const holeDist = rootR * 0.45;
                        const holeR = gear.teeth >= 24 ? 14 : gear.teeth >= 16 ? 9 : 6;
                        return (
                          <circle
                            key={idx}
                            cx={Math.cos(ang) * holeDist}
                            cy={Math.sin(ang) * holeDist}
                            r={holeR}
                            fill="var(--color-background)"
                            stroke="rgba(15, 23, 42, 0.18)"
                            strokeWidth={1.5}
                          />
                        );
                      })}

                    {/* Marker dot near tooth 0 so students can count full turns */}
                    <circle
                      cx={Math.max(14, pitchR - 9)}
                      cy={0}
                      r={gear.teeth === 8 ? 3.5 : 4.5}
                      fill="#ffffff"
                      stroke="rgba(15, 23, 42, 0.35)"
                      strokeWidth={1.5}
                    />

                    {/* Center axle */}
                    <circle
                      cx={0}
                      cy={0}
                      r={gear.teeth === 8 ? 8 : 11}
                      fill={gear.isMotor ? '#f59e0b' : '#ffffff'}
                      stroke="rgba(15, 23, 42, 0.35)"
                      strokeWidth={2}
                    />

                    {/* Hand-crank handle on the motor gear */}
                    {gear.isMotor && (
                      <g
                        onPointerDown={(e) => handleCrankPointerDown(e, gear)}
                        className="cursor-pointer"
                      >
                        <line
                          x1={0}
                          y1={0}
                          x2={pitchR * 0.56}
                          y2={0}
                          stroke="#0f172a"
                          strokeWidth={4}
                          strokeLinecap="round"
                          opacity={0.35}
                        />
                        <circle
                          cx={pitchR * 0.56}
                          cy={0}
                          r={12}
                          fill="#ffffff"
                          stroke="#0f172a"
                          strokeWidth={2.5}
                        />
                        <circle cx={pitchR * 0.56} cy={0} r={5} fill="#f59e0b" />
                      </g>
                    )}
                  </g>

                  {/* Non-rotating visual overlays */}
                  <g className="pointer-events-none">
                    {isInvalidOverlap && (
                      <circle
                        cx={0}
                        cy={0}
                        r={outerR + 6}
                        fill="none"
                        stroke="#ef4444"
                        strokeWidth={3.5}
                        strokeDasharray="6 4"
                      />
                    )}

                    {!isInvalidOverlap && state?.isJammed && (
                      <circle
                        cx={0}
                        cy={0}
                        r={outerR + 5}
                        fill="none"
                        stroke="#ef4444"
                        strokeWidth={3}
                        strokeDasharray="6 4"
                      />
                    )}

                    {isSelected && !isInvalidOverlap && (
                      <circle
                        cx={0}
                        cy={0}
                        r={outerR + 6}
                        fill="none"
                        stroke="var(--color-primary)"
                        strokeWidth={3}
                        strokeDasharray="6 4"
                      />
                    )}

                    {showArrows && state && state.isDriven && !state.isJammed && state.direction !== 0 && (
                      <DirectionArc radius={outerR + 9} direction={state.direction} />
                    )}

                    {gear.isGoal && (
                      <g transform={`translate(0, ${-outerR - 14})`}>
                        <circle cx={0} cy={0} r={11} fill="#10b981" />
                        <path
                          d="M 0 -6 L 1.8 -1.8 L 6.2 -1.4 L 2.8 1.5 L 3.8 5.8 L 0 3.5 L -3.8 5.8 L -2.8 1.5 L -6.2 -1.4 L -1.8 -1.8 Z"
                          fill="#ffffff"
                        />
                      </g>
                    )}

                    {gear.isMotor && (
                      <g transform={`translate(0, ${-outerR - 14})`}>
                        <rect x={-11} y={-11} width={22} height={22} rx={7} fill="#f59e0b" />
                        <path
                          d="M 1 -7 L -5 1 L 0 1 L -1 7 L 5 -1 L 0 -1 Z"
                          fill="#ffffff"
                        />
                      </g>
                    )}

                    {gear.locked && !gear.isMotor && !gear.isGoal && (
                      <g transform={`translate(${outerR * 0.65}, ${-outerR * 0.65})`}>
                        <circle cx={0} cy={0} r={10} fill="#334155" />
                        <Lock x={-5} y={-5} width={10} height={10} color="#ffffff" />
                      </g>
                    )}

                    {showLabels && (
                      <g transform={`translate(0, ${outerR + 15})`}>
                        <rect
                          x={state?.isDriven && !state.isJammed && state.ratio > 0 ? -36 : -18}
                          y={-10}
                          width={state?.isDriven && !state.isJammed && state.ratio > 0 ? 72 : 36}
                          height={20}
                          rx={10}
                          fill="var(--color-surface)"
                          stroke="var(--color-border)"
                          strokeWidth={1.5}
                        />
                        <text
                          x={0}
                          y={4}
                          textAnchor="middle"
                          fontSize={11}
                          fontWeight={800}
                          fill="var(--color-text)"
                        >
                          {state?.isDriven && !state.isJammed && state.ratio > 0
                            ? `${gear.teeth}T · ${formatRatio(state.ratio)}`
                            : `${gear.teeth}T`}
                        </text>
                      </g>
                    )}
                  </g>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Bottom Gear Tray */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-text/60 mr-1 hidden sm:inline">
              <FormattedMessage id="gears.action.add" defaultMessage="Add" />
            </span>
            {TOOTH_OPTIONS.map((teeth) => (
              <button
                key={teeth}
                onClick={() => handleAddGear(teeth)}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-surface-muted border-2 border-border hover:border-primary/40 text-text text-xs font-black transition-all active:scale-95"
              >
                <MiniGearIcon teeth={teeth} />
                <span>{teeth}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDeleteSelected}
              disabled={!canDeleteSelected}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-caution-bg border-2 border-caution-border text-caution text-xs font-black disabled:opacity-35 transition-all active:scale-95"
            >
              <Trash2 size={14} />
              {!isMobile && (
                <FormattedMessage id="gears.action.delete" defaultMessage="Delete" />
              )}
            </button>

            <button
              onClick={handleClearUnlocked}
              disabled={!hasClearableGears}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-muted border-2 border-border text-text/80 hover:border-primary/30 text-xs font-black disabled:opacity-35 transition-all active:scale-95"
            >
              <FormattedMessage id="gears.action.clear" defaultMessage="Clear" />
            </button>
          </div>
        </div>
        </div>
      </ToolPanel>
    </div>
  );
};

/* ---------- Subcomponents ---------- */

interface DirectionArcProps {
  radius: number;
  direction: 1 | -1;
}

const DirectionArc: React.FC<DirectionArcProps> = ({ radius, direction }) => {
  const startAngle = -Math.PI * 0.68;
  const endAngle = -Math.PI * 0.32;
  const x1 = radius * Math.cos(startAngle);
  const y1 = radius * Math.sin(startAngle);
  const x2 = radius * Math.cos(endAngle);
  const y2 = radius * Math.sin(endAngle);

  const tipX = direction === 1 ? x2 : x1;
  const tipY = direction === 1 ? y2 : y1;
  const arrowPoints =
    direction === 1
      ? `${tipX},${tipY} ${tipX - 6},${tipY - 5} ${tipX - 4},${tipY + 3}`
      : `${tipX},${tipY} ${tipX + 6},${tipY - 5} ${tipX + 4},${tipY + 3}`;

  return (
    <g opacity={0.75}>
      <path
        d={`M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${radius} ${radius} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`}
        fill="none"
        stroke="var(--color-primary)"
        strokeWidth={2.5}
        strokeLinecap="round"
      />
      <polygon points={arrowPoints} fill="var(--color-primary)" />
    </g>
  );
};

const MiniGearIcon: React.FC<{ teeth: ToothCount }> = ({ teeth }) => {
  const outer = getOuterRadius(teeth);
  const pad = outer + 4;
  return (
    <svg
      width={20}
      height={20}
      viewBox={`${-pad} ${-pad} ${pad * 2} ${pad * 2}`}
      aria-hidden="true"
    >
      <path d={GEAR_PATHS[teeth]} fill="currentColor" opacity={0.85} />
      <circle cx={0} cy={0} r={outer * 0.28} fill="var(--color-surface)" />
    </svg>
  );
};

/* ---------- Helpers ---------- */

const cloneGears = (list: Gear[]): Gear[] => list.map((g) => ({ ...g }));

const buildAngleMap = (list: Gear[]): Record<string, number> => {
  const map: Record<string, number> = {};
  for (const g of list) {
    map[g.id] = g.angle;
  }
  return map;
};

const applyAngleTransforms = (
  gearsList: Gear[],
  angleMap: Record<string, number>,
  groupRefs: Record<string, SVGGElement | null>
): void => {
  for (const g of gearsList) {
    const el = groupRefs[g.id];
    if (el) {
      const deg = ((angleMap[g.id] ?? g.angle) * 180) / Math.PI;
      el.setAttribute('transform', `rotate(${deg.toFixed(2)})`);
    }
  }
};

const normalizeAngleDelta = (delta: number): number => {
  let d = delta;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
};

/* ---------- Static Content & Types ---------- */

const MAX_GEARS = 12;
const SPOKE_ANGLES = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];

const GEAR_PATHS: Record<ToothCount, string> = {
  8: buildGearPath(8),
  12: buildGearPath(12),
  16: buildGearPath(16),
  24: buildGearPath(24),
};

const HELP_CONTENT = (
  <HelpSteps
    titleId="gearsimulator.help.title"
    titleDefault="How to Use Gear Simulator"
    steps={[
      {
        id: 'gearsimulator.help.step1',
        defaultMessage: 'Tap a gear at the bottom to add it to the board.',
      },
      {
        id: 'gearsimulator.help.step2',
        defaultMessage: 'Drag a gear next to another gear until it snaps into place.',
      },
      {
        id: 'gearsimulator.help.step3',
        defaultMessage: 'Press Play to run the motor, or drag the motor handle to spin by hand.',
      },
      {
        id: 'gearsimulator.help.step4',
        defaultMessage: 'Try Challenges mode to solve speed and direction puzzles!',
      },
    ]}
  />
);

interface DragState {
  pointerId: number;
  gearId: string;
  startX: number;
  startY: number;
  startAngle: number;
  offsetX: number;
  offsetY: number;
  previewX: number;
  previewY: number;
  previewAngle: number;
  snappedToIds: string[];
  isOverlapping: boolean;
  hasMoved: boolean;
}

interface CrankState {
  pointerId: number;
  motorId: string;
  centerX: number;
  centerY: number;
  lastPointerAngle: number;
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronRight, Lock, Scale, Star, Trash2 } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  HelpSteps,
  PlayPauseHeaderButton,
  SettingsPanel,
  SettingsToggle,
  ToolPanel,
} from '@shared';
import { useAnimationFrame, useChallengeProgress, useIsMobile, useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, getSvgPoint } from '@utils';
import {
  BEAM_Y,
  BOARD_HEIGHT,
  BOARD_WIDTH,
  EFFORT_WEIGHT_COLORS,
  EFFORT_WEIGHT_OPTIONS_N,
  FLOOR_Y,
  GRAVITY,
  HANDLE_TOP_Y,
  LOAD_HEIGHT,
  LOAD_OPTIONS_N,
  LOAD_WIDTH,
  MAX_EFFORT_WEIGHTS,
  MAX_LIFT_METERS,
  PIXELS_PER_METER,
  TOP_WHEEL_Y,
  PulleyGeometry,
  PulleyWheelGeometry,
  calculatePulleyMetrics,
  clampLiftMeters,
  getPulleyGeometry,
  getRigById,
  stepPulleyMotion,
} from './PulleySimulator/physics';
import { PULLEY_CHALLENGES, PULLEY_RIGS } from './PulleySimulator/presets';
import {
  EffortWeight,
  PulleyMode,
  PulleyRigId,
} from './PulleySimulator/types';

export const PulleySimulator: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [showForces, setShowForces] = useLocalStorage<boolean>('pulley_simulator_forces', true);
  const [showRulers, setShowRulers] = useLocalStorage<boolean>('pulley_simulator_rulers', true);
  const [hasFriction, setHasFriction] = useLocalStorage<boolean>(
    'pulley_simulator_friction',
    false
  );

  const [mode, setMode] = useState<PulleyMode>('sandbox');
  const [rigId, setRigId] = useState<PulleyRigId>('fixed_1');
  const [loadForceN, setLoadForceN] = useState<number>(60);
  const [effortWeights, setEffortWeights] = useState<EffortWeight[]>([]);
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [liftMeters, setLiftMeters] = useState<number>(0);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [hasPulled, setHasPulled] = useState<boolean>(false);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const liftRef = useRef<number>(0);
  const velocityRef = useRef<number>(0);
  const nextWeightIdRef = useRef<number>(1);
  const soundThemeRef = useRef(settings.soundTheme);

  useEffect(() => {
    soundThemeRef.current = settings.soundTheme;
  }, [settings.soundTheme]);

  const rig = useMemo(() => getRigById(rigId), [rigId]);

  const counterweightForceN = useMemo(
    () => effortWeights.reduce((sum, w) => sum + w.forceN, 0),
    [effortWeights]
  );

  const metricsForChallenge = useMemo(
    () =>
      calculatePulleyMetrics(
        rig,
        loadForceN,
        counterweightForceN,
        liftMeters,
        hasFriction,
        Boolean(dragState)
      ),
    [rig, loadForceN, counterweightForceN, liftMeters, hasFriction, dragState]
  );

  const {
    activeIndex: activeChallengeIndex,
    setActiveIndex: setActiveChallengeIndex,
    activeChallenge,
    completedIds: completedChallenges,
    allCompleted: allChallengesDone,
    resetCelebration,
  } = useChallengeProgress({
    challenges: PULLEY_CHALLENGES,
    storageKey: 'pulley_simulator_completed',
    isActive: mode === 'challenges',
    isSolved: (challenge) => {
      const m = challenge.forceIdealFriction
        ? calculatePulleyMetrics(
            rig,
            loadForceN,
            counterweightForceN,
            liftMeters,
            false,
            Boolean(dragState)
          )
        : metricsForChallenge;
      return challenge.checkSolved({
        rigId,
        loadForceN,
        liftMeters,
        metrics: m,
        isDragging: Boolean(dragState),
      });
    },
    soundTheme: settings.soundTheme,
  });

  const effectiveFriction =
    mode === 'challenges' && activeChallenge.forceIdealFriction ? false : hasFriction;

  const metrics = useMemo(
    () =>
      effectiveFriction === hasFriction
        ? metricsForChallenge
        : calculatePulleyMetrics(
            rig,
            loadForceN,
            counterweightForceN,
            liftMeters,
            effectiveFriction,
            Boolean(dragState)
          ),
    [
      effectiveFriction,
      hasFriction,
      metricsForChallenge,
      rig,
      loadForceN,
      counterweightForceN,
      liftMeters,
      dragState,
    ]
  );

  const geometry = useMemo(() => getPulleyGeometry(rig, liftMeters), [rig, liftMeters]);

  const isChallengeSolved = useMemo(() => {
    if (mode !== 'challenges') return false;
    return activeChallenge.checkSolved({
      rigId,
      loadForceN,
      liftMeters,
      metrics,
      isDragging: Boolean(dragState),
    });
  }, [mode, activeChallenge, rigId, loadForceN, liftMeters, metrics, dragState]);

  // Animate rope & load motion smoothly when not being dragged.
  useAnimationFrame(
    useCallback(
      (deltaMs: number) => {
        const dtSeconds = deltaMs / 1000;
        const currentMetrics = calculatePulleyMetrics(
          rig,
          loadForceN,
          counterweightForceN,
          liftRef.current,
          effectiveFriction,
          false
        );
        const next = stepPulleyMotion(
          liftRef.current,
          velocityRef.current,
          currentMetrics,
          dtSeconds
        );
        velocityRef.current = next.velocityMps;
        if (Math.abs(next.liftMeters - liftRef.current) > 0.002) {
          liftRef.current = next.liftMeters;
          setLiftMeters(next.liftMeters);
        } else {
          liftRef.current = next.liftMeters;
        }
      },
      [rig, loadForceN, counterweightForceN, effectiveFriction]
    ),
    isRunning && !dragState
  );

  const resetMotion = useCallback((initialLift = 0) => {
    liftRef.current = initialLift;
    velocityRef.current = 0;
    setLiftMeters(initialLift);
    setDragState(null);
  }, []);

  const loadChallengeState = useCallback(
    (index: number) => {
      const challenge = PULLEY_CHALLENGES[index] ?? PULLEY_CHALLENGES[0];
      setActiveChallengeIndex(index);
      setRigId(challenge.initialRigId);
      setLoadForceN(challenge.initialLoadForceN);
      setEffortWeights([]);
      resetMotion(0);
      setIsRunning(true);
      resetCelebration();
    },
    [resetMotion, resetCelebration, setActiveChallengeIndex]
  );

  const handleReset = useCallback(() => {
    if (mode === 'challenges') {
      loadChallengeState(activeChallengeIndex);
    } else {
      setRigId('fixed_1');
      setLoadForceN(60);
      setEffortWeights([]);
      resetMotion(0);
      setIsRunning(true);
    }
    setHasPulled(false);
    audioEngine.playTick(soundThemeRef.current);
  }, [mode, activeChallengeIndex, loadChallengeState, resetMotion]);

  const handleModeChange = useCallback(
    (nextMode: PulleyMode) => {
      if (nextMode === mode) return;
      setMode(nextMode);
      if (nextMode === 'challenges') {
        loadChallengeState(activeChallengeIndex);
      } else {
        setEffortWeights([]);
        resetMotion(0);
      }
      audioEngine.playTick(soundThemeRef.current);
    },
    [mode, activeChallengeIndex, loadChallengeState, resetMotion]
  );

  const handleSelectRig = useCallback(
    (nextRigId: PulleyRigId) => {
      if (mode === 'challenges' && activeChallenge.lockRig) return;
      setRigId(nextRigId);
      resetMotion(0);
      audioEngine.playTick(soundThemeRef.current);
    },
    [mode, activeChallenge.lockRig, resetMotion]
  );

  const handleSelectLoad = useCallback(
    (nextLoadN: number) => {
      if (mode === 'challenges' && activeChallenge.lockLoad) return;
      setLoadForceN(nextLoadN);
      velocityRef.current = 0;
      audioEngine.playTick(soundThemeRef.current);
    },
    [mode, activeChallenge.lockLoad]
  );

  const handleAddWeight = useCallback(
    (forceN: number) => {
      setEffortWeights((prev) => {
        if (prev.length >= MAX_EFFORT_WEIGHTS) return prev;
        const id = `pw-${nextWeightIdRef.current++}`;
        const color = EFFORT_WEIGHT_COLORS[forceN] ?? '#0ea5e9';
        return [...prev, { id, forceN, color }];
      });
      audioEngine.playTick(soundThemeRef.current);
    },
    []
  );

  const handleRemoveWeight = useCallback((id: string) => {
    setEffortWeights((prev) => prev.filter((w) => w.id !== id));
    audioEngine.playTick(soundThemeRef.current);
  }, []);

  const handleRemoveLastWeight = useCallback(() => {
    setEffortWeights((prev) => prev.slice(0, -1));
    audioEngine.playTick(soundThemeRef.current);
  }, []);

  const handleClearWeights = useCallback(() => {
    setEffortWeights([]);
    audioEngine.playTick(soundThemeRef.current);
  }, []);

  const handleToggleRunning = useCallback(() => {
    setIsRunning((prev) => !prev);
    audioEngine.playTick(soundThemeRef.current);
  }, []);

  const handleNextChallenge = useCallback(() => {
    const nextIndex = (activeChallengeIndex + 1) % PULLEY_CHALLENGES.length;
    loadChallengeState(nextIndex);
    audioEngine.playTick(soundThemeRef.current);
  }, [activeChallengeIndex, loadChallengeState]);

  const handleHandlePointerDown = useCallback(
    (e: React.PointerEvent<SVGElement>) => {
      e.stopPropagation();
      const svg = svgRef.current;
      if (!svg) return;
      const point = getSvgPoint(svg, e.clientX, e.clientY);
      if (!point) return;
      svg.setPointerCapture?.(e.pointerId);
      velocityRef.current = 0;
      setHasPulled(true);
      setDragState({
        pointerId: e.pointerId,
        startClientSvgY: point.y,
        startLiftMeters: liftRef.current,
      });
      audioEngine.playTick(soundThemeRef.current);
    },
    []
  );

  const handleHandleKeyDown = useCallback((e: React.KeyboardEvent<SVGGElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const delta = e.key === 'ArrowDown' ? 0.1 : -0.1;
    const nextLift = clampLiftMeters(liftRef.current + delta);
    liftRef.current = nextLift;
    velocityRef.current = 0;
    setLiftMeters(nextLift);
    setHasPulled(true);
    audioEngine.playTick(soundThemeRef.current);
  }, []);

  const handleSvgPointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!dragState || dragState.pointerId !== e.pointerId) return;
      const svg = svgRef.current;
      if (!svg) return;
      const point = getSvgPoint(svg, e.clientX, e.clientY);
      if (!point) return;
      const deltaHandleY = point.y - dragState.startClientSvgY;
      const deltaLiftMeters = deltaHandleY / (PIXELS_PER_METER * rig.mechanicalAdvantage);
      const nextLift = clampLiftMeters(dragState.startLiftMeters + deltaLiftMeters);
      liftRef.current = nextLift;
      velocityRef.current = 0;
      setLiftMeters(nextLift);
    },
    [dragState, rig.mechanicalAdvantage]
  );

  const handleSvgPointerUp = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!dragState || dragState.pointerId !== e.pointerId) return;
      const svg = svgRef.current;
      if (svg?.hasPointerCapture?.(e.pointerId)) {
        svg.releasePointerCapture(e.pointerId);
      }
      setDragState(null);
    },
    [dragState]
  );

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-2">
        <PlayPauseHeaderButton
          isPaused={!isRunning}
          onToggle={handleToggleRunning}
          pausedLabel={<FormattedMessage id="pulley.action.play" defaultMessage="Play" />}
          runningLabel={<FormattedMessage id="pulley.action.pause" defaultMessage="Pause" />}
        />
      </div>
    ),
    [isRunning, handleToggleRunning]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  const isRigLocked = mode === 'challenges' && Boolean(activeChallenge.lockRig);
  const isLoadLocked = mode === 'challenges' && Boolean(activeChallenge.lockLoad);
  const isFrictionLocked = mode === 'challenges' && Boolean(activeChallenge.forceIdealFriction);
  const loadMassKg = Math.round(loadForceN / GRAVITY);

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel isOpen={isConfigOpen} onClose={() => setIsConfigOpen(false)}>
        <div className="space-y-5">
          <SettingsToggle
            label={<FormattedMessage id="pulley.settings.show_forces" defaultMessage="Show Forces" />}
            isOn={showForces}
            onToggle={() => setShowForces((prev) => !prev)}
          />

          <SettingsToggle
            label={<FormattedMessage id="pulley.settings.show_rulers" defaultMessage="Show Rulers" />}
            isOn={showRulers}
            onToggle={() => setShowRulers((prev) => !prev)}
          />

          <div className={isFrictionLocked ? 'opacity-50 pointer-events-none' : ''}>
            <SettingsToggle
              label={<FormattedMessage id="pulley.settings.friction" defaultMessage="Friction" />}
              isOn={effectiveFriction}
              onToggle={() => {
                if (!isFrictionLocked) {
                  setHasFriction((prev) => !prev);
                }
              }}
            />
          </div>

          {mode === 'sandbox' && (
            <div className="space-y-2 pt-2 border-t border-border">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">
                <FormattedMessage id="pulley.settings.rigs" defaultMessage="Pulley Type" />
              </span>
              <div className="grid grid-cols-1 gap-2">
                {PULLEY_RIGS.map((preset) => {
                  const isActive = preset.id === rigId;
                  return (
                    <button
                      key={preset.id}
                      onClick={() => handleSelectRig(preset.id)}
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
      >
        <div className="flex-1 flex flex-col w-full h-full min-h-0 overflow-y-auto gap-2.5 p-2 sm:p-3">
          {/* Top Mode, Rig Selector & Live Metric Bar */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex p-1 rounded-xl bg-surface-muted border border-border">
                <button
                  onClick={() => handleModeChange('sandbox')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                    mode === 'sandbox'
                      ? 'bg-primary text-white'
                      : 'text-text/70 hover:text-text'
                  }`}
                >
                  <FormattedMessage id="pulley.mode.sandbox" defaultMessage="Sandbox" />
                </button>
                <button
                  onClick={() => handleModeChange('challenges')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all inline-flex items-center gap-1.5 ${
                    mode === 'challenges'
                      ? 'bg-primary text-white'
                      : 'text-text/70 hover:text-text'
                  }`}
                >
                  <FormattedMessage id="pulley.mode.challenges" defaultMessage="Challenges" />
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-md ${
                      mode === 'challenges' ? 'bg-white/20 text-white' : 'bg-surface text-text/80'
                    }`}
                  >
                    {completedChallenges.length}/{PULLEY_CHALLENGES.length}
                  </span>
                </button>
              </div>

              {!isRigLocked && (
                <div className="flex items-center gap-1">
                  {PULLEY_RIGS.map((item) => {
                    const isActive = item.id === rigId;
                    return (
                      <button
                        key={item.id}
                        onClick={() => handleSelectRig(item.id)}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-black border-2 transition-all active:scale-95 ${
                          isActive
                            ? 'bg-primary/10 border-primary text-primary'
                            : 'bg-surface-muted border-border text-text/80 hover:border-primary/40'
                        }`}
                      >
                        <FormattedMessage id={item.labelId} defaultMessage={item.defaultLabel} />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Live Readout Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <MetricPill
                label={<FormattedMessage id="pulley.readout.advantage" defaultMessage="Advantage" />}
                value={`${rig.mechanicalAdvantage}×`}
              />
              <MetricPill
                label={<FormattedMessage id="pulley.readout.effort" defaultMessage="Effort" />}
                value={`${formatNewton(metrics.liftEffortN)} N`}
                highlight
              />
              <MetricPill
                label={<FormattedMessage id="pulley.readout.height" defaultMessage="Height" />}
                value={`${liftMeters.toFixed(2)} m`}
              />
              <MetricPill
                label={<FormattedMessage id="pulley.readout.rope" defaultMessage="Rope" />}
                value={`${metrics.ropePulledMeters.toFixed(2)} m`}
              />

              {metrics.equilibrium === 'balanced' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-600 dark:text-emerald-400 text-xs font-black">
                  <Scale size={13} />
                  <FormattedMessage id="pulley.status.balanced" defaultMessage="Balanced!" />
                </span>
              )}
              {metrics.equilibrium === 'lifting' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-primary/15 border border-primary/40 text-primary text-xs font-black">
                  <FormattedMessage id="pulley.status.lifting" defaultMessage="Lifting!" />
                </span>
              )}
            </div>
          </div>

          {/* Challenge Picker & Goal Banner */}
          {mode === 'challenges' && (
            <div className="shrink-0 flex flex-col gap-2 bg-surface-muted/70 border border-border rounded-2xl p-2.5">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {PULLEY_CHALLENGES.map((challenge, idx) => {
                  const isCurrent = idx === activeChallengeIndex;
                  const isDone = completedChallenges.includes(challenge.id);
                  return (
                    <button
                      key={challenge.id}
                      onClick={() => loadChallengeState(idx)}
                      className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-black border-2 transition-all ${
                        isCurrent
                          ? 'bg-primary text-white border-primary'
                          : isDone
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
                            : 'bg-surface border-border text-text/75 hover:border-primary/40'
                      }`}
                    >
                      {isDone ? <Check size={12} strokeWidth={3} /> : <span>{idx + 1}.</span>}
                      <FormattedMessage
                        id={challenge.titleId}
                        defaultMessage={challenge.defaultTitle}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-text">
                  <Star size={16} className="text-amber-500 shrink-0" />
                  <span>
                    <FormattedMessage
                      id={activeChallenge.goalId}
                      defaultMessage={activeChallenge.defaultGoal}
                    />
                  </span>
                </div>

                {isChallengeSolved && (
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-500 text-white text-xs font-black">
                      <Check size={13} strokeWidth={3} />
                      <FormattedMessage
                        id="pulley.challenge.solved"
                        defaultMessage="Solved!"
                      />
                    </span>
                    <button
                      onClick={handleNextChallenge}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-primary text-white text-xs font-black hover:opacity-90 active:scale-95 transition-all"
                    >
                      {allChallengesDone ? (
                        <FormattedMessage
                          id="pulley.challenge.all_done"
                          defaultMessage="All Complete!"
                        />
                      ) : (
                        <>
                          <FormattedMessage id="pulley.challenge.next" defaultMessage="Next" />
                          <ChevronRight size={14} />
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Main Interactive SVG Stage */}
          <div className="flex-1 min-h-[280px] bg-surface-muted/40 border-2 border-border rounded-2xl overflow-hidden relative">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${BOARD_WIDTH} ${BOARD_HEIGHT}`}
              className="w-full h-full touch-none select-none"
              onPointerMove={handleSvgPointerMove}
              onPointerUp={handleSvgPointerUp}
              onPointerCancel={handleSvgPointerUp}
              aria-label={intl.formatMessage({
                id: 'tool.pulleysimulator.name',
                defaultMessage: 'Pulley Simulator',
              })}
            >
              {/* Subtle Stage Grid */}
              <defs>
                <pattern id="pulley-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                  <path
                    d="M 32 0 L 0 0 0 32"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="0.6"
                    opacity="0.08"
                  />
                </pattern>
              </defs>
              <rect width={BOARD_WIDTH} height={BOARD_HEIGHT} fill="url(#pulley-grid)" />

              {/* Support Beam & Floor */}
              <rect
                x={170}
                y={BEAM_Y - 14}
                width={380}
                height={14}
                rx={7}
                fill="var(--color-border)"
              />
              <rect
                x={170}
                y={BEAM_Y - 14}
                width={380}
                height={6}
                rx={3}
                fill="var(--color-text)"
                opacity={0.22}
              />
              <line
                x1={110}
                y1={FLOOR_Y}
                x2={790}
                y2={FLOOR_Y}
                stroke="var(--color-border)"
                strokeWidth={4}
                strokeLinecap="round"
              />

              {/* Challenge Target Lift Line */}
              {mode === 'challenges' && activeChallenge.targetLiftMeters !== undefined && (
                <TargetLineSvg targetMeters={activeChallenge.targetLiftMeters} />
              )}

              {/* Distance Rulers */}
              {showRulers && (
                <>
                  <DistanceRulerSvg
                    x={135}
                    yBottom={FLOOR_Y}
                    yTop={FLOOR_Y - MAX_LIFT_METERS * PIXELS_PER_METER}
                    maxMeters={MAX_LIFT_METERS}
                    currentMeters={liftMeters}
                    currentY={geometry.loadBottomY}
                    label={intl.formatMessage({
                      id: 'pulley.ruler.load_height',
                      defaultMessage: 'Load Height',
                    })}
                    accentColor="#0ea5e9"
                  />
                  <DistanceRulerSvg
                    x={695}
                    yBottom={HANDLE_TOP_Y + MAX_LIFT_METERS * rig.mechanicalAdvantage * PIXELS_PER_METER}
                    yTop={HANDLE_TOP_Y}
                    maxMeters={MAX_LIFT_METERS * rig.mechanicalAdvantage}
                    currentMeters={metrics.ropePulledMeters}
                    currentY={geometry.handleY}
                    label={intl.formatMessage({
                      id: 'pulley.ruler.rope_pulled',
                      defaultMessage: 'Rope Pulled',
                    })}
                    accentColor="#10b981"
                    topDown
                  />
                </>
              )}

              {/* Fixed Anchor Bracket on Beam */}
              {!rig.anchor.onMovableBlock && (
                <g>
                  <line
                    x1={rig.anchor.x}
                    y1={BEAM_Y - 4}
                    x2={rig.anchor.x}
                    y2={BEAM_Y + 4}
                    stroke="var(--color-text)"
                    strokeWidth={3}
                  />
                  <circle cx={rig.anchor.x} cy={BEAM_Y} r={5} fill="var(--color-primary)" />
                </g>
              )}

              {/* Ceiling Brackets for Fixed Wheels */}
              {geometry.wheels
                .filter((wheel) => !wheel.isMovable)
                .map((wheel) => (
                  <g key={`bracket-${wheel.id}`}>
                    <line
                      x1={wheel.cx}
                      y1={BEAM_Y}
                      x2={wheel.cx}
                      y2={wheel.cy}
                      stroke="var(--color-text)"
                      strokeWidth={6}
                      strokeLinecap="round"
                      opacity={0.45}
                    />
                  </g>
                ))}

              {/* Movable Block Frame & Hook */}
              <MovableBlockSvg rig={rig} geometry={geometry} />

              {/* Continuous Rope + Moving Tick Marks */}
              <path
                d={geometry.ropePath}
                fill="none"
                stroke="#d97706"
                strokeWidth={5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={geometry.ropePath}
                fill="none"
                stroke="#fef3c7"
                strokeWidth={2}
                strokeDasharray="6 14"
                strokeDashoffset={-metrics.ropePulledMeters * PIXELS_PER_METER}
                strokeLinecap="round"
                opacity={0.75}
              />

              {/* Pulley Wheels */}
              {geometry.wheels.map((wheel) => (
                <PulleyWheelSvg key={wheel.id} wheel={wheel} />
              ))}

              {/* Load Crate */}
              <g transform={`translate(${rig.loadX}, ${geometry.loadTopY})`}>
                <rect
                  x={-LOAD_WIDTH / 2}
                  y={0}
                  width={LOAD_WIDTH}
                  height={LOAD_HEIGHT}
                  rx={12}
                  fill="#0284c7"
                  stroke="#0369a1"
                  strokeWidth={3}
                />
                <circle cx={0} cy={-4} r={5} fill="var(--color-text)" />
                <text
                  x={0}
                  y={28}
                  textAnchor="middle"
                  fontSize={16}
                  fontWeight={900}
                  fill="#ffffff"
                >
                  {loadForceN} N
                </text>
                <text
                  x={0}
                  y={47}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={800}
                  fill="#e0f2fe"
                >
                  {loadMassKg} kg
                </text>
              </g>

              {/* Force Vectors */}
              {showForces && (
                <g>
                  {/* Load Gravity Arrow */}
                  <ForceArrowSvg
                    x={rig.loadX - LOAD_WIDTH / 2 - 20}
                    yStart={geometry.loadTopY + 12}
                    yEnd={geometry.loadBottomY + 12}
                    color="#ef4444"
                    label={`${loadForceN} N`}
                  />

                  {/* Supporting Strand Tension Arrows */}
                  {geometry.supportingStrands.map((strand, index) => {
                    const midY = (strand.yTop + strand.yBottom) / 2;
                    return (
                      <g key={`strand-${index}`}>
                        <ForceArrowSvg
                          x={strand.x}
                          yStart={midY + 24}
                          yEnd={midY - 24}
                          color="#0ea5e9"
                          compact
                        />
                        <circle cx={strand.x} cy={midY + 34} r={9} fill="#0ea5e9" />
                        <text
                          x={strand.x}
                          y={midY + 38}
                          textAnchor="middle"
                          fontSize={10}
                          fontWeight={900}
                          fill="#ffffff"
                        >
                          {index + 1}
                        </text>
                      </g>
                    );
                  })}

                  {/* Effort Pull Arrow */}
                  {(Boolean(dragState) || counterweightForceN > 0) && (
                    <ForceArrowSvg
                      x={rig.effortX + 46}
                      yStart={geometry.handleY - 6}
                      yEnd={geometry.handleY + 46}
                      color="#10b981"
                      label={`${formatNewton(
                        dragState ? metrics.handPullN + counterweightForceN : counterweightForceN
                      )} N`}
                    />
                  )}
                </g>
              )}

              {/* Wide Draggable Hit Area Along Effort Rope */}
              <line
                x1={rig.effortX}
                y1={TOP_WHEEL_Y}
                x2={rig.effortX}
                y2={geometry.handleY}
                stroke="transparent"
                strokeWidth={36}
                onPointerDown={handleHandlePointerDown}
                className={dragState ? 'cursor-grabbing' : 'cursor-grab'}
              />

              {/* Interactive Spring-Scale Pull Handle + Counterweight Stack */}
              <EffortHandleSvg
                x={rig.effortX}
                y={geometry.handleY}
                isDragging={Boolean(dragState)}
                showPullHint={!hasPulled && !dragState && effortWeights.length === 0 && liftMeters < 0.05}
                pullLabel={intl.formatMessage({
                  id: 'pulley.handle.pull',
                  defaultMessage: 'PULL',
                })}
                pullHintLabel={intl.formatMessage({
                  id: 'pulley.hint.pull_down',
                  defaultMessage: 'Drag down!',
                })}
                ariaLabel={intl.formatMessage({
                  id: 'pulley.handle.aria',
                  defaultMessage: 'Pull rope handle',
                })}
                liftPercent={Math.round(liftMeters * 100)}
                displayForceN={
                  dragState
                    ? metrics.handPullN + counterweightForceN
                    : counterweightForceN
                }
                weights={effortWeights}
                onPointerDown={handleHandlePointerDown}
                onKeyDown={handleHandleKeyDown}
                onRemoveWeight={handleRemoveWeight}
              />
            </svg>
          </div>

          {/* Bottom Load & Counterweight Controls */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
            {/* Load Selector */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-black uppercase tracking-wider text-text/60 mr-1 inline-flex items-center gap-1">
                {isLoadLocked && <Lock size={11} />}
                <FormattedMessage id="pulley.controls.load" defaultMessage="Load" />
              </span>
              {LOAD_OPTIONS_N.map((val) => {
                const isActive = loadForceN === val;
                return (
                  <button
                    key={val}
                    onClick={() => handleSelectLoad(val)}
                    disabled={isLoadLocked}
                    className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-black border-2 transition-all active:scale-95 disabled:opacity-45 ${
                      isActive
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface-muted border-border text-text hover:border-primary/40'
                    }`}
                  >
                    {val} N
                  </button>
                );
              })}
            </div>

            {/* Effort Weights Tray */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-black uppercase tracking-wider text-text/60 mr-1">
                <FormattedMessage id="pulley.controls.add_weight" defaultMessage="Add Weight" />
              </span>
              {EFFORT_WEIGHT_OPTIONS_N.map((val) => (
                <button
                  key={val}
                  onClick={() => handleAddWeight(val)}
                  disabled={effortWeights.length >= MAX_EFFORT_WEIGHTS}
                  className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-surface-muted border-2 border-border hover:border-primary/40 text-text text-xs font-black transition-all active:scale-95 disabled:opacity-35"
                >
                  +{val} N
                </button>
              ))}

              <span className="px-2.5 py-1.5 rounded-xl bg-surface-muted border border-border text-xs font-black text-text/80 tabular-nums">
                {formatNewton(counterweightForceN)} N
              </span>

              <button
                type="button"
                onClick={handleRemoveLastWeight}
                disabled={effortWeights.length === 0}
                className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-surface-muted border-2 border-border text-text text-xs font-black disabled:opacity-35 transition-all active:scale-95"
              >
                −1
              </button>

              <button
                onClick={handleClearWeights}
                disabled={effortWeights.length === 0}
                aria-label={intl.formatMessage({
                  id: 'pulley.action.clear_weights',
                  defaultMessage: 'Clear Weights',
                })}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-caution-bg border-2 border-caution-border text-caution text-xs font-black disabled:opacity-35 transition-all active:scale-95"
              >
                <Trash2 size={13} />
                {!isMobile && (
                  <FormattedMessage id="pulley.action.clear" defaultMessage="Clear" />
                )}
              </button>
            </div>
          </div>
        </div>
      </ToolPanel>
    </div>
  );
};

/* ---------- Subcomponents ---------- */

const MetricPill: React.FC<{
  label: React.ReactNode;
  value: string;
  highlight?: boolean;
}> = ({ label, value, highlight = false }) => (
  <div
    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-black ${
      highlight
        ? 'bg-primary/10 border-primary/35 text-primary'
        : 'bg-surface-muted border-border text-text'
    }`}
  >
    <span className="text-[10px] uppercase tracking-wider opacity-70">{label}</span>
    <span className="tabular-nums">{value}</span>
  </div>
);

const TargetLineSvg: React.FC<{ targetMeters: number }> = ({ targetMeters }) => {
  const targetY = FLOOR_Y - targetMeters * PIXELS_PER_METER;
  return (
    <g>
      <line
        x1={180}
        y1={targetY}
        x2={540}
        y2={targetY}
        stroke="#10b981"
        strokeWidth={2.5}
        strokeDasharray="8 6"
      />
      <rect x={184} y={targetY - 22} width={86} height={18} rx={9} fill="#10b981" />
      <text x={227} y={targetY - 9} textAnchor="middle" fontSize={10} fontWeight={900} fill="#ffffff">
        Goal: {targetMeters.toFixed(2)} m
      </text>
    </g>
  );
};

const MovableBlockSvg: React.FC<{
  rig: ReturnType<typeof getRigById>;
  geometry: PulleyGeometry;
}> = ({ rig, geometry }) => {
  if (rig.id === 'fixed_1') {
    return (
      <line
        x1={rig.loadX}
        y1={geometry.loadTopY - 12}
        x2={rig.loadX}
        y2={geometry.loadTopY}
        stroke="var(--color-text)"
        strokeWidth={4}
        strokeLinecap="round"
      />
    );
  }

  const [spanStart, spanEnd] = rig.movableBlockSpan ?? [rig.loadX, rig.loadX];
  const minX = Math.min(spanStart, rig.loadX);
  const maxX = Math.max(spanEnd, rig.loadX);

  return (
    <g>
      {maxX > minX && (
        <line
          x1={minX}
          y1={geometry.movableWheelY}
          x2={maxX}
          y2={geometry.movableWheelY}
          stroke="var(--color-text)"
          strokeWidth={7}
          strokeLinecap="round"
          opacity={0.55}
        />
      )}
      {rig.anchor.onMovableBlock && (
        <circle cx={rig.anchor.x} cy={geometry.movableWheelY} r={5} fill="var(--color-primary)" />
      )}
      <line
        x1={rig.loadX}
        y1={geometry.movableWheelY}
        x2={rig.loadX}
        y2={geometry.loadTopY}
        stroke="var(--color-text)"
        strokeWidth={5}
        strokeLinecap="round"
        opacity={0.65}
      />
    </g>
  );
};

const PulleyWheelSvg: React.FC<{ wheel: PulleyWheelGeometry }> = ({ wheel }) => (
  <g transform={`translate(${wheel.cx}, ${wheel.cy})`}>
    <circle
      cx={0}
      cy={0}
      r={wheel.r}
      fill="var(--color-surface)"
      stroke={wheel.isMovable ? '#0ea5e9' : '#64748b'}
      strokeWidth={5}
    />
    <circle
      cx={0}
      cy={0}
      r={Math.max(6, wheel.r - 7)}
      fill="none"
      stroke="var(--color-border)"
      strokeWidth={1.5}
    />
    <g transform={`rotate(${wheel.angleDeg.toFixed(1)})`}>
      {SPOKE_ANGLES.map((deg) => (
        <line
          key={deg}
          x1={0}
          y1={0}
          x2={Math.cos((deg * Math.PI) / 180) * (wheel.r - 6)}
          y2={Math.sin((deg * Math.PI) / 180) * (wheel.r - 6)}
          stroke="var(--color-text)"
          strokeWidth={2.5}
          strokeLinecap="round"
          opacity={0.45}
        />
      ))}
    </g>
    <circle cx={0} cy={0} r={5.5} fill="var(--color-text)" />
  </g>
);

const ForceArrowSvg: React.FC<{
  x: number;
  yStart: number;
  yEnd: number;
  color: string;
  label?: string;
  compact?: boolean;
}> = ({ x, yStart, yEnd, color, label, compact = false }) => {
  const dir = yEnd >= yStart ? 1 : -1;
  const headSize = compact ? 6 : 8;
  const lineEnd = yEnd - dir * headSize;
  const points = `${x},${yEnd} ${x - headSize},${yEnd - dir * headSize * 1.4} ${x + headSize},${yEnd - dir * headSize * 1.4}`;

  return (
    <g opacity={0.9}>
      <line
        x1={x}
        y1={yStart}
        x2={x}
        y2={lineEnd}
        stroke={color}
        strokeWidth={compact ? 2.5 : 3.5}
        strokeLinecap="round"
      />
      <polygon points={points} fill={color} />
      {label && (
        <g transform={`translate(${x}, ${(yStart + yEnd) / 2})`}>
          <rect x={-24} y={-10} width={48} height={20} rx={8} fill={color} />
          <text x={0} y={4} textAnchor="middle" fontSize={11} fontWeight={900} fill="#ffffff">
            {label}
          </text>
        </g>
      )}
    </g>
  );
};

const DistanceRulerSvg: React.FC<{
  x: number;
  yBottom: number;
  yTop: number;
  maxMeters: number;
  currentMeters: number;
  currentY: number;
  label: string;
  accentColor: string;
  topDown?: boolean;
}> = ({
  x,
  yBottom,
  yTop,
  maxMeters,
  currentMeters,
  currentY,
  label,
  accentColor,
  topDown = false,
}) => {
  const startY = topDown ? yTop : yBottom;
  return (
    <g>
      <text
        x={x}
        y={yTop - 16}
        textAnchor="middle"
        fontSize={11}
        fontWeight={900}
        fill="var(--color-text)"
        opacity={0.75}
      >
        {label}
      </text>
      <line
        x1={x}
        y1={yTop}
        x2={x}
        y2={yBottom}
        stroke="var(--color-border)"
        strokeWidth={3}
        strokeLinecap="round"
      />
      <line
        x1={x}
        y1={startY}
        x2={x}
        y2={currentY}
        stroke={accentColor}
        strokeWidth={5}
        strokeLinecap="round"
      />
      <circle cx={x} cy={currentY} r={6} fill={accentColor} />
      <rect
        x={x - 32}
        y={yBottom + 10}
        width={64}
        height={22}
        rx={9}
        fill="var(--color-surface)"
        stroke="var(--color-border)"
        strokeWidth={1.5}
      />
      <text
        x={x}
        y={yBottom + 25}
        textAnchor="middle"
        fontSize={11}
        fontWeight={900}
        fill={accentColor}
      >
        {currentMeters.toFixed(2)} m
      </text>
      <text
        x={x + (topDown ? -12 : 12)}
        y={yTop + 4}
        textAnchor={topDown ? 'end' : 'start'}
        fontSize={9}
        fontWeight={800}
        fill="var(--color-text)"
        opacity={0.5}
      >
        {topDown ? '0m' : `${maxMeters.toFixed(1)}m`}
      </text>
    </g>
  );
};

const EffortHandleSvg: React.FC<{
  x: number;
  y: number;
  isDragging: boolean;
  showPullHint: boolean;
  pullLabel: string;
  pullHintLabel: string;
  ariaLabel: string;
  liftPercent: number;
  displayForceN: number;
  weights: EffortWeight[];
  onPointerDown: (e: React.PointerEvent<SVGGElement>) => void;
  onKeyDown: (e: React.KeyboardEvent<SVGGElement>) => void;
  onRemoveWeight: (id: string) => void;
}> = ({
  x,
  y,
  isDragging,
  showPullHint,
  pullLabel,
  pullHintLabel,
  ariaLabel,
  liftPercent,
  displayForceN,
  weights,
  onPointerDown,
  onKeyDown,
  onRemoveWeight,
}) => (
  <g transform={`translate(${x}, ${y})`}>
    {/* Draggable Spring-Scale Grip Handle */}
    <g
      data-testid="pulley-pull-handle"
      role="slider"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={liftPercent}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      className={`${isDragging ? 'cursor-grabbing' : 'cursor-grab'} focus:outline-none`}
    >
      <rect x={-55} y={-36} width={110} height={78} fill="transparent" />

      {showPullHint && (
        <rect
          x={-43}
          y={-29}
          width={86}
          height={62}
          rx={18}
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth={3}
          opacity={0.6}
          className="animate-pulse pointer-events-none"
        />
      )}

      {isDragging && (
        <rect
          x={-40}
          y={-26}
          width={80}
          height={56}
          rx={16}
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth={2.5}
          opacity={0.5}
        />
      )}

      <rect
        x={-36}
        y={-22}
        width={72}
        height={48}
        rx={14}
        fill="var(--color-primary)"
        stroke={isDragging ? 'var(--color-text)' : '#ffffff'}
        strokeWidth={2.5}
      />

      {/* Tactile Grip Ridges */}
      <line x1={-14} y1={-16} x2={14} y2={-16} stroke="#ffffff" strokeWidth={2} strokeLinecap="round" opacity={0.55} />
      <line x1={-14} y1={-12} x2={14} y2={-12} stroke="#ffffff" strokeWidth={2} strokeLinecap="round" opacity={0.55} />
      <line x1={-14} y1={-8} x2={14} y2={-8} stroke="#ffffff" strokeWidth={2} strokeLinecap="round" opacity={0.55} />

      {/* PULL Label with subtle flanking chevrons */}
      <path d="M -30 -2 L -27 2 L -24 -2" fill="none" stroke="#ffffff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" opacity={0.85} />
      <text
        x={0}
        y={3}
        textAnchor="middle"
        fontSize={10}
        fontWeight={900}
        letterSpacing={0.8}
        fill="#ffffff"
      >
        {pullLabel}
      </text>
      <path d="M 24 -2 L 27 2 L 30 -2" fill="none" stroke="#ffffff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" opacity={0.85} />

      {/* Force Readout */}
      <text
        x={0}
        y={18}
        textAnchor="middle"
        fontSize={12}
        fontWeight={900}
        fill="#ffffff"
      >
        {formatNewton(displayForceN)} N
      </text>

      {/* Top Eyelet & Bottom D-Ring Loop */}
      <circle cx={0} cy={-22} r={4.5} fill="var(--color-surface)" stroke="var(--color-primary)" strokeWidth={2.5} />
      <path
        d="M -9 26 A 9 7 0 0 0 9 26"
        fill="none"
        stroke="var(--color-primary)"
        strokeWidth={3}
        strokeLinecap="round"
      />

      {/* Animated Downward Pull Cue before first interaction */}
      {showPullHint && (
        <g data-testid="pulley-pull-hint">
          <g>
            <animateTransform
              attributeName="transform"
              type="translate"
              values="0 0; 0 6; 0 0"
              dur="1.4s"
              repeatCount="indefinite"
            />
            <line
              x1={0}
              y1={40}
              x2={0}
              y2={62}
              stroke="var(--color-primary)"
              strokeWidth={3.5}
              strokeDasharray="4 4"
              strokeLinecap="round"
            />
            <polygon points="0,71 -8,59 8,59" fill="var(--color-primary)" />
          </g>
          <rect
            x={-68}
            y={76}
            width={136}
            height={26}
            rx={13}
            fill="var(--color-surface)"
            stroke="var(--color-primary)"
            strokeWidth={2.5}
          />
          <text
            x={0}
            y={93}
            textAnchor="middle"
            fontSize={12}
            fontWeight={900}
            fill="var(--color-primary)"
          >
            {pullHintLabel}
          </text>
        </g>
      )}
    </g>

    {/* Hung Counterweight Plates */}
    {weights.map((weight, idx) => {
      const plateY = 35 + idx * 10;
      const plateW = Math.min(64, 30 + weight.forceN * 0.6);
      return (
        <g
          key={weight.id}
          transform={`translate(0, ${plateY})`}
          onClick={(e) => {
            e.stopPropagation();
            onRemoveWeight(weight.id);
          }}
          className="cursor-pointer"
        >
          <rect
            x={-plateW / 2}
            y={0}
            width={plateW}
            height={9}
            rx={4}
            fill={weight.color}
          />
          <text
            x={0}
            y={7.5}
            textAnchor="middle"
            fontSize={8}
            fontWeight={900}
            fill="#ffffff"
          >
            {weight.forceN}N
          </text>
        </g>
      );
    })}
  </g>
);

/* ---------- Helpers ---------- */

const formatNewton = (value: number): string =>
  Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, '');

/* ---------- Static Content & Types ---------- */

const SPOKE_ANGLES = [0, 90, 180, 270];

const HELP_CONTENT = (
  <HelpSteps prefix="pulleysimulator" stepCount={4} />
);

interface DragState {
  pointerId: number;
  startClientSvgY: number;
  startLiftMeters: number;
}

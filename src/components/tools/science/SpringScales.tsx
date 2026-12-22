import React, { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import {
  RotateCcw,
  Eye,
  EyeOff,
  AlertCircle,
  Trash2,
} from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import { HelpSteps, SettingsPanel, SettingsToggle } from '@shared';
import { useAnimationFrame, useIsMobile } from '@hooks';
import {
  ScaleSpec,
  WeightSpec,
  AttachedWeight,
  GravityPresetId,
  SpringPhysicsState,
  MAX_ATTACHED_WEIGHTS,
  MAX_EXTENSION_CM,
  SCALES,
  WEIGHTS,
  GRAVITY_PRESETS,
  calculateTotalMassKg,
  calculateForceNewtons,
  calculateTargetExtensionCm,
  isScaleOverloaded,
  stepSpringPhysics,
  generateSpringCoilPath,
  getGramTicks,
} from './SpringScales/physics';

const TRACK_TOP_Y = 66;
const TRACK_BOTTOM_Y = 236;
const TRACK_HEIGHT = TRACK_BOTTOM_Y - TRACK_TOP_Y; // 170px -> 10 cm
const SCALE_CX = 180;

const HELP_CONTENT = (
  <HelpSteps
    titleId="springscales.help.title"
    titleDefault="How to Use Spring Scales"
    steps={[
      {
        id: 'springscales.help.step1',
        defaultMessage: 'Pick a <b>Newton Scale</b> and planet gravity in Settings.',
      },
      {
        id: 'springscales.help.step2',
        defaultMessage: 'Tap weights at the bottom to hang them on the hook and watch the spring stretch!',
      },
      {
        id: 'springscales.help.step3',
        defaultMessage: 'Tap a hanging weight to take it off, or toggle <b>Show Forces</b> to see gravity and spring pull.',
      },
      {
        id: 'springscales.help.step4',
        defaultMessage: 'Be careful: hanging too much weight will snap the spring!',
      },
    ]}
  />
);

export const SpringScales: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();
  const weightIdCounter = useRef(0);

  const [selectedScale, setSelectedScale] = useState<ScaleSpec>(SCALES[1]);
  const [gravityId, setGravityId] = useState<GravityPresetId>('earth');
  const [attachedWeights, setAttachedWeights] = useState<AttachedWeight[]>([]);
  const [showForces, setShowForces] = useState(true);
  const [isBroken, setIsBroken] = useState(false);
  const [extensionCm, setExtensionCm] = useState(0);

  const gravityPreset = useMemo(
    () => GRAVITY_PRESETS.find((g) => g.id === gravityId) ?? GRAVITY_PRESETS[0],
    [gravityId]
  );

  const totalMassKg = useMemo(() => calculateTotalMassKg(attachedWeights), [attachedWeights]);
  const totalForceN = useMemo(
    () => calculateForceNewtons(totalMassKg, gravityPreset.gravity),
    [totalMassKg, gravityPreset.gravity]
  );
  const targetExtensionCm = useMemo(
    () => calculateTargetExtensionCm(totalForceN, selectedScale),
    [totalForceN, selectedScale]
  );

  const physicsRef = useRef<SpringPhysicsState>({
    extensionCm: 0,
    velocityCmPs: 0,
    settled: true,
  });
  const soundThemeRef = useRef(settings.soundTheme);

  useEffect(() => {
    soundThemeRef.current = settings.soundTheme;
  }, [settings.soundTheme]);

  const resetLab = useCallback(() => {
    setAttachedWeights([]);
    physicsRef.current = { extensionCm: 0, velocityCmPs: 0, settled: true };
    setExtensionCm(0);
    setIsBroken(false);
    audioEngine.playTick(soundThemeRef.current);
  }, []);

  const headerActions = useMemo(
    () => (
      <button
        type="button"
        onClick={() => {
          setShowForces((prev) => !prev);
          audioEngine.playTick(soundThemeRef.current);
        }}
        className={`flex items-center gap-1.5 px-3 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest border-2 transition-all active:scale-95 ${
          showForces
            ? 'bg-primary text-white border-primary'
            : 'bg-surface border-border text-text/70 hover:border-primary/40 hover:text-primary'
        }`}
      >
        {showForces ? <EyeOff size={14} strokeWidth={2.5} /> : <Eye size={14} strokeWidth={2.5} />}
        <span>
          {showForces ? (
            <FormattedMessage id="springscales.action.hideForces" defaultMessage="Hide Forces" />
          ) : (
            <FormattedMessage id="springscales.action.showForces" defaultMessage="Show Forces" />
          )}
        </span>
      </button>
    ),
    [showForces]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: resetLab,
    hasConfig: true,
    actions: headerActions,
  });

  useEffect(() => {
    setIsConfigOpen(!isMobile);
  }, [isMobile, setIsConfigOpen]);

  const handleScaleSelect = (scale: ScaleSpec) => {
    setSelectedScale(scale);
    const overloaded = isScaleOverloaded(totalForceN, scale);
    if (overloaded) {
      setIsBroken(true);
      physicsRef.current = {
        extensionCm: physicsRef.current.extensionCm,
        velocityCmPs: 12,
        settled: false,
      };
      audioEngine.playAlarm(soundThemeRef.current);
    } else {
      setIsBroken(false);
      physicsRef.current = {
        ...physicsRef.current,
        settled: false,
      };
      audioEngine.playTick(soundThemeRef.current);
    }
  };

  const handleGravitySelect = (nextGravityId: GravityPresetId) => {
    const nextPreset = GRAVITY_PRESETS.find((g) => g.id === nextGravityId) ?? GRAVITY_PRESETS[0];
    setGravityId(nextGravityId);
    const nextForce = calculateForceNewtons(totalMassKg, nextPreset.gravity);
    const overloaded = isScaleOverloaded(nextForce, selectedScale);
    if (overloaded) {
      setIsBroken(true);
      physicsRef.current = {
        extensionCm: physicsRef.current.extensionCm,
        velocityCmPs: 12,
        settled: false,
      };
      audioEngine.playAlarm(soundThemeRef.current);
    } else {
      setIsBroken(false);
      physicsRef.current = {
        ...physicsRef.current,
        settled: false,
      };
      audioEngine.playTick(soundThemeRef.current);
    }
  };

  const addWeight = (weight: WeightSpec) => {
    if (isBroken || attachedWeights.length >= MAX_ATTACHED_WEIGHTS) return;
    const id = `w-${weightIdCounter.current++}`;
    const nextWeights = [...attachedWeights, { ...weight, instanceId: id }];
    setAttachedWeights(nextWeights);

    const nextForce = calculateForceNewtons(calculateTotalMassKg(nextWeights), gravityPreset.gravity);
    physicsRef.current = { ...physicsRef.current, settled: false };

    if (isScaleOverloaded(nextForce, selectedScale)) {
      setIsBroken(true);
      physicsRef.current.velocityCmPs = 12;
      audioEngine.playAlarm(soundThemeRef.current);
    } else {
      audioEngine.playTick(soundThemeRef.current);
    }
  };

  const removeWeight = (instanceId: string) => {
    if (isBroken) return;
    setAttachedWeights((prev) => prev.filter((w) => w.instanceId !== instanceId));
    physicsRef.current = { ...physicsRef.current, settled: false };
    audioEngine.playTick(soundThemeRef.current);
  };

  const clearWeights = () => {
    if (isBroken) {
      resetLab();
      return;
    }
    setAttachedWeights([]);
    physicsRef.current = { ...physicsRef.current, settled: false };
    audioEngine.playTick(soundThemeRef.current);
  };

  const stepPhysics = useCallback(
    (deltaMs: number) => {
      const nextState = stepSpringPhysics(
        physicsRef.current,
        targetExtensionCm,
        isBroken,
        selectedScale,
        deltaMs
      );
      if (
        !physicsRef.current.settled ||
        Math.abs(nextState.extensionCm - physicsRef.current.extensionCm) > 0.002
      ) {
        physicsRef.current = nextState;
        setExtensionCm(nextState.extensionCm);
      }
    },
    [targetExtensionCm, isBroken, selectedScale]
  );

  useAnimationFrame(stepPhysics, true);

  const clampedExtensionCm = Math.max(0, Math.min(MAX_EXTENSION_CM, extensionCm));
  const pointerY = TRACK_TOP_Y + (clampedExtensionCm / MAX_EXTENSION_CM) * TRACK_HEIGHT;
  const hookOffsetY = isBroken ? 105 : (clampedExtensionCm / MAX_EXTENSION_CM) * TRACK_HEIGHT;
  const hookBarY = 290 + hookOffsetY * 0.48;
  const rodTopY = pointerY;
  const rodBottomY = hookBarY;

  const gramTicks = useMemo(
    () => getGramTicks(selectedScale, gravityPreset.gravity),
    [selectedScale, gravityPreset.gravity]
  );

  const loadPercent = Math.min(100, (totalForceN / selectedScale.maxForce) * 100);
  const totalGrams = Math.round(totalMassKg * 1000);
  const arrowLen = Math.max(24, Math.min(72, (totalForceN / selectedScale.maxForce) * 68));

  return (
    <div className="flex flex-col lg:flex-row gap-3 lg:gap-4 h-full w-full min-h-0 overflow-hidden select-none">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'springscales.settings.title',
          defaultMessage: 'Scale & Gravity',
        })}
        compact
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <span className="text-[10px] font-black text-text/60 uppercase tracking-widest block">
              <FormattedMessage id="springscales.settings.chooseScale" defaultMessage="Choose Scale" />
            </span>
            <div className="grid grid-cols-1 gap-2">
              {SCALES.map((scale) => {
                const isSelected = selectedScale.id === scale.id;
                return (
                  <button
                    key={scale.id}
                    type="button"
                    onClick={() => handleScaleSelect(scale)}
                    className={`p-3 rounded-xl border-2 text-left flex items-center justify-between transition-all ${
                      isSelected
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface text-text border-border hover:border-primary/40'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-black">
                        {scale.maxForce}N{' '}
                        <FormattedMessage id="springscales.label.scale" defaultMessage="Scale" />
                      </div>
                      <div
                        className={`text-[11px] font-bold ${
                          isSelected ? 'text-white/80' : 'text-text/60'
                        }`}
                      >
                        k = {scale.stiffnessNm} N/m
                      </div>
                    </div>
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: isSelected ? '#ffffff' : scale.accent }}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-border">
            <span className="text-[10px] font-black text-text/60 uppercase tracking-widest block">
              <FormattedMessage id="springscales.settings.gravity" defaultMessage="Gravity" />
            </span>
            <div className="grid grid-cols-3 gap-2">
              {GRAVITY_PRESETS.map((preset) => {
                const active = gravityId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleGravitySelect(preset.id)}
                    className={`py-2 px-2 rounded-xl border-2 text-center transition-all ${
                      active
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface text-text border-border hover:border-primary/40'
                    }`}
                  >
                    <div className="text-xs font-black">
                      {preset.id === 'earth' && (
                        <FormattedMessage id="springscales.gravity.earth" defaultMessage="Earth" />
                      )}
                      {preset.id === 'moon' && (
                        <FormattedMessage id="springscales.gravity.moon" defaultMessage="Moon" />
                      )}
                      {preset.id === 'mars' && (
                        <FormattedMessage id="springscales.gravity.mars" defaultMessage="Mars" />
                      )}
                    </div>
                    <div className={`text-[10px] font-bold ${active ? 'text-white/80' : 'text-text/60'}`}>
                      {preset.gravity} m/s²
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-border">
            <SettingsToggle
              label={
                <FormattedMessage id="springscales.action.showForces" defaultMessage="Show Forces" />
              }
              isOn={showForces}
              onToggle={() => {
                setShowForces((prev) => !prev);
                audioEngine.playTick(soundThemeRef.current);
              }}
            />
          </div>

          <div className="p-3 rounded-xl bg-info-bg border border-info-border text-info space-y-1">
            <div className="text-[10px] font-black uppercase tracking-widest">
              <FormattedMessage id="springscales.note.title" defaultMessage="Hooke's Law" />
            </div>
            <div className="text-xs font-bold">
              F = k × x ({selectedScale.stiffnessNm} N/m) • g = {gravityPreset.gravity} m/s²
            </div>
          </div>
        </div>
      </SettingsPanel>

      {/* Main Apparatus Stage */}
      <main className="flex-1 flex flex-col gap-3 min-w-0 min-h-0 overflow-hidden bg-surface rounded-[var(--radius-card)] border-2 border-border p-3 lg:p-4">
        {/* Top Metrics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
          <div className="px-3 py-2 rounded-xl bg-background border border-border">
            <div className="text-[10px] font-black text-text/60 uppercase tracking-wider">
              <FormattedMessage id="springscales.metric.force" defaultMessage="Force" />
            </div>
            <div className="text-lg sm:text-xl font-black text-primary tabular-nums">
              {totalForceN.toFixed(selectedScale.precision)} N
            </div>
          </div>

          <div className="px-3 py-2 rounded-xl bg-background border border-border">
            <div className="text-[10px] font-black text-text/60 uppercase tracking-wider">
              <FormattedMessage id="springscales.metric.mass" defaultMessage="Mass" />
            </div>
            <div className="text-lg sm:text-xl font-black text-text tabular-nums">{totalGrams} g</div>
          </div>

          <div className="px-3 py-2 rounded-xl bg-background border border-border">
            <div className="text-[10px] font-black text-text/60 uppercase tracking-wider">
              <FormattedMessage id="springscales.metric.stretch" defaultMessage="Stretch" />
            </div>
            <div className="text-lg sm:text-xl font-black text-success tabular-nums">
              {clampedExtensionCm.toFixed(2)} cm
            </div>
          </div>

          <div className="px-3 py-2 rounded-xl bg-background border border-border flex flex-col justify-center gap-1.5">
            <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider">
              <span className="text-text/60">
                <FormattedMessage id="springscales.metric.limit" defaultMessage="Limit" />
              </span>
              <span className="text-text tabular-nums">{selectedScale.maxForce} N</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-surface border border-border overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  loadPercent > 90 ? 'bg-caution' : 'bg-primary'
                }`}
                style={{ width: `${loadPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* SVG Spring Scale Apparatus */}
        <div className="flex-1 min-h-[220px] relative rounded-[var(--radius-inner)] border-2 border-border bg-background overflow-hidden flex items-center justify-center">
          <svg
            viewBox="0 0 460 440"
            className="w-full h-full max-h-full"
            role="img"
            aria-label={intl.formatMessage({
              id: 'springscales.svg.label',
              defaultMessage: 'Spring scale force measurement apparatus',
            })}
          >
            {/* Top Mounting Bar & Ring */}
            <rect x="85" y="12" width="190" height="10" rx="5" fill="var(--color-neutral-700)" />
            <circle
              cx={SCALE_CX}
              cy="34"
              r="11"
              fill="none"
              stroke="var(--color-neutral-500)"
              strokeWidth="4"
            />

            {/* Scale Housing */}
            <rect
              x="112"
              y="44"
              width="136"
              height="220"
              rx="22"
              fill="var(--color-surface)"
              stroke="var(--color-border)"
              strokeWidth="4"
            />

            {/* Transparent Spring Channel */}
            <rect
              x={SCALE_CX - 22}
              y="54"
              width="44"
              height="196"
              rx="10"
              fill="var(--color-background)"
              stroke="var(--color-border)"
              strokeWidth="2"
            />

            {/* Column Headers */}
            <text
              x="128"
              y="58"
              fontSize="10"
              fontWeight="800"
              fill="var(--color-neutral-500)"
              textAnchor="middle"
            >
              N
            </text>
            <text
              x="232"
              y="58"
              fontSize="10"
              fontWeight="800"
              fill="var(--color-neutral-500)"
              textAnchor="middle"
            >
              g
            </text>

            {/* Newton Ticks (Left side: 0 at TOP -> maxForce at BOTTOM) */}
            {Array.from({ length: 11 }, (_, i) => {
              const ratio = i / 10;
              const y = TRACK_TOP_Y + ratio * TRACK_HEIGHT;
              const newtonVal = selectedScale.maxForce * ratio;
              const isMajor = i % 2 === 0;
              return (
                <g key={`n-${i}`}>
                  <line
                    x1={isMajor ? 142 : 148}
                    y1={y}
                    x2={156}
                    y2={y}
                    stroke="var(--color-neutral-400)"
                    strokeWidth={isMajor ? 2 : 1.2}
                  />
                  {isMajor && (
                    <text
                      x="138"
                      y={y + 3.5}
                      fontSize="10"
                      fontWeight="800"
                      fill="var(--color-text)"
                      textAnchor="end"
                    >
                      {newtonVal.toFixed(selectedScale.id === '1n' ? 1 : 0)}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Gram Ticks (Right side: aligned with gravity & scale) */}
            {gramTicks.map((tick) => {
              const y = TRACK_TOP_Y + tick.ratio * TRACK_HEIGHT;
              return (
                <g key={`g-${tick.grams}`}>
                  <line
                    x1={204}
                    y1={y}
                    x2={tick.showLabel ? 218 : 212}
                    y2={y}
                    stroke="var(--color-neutral-400)"
                    strokeWidth={tick.showLabel ? 2 : 1.2}
                  />
                  {tick.showLabel && (
                    <text
                      x="221"
                      y={y + 3.5}
                      fontSize="9.5"
                      fontWeight="800"
                      fill="var(--color-text)"
                      textAnchor="start"
                    >
                      {tick.grams}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Internal Spring Coils */}
            {!isBroken ? (
              <path
                d={generateSpringCoilPath(SCALE_CX, 54, pointerY, 26, 12)}
                fill="none"
                stroke={selectedScale.accent}
                strokeWidth="3"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ) : (
              <>
                <path
                  d={generateSpringCoilPath(SCALE_CX, 54, 118, 22, 6)}
                  fill="none"
                  stroke="var(--color-caution-text)"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <path
                  d={generateSpringCoilPath(SCALE_CX, 196, 250, 22, 5)}
                  fill="none"
                  stroke="var(--color-caution-text)"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
              </>
            )}

            {/* Moving Pointer Bar */}
            {!isBroken && (
              <g>
                <rect
                  x={152}
                  y={pointerY - 3.5}
                  width="56"
                  height="7"
                  rx="3.5"
                  fill={selectedScale.accent}
                />
                <circle cx={SCALE_CX} cy={pointerY} r="3" fill="#ffffff" />
              </g>
            )}

            {/* Extending Rod & Hook */}
            {!isBroken && (
              <g>
                <line
                  x1={SCALE_CX}
                  y1={rodTopY + 3}
                  x2={SCALE_CX}
                  y2={rodBottomY}
                  stroke="var(--color-neutral-500)"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                {/* Hook & Load Tray */}
                <path
                  d={`M ${SCALE_CX} ${rodBottomY} C ${SCALE_CX + 12} ${rodBottomY + 6} ${
                    SCALE_CX + 12
                  } ${rodBottomY + 20} ${SCALE_CX} ${rodBottomY + 22}`}
                  fill="none"
                  stroke="var(--color-neutral-600)"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <line
                  x1={95}
                  y1={rodBottomY + 24}
                  x2={265}
                  y2={rodBottomY + 24}
                  stroke="var(--color-neutral-700)"
                  strokeWidth="5"
                  strokeLinecap="round"
                />

                {/* Hanging Weights */}
                {attachedWeights.map((w, idx) => {
                  const total = attachedWeights.length;
                  const spacing = 44;
                  const startX = SCALE_CX - ((total - 1) * spacing) / 2;
                  const wx = startX + idx * spacing;
                  const wy = rodBottomY + 28;
                  return (
                    <g
                      key={w.instanceId}
                      onClick={() => removeWeight(w.instanceId)}
                      className="cursor-pointer"
                      role="button"
                      tabIndex={0}
                      aria-label={`Remove ${w.label} weight`}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          removeWeight(w.instanceId);
                        }
                      }}
                    >
                      <line
                        x1={wx}
                        y1={rodBottomY + 24}
                        x2={wx}
                        y2={wy + 6}
                        stroke="var(--color-neutral-500)"
                        strokeWidth="2.5"
                      />
                      <rect
                        x={wx - w.width / 2}
                        y={wy + 6}
                        width={w.width}
                        height={w.height}
                        rx="6"
                        fill={w.color}
                        stroke="#ffffff"
                        strokeWidth="2"
                      />
                      <text
                        x={wx}
                        y={wy + 6 + w.height / 2 + 4}
                        fontSize="10"
                        fontWeight="900"
                        fill="#ffffff"
                        textAnchor="middle"
                      >
                        {w.label}
                      </text>
                    </g>
                  );
                })}
              </g>
            )}

            {/* Force Vectors */}
            {showForces && totalMassKg > 0 && !isBroken && (
              <g>
                {/* Spring Pull (Up) */}
                <line
                  x1="345"
                  y1={190}
                  x2="345"
                  y2={190 - arrowLen}
                  stroke="var(--color-primary)"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <polygon
                  points={`345,${190 - arrowLen - 10} 337,${190 - arrowLen + 2} 353,${
                    190 - arrowLen + 2
                  }`}
                  fill="var(--color-primary)"
                />
                <text
                  x="362"
                  y={190 - arrowLen / 2 - 4}
                  fontSize="11"
                  fontWeight="900"
                  fill="var(--color-primary)"
                >
                  {intl.formatMessage({
                    id: 'springscales.vector.springPull',
                    defaultMessage: 'Spring Pull',
                  })}
                </text>
                <text
                  x="362"
                  y={190 - arrowLen / 2 + 11}
                  fontSize="13"
                  fontWeight="900"
                  fill="var(--color-primary)"
                >
                  {totalForceN.toFixed(selectedScale.precision)} N
                </text>

                {/* Gravity (Down) */}
                <line
                  x1="345"
                  y1={225}
                  x2="345"
                  y2={225 + arrowLen}
                  stroke="var(--color-caution-text)"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <polygon
                  points={`345,${225 + arrowLen + 10} 337,${225 + arrowLen - 2} 353,${
                    225 + arrowLen - 2
                  }`}
                  fill="var(--color-caution-text)"
                />
                <text
                  x="362"
                  y={225 + arrowLen / 2 - 2}
                  fontSize="11"
                  fontWeight="900"
                  fill="var(--color-caution-text)"
                >
                  {intl.formatMessage({
                    id: 'springscales.vector.gravity',
                    defaultMessage: 'Gravity',
                  })}
                </text>
                <text
                  x="362"
                  y={225 + arrowLen / 2 + 13}
                  fontSize="13"
                  fontWeight="900"
                  fill="var(--color-caution-text)"
                >
                  {totalForceN.toFixed(selectedScale.precision)} N
                </text>
              </g>
            )}
          </svg>

          {/* Snapped Overlay */}
          {isBroken && (
            <div className="absolute inset-0 bg-caution-bg/90 flex items-center justify-center p-4 z-30">
              <div className="bg-surface border-2 border-caution-border rounded-3xl p-6 max-w-sm w-full text-center space-y-4">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-caution-bg text-caution flex items-center justify-center">
                  <AlertCircle size={36} />
                </div>
                <div className="space-y-1">
                  <h2 className="text-2xl font-black text-text">
                    <FormattedMessage id="springscales.snapped.title" defaultMessage="Spring Snapped!" />
                  </h2>
                  <p className="text-xs font-bold text-caution">
                    <FormattedMessage
                      id="springscales.snapped.subtitle"
                      defaultMessage="Too heavy for this scale! Reset to try again."
                    />
                  </p>
                </div>
                <button
                  type="button"
                  onClick={resetLab}
                  className="w-full py-3 bg-caution text-white rounded-2xl font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 active:scale-95 transition-transform"
                >
                  <RotateCcw size={16} strokeWidth={2.5} />
                  <FormattedMessage id="springscales.snapped.reset" defaultMessage="Reset Scale" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Weight Tray */}
        <div className="shrink-0 space-y-2">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-[11px] font-black text-text/70 uppercase tracking-wider">
              <FormattedMessage id="springscales.tray.title" defaultMessage="Tap a Weight to Hang" />
              {attachedWeights.length > 0 && (
                <span className="ml-2 text-primary font-bold normal-case">
                  (<FormattedMessage
                    id="springscales.tray.tapToRemove"
                    defaultMessage="Tap a hanging weight to remove it"
                  />)
                </span>
              )}
            </span>

            {attachedWeights.length > 0 && (
              <button
                type="button"
                onClick={clearWeights}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-caution-bg text-caution text-[11px] font-black hover:opacity-80"
              >
                <Trash2 size={12} />
                <FormattedMessage id="springscales.tray.clear" defaultMessage="Clear" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {WEIGHTS.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => addWeight(w)}
                disabled={isBroken || attachedWeights.length >= MAX_ATTACHED_WEIGHTS}
                className="py-2.5 px-2 bg-background border-2 border-border rounded-xl flex items-center justify-center gap-2 font-black text-xs text-text hover:border-primary/40 active:scale-95 transition-all disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <span
                  className="w-4 h-4 rounded-md shrink-0"
                  style={{ backgroundColor: w.color }}
                />
                <span>{w.label}</span>
              </button>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
};

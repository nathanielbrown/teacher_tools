import React, { useCallback, useMemo, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  Target,
  Trash2,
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
import {
  GRAVITY_PRESETS,
  TRAIL_COLORS,
  buildTrajectoryPoints,
  formatNum,
  isTargetHit,
  solveProjectile,
} from './KinematicsLab/physics';
import { ProjectileCanvas } from './KinematicsLab/ProjectileCanvas';
import { SuvatGraphs } from './KinematicsLab/SuvatGraphs';
import type {
  GhostTrail,
  KinematicsMode,
  KinematicsSettings,
  ProjectileParams,
  SuvatParams,
} from './KinematicsLab/types';

const DEFAULT_SETTINGS: KinematicsSettings = {
  mode: 'projectile',
  showVectors: true,
  showPredictedPath: true,
  slowMo: false,
  targetMode: false,
  traceMode: true,
};

const DEFAULT_PROJECTILE: ProjectileParams = {
  speed: 22,
  angleDeg: 45,
  height: 0,
  gravityId: 'earth',
};

const DEFAULT_SUVAT: SuvatParams = {
  u: 4,
  a: 2,
  duration: 6,
};

const HELP_CONTENT = (
  <HelpSteps
    titleId="kinematics.help.title"
    titleDefault="How to Use Kinematics Lab"
    steps={[
      {
        id: 'kinematics.help.step1',
        defaultMessage:
          'In Projectile mode, adjust launch speed, angle, height, and planet gravity, then press Launch.',
      },
      {
        id: 'kinematics.help.step2',
        defaultMessage:
          'Compare ghost trails across angles (for example 30°, 45°, and 60°) to see how range and height change.',
      },
      {
        id: 'kinematics.help.step3',
        defaultMessage:
          'Enable Target Challenge in Settings or the toolbar to practice hitting a target bucket.',
      },
      {
        id: 'kinematics.help.step4',
        defaultMessage:
          'Switch to 1D SUVAT to explore synchronized s-t, v-t (shaded displacement), and a-t graphs.',
      },
    ]}
  />
);

export const KinematicsLab: React.FC = () => {
  const intl = useIntl();
  const isMobile = useIsMobile();
  const { settings: appSettings } = useSettings();
  const soundTheme = appSettings.soundTheme;

  const [settings, setSettings] = useLocalStorage<KinematicsSettings>(
    'kinematics-settings',
    DEFAULT_SETTINGS
  );
  const [proj, setProj] = useState<ProjectileParams>(DEFAULT_PROJECTILE);
  const [suvat, setSuvat] = useState<SuvatParams>(DEFAULT_SUVAT);
  const [simTime, setSimTime] = useState(0);
  const simTimeRef = useRef(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [ghostTrails, setGhostTrails] = useState<GhostTrail[]>([]);
  const [targetX, setTargetX] = useState(40);
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const trailSeqRef = useRef(0);

  const summary = useMemo(() => solveProjectile(proj), [proj]);
  const maxDuration =
    settings.mode === 'projectile' ? summary.flightTime : suvat.duration;

  const hitTarget = useMemo(
    () =>
      settings.mode === 'projectile' &&
      settings.targetMode &&
      simTime >= summary.flightTime - 0.01 &&
      isTargetHit(summary.range, targetX),
    [settings.mode, settings.targetMode, simTime, summary.flightTime, summary.range, targetX]
  );

  useAnimationFrame((dtMs) => {
    const scale = settings.slowMo ? 0.35 : 1;
    const dtSec = Math.max(0, Math.min(dtMs / 1000, 0.05));
    const next = simTimeRef.current + dtSec * scale;
    if (next >= maxDuration) {
      simTimeRef.current = maxDuration;
      setSimTime(maxDuration);
      setIsPlaying(false);
      if (
        settings.mode === 'projectile' &&
        settings.targetMode &&
        isTargetHit(summary.range, targetX)
      ) {
        audioEngine.playSuccess(soundTheme);
      }
      return;
    }
    simTimeRef.current = next;
    setSimTime(next);
  }, isPlaying);

  const handleLaunch = useCallback(() => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (settings.mode === 'projectile') {
      const pts = buildTrajectoryPoints(proj, 60);
      const id = ++trailSeqRef.current;
      const color = TRAIL_COLORS[(id - 1) % TRAIL_COLORS.length];
      setGhostTrails((prev) => [
        ...prev.slice(-3),
        {
          id,
          label: `${proj.angleDeg}° · ${proj.speed}m/s`,
          color,
          points: pts,
          range: summary.range,
          maxHeight: summary.maxHeight,
        },
      ]);
      audioEngine.playTone(460, 0.08, 'triangle', 0.09);
    } else {
      audioEngine.playTick(soundTheme);
    }
    simTimeRef.current = 0;
    setSimTime(0);
    setIsPlaying(true);
  }, [isPlaying, proj, settings.mode, soundTheme, summary.maxHeight, summary.range]);

  const handleReplayReset = useCallback(() => {
    setIsPlaying(false);
    simTimeRef.current = 0;
    setSimTime(0);
  }, []);

  const handleNewTarget = useCallback(() => {
    const next = 18 + Math.floor(Math.random() * 52);
    setTargetX(next);
    simTimeRef.current = 0;
    setSimTime(0);
    setIsPlaying(false);
    audioEngine.playTick(soundTheme);
  }, [soundTheme]);

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    simTimeRef.current = 0;
    setSimTime(0);
    setProj(DEFAULT_PROJECTILE);
    setSuvat(DEFAULT_SUVAT);
    setGhostTrails([]);
    audioEngine.playTone(300, 0.06, 'sine', 0.06);
  }, []);

  const handleSelectMode = useCallback(
    (mode: KinematicsMode) => {
      setSettings((prev) => ({ ...prev, mode }));
      setIsPlaying(false);
      simTimeRef.current = 0;
      setSimTime(0);
    },
    [setSettings]
  );

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-1 bg-surface-muted p-1 rounded-xl border border-border">
        {(['projectile', 'suvat'] as KinematicsMode[]).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => handleSelectMode(mode)}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
              settings.mode === mode
                ? 'bg-primary text-white'
                : 'text-text-muted hover:text-text'
            }`}
          >
            <FormattedMessage
              id={`kinematics.mode.${mode}`}
              defaultMessage={mode === 'projectile' ? 'Projectile' : '1D SUVAT'}
            />
          </button>
        ))}
      </div>
    ),
    [handleSelectMode, settings.mode]
  );

  useToolHeader({
    help: HELP_CONTENT,
    info: intl.formatMessage({
      id: 'tool.kinematics.info',
      defaultMessage:
        'Explore 2D projectile trajectories across planetary gravities and synchronized 1D SUVAT motion graphs (position, velocity, and acceleration).',
    }),
    onReset: handleReset,
    hasConfig: true,
    onConfigToggle: () => setIsConfigOpen((prev) => !prev),
    actions: headerActions,
  });

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <ToolPanel
        alignTop
        fluid
        baseWidth={isMobile ? 540 : 1200}
        padding={16}
        className="bg-surface text-text border-border"
      >
        <div className="flex-1 flex flex-col w-full h-full min-h-0 overflow-y-auto p-3 sm:p-5">
        <div className="w-full max-w-6xl mx-auto flex flex-col gap-4">
          {/* Playback Toolbar */}
          <div className="bg-surface border border-border rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleLaunch}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-extrabold hover:opacity-90"
              >
                {isPlaying ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                <FormattedMessage
                  id={
                    isPlaying
                      ? 'kinematics.pause'
                      : settings.mode === 'projectile'
                        ? 'kinematics.launch'
                        : 'kinematics.play'
                  }
                  defaultMessage={
                    isPlaying
                      ? 'Pause'
                      : settings.mode === 'projectile'
                        ? 'Launch'
                        : 'Play'
                  }
                />
              </button>

              <button
                type="button"
                onClick={handleReplayReset}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-surface-muted border border-border text-xs font-bold text-text hover:bg-background"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <FormattedMessage id="kinematics.zero" defaultMessage="t = 0" />
              </button>

              {settings.mode === 'projectile' && (
                <button
                  type="button"
                  onClick={() =>
                    setSettings((prev) => ({
                      ...prev,
                      traceMode: !prev.traceMode,
                    }))
                  }
                  className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                    settings.traceMode
                      ? 'bg-sky-500/15 border-sky-500/50 text-sky-700 dark:text-sky-300'
                      : 'bg-surface-muted border-border text-text-muted'
                  }`}
                >
                  <FormattedMessage
                    id="kinematics.traceMode"
                    defaultMessage="Trace"
                  />
                </button>
              )}

              {settings.mode === 'projectile' && ghostTrails.length > 0 && (
                <button
                  type="button"
                  onClick={() => setGhostTrails([])}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-surface-muted border border-border text-xs font-bold text-text hover:bg-background"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <FormattedMessage
                    id="kinematics.clearTrails"
                    defaultMessage="Clear Trails"
                  />
                </button>
              )}

              {settings.mode === 'projectile' && settings.targetMode && (
                <button
                  type="button"
                  onClick={handleNewTarget}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-orange-500/15 border border-orange-500/40 text-xs font-bold text-orange-700 dark:text-orange-300"
                >
                  <Target className="w-3.5 h-3.5" />
                  <FormattedMessage
                    id="kinematics.newTarget"
                    defaultMessage="New Target"
                  />
                </button>
              )}

              {hitTarget && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/50 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <FormattedMessage
                    id="kinematics.targetHit"
                    defaultMessage="Target Hit!"
                  />
                </span>
              )}
            </div>

            {settings.mode === 'projectile' && (
              <div className="flex flex-wrap items-center gap-1">
                {GRAVITY_PRESETS.map((gp) => (
                  <button
                    key={gp.id}
                    type="button"
                    onClick={() => {
                      setProj((prev) => ({ ...prev, gravityId: gp.id }));
                      setIsPlaying(false);
                      setSimTime(0);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors ${
                      proj.gravityId === gp.id
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface-muted border-border text-text'
                    }`}
                  >
                    <FormattedMessage
                      id={`kinematics.gravity.${gp.id}`}
                      defaultMessage={gp.labelDefault}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {settings.mode === 'projectile' ? (
            <>
              <ProjectileCanvas
                params={proj}
                simTime={simTime}
                ghostTrails={ghostTrails}
                showVectors={settings.showVectors}
                showPredictedPath={settings.showPredictedPath}
                targetMode={settings.targetMode}
                traceMode={settings.traceMode ?? true}
                targetX={targetX}
                isTargetHit={hitTarget}
              />

              <div className="bg-surface border border-border rounded-2xl p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                <RangeSlider
                  label={intl.formatMessage({
                    id: 'kinematics.speed',
                    defaultMessage: 'Launch Speed (v₀)',
                  })}
                  value={proj.speed}
                  min={5}
                  max={40}
                  step={1}
                  displayValue={`${proj.speed} m/s`}
                  onChange={(speed) => {
                    setProj((prev) => ({ ...prev, speed }));
                    setIsPlaying(false);
                    simTimeRef.current = 0;
                    setSimTime(0);
                  }}
                />
                <RangeSlider
                  label={intl.formatMessage({
                    id: 'kinematics.angle',
                    defaultMessage: 'Launch Angle (θ)',
                  })}
                  value={proj.angleDeg}
                  min={0}
                  max={85}
                  step={1}
                  displayValue={`${proj.angleDeg}°`}
                  onChange={(angleDeg) => {
                    setProj((prev) => ({ ...prev, angleDeg }));
                    setIsPlaying(false);
                    simTimeRef.current = 0;
                    setSimTime(0);
                  }}
                />
                <RangeSlider
                  label={intl.formatMessage({
                    id: 'kinematics.height',
                    defaultMessage: 'Initial Height (h₀)',
                  })}
                  value={proj.height}
                  min={0}
                  max={20}
                  step={1}
                  displayValue={`${proj.height} m`}
                  onChange={(height) => {
                    setProj((prev) => ({ ...prev, height }));
                    setIsPlaying(false);
                    simTimeRef.current = 0;
                    setSimTime(0);
                  }}
                />
              </div>

              {ghostTrails.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {ghostTrails.map((t) => (
                    <span
                      key={t.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface border border-border text-[11px] font-bold text-text"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: t.color }}
                      />
                      {`${t.label} → R=${formatNum(t.range, 1)}m, H=${formatNum(t.maxHeight, 1)}m`}
                    </span>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <SuvatGraphs params={suvat} simTime={simTime} />

              <div className="bg-surface border border-border rounded-2xl p-4 grid grid-cols-1 md:grid-cols-4 gap-4">
                <RangeSlider
                  label={intl.formatMessage({
                    id: 'kinematics.suvat.u',
                    defaultMessage: 'Initial Velocity (u)',
                  })}
                  value={suvat.u}
                  min={-15}
                  max={20}
                  step={1}
                  displayValue={`${suvat.u} m/s`}
                  onChange={(u) => {
                    setSuvat((prev) => ({ ...prev, u }));
                    setIsPlaying(false);
                    setSimTime(0);
                  }}
                />
                <RangeSlider
                  label={intl.formatMessage({
                    id: 'kinematics.suvat.a',
                    defaultMessage: 'Acceleration (a)',
                  })}
                  value={suvat.a}
                  min={-10}
                  max={10}
                  step={0.5}
                  displayValue={`${suvat.a} m/s²`}
                  onChange={(a) => {
                    setSuvat((prev) => ({ ...prev, a }));
                    setIsPlaying(false);
                    setSimTime(0);
                  }}
                />
                <RangeSlider
                  label={intl.formatMessage({
                    id: 'kinematics.suvat.duration',
                    defaultMessage: 'Duration (T)',
                  })}
                  value={suvat.duration}
                  min={2}
                  max={12}
                  step={1}
                  displayValue={`${suvat.duration} s`}
                  onChange={(duration) => {
                    setSuvat((prev) => ({ ...prev, duration }));
                    setIsPlaying(false);
                    setSimTime(0);
                  }}
                />
                <RangeSlider
                  label={intl.formatMessage({
                    id: 'kinematics.suvat.scrub',
                    defaultMessage: 'Time Cursor (t)',
                  })}
                  value={Number(simTime.toFixed(2))}
                  min={0}
                  max={suvat.duration}
                  step={0.05}
                  displayValue={`${formatNum(simTime, 2)} s`}
                  onChange={(t) => {
                    setIsPlaying(false);
                    simTimeRef.current = t;
                    setSimTime(t);
                  }}
                />
              </div>
            </>
          )}
        </div>
        </div>
      </ToolPanel>

      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
      >
        <div className="flex flex-col gap-4">
          <SettingsToggle
            label={intl.formatMessage({
              id: 'kinematics.settings.showVectors',
              defaultMessage: 'Show Velocity Vectors (vₓ, vᵧ)',
            })}
            isOn={settings.showVectors}
            onToggle={() =>
              setSettings((prev) => ({
                ...prev,
                showVectors: !prev.showVectors,
              }))
            }
          />
          <SettingsToggle
            label={intl.formatMessage({
              id: 'kinematics.settings.showPredictedPath',
              defaultMessage: 'Show Predicted Trajectory',
            })}
            isOn={settings.showPredictedPath}
            onToggle={() =>
              setSettings((prev) => ({
                ...prev,
                showPredictedPath: !prev.showPredictedPath,
              }))
            }
          />
          <SettingsToggle
            label={intl.formatMessage({
              id: 'kinematics.settings.slowMo',
              defaultMessage: 'Slow Motion (0.35×)',
            })}
            isOn={settings.slowMo}
            onToggle={() =>
              setSettings((prev) => ({ ...prev, slowMo: !prev.slowMo }))
            }
          />
          <SettingsToggle
            label={intl.formatMessage({
              id: 'kinematics.settings.targetMode',
              defaultMessage: 'Target Bucket Challenge',
            })}
            isOn={settings.targetMode}
            onToggle={() =>
              setSettings((prev) => ({
                ...prev,
                targetMode: !prev.targetMode,
              }))
            }
          />
          <SettingsToggle
            label={intl.formatMessage({
              id: 'kinematics.settings.traceMode',
              defaultMessage: 'Strobe Ball Trace',
            })}
            isOn={settings.traceMode ?? true}
            onToggle={() =>
              setSettings((prev) => ({
                ...prev,
                traceMode: !(prev.traceMode ?? true),
              }))
            }
          />
        </div>
      </SettingsPanel>
    </div>
  );
};

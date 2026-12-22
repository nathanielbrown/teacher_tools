import React, { useCallback, useMemo, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Droplets,
  FlaskConical,
  Trash2,
  XCircle,
} from 'lucide-react';
import { HelpSteps, RangeSlider, SettingsPanel, SettingsToggle, ToolPanel } from '@shared';
import { useAnimationFrame, useIsMobile, useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import { TankView } from './SinkOrFloat/TankView';
import {
  DEFAULT_SINK_OR_FLOAT_SETTINGS,
  FLUIDS,
  FLUID_LIST,
  TEST_OBJECTS,
  calculateDensity,
  createTankBody,
  stepTankSimulation,
  willFloat,
} from './SinkOrFloat/physics';
import type {
  FluidId,
  PredictionChoice,
  SinkOrFloatMode,
  SinkOrFloatSettings,
  SplashRing,
  TankBody,
  TestObjectSpec,
} from './SinkOrFloat/types';

const HELP_CONTENT = (
  <HelpSteps
    titleId="sinkorfloat.help.title"
    titleDefault="How to Use Sink or Float"
    steps={[
      {
        id: 'sinkorfloat.help.step1',
        defaultMessage:
          'Pick an object from the shelf, then predict if it will <b>Float</b> or <b>Sink</b>.',
      },
      {
        id: 'sinkorfloat.help.step2',
        defaultMessage:
          'Switch liquids (<b>Fresh Water</b>, <b>Salt Water</b>, <b>Oil</b>, <b>Honey</b>) to watch objects move.',
      },
      {
        id: 'sinkorfloat.help.step3',
        defaultMessage:
          'Tap an object inside the tank to take it out, or use <b>Empty Tank</b>.',
      },
      {
        id: 'sinkorfloat.help.step4',
        defaultMessage:
          'Open <b>Settings</b> to show density numbers, force arrows, or turn predictions off.',
      },
    ]}
  />
);

interface LastResultFeedback {
  objectId: string;
  customLabel?: boolean;
  outcome: PredictionChoice;
  predicted?: PredictionChoice;
  correct?: boolean;
  objectDensity: number;
  fluidId: FluidId;
}

export const SinkOrFloat: React.FC = () => {
  const intl = useIntl();
  const isMobile = useIsMobile();
  const { settings } = useSettings();

  const [prefs, setPrefs] = useLocalStorage<SinkOrFloatSettings>(
    'sink_or_float_settings',
    DEFAULT_SINK_OR_FLOAT_SETTINGS
  );
  const [bodies, setBodies] = useState<TankBody[]>([]);
  const [splashes, setSplashes] = useState<SplashRing[]>([]);
  const [stagedObject, setStagedObject] = useState<TestObjectSpec | null>(null);
  const [score, setScore] = useState({ correct: 0, total: 0 });
  const [testedByFluid, setTestedByFluid] = useState<
    Record<FluidId, Record<string, PredictionChoice>>
  >({
    water: {},
    saltwater: {},
    oil: {},
    honey: {},
  });
  const [lastFeedback, setLastFeedback] = useState<LastResultFeedback | null>(null);

  // Mystery Density Lab state
  const [customMass, setCustomMass] = useState(120);
  const [customVolume, setCustomVolume] = useState(100);

  const activeFluid = FLUIDS[prefs.fluidId];
  const customDensity = calculateDensity(customMass, customVolume);

  const isSimActive = bodies.length > 0 || splashes.length > 0;

  useAnimationFrame(
    (deltaMs) => {
      const dt = deltaMs / 1000;
      setBodies((prevBodies) => {
        if (prevBodies.length === 0) return prevBodies;
        const result = stepTankSimulation(prevBodies, [], activeFluid, dt);
        if (result.newSplash) {
          audioEngine.playTick(settings.soundTheme);
        }
        return result.bodies;
      });
      setSplashes((prevSplashes) => {
        if (prevSplashes.length === 0) return prevSplashes;
        return prevSplashes
          .map((s) => ({ ...s, age: s.age + dt }))
          .filter((s) => s.age < 0.7);
      });
    },
    isSimActive
  );

  const dropObject = useCallback(
    (spec: TestObjectSpec, predicted?: PredictionChoice) => {
      setBodies((prev) => {
        const filtered =
          spec.material === 'custom'
            ? prev.slice(-7)
            : prev.filter((b) => b.spec.id !== spec.id);
        const body = createTankBody(spec, filtered, activeFluid, predicted);
        const outcome = body.outcome;

        if (predicted) {
          const isCorrect = predicted === outcome;
          setScore((s) => ({
            correct: s.correct + (isCorrect ? 1 : 0),
            total: s.total + 1,
          }));
          if (isCorrect) audioEngine.playSuccess(settings.soundTheme);
          else audioEngine.playError(settings.soundTheme);

          setLastFeedback({
            objectId: spec.id,
            customLabel: spec.material === 'custom',
            outcome,
            predicted,
            correct: isCorrect,
            objectDensity: spec.density,
            fluidId: activeFluid.id,
          });
        } else {
          audioEngine.playTick(settings.soundTheme);
          setLastFeedback({
            objectId: spec.id,
            customLabel: spec.material === 'custom',
            outcome,
            objectDensity: spec.density,
            fluidId: activeFluid.id,
          });
        }

        if (spec.material !== 'custom') {
          setTestedByFluid((prevTested) => ({
            ...prevTested,
            [activeFluid.id]: {
              ...prevTested[activeFluid.id],
              [spec.id]: outcome,
            },
          }));
        }

        return [...filtered, body];
      });
      setStagedObject(null);
    },
    [activeFluid, settings.soundTheme]
  );

  const handleSelectShelfObject = useCallback(
    (spec: TestObjectSpec) => {
      if (prefs.requirePrediction) {
        setStagedObject(spec);
        setLastFeedback(null);
        audioEngine.playTick(settings.soundTheme);
      } else {
        dropObject(spec);
      }
    },
    [prefs.requirePrediction, dropObject, settings.soundTheme]
  );

  const handleDropCustom = useCallback(() => {
    const customSpec: TestObjectSpec = {
      id: `custom-${Date.now()}`,
      emoji: '📦',
      material: 'custom',
      massG: customMass,
      volumeCm3: customVolume,
      density: customDensity,
      color: customDensity <= activeFluid.density ? '#34d399' : '#fb7185',
      visualRadius: Math.max(18, Math.min(40, 15 + Math.cbrt(customVolume) * 3)),
    };
    if (prefs.requirePrediction) {
      setStagedObject(customSpec);
      setLastFeedback(null);
      audioEngine.playTick(settings.soundTheme);
    } else {
      dropObject(customSpec);
    }
  }, [
    customMass,
    customVolume,
    customDensity,
    activeFluid.density,
    prefs.requirePrediction,
    dropObject,
    settings.soundTheme,
  ]);

  const handleSwitchFluid = useCallback(
    (fluidId: FluidId) => {
      setPrefs((prev) => ({ ...prev, fluidId }));
      const nextFluid = FLUIDS[fluidId];
      // Immediately update outcome flags on existing bodies so buoyancy reacts live
      setBodies((prev) =>
        prev.map((body) => ({
          ...body,
          outcome: willFloat(body.spec.density, nextFluid.density) ? 'float' : 'sink',
          predictionCorrect: undefined,
        }))
      );
      setLastFeedback(null);
      audioEngine.playTick(settings.soundTheme);
    },
    [setPrefs, settings.soundTheme]
  );

  const handleRemoveBody = useCallback(
    (instanceId: string) => {
      setBodies((prev) => prev.filter((b) => b.instanceId !== instanceId));
      audioEngine.playTick(settings.soundTheme);
    },
    [settings.soundTheme]
  );

  const handleEmptyTank = useCallback(() => {
    setBodies([]);
    setSplashes([]);
    setStagedObject(null);
    setLastFeedback(null);
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const handleReset = useCallback(() => {
    setBodies([]);
    setSplashes([]);
    setStagedObject(null);
    setLastFeedback(null);
    setScore({ correct: 0, total: 0 });
    setTestedByFluid({ water: {}, saltwater: {}, oil: {}, honey: {} });
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const handleSwitchMode = useCallback(
    (nextMode: SinkOrFloatMode) => {
      setPrefs((prev) => ({ ...prev, mode: nextMode }));
      setStagedObject(null);
      setLastFeedback(null);
      audioEngine.playTick(settings.soundTheme);
    },
    [setPrefs, settings.soundTheme]
  );

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-2">
        <div className="flex items-center bg-surface-muted border border-border rounded-xl p-0.5">
          <button
            type="button"
            onClick={() => handleSwitchMode('predict')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
              prefs.mode === 'predict'
                ? 'bg-primary text-white'
                : 'text-text-muted hover:text-text'
            }`}
          >
            <FormattedMessage id="sinkorfloat.mode.predict" defaultMessage="Predict & Test" />
          </button>
          <button
            type="button"
            onClick={() => handleSwitchMode('custom')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
              prefs.mode === 'custom'
                ? 'bg-primary text-white'
                : 'text-text-muted hover:text-text'
            }`}
          >
            <FormattedMessage id="sinkorfloat.mode.custom" defaultMessage="Density Lab" />
          </button>
        </div>
        {score.total > 0 && (
          <span
            data-testid="prediction-score"
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-black tabular-nums"
          >
            {score.correct} / {score.total}
          </span>
        )}
      </div>
    ),
    [prefs.mode, score.correct, score.total, handleSwitchMode]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  const activeResults = testedByFluid[prefs.fluidId];
  const floatedList = TEST_OBJECTS.filter((o) => activeResults[o.id] === 'float');
  const sankList = TEST_OBJECTS.filter((o) => activeResults[o.id] === 'sink');

  const getObjectName = (spec: TestObjectSpec) =>
    spec.material === 'custom'
      ? intl.formatMessage({
          id: 'sinkorfloat.label.customBlock',
          defaultMessage: 'Mystery Block',
        })
      : intl.formatMessage({
          id: `sinkorfloat.object.${spec.id}`,
          defaultMessage: spec.id,
        });

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'sinkorfloat.config.title',
          defaultMessage: 'Tank Settings',
        })}
      >
        <div className="space-y-3">
          <SettingsToggle
            label={intl.formatMessage({
              id: 'sinkorfloat.setting.predict',
              defaultMessage: 'Predict Before Drop',
            })}
            isOn={prefs.requirePrediction}
            onToggle={() =>
              setPrefs((prev) => ({
                ...prev,
                requirePrediction: !prev.requirePrediction,
              }))
            }
          />
          <SettingsToggle
            label={intl.formatMessage({
              id: 'sinkorfloat.setting.density',
              defaultMessage: 'Show Density (g/cm³)',
            })}
            isOn={prefs.showDensity}
            onToggle={() =>
              setPrefs((prev) => ({ ...prev, showDensity: !prev.showDensity }))
            }
          />
          <SettingsToggle
            label={intl.formatMessage({
              id: 'sinkorfloat.setting.forces',
              defaultMessage: 'Show Force Arrows',
            })}
            isOn={prefs.showForceArrows}
            onToggle={() =>
              setPrefs((prev) => ({
                ...prev,
                showForceArrows: !prev.showForceArrows,
              }))
            }
          />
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
        {/* Liquid selector bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5">
            {FLUID_LIST.map((fid) => {
              const fluid = FLUIDS[fid];
              const isActive = prefs.fluidId === fid;
              return (
                <button
                  key={fid}
                  type="button"
                  onClick={() => handleSwitchFluid(fid)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
                    isActive
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface-muted text-text border-border hover:bg-background'
                  }`}
                >
                  <Droplets
                    className="w-3.5 h-3.5"
                    style={{ color: isActive ? '#ffffff' : fluid.surfaceColor }}
                  />
                  <FormattedMessage
                    id={`sinkorfloat.liquid.${fid}`}
                    defaultMessage={fid}
                  />
                  {prefs.showDensity && (
                    <span className="opacity-80 tabular-nums">
                      ({fluid.density.toFixed(2)})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={bodies.length === 0 && !stagedObject}
            onClick={handleEmptyTank}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-surface-muted text-text text-xs font-bold hover:bg-background disabled:opacity-40 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <FormattedMessage id="sinkorfloat.action.empty" defaultMessage="Empty Tank" />
          </button>
        </div>

        {/* Main 2-column content */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0">
          {/* Tank + Prediction / Feedback */}
          <div className="lg:col-span-7 flex flex-col gap-3 min-h-0">
            <div className="flex-1 min-h-[260px] rounded-2xl border border-border bg-surface-muted/40 p-2 flex items-center justify-center">
              <TankView
                bodies={bodies}
                splashes={splashes}
                fluid={activeFluid}
                stagedObject={stagedObject}
                showDensity={prefs.showDensity}
                showForceArrows={prefs.showForceArrows}
                onRemoveBody={handleRemoveBody}
              />
            </div>

            {prefs.showForceArrows && (
              <div className="flex items-center justify-center gap-4 text-xs font-bold">
                <span className="inline-flex items-center gap-1 text-emerald-600">
                  <ArrowUp className="w-3.5 h-3.5" />
                  <FormattedMessage id="sinkorfloat.label.buoyancy" defaultMessage="Buoyancy" />
                </span>
                <span className="inline-flex items-center gap-1 text-rose-600">
                  <ArrowDown className="w-3.5 h-3.5" />
                  <FormattedMessage id="sinkorfloat.label.gravity" defaultMessage="Gravity" />
                </span>
              </div>
            )}

            {/* Prediction Prompt Bar */}
            {stagedObject && (
              <div
                data-testid="prediction-prompt"
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-surface-muted border-2 border-primary"
              >
                <div className="flex items-center gap-2 text-sm font-black">
                  <span className="text-xl">{stagedObject.emoji}</span>
                  <FormattedMessage
                    id="sinkorfloat.prompt.predict"
                    defaultMessage="Will {object} float or sink?"
                    values={{ object: getObjectName(stagedObject) }}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => dropObject(stagedObject, 'float')}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-black hover:bg-emerald-700 transition-colors"
                  >
                    <ArrowUp className="w-4 h-4" />
                    <FormattedMessage id="sinkorfloat.action.float" defaultMessage="Float" />
                  </button>
                  <button
                    type="button"
                    onClick={() => dropObject(stagedObject, 'sink')}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-black hover:bg-rose-700 transition-colors"
                  >
                    <ArrowDown className="w-4 h-4" />
                    <FormattedMessage id="sinkorfloat.action.sink" defaultMessage="Sink" />
                  </button>
                </div>
              </div>
            )}

            {/* Outcome feedback toast */}
            {lastFeedback && !stagedObject && (
              <div
                data-testid="sink-or-float-feedback"
                className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl border-2 text-xs font-bold ${
                  lastFeedback.correct === false
                    ? 'bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-300'
                    : 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {lastFeedback.correct === false ? (
                  <XCircle className="w-4 h-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {lastFeedback.outcome === 'float' ? (
                    <FormattedMessage
                      id="sinkorfloat.feedback.floated"
                      defaultMessage="It floated!"
                    />
                  ) : (
                    <FormattedMessage
                      id="sinkorfloat.feedback.sank"
                      defaultMessage="It sank!"
                    />
                  )}
                  {prefs.showDensity && (
                    <span className="ml-1.5 opacity-85 tabular-nums">
                      ({lastFeedback.objectDensity.toFixed(2)} vs{' '}
                      {FLUIDS[lastFeedback.fluidId].density.toFixed(2)} g/cm³)
                    </span>
                  )}
                </span>
              </div>
            )}
          </div>

          {/* Right Panel: Object Shelf + Results OR Density Lab */}
          <div className="lg:col-span-5 flex flex-col gap-3 min-h-0">
            {prefs.mode === 'predict' ? (
              <>
                <div className="p-3 rounded-2xl border border-border bg-surface-muted/50 space-y-2">
                  <div className="text-xs font-black uppercase tracking-wider text-text-muted">
                    <FormattedMessage
                      id="sinkorfloat.label.shelf"
                      defaultMessage="Choose an Object"
                    />
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-3 gap-1.5 max-h-[300px] overflow-y-auto pr-0.5">
                    {TEST_OBJECTS.map((obj) => {
                      const testedOutcome = activeResults[obj.id];
                      const isStaged = stagedObject?.id === obj.id;
                      return (
                        <button
                          key={obj.id}
                          type="button"
                          data-testid={`shelf-item-${obj.id}`}
                          onClick={() => handleSelectShelfObject(obj)}
                          className={`relative p-2 rounded-xl border text-center flex flex-col items-center gap-0.5 transition-colors ${
                            isStaged
                              ? 'bg-primary/15 border-primary'
                              : 'bg-surface border-border hover:border-primary/60'
                          }`}
                        >
                          {testedOutcome && (
                            <span
                              className={`absolute top-1 right-1 w-2 h-2 rounded-full ${
                                testedOutcome === 'float' ? 'bg-emerald-500' : 'bg-rose-500'
                              }`}
                            />
                          )}
                          <span className="text-xl leading-none">{obj.emoji}</span>
                          <span className="text-[11px] font-bold leading-tight text-text">
                            <FormattedMessage
                              id={`sinkorfloat.object.${obj.id}`}
                              defaultMessage={obj.id}
                            />
                          </span>
                          {prefs.showDensity && (
                            <span className="text-[10px] font-semibold text-text-muted tabular-nums">
                              {obj.density.toFixed(2)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Sort Table */}
                <div className="grid grid-cols-2 gap-2">
                  <div
                    data-testid="results-floated"
                    className="p-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 space-y-1.5"
                  >
                    <div className="flex items-center gap-1 text-xs font-black text-emerald-700 dark:text-emerald-300">
                      <ArrowUp className="w-3.5 h-3.5" />
                      <FormattedMessage id="sinkorfloat.label.floated" defaultMessage="Floated" />
                      <span className="ml-auto tabular-nums">{floatedList.length}</span>
                    </div>
                    <div className="flex flex-wrap gap-1 min-h-[26px]">
                      {floatedList.map((o) => (
                        <span
                          key={o.id}
                          title={getObjectName(o)}
                          className="text-base leading-none"
                        >
                          {o.emoji}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div
                    data-testid="results-sank"
                    className="p-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 space-y-1.5"
                  >
                    <div className="flex items-center gap-1 text-xs font-black text-rose-700 dark:text-rose-300">
                      <ArrowDown className="w-3.5 h-3.5" />
                      <FormattedMessage id="sinkorfloat.label.sank" defaultMessage="Sank" />
                      <span className="ml-auto tabular-nums">{sankList.length}</span>
                    </div>
                    <div className="flex flex-wrap gap-1 min-h-[26px]">
                      {sankList.map((o) => (
                        <span
                          key={o.id}
                          title={getObjectName(o)}
                          className="text-base leading-none"
                        >
                          {o.emoji}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="p-4 rounded-2xl border border-border bg-surface-muted/50 space-y-5">
                <div className="flex items-center gap-2 text-sm font-black">
                  <FlaskConical className="w-4 h-4 text-primary" />
                  <FormattedMessage
                    id="sinkorfloat.custom.title"
                    defaultMessage="Build a Mystery Block"
                  />
                </div>

                <RangeSlider
                  label={intl.formatMessage({
                    id: 'sinkorfloat.custom.mass',
                    defaultMessage: 'Mass (g)',
                  })}
                  value={customMass}
                  min={10}
                  max={500}
                  step={5}
                  displayValue={`${customMass} g`}
                  onChange={setCustomMass}
                />

                <RangeSlider
                  label={intl.formatMessage({
                    id: 'sinkorfloat.custom.volume',
                    defaultMessage: 'Volume (cm³)',
                  })}
                  value={customVolume}
                  min={20}
                  max={500}
                  step={10}
                  displayValue={`${customVolume} cm³`}
                  onChange={setCustomVolume}
                />

                <div className="p-3.5 rounded-2xl bg-surface border border-border text-center space-y-1">
                  <div className="text-[11px] font-black uppercase tracking-wider text-text-muted">
                    <FormattedMessage
                      id="sinkorfloat.custom.formula"
                      defaultMessage="Density = Mass ÷ Volume"
                    />
                  </div>
                  <div className="text-2xl font-black tabular-nums text-primary">
                    {customDensity.toFixed(2)} g/cm³
                  </div>
                  <div className="text-xs font-bold text-text-muted">
                    {customMass} ÷ {customVolume}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleDropCustom}
                  className="w-full py-3 rounded-2xl bg-primary text-white font-black text-sm hover:opacity-90 transition-opacity"
                >
                  <FormattedMessage
                    id="sinkorfloat.custom.drop"
                    defaultMessage="Test Mystery Block"
                  />
                </button>
              </div>
            )}
          </div>
        </div>
        </div>
      </ToolPanel>
    </div>
  );
};

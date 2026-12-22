import React, { useCallback, useMemo, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  HelpSteps,
  RangeSlider,
  SettingsPanel,
  SettingsToggle,
  ToolPanel,
} from '@shared';
import { useIsMobile, useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { audioEngine } from '@utils';
import {
  MATERIAL_PRESETS,
  formatOptic,
  solveOpticalBench,
  solveSnell,
} from './RayOptics/opticsLogic';
import { OpticsBenchSvg, VirtualViewerCard } from './RayOptics/OpticsBenchSvg';
import { SnellCanvasSvg } from './RayOptics/SnellCanvasSvg';
import type {
  BenchState,
  ObjectShape,
  OpticalElementKind,
  OpticsMode,
  OpticsSettings,
  RayMode,
  SnellState,
} from './RayOptics/types';

const ELEMENTS_LIST: OpticalElementKind[] = [
  'convexLens',
  'concaveLens',
  'concaveMirror',
  'convexMirror',
  'planeMirror',
];

const ELEMENT_DEFAULTS: Record<OpticalElementKind, string> = {
  convexLens: 'Convex Lens',
  concaveLens: 'Concave Lens',
  concaveMirror: 'Concave Mirror',
  convexMirror: 'Convex Mirror',
  planeMirror: 'Plane Mirror',
};

const NATURE_DEFAULTS: Record<string, string> = {
  real: 'Real',
  virtual: 'Virtual',
  atInfinity: 'At Infinity',
};

const ORIENT_DEFAULTS: Record<string, string> = {
  upright: 'Upright',
  inverted: 'Inverted',
  none: '—',
};

const SIZE_DEFAULTS: Record<string, string> = {
  magnified: 'Magnified',
  diminished: 'Diminished',
  sameSize: 'Same Size',
  none: '—',
};

const OBJECT_SHAPES: Array<{ id: ObjectShape; label: string }> = [
  { id: 'candle', label: 'Candle' },
  { id: 'rocket', label: 'Rocket' },
  { id: 'tree', label: 'Tree' },
  { id: 'arrow', label: 'Arrow' },
];

const DEFAULT_SETTINGS: OpticsSettings = {
  mode: 'bench',
  rayMode: 'principal',
  objectShape: 'candle',
  showViewer: true,
  showPrincipalRays: true,
  showVirtualExtensions: true,
  showFocalMarkers: true,
  showMeasurements: true,
};

const DEFAULT_BENCH: BenchState = {
  element: 'convexLens',
  objectDistance: 24,
  objectHeight: 8,
  focalMagnitude: 10,
};

const DEFAULT_SNELL: SnellState = {
  angleDeg: 35,
  n1: 1.0,
  n2: 1.52,
};

const HELP_CONTENT = (
  <HelpSteps
    titleId="rayoptics.help.title"
    titleDefault="How to Use Ray Optics Bench"
    steps={[
      {
        id: 'rayoptics.help.step1',
        defaultMessage:
          'Choose a converging/diverging lens or concave/convex/plane mirror along the top bar.',
      },
      {
        id: 'rayoptics.help.step2',
        defaultMessage:
          'Drag the blue object arrow left or right (or use sliders) to watch the 3 principal rays and image update live.',
      },
      {
        id: 'rayoptics.help.step3',
        defaultMessage:
          'Read the thin-lens equation values (f, dₒ, dᵢ, M) and badges showing Real vs Virtual, Upright vs Inverted, and size.',
      },
      {
        id: 'rayoptics.help.step4',
        defaultMessage:
          'Switch to Snell’s Law to test refraction between Air, Water, Glass, and Diamond and discover Total Internal Reflection.',
      },
    ]}
  />
);

export const RayOptics: React.FC = () => {
  const intl = useIntl();
  const isMobile = useIsMobile();
  const [settings, setSettings] = useLocalStorage<OpticsSettings>(
    'rayoptics-settings',
    DEFAULT_SETTINGS
  );
  const [bench, setBench] = useState<BenchState>(DEFAULT_BENCH);
  const [snell, setSnell] = useState<SnellState>(DEFAULT_SNELL);
  const [isConfigOpen, setIsConfigOpen] = useState(false);

  const benchSolution = useMemo(() => solveOpticalBench(bench), [bench]);
  const snellSolution = useMemo(() => solveSnell(snell), [snell]);

  const handleReset = useCallback(() => {
    setBench(DEFAULT_BENCH);
    setSnell(DEFAULT_SNELL);
    audioEngine.playTone(300, 0.06, 'sine', 0.06);
  }, []);

  const handleSelectMode = useCallback(
    (mode: OpticsMode) => {
      setSettings((prev) => ({ ...prev, mode }));
    },
    [setSettings]
  );

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-1 bg-surface-muted p-1 rounded-xl border border-border">
        {(['bench', 'snell'] as OpticsMode[]).map((mode) => (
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
              id={`rayoptics.mode.${mode}`}
              defaultMessage={mode === 'bench' ? 'Lens & Mirror' : 'Snell’s Law'}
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
      id: 'tool.rayoptics.info',
      defaultMessage:
        'Explore image formation with converging/diverging lenses and spherical/plane mirrors using exact thin-lens ray tracing, plus Snell’s Law refraction and Total Internal Reflection.',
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
          {settings.mode === 'bench' ? (
            <>
              {/* Optical Element & Quick Controls Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-surface border border-border rounded-2xl p-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {ELEMENTS_LIST.map((el) => (
                    <button
                      key={el}
                      type="button"
                      onClick={() =>
                        setBench((prev) => ({ ...prev, element: el }))
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                        bench.element === el
                          ? 'bg-primary text-white border-primary'
                          : 'bg-surface-muted border-border text-text hover:bg-background'
                      }`}
                    >
                      <FormattedMessage
                        id={`rayoptics.element.${el}`}
                        defaultMessage={ELEMENT_DEFAULTS[el]}
                      />
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(['principal', 'many'] as RayMode[]).map((rm) => (
                    <button
                      key={rm}
                      type="button"
                      onClick={() =>
                        setSettings((prev) => ({ ...prev, rayMode: rm }))
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                        (settings.rayMode ?? 'principal') === rm
                          ? 'bg-amber-500/20 border-amber-500 text-amber-800 dark:text-amber-200'
                          : 'bg-surface-muted border-border text-text-muted'
                      }`}
                    >
                      {rm === 'principal' ? '3 Rays' : 'Many Rays'}
                    </button>
                  ))}
                  {OBJECT_SHAPES.map((sh) => (
                    <button
                      key={sh.id}
                      type="button"
                      onClick={() =>
                        setSettings((prev) => ({ ...prev, objectShape: sh.id }))
                      }
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                        (settings.objectShape ?? 'candle') === sh.id
                          ? 'bg-sky-500/20 border-sky-500 text-sky-800 dark:text-sky-200'
                          : 'bg-surface-muted border-border text-text-muted'
                      }`}
                    >
                      {sh.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({
                        ...prev,
                        showViewer: !(prev.showViewer ?? true),
                      }))
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                      (settings.showViewer ?? true)
                        ? 'bg-violet-500/20 border-violet-500 text-violet-800 dark:text-violet-200'
                        : 'bg-surface-muted border-border text-text-muted'
                    }`}
                  >
                    Viewer
                  </button>
                </div>
              </div>

              <div className={`grid gap-3 ${settings.showViewer ?? true ? 'grid-cols-1 lg:grid-cols-[minmax(0,1fr)_190px]' : 'grid-cols-1'}`}>
                <OpticsBenchSvg
                  state={bench}
                  solution={benchSolution}
                  rayMode={settings.rayMode ?? 'principal'}
                  objectShape={settings.objectShape ?? 'candle'}
                  showViewer={settings.showViewer ?? true}
                  showPrincipalRays={settings.showPrincipalRays}
                  showVirtualExtensions={settings.showVirtualExtensions}
                  showFocalMarkers={settings.showFocalMarkers}
                  showMeasurements={settings.showMeasurements}
                  onChangeObjectDistance={(objectDistance) =>
                    setBench((prev) => ({ ...prev, objectDistance }))
                  }
                />
                {(settings.showViewer ?? true) && (
                  <VirtualViewerCard
                    objectShape={settings.objectShape ?? 'candle'}
                    solution={benchSolution}
                  />
                )}
              </div>

              {/* Badges + Equation Readout */}
              <div className="bg-surface border border-border rounded-2xl p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-extrabold border ${
                      benchSolution.nature === 'real'
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                        : benchSolution.nature === 'virtual'
                          ? 'bg-violet-500/15 border-violet-500/40 text-violet-700 dark:text-violet-300'
                          : 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    <FormattedMessage
                      id={`rayoptics.nature.${benchSolution.nature}`}
                      defaultMessage={NATURE_DEFAULTS[benchSolution.nature]}
                    />
                  </span>
                  {benchSolution.orientation !== 'none' && (
                    <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-surface-muted border border-border text-text">
                      <FormattedMessage
                        id={`rayoptics.orientation.${benchSolution.orientation}`}
                        defaultMessage={ORIENT_DEFAULTS[benchSolution.orientation]}
                      />
                    </span>
                  )}
                  {benchSolution.sizeKind !== 'none' && (
                    <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-surface-muted border border-border text-text">
                      <FormattedMessage
                        id={`rayoptics.size.${benchSolution.sizeKind}`}
                        defaultMessage={SIZE_DEFAULTS[benchSolution.sizeKind]}
                      />
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                  <ReadoutBox label="f (cm)" value={formatOptic(benchSolution.signedFocal)} />
                  <ReadoutBox label="dₒ (cm)" value={formatOptic(bench.objectDistance)} />
                  <ReadoutBox label="dᵢ (cm)" value={formatOptic(benchSolution.imageDistance)} />
                  <ReadoutBox label="M = −dᵢ/dₒ" value={Number.isFinite(benchSolution.magnification) ? `${formatOptic(benchSolution.magnification, 2)}×` : '∞'} />
                  <ReadoutBox label="hᵢ (cm)" value={formatOptic(benchSolution.imageHeight)} />
                </div>
              </div>

              {/* Sliders */}
              <div className="bg-surface border border-border rounded-2xl p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                <RangeSlider
                  label={intl.formatMessage({
                    id: 'rayoptics.objectDistance',
                    defaultMessage: 'Object Distance (dₒ)',
                  })}
                  value={bench.objectDistance}
                  min={4}
                  max={45}
                  step={1}
                  displayValue={`${bench.objectDistance} cm`}
                  onChange={(objectDistance) =>
                    setBench((prev) => ({ ...prev, objectDistance }))
                  }
                />
                <RangeSlider
                  label={intl.formatMessage({
                    id: 'rayoptics.objectHeight',
                    defaultMessage: 'Object Height (hₒ)',
                  })}
                  value={bench.objectHeight}
                  min={3}
                  max={14}
                  step={1}
                  displayValue={`${bench.objectHeight} cm`}
                  onChange={(objectHeight) =>
                    setBench((prev) => ({ ...prev, objectHeight }))
                  }
                />
                {bench.element !== 'planeMirror' && (
                  <RangeSlider
                    label={intl.formatMessage({
                      id: 'rayoptics.focalLength',
                      defaultMessage: 'Focal Length |f|',
                    })}
                    value={bench.focalMagnitude}
                    min={5}
                    max={22}
                    step={1}
                    displayValue={`${bench.focalMagnitude} cm`}
                    onChange={(focalMagnitude) =>
                      setBench((prev) => ({ ...prev, focalMagnitude }))
                    }
                  />
                )}
              </div>
            </>
          ) : (
            <>
              <SnellCanvasSvg state={snell} solution={snellSolution} />

              <div className="bg-surface border border-border rounded-2xl p-4 flex flex-col gap-4">
                <div className="text-center font-mono text-sm font-black text-text">
                  {`n₁ sin θ₁ = n₂ sin θ₂   ·   ${formatOptic(snell.n1, 2)} × sin(${formatOptic(snellSolution.incidentDeg, 1)}°) = ${formatOptic(snell.n1 * Math.sin((snellSolution.incidentDeg * Math.PI) / 180), 3)}`}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <RangeSlider
                    label={intl.formatMessage({
                      id: 'rayoptics.incidentAngle',
                      defaultMessage: 'Incident Angle (θ₁)',
                    })}
                    value={snell.angleDeg}
                    min={0}
                    max={85}
                    step={1}
                    displayValue={`${snell.angleDeg}°`}
                    onChange={(angleDeg) =>
                      setSnell((prev) => ({ ...prev, angleDeg }))
                    }
                  />
                  <div className="flex flex-col gap-2">
                    <RangeSlider
                      label={intl.formatMessage({
                        id: 'rayoptics.n1',
                        defaultMessage: 'Top Medium (n₁)',
                      })}
                      value={snell.n1}
                      min={1}
                      max={2.42}
                      step={0.01}
                      displayValue={formatOptic(snell.n1, 2)}
                      onChange={(n1) => setSnell((prev) => ({ ...prev, n1 }))}
                    />
                    <div className="flex flex-wrap gap-1">
                      {MATERIAL_PRESETS.map((mat) => (
                        <button
                          key={`n1-${mat.id}`}
                          type="button"
                          onClick={() =>
                            setSnell((prev) => ({ ...prev, n1: mat.n }))
                          }
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                            Math.abs(snell.n1 - mat.n) < 0.01
                              ? 'bg-primary text-white border-primary'
                              : 'bg-surface-muted border-border text-text'
                          }`}
                        >
                          <FormattedMessage
                            id={`rayoptics.material.${mat.id}`}
                            defaultMessage={mat.labelDefault}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                    <RangeSlider
                      label={intl.formatMessage({
                        id: 'rayoptics.n2',
                        defaultMessage: 'Bottom Medium (n₂)',
                      })}
                      value={snell.n2}
                      min={1}
                      max={2.42}
                      step={0.01}
                      displayValue={formatOptic(snell.n2, 2)}
                      onChange={(n2) => setSnell((prev) => ({ ...prev, n2 }))}
                    />
                    <div className="flex flex-wrap gap-1">
                      {MATERIAL_PRESETS.map((mat) => (
                        <button
                          key={`n2-${mat.id}`}
                          type="button"
                          onClick={() =>
                            setSnell((prev) => ({ ...prev, n2: mat.n }))
                          }
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                            Math.abs(snell.n2 - mat.n) < 0.01
                              ? 'bg-primary text-white border-primary'
                              : 'bg-surface-muted border-border text-text'
                          }`}
                        >
                          <FormattedMessage
                            id={`rayoptics.material.${mat.id}`}
                            defaultMessage={mat.labelDefault}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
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
              id: 'rayoptics.settings.showPrincipalRays',
              defaultMessage: 'Show 3 Principal Rays',
            })}
            isOn={settings.showPrincipalRays}
            onToggle={() =>
              setSettings((prev) => ({
                ...prev,
                showPrincipalRays: !prev.showPrincipalRays,
              }))
            }
          />
          <SettingsToggle
            label={intl.formatMessage({
              id: 'rayoptics.settings.showVirtualExtensions',
              defaultMessage: 'Show Virtual Ray Extensions',
            })}
            isOn={settings.showVirtualExtensions}
            onToggle={() =>
              setSettings((prev) => ({
                ...prev,
                showVirtualExtensions: !prev.showVirtualExtensions,
              }))
            }
          />
          <SettingsToggle
            label={intl.formatMessage({
              id: 'rayoptics.settings.showFocalMarkers',
              defaultMessage: 'Show F & 2F Markers',
            })}
            isOn={settings.showFocalMarkers}
            onToggle={() =>
              setSettings((prev) => ({
                ...prev,
                showFocalMarkers: !prev.showFocalMarkers,
              }))
            }
          />
          <SettingsToggle
            label={intl.formatMessage({
              id: 'rayoptics.settings.showMeasurements',
              defaultMessage: 'Show Diagram Labels',
            })}
            isOn={settings.showMeasurements}
            onToggle={() =>
              setSettings((prev) => ({
                ...prev,
                showMeasurements: !prev.showMeasurements,
              }))
            }
          />
        </div>
      </SettingsPanel>
    </div>
  );
};

const ReadoutBox: React.FC<{ label: string; value: string }> = ({
  label,
  value,
}) => (
  <div className="bg-surface-muted border border-border rounded-xl py-2 px-1">
    <div className="text-[10px] font-bold text-text-muted">{label}</div>
    <div className="text-sm sm:text-base font-black text-text font-mono">
      {value}
    </div>
  </div>
);

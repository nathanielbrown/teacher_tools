import React, { useCallback, useMemo, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import confetti from 'canvas-confetti';
import {
  CheckCircle2,
  Pause,
  Play,
  Rotate3d,
  XCircle,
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
import { NetViewport } from './FoldingNets/NetViewport';
import {
  CUBE_NET_QUIZ_ITEMS,
  CUBE_VARIANTS,
  DEFAULT_FOLDING_SETTINGS,
  POLYHEDRA,
  SHAPE_LIST,
  buildCubeNetFromGrid,
  validateCubeNet,
} from './FoldingNets/geometry3d';
import type {
  CubeNetVariant,
  FoldingMode,
  FoldingNetsSettings,
  ShapeId,
} from './FoldingNets/types';

const HELP_CONTENT = (
  <HelpSteps prefix="foldingnets" stepCount={4} />
);

export const FoldingNets: React.FC = () => {
  const intl = useIntl();
  const isMobile = useIsMobile();
  const { settings } = useSettings();

  const [prefs, setPrefs] = useLocalStorage<FoldingNetsSettings>(
    'folding_nets_settings',
    DEFAULT_FOLDING_SETTINGS
  );

  // Explore state
  const [foldProgress, setFoldProgress] = useState(0.55);
  const [isAnimatingFold, setIsAnimatingFold] = useState(false);
  const [foldDir, setFoldDir] = useState<1 | -1>(1);
  const [yawDeg, setYawDeg] = useState(32);
  const [pitchDeg, setPitchDeg] = useState(52);
  const [zoom, setZoom] = useState(1);

  // Will It Fold? quiz state
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizFold, setQuizFold] = useState(0);
  const [quizAnimating, setQuizAnimating] = useState(false);
  const [quizPrediction, setQuizPrediction] = useState<boolean | null>(null);
  const [quizScore, setQuizScore] = useState({ correct: 0, total: 0 });

  const activeSpec = POLYHEDRA[prefs.shapeId];
  const exploreNet = useMemo(
    () => activeSpec.buildNet(prefs.cubeVariant),
    [activeSpec, prefs.cubeVariant]
  );

  const activeQuizItem = CUBE_NET_QUIZ_ITEMS[quizIdx] ?? CUBE_NET_QUIZ_ITEMS[0];
  const quizNet = useMemo(
    () => buildCubeNetFromGrid(activeQuizItem.cells),
    [activeQuizItem]
  );
  const quizValidation = useMemo(
    () => validateCubeNet(activeQuizItem.cells),
    [activeQuizItem]
  );

  const shouldAnimate =
    (prefs.mode === 'explore' && (isAnimatingFold || prefs.autoRotate)) ||
    (prefs.mode === 'quiz' && (quizAnimating || prefs.autoRotate));

  useAnimationFrame((deltaMs) => {
    const dt = deltaMs / 1000;

    if (prefs.autoRotate) {
      setYawDeg((y) => (y + dt * 28) % 360);
    }

    if (prefs.mode === 'explore' && isAnimatingFold) {
      setFoldProgress((p) => {
        const next = p + foldDir * dt * 0.55;
        if (next >= 1) {
          setFoldDir(-1);
          return 1;
        }
        if (next <= 0) {
          setFoldDir(1);
          return 0;
        }
        return next;
      });
    }

    if (prefs.mode === 'quiz' && quizAnimating) {
      setQuizFold((p) => {
        const next = p + dt * 0.85;
        if (next >= 1) {
          setQuizAnimating(false);
          return 1;
        }
        return next;
      });
    }
  }, shouldAnimate);

  const handleOrbit = useCallback((nextYaw: number, nextPitch: number) => {
    setYawDeg(nextYaw);
    setPitchDeg(nextPitch);
  }, []);

  const handleSelectShape = useCallback(
    (shapeId: ShapeId) => {
      setPrefs((prev) => ({ ...prev, shapeId }));
      audioEngine.playTick(settings.soundTheme);
    },
    [setPrefs, settings.soundTheme]
  );

  const handleSelectVariant = useCallback(
    (cubeVariant: CubeNetVariant) => {
      setPrefs((prev) => ({ ...prev, cubeVariant }));
      audioEngine.playTick(settings.soundTheme);
    },
    [setPrefs, settings.soundTheme]
  );

  const handleQuizPredict = useCallback(
    (predictValid: boolean) => {
      if (quizPrediction !== null) return;
      const isCorrect = predictValid === quizValidation.isValid;
      setQuizPrediction(predictValid);
      setQuizFold(0);
      setQuizAnimating(true);
      setQuizScore((s) => ({
        correct: s.correct + (isCorrect ? 1 : 0),
        total: s.total + 1,
      }));
      if (isCorrect) {
        audioEngine.playSuccess(settings.soundTheme);
        confetti({ particleCount: 45, spread: 55, origin: { y: 0.65 } });
      } else {
        audioEngine.playError(settings.soundTheme);
      }
    },
    [quizPrediction, quizValidation.isValid, settings.soundTheme]
  );

  const handleNextQuiz = useCallback(() => {
    setQuizIdx((i) => (i + 1) % CUBE_NET_QUIZ_ITEMS.length);
    setQuizFold(0);
    setQuizAnimating(false);
    setQuizPrediction(null);
    setYawDeg(30);
    setPitchDeg(55);
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const handleSwitchMode = useCallback(
    (mode: FoldingMode) => {
      setPrefs((prev) => ({ ...prev, mode }));
      setIsAnimatingFold(false);
      setQuizAnimating(false);
      setZoom(1);
      if (mode === 'quiz') {
        setQuizFold(0);
        setQuizPrediction(null);
        setYawDeg(25);
        setPitchDeg(58);
      }
      audioEngine.playTick(settings.soundTheme);
    },
    [setPrefs, settings.soundTheme]
  );

  const handleReset = useCallback(() => {
    setIsAnimatingFold(false);
    setFoldProgress(0.55);
    setYawDeg(32);
    setPitchDeg(52);
    setZoom(1);
    setQuizIdx(0);
    setQuizFold(0);
    setQuizAnimating(false);
    setQuizPrediction(null);
    setQuizScore({ correct: 0, total: 0 });
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const headerActions = useMemo(
    () => (
      <div className="flex items-center bg-surface-muted border border-border rounded-xl p-0.5">
        {(['explore', 'quiz'] as FoldingMode[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => handleSwitchMode(m)}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
              prefs.mode === m
                ? 'bg-primary text-white'
                : 'text-text-muted hover:text-text'
            }`}
          >
            <FormattedMessage id={`foldingnets.mode.${m}`} defaultMessage={m} />
          </button>
        ))}
      </div>
    ),
    [prefs.mode, handleSwitchMode]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  const isQuizCorrect =
    quizPrediction !== null && quizPrediction === quizValidation.isValid;

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'foldingnets.config.title',
          defaultMessage: '3D View Settings',
        })}
      >
        <div className="space-y-3">
          <SettingsToggle
            label={intl.formatMessage({
              id: 'foldingnets.setting.translucent',
              defaultMessage: 'Translucent (X-Ray) Faces',
            })}
            isOn={prefs.translucent}
            onToggle={() =>
              setPrefs((prev) => ({ ...prev, translucent: !prev.translucent }))
            }
          />
          <SettingsToggle
            label={intl.formatMessage({
              id: 'foldingnets.setting.faceNumbers',
              defaultMessage: 'Show Face Numbers',
            })}
            isOn={prefs.showFaceNumbers}
            onToggle={() =>
              setPrefs((prev) => ({
                ...prev,
                showFaceNumbers: !prev.showFaceNumbers,
              }))
            }
          />
          <SettingsToggle
            label={intl.formatMessage({
              id: 'foldingnets.setting.vertices',
              defaultMessage: 'Show Vertices',
            })}
            isOn={prefs.showVertices}
            onToggle={() =>
              setPrefs((prev) => ({ ...prev, showVertices: !prev.showVertices }))
            }
          />
          <SettingsToggle
            label={intl.formatMessage({
              id: 'foldingnets.setting.autoRotate',
              defaultMessage: 'Auto-Rotate 3D View',
            })}
            isOn={prefs.autoRotate}
            onToggle={() =>
              setPrefs((prev) => ({ ...prev, autoRotate: !prev.autoRotate }))
            }
          />
        </div>
      </SettingsPanel>

      <ToolPanel
        alignTop
        fluid
        baseWidth={isMobile ? 540 : 1200}
        padding={16}
      >
        <div className="flex-1 flex flex-col w-full h-full min-h-0 overflow-y-auto gap-3 p-3 sm:p-4">
        {prefs.mode === 'explore' ? (
          <>
            {/* Shape Selector Strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 shrink-0">
              {SHAPE_LIST.map((sid) => {
                const isActive = prefs.shapeId === sid;
                return (
                  <button
                    key={sid}
                    type="button"
                    data-testid={`shape-btn-${sid}`}
                    onClick={() => handleSelectShape(sid)}
                    className={`shrink-0 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
                      isActive
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface-muted text-text border-border hover:bg-background'
                    }`}
                  >
                    <FormattedMessage
                      id={`foldingnets.shape.${sid}`}
                      defaultMessage={sid}
                    />
                  </button>
                );
              })}
            </div>

            <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0">
              {/* 3D Viewport */}
              <div className="lg:col-span-8 flex flex-col gap-2 min-h-0">
                <div className="relative flex-1 min-h-[260px] rounded-card border-card border-border bg-background overflow-hidden">
                  <NetViewport
                    net={exploreNet}
                    foldProgress={foldProgress}
                    yawDeg={yawDeg}
                    pitchDeg={pitchDeg}
                    zoom={zoom}
                    translucent={prefs.translucent}
                    showFaceNumbers={prefs.showFaceNumbers}
                    showVertices={prefs.showVertices}
                    onOrbit={handleOrbit}
                    onZoomChange={setZoom}
                  />
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.2).toFixed(2))))}
                      aria-label="Zoom out"
                      className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg bg-surface/90 border border-border text-xs font-black hover:border-primary touch-manipulation"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      onClick={() => setZoom(1)}
                      aria-label="Reset zoom"
                      className="min-h-[34px] px-2 flex items-center justify-center rounded-lg bg-surface/90 border border-border text-[11px] font-black tabular-nums hover:border-primary touch-manipulation"
                    >
                      {Math.round(zoom * 100)}%
                    </button>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(2))))}
                      aria-label="Zoom in"
                      className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg bg-surface/90 border border-border text-xs font-black hover:border-primary touch-manipulation"
                    >
                      +
                    </button>
                  </div>
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
                    {(
                      [
                        { id: 'iso', yaw: 32, pitch: 52 },
                        { id: 'top', yaw: 0, pitch: 89 },
                        { id: 'side', yaw: 0, pitch: 10 },
                      ] as const
                    ).map((cam) => (
                      <button
                        key={cam.id}
                        type="button"
                        onClick={() => {
                          setYawDeg(cam.yaw);
                          setPitchDeg(cam.pitch);
                        }}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-surface/90 border border-border text-xs font-bold hover:border-primary"
                      >
                        <FormattedMessage
                          id={`foldingnets.camera.${cam.id}`}
                          defaultMessage={cam.id}
                        />
                      </button>
                    ))}
                  </div>
                  <div className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface/90 border border-border text-[11px] font-bold text-text-muted pointer-events-none">
                    <Rotate3d className="w-3.5 h-3.5" />
                    <FormattedMessage
                      id="foldingnets.label.dragHint"
                      defaultMessage="Drag to orbit"
                    />
                  </div>
                </div>
              </div>

              {/* Inspector & Controls */}
              <div className="lg:col-span-4 flex flex-col gap-3">
                {/* Fold Controls */}
                <div className="p-4 rounded-card border-card border-border bg-surface-muted/60 space-y-3">
                  <RangeSlider
                    label={intl.formatMessage({
                      id: 'foldingnets.label.foldProgress',
                      defaultMessage: 'Fold Progress',
                    })}
                    value={Math.round(foldProgress * 100)}
                    min={0}
                    max={100}
                    step={1}
                    displayValue={`${Math.round(foldProgress * 100)}%`}
                    onChange={(pct) => {
                      setIsAnimatingFold(false);
                      setFoldProgress(pct / 100);
                    }}
                  />
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setIsAnimatingFold(false);
                        setFoldProgress(0);
                      }}
                      className="py-2 rounded-xl border border-border bg-surface text-xs font-bold hover:border-primary"
                    >
                      <FormattedMessage id="foldingnets.action.flat" defaultMessage="Flat Net" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAnimatingFold((v) => !v)}
                      className="py-2 rounded-xl bg-primary text-white text-xs font-black flex items-center justify-center gap-1"
                    >
                      {isAnimatingFold ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5 fill-current" />
                      )}
                      <FormattedMessage
                        id={isAnimatingFold ? 'foldingnets.action.pause' : 'foldingnets.action.animate'}
                        defaultMessage={isAnimatingFold ? 'Pause' : 'Fold'}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsAnimatingFold(false);
                        setFoldProgress(1);
                      }}
                      className="py-2 rounded-xl border border-border bg-surface text-xs font-bold hover:border-primary"
                    >
                      <FormattedMessage id="foldingnets.action.solid" defaultMessage="3D Solid" />
                    </button>
                  </div>
                </div>

                {/* Cube Net Variants */}
                {prefs.shapeId === 'cube' && (
                  <div className="p-3.5 rounded-card border-card border-border bg-surface-muted/60 space-y-2">
                    <div className="text-[11px] font-black uppercase tracking-wider text-text-muted">
                      <FormattedMessage
                        id="foldingnets.label.cubeVariant"
                        defaultMessage="Cube Net Layout"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {CUBE_VARIANTS.map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => handleSelectVariant(v)}
                          className={`py-1.5 rounded-xl border text-xs font-bold transition-colors ${
                            prefs.cubeVariant === v
                              ? 'bg-primary text-white border-primary'
                              : 'bg-surface text-text border-border hover:bg-background'
                          }`}
                        >
                          <FormattedMessage
                            id={`foldingnets.variant.${v}`}
                            defaultMessage={v}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Geometry Properties & Euler's Formula */}
                <div className="p-4 rounded-card border-card border-border bg-surface-muted/60 space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2.5 rounded-xl bg-surface border border-border">
                      <div className="text-[10px] font-black uppercase text-text-muted">
                        <FormattedMessage id="foldingnets.label.faces" defaultMessage="Faces" />
                      </div>
                      <div data-testid="stat-faces" className="text-2xl font-black text-primary tabular-nums">
                        {activeSpec.faces}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-surface border border-border">
                      <div className="text-[10px] font-black uppercase text-text-muted">
                        <FormattedMessage id="foldingnets.label.edges" defaultMessage="Edges" />
                      </div>
                      <div data-testid="stat-edges" className="text-2xl font-black text-emerald-600 tabular-nums">
                        {activeSpec.edges}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-surface border border-border">
                      <div className="text-[10px] font-black uppercase text-text-muted">
                        <FormattedMessage id="foldingnets.label.vertices" defaultMessage="Vertices" />
                      </div>
                      <div data-testid="stat-vertices" className="text-2xl font-black text-amber-600 tabular-nums">
                        {activeSpec.vertices}
                      </div>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-primary/10 border border-primary/25 text-center text-xs font-black tabular-nums text-primary">
                    <FormattedMessage
                      id="foldingnets.label.euler"
                      defaultMessage="Euler: {f} − {e} + {v} = 2"
                      values={{
                        f: activeSpec.faces,
                        e: activeSpec.edges,
                        v: activeSpec.vertices,
                      }}
                    />
                  </div>
                  <div className="text-xs font-bold text-text-muted text-center">
                    {activeSpec.faceComposition}
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          /* Will It Fold? Cube Net Tester */
          <div className="flex-1 flex flex-col gap-3 max-w-4xl mx-auto w-full">
            <div className="flex items-center justify-between px-4 py-2.5 rounded-card bg-surface-muted border-card border-border text-xs font-black">
              <span>
                <FormattedMessage
                  id="foldingnets.quiz.progress"
                  defaultMessage="Net {current} of {total}"
                  values={{
                    current: quizIdx + 1,
                    total: CUBE_NET_QUIZ_ITEMS.length,
                  }}
                />
              </span>
              <span data-testid="quiz-score" className="text-emerald-600 tabular-nums">
                {quizScore.correct} / {quizScore.total}
              </span>
            </div>

            <div className="relative flex-1 min-h-[260px] rounded-card border-card border-border bg-background overflow-hidden">
              <NetViewport
                net={quizNet}
                foldProgress={quizFold}
                yawDeg={yawDeg}
                pitchDeg={pitchDeg}
                zoom={zoom}
                translucent={quizPrediction !== null && !quizValidation.isValid}
                showFaceNumbers={prefs.showFaceNumbers}
                showVertices={prefs.showVertices}
                collidingFaceIds={
                  quizPrediction !== null ? quizValidation.collidingFaceIds : []
                }
                onOrbit={handleOrbit}
                onZoomChange={setZoom}
              />
              <div className="absolute top-2.5 left-2.5 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.2).toFixed(2))))}
                  aria-label="Zoom out"
                  className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg bg-surface/90 border border-border text-xs font-black hover:border-primary touch-manipulation"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  aria-label="Reset zoom"
                  className="min-h-[34px] px-2 flex items-center justify-center rounded-lg bg-surface/90 border border-border text-[11px] font-black tabular-nums hover:border-primary touch-manipulation"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(2))))}
                  aria-label="Zoom in"
                  className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg bg-surface/90 border border-border text-xs font-black hover:border-primary touch-manipulation"
                >
                  +
                </button>
              </div>
            </div>

            {quizPrediction === null ? (
              <div className="grid grid-cols-2 gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => handleQuizPredict(true)}
                  className="py-3.5 rounded-2xl bg-emerald-600 text-white font-black text-sm hover:bg-emerald-700 transition-colors"
                >
                  <FormattedMessage
                    id="foldingnets.quiz.yes"
                    defaultMessage="Makes a Cube"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => handleQuizPredict(false)}
                  className="py-3.5 rounded-2xl bg-rose-600 text-white font-black text-sm hover:bg-rose-700 transition-colors"
                >
                  <FormattedMessage
                    id="foldingnets.quiz.no"
                    defaultMessage="Won’t Fold (Overlaps)"
                  />
                </button>
              </div>
            ) : (
              <div
                data-testid="folding-quiz-feedback"
                className={`flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 rounded-2xl border-2 text-sm font-black shrink-0 ${
                  isQuizCorrect
                    ? 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  {isQuizCorrect ? (
                    <CheckCircle2 className="w-5 h-5" />
                  ) : (
                    <XCircle className="w-5 h-5" />
                  )}
                  <span>
                    <FormattedMessage
                      id={
                        quizValidation.isValid
                          ? 'foldingnets.quiz.resultValid'
                          : 'foldingnets.quiz.resultInvalid'
                      }
                      defaultMessage={
                        quizValidation.isValid
                          ? 'Valid net! All 6 faces close cleanly.'
                          : 'Invalid net! The red faces overlap when folded.'
                      }
                    />
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleNextQuiz}
                  className="px-4 py-2 rounded-xl bg-surface text-text border border-border text-xs font-black hover:border-primary"
                >
                  <FormattedMessage id="foldingnets.quiz.next" defaultMessage="Next Net" />
                </button>
              </div>
            )}
          </div>
        )}
        </div>
      </ToolPanel>
    </div>
  );
};

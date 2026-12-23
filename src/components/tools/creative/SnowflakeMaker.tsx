import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Undo2,
  Redo2,
  Sparkles,
  Download,
  Scissors,
  Triangle,
  Circle,
  Diamond,
  RotateCw,
} from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import { ToolPanel, SettingsPanel, HelpSteps, RangeSlider, SegmentedControl, SettingsToggle } from '@shared';
import { useLocalStorage, useIsMobile, useCanvasResize, getCanvasPoint } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, downloadCanvasPng } from '@utils';
import {
  CutTool,
  CutAction,
  NormalizedPoint,
  FOLD_OPTIONS,
  SNOWFLAKE_PALETTES,
  screenToWedgeNormalized,
  renderWedgeMaskCanvas,
  drawFoldedEditor,
  drawUnfoldedSnowflake,
  generateRandomSnowflakeCuts,
} from './SnowflakeMaker/geometry';

const OFFSCREEN_MASK_SIZE = 512;
const EXPORT_SIZE = 800;

const TOOL_BUTTONS: ReadonlyArray<{
  id: CutTool;
  labelId: string;
  defaultLabel: string;
  icon: typeof Scissors;
}> = [
  { id: 'scissors', labelId: 'snowflake.tool.scissors', defaultLabel: 'Scissors', icon: Scissors },
  { id: 'triangle', labelId: 'snowflake.tool.triangle', defaultLabel: 'Triangle', icon: Triangle },
  { id: 'circle', labelId: 'snowflake.tool.circle', defaultLabel: 'Circle', icon: Circle },
  { id: 'diamond', labelId: 'snowflake.tool.diamond', defaultLabel: 'Diamond', icon: Diamond },
];

const HELP_CONTENT = (
  <HelpSteps prefix="snowflake" stepCount={3} />
);

export const SnowflakeMaker: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [foldPoints, setFoldPoints] = useLocalStorage<number>('snowflake_points', 6);
  const [paletteId, setPaletteId] = useLocalStorage<string>('snowflake_palette', 'winter-blue');
  const [cutSize, setCutSize] = useLocalStorage<number>('snowflake_cut_size', 0.11);
  const [showSymmetryLines, setShowSymmetryLines] = useLocalStorage<boolean>(
    'snowflake_show_lines',
    true
  );

  const [cuts, setCuts] = useState<CutAction[]>([]);
  const [redoStack, setRedoStack] = useState<CutAction[]>([]);
  const [activeTool, setActiveTool] = useState<CutTool>('scissors');
  const [activeStroke, setActiveStroke] = useState<NormalizedPoint[] | null>(null);
  const [hoverPoint, setHoverPoint] = useState<NormalizedPoint | null>(null);
  const [mobileTab, setMobileTab] = useState<'cut' | 'view'>('cut');
  const [rotationDeg, setRotationDeg] = useState<number>(0);

  const editorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const editorContainerRef = useRef<HTMLDivElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const wedgeMaskCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const editorSizeRef = useRef<{ width: number; height: number }>({ width: 420, height: 420 });
  const previewSizeRef = useRef<{ width: number; height: number }>({ width: 420, height: 420 });
  const strokeRef = useRef<NormalizedPoint[] | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const stampDragRef = useRef<NormalizedPoint | null>(null);
  const soundThemeRef = useRef(settings.soundTheme);

  useEffect(() => {
    soundThemeRef.current = settings.soundTheme;
  }, [settings.soundTheme]);

  const palette = useMemo(
    () => SNOWFLAKE_PALETTES.find((p) => p.id === paletteId) ?? SNOWFLAKE_PALETTES[0],
    [paletteId]
  );

  const getWedgeCanvas = useCallback(() => {
    if (!wedgeMaskCanvasRef.current && typeof document !== 'undefined') {
      wedgeMaskCanvasRef.current = document.createElement('canvas');
    }
    return wedgeMaskCanvasRef.current;
  }, []);

  const renderCanvases = useCallback(() => {
    const wedgeCanvas = getWedgeCanvas();
    if (!wedgeCanvas) return;

    renderWedgeMaskCanvas(wedgeCanvas, OFFSCREEN_MASK_SIZE, foldPoints, cuts, palette.paper);

    const editorCanvas = editorCanvasRef.current;
    if (editorCanvas) {
      const editorCtx = editorCanvas.getContext('2d');
      if (editorCtx) {
        drawFoldedEditor(
          editorCtx,
          editorSizeRef.current.width,
          editorSizeRef.current.height,
          wedgeCanvas,
          foldPoints,
          activeStroke,
          hoverPoint,
          activeTool,
          cutSize,
          palette
        );
      }
    }

    const previewCanvas = previewCanvasRef.current;
    if (previewCanvas) {
      const previewCtx = previewCanvas.getContext('2d');
      if (previewCtx) {
        drawUnfoldedSnowflake(
          previewCtx,
          previewSizeRef.current.width,
          previewSizeRef.current.height,
          wedgeCanvas,
          foldPoints,
          palette,
          showSymmetryLines,
          (rotationDeg * Math.PI) / 180
        );
      }
    }
  }, [
    getWedgeCanvas,
    foldPoints,
    cuts,
    palette,
    activeStroke,
    hoverPoint,
    activeTool,
    cutSize,
    showSymmetryLines,
    rotationDeg,
  ]);

  useEffect(() => {
    renderCanvases();
  }, [renderCanvases, mobileTab, isMobile]);

  const handleEditorResize = useCallback(
    (width: number, height: number) => {
      editorSizeRef.current = { width, height };
      renderCanvases();
    },
    [renderCanvases]
  );

  const handlePreviewResize = useCallback(
    (width: number, height: number) => {
      previewSizeRef.current = { width, height };
      renderCanvases();
    },
    [renderCanvases]
  );

  useCanvasResize(editorCanvasRef, editorContainerRef, handleEditorResize);
  useCanvasResize(previewCanvasRef, previewContainerRef, handlePreviewResize);

  const handleReset = useCallback(() => {
    setCuts([]);
    setRedoStack([]);
    setActiveStroke(null);
    strokeRef.current = null;
    setRotationDeg(0);
    audioEngine.playTick(soundThemeRef.current);
  }, []);

  const handleUndo = useCallback(() => {
    setCuts((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [...r, last]);
      audioEngine.playTick(soundThemeRef.current);
      return prev.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const nextAction = prev[prev.length - 1];
      setCuts((c) => [...c, nextAction]);
      audioEngine.playTick(soundThemeRef.current);
      return prev.slice(0, -1);
    });
  }, []);

  const handleSurprise = useCallback(() => {
    setCuts(generateRandomSnowflakeCuts(foldPoints));
    setRedoStack([]);
    setActiveStroke(null);
    strokeRef.current = null;
    audioEngine.playSuccess(soundThemeRef.current);
  }, [foldPoints]);

  const handleSavePng = useCallback(() => {
    const wedgeCanvas = getWedgeCanvas();
    if (!wedgeCanvas || typeof document === 'undefined') return;
    renderWedgeMaskCanvas(wedgeCanvas, OFFSCREEN_MASK_SIZE, foldPoints, cuts, palette.paper);

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = EXPORT_SIZE;
    exportCanvas.height = EXPORT_SIZE;
    const exportCtx = exportCanvas.getContext('2d');
    if (!exportCtx) return;

    drawUnfoldedSnowflake(
      exportCtx,
      EXPORT_SIZE,
      EXPORT_SIZE,
      wedgeCanvas,
      foldPoints,
      palette,
      false,
      (rotationDeg * Math.PI) / 180
    );

    if (downloadCanvasPng(exportCanvas, 'snowflake.png')) {
      audioEngine.playSuccess(soundThemeRef.current);
    }
  }, [getWedgeCanvas, foldPoints, cuts, palette, rotationDeg]);

  const getNormalizedPointer = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>): NormalizedPoint => {
      const canvas = editorCanvasRef.current;
      if (!canvas) return { x: 0, y: 0 };
      const { width, height } = editorSizeRef.current;
      const pt = getCanvasPoint(e.clientX, e.clientY, canvas, width, height);
      return screenToWedgeNormalized(pt.x, pt.y, width, height, foldPoints);
    },
    [foldPoints]
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) {
        return;
      }
      e.preventDefault();
      activePointerIdRef.current = e.pointerId;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const norm = getNormalizedPointer(e);

      if (activeTool === 'scissors') {
        strokeRef.current = [norm];
        setActiveStroke([norm]);
        return;
      }

      if (e.pointerType === 'touch') {
        // Drag-to-position stamp on touch, commit on pointerUp
        stampDragRef.current = norm;
        setHoverPoint(norm);
        return;
      }

      const newCut: CutAction = {
        type: 'stamp',
        shape: activeTool,
        x: norm.x,
        y: norm.y,
        size: cutSize,
        angle: 0,
      };
      setCuts((prev) => [...prev, newCut]);
      setRedoStack([]);
      audioEngine.playTick(soundThemeRef.current);
      activePointerIdRef.current = null;
    },
    [activeTool, cutSize, getNormalizedPointer]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) {
        return;
      }
      const norm = getNormalizedPointer(e);

      if (activeTool === 'scissors' && strokeRef.current) {
        if (e.pointerType !== 'touch') {
          setHoverPoint(norm);
        }
        const current = strokeRef.current;
        const last = current[current.length - 1];
        const dist = Math.hypot(norm.x - last.x, norm.y - last.y);
        if (dist >= 0.015) {
          const updated = [...current, norm];
          strokeRef.current = updated;
          setActiveStroke(updated);
        }
        return;
      }

      if (stampDragRef.current) {
        stampDragRef.current = norm;
        setHoverPoint(norm);
        return;
      }

      if (e.pointerType !== 'touch') {
        setHoverPoint(norm);
      }
    },
    [activeTool, getNormalizedPointer]
  );

  const finishScissorStroke = useCallback(
    (e?: React.PointerEvent<HTMLCanvasElement>) => {
      if (
        e &&
        activePointerIdRef.current !== null &&
        activePointerIdRef.current !== e.pointerId
      ) {
        return;
      }
      activePointerIdRef.current = null;

      if (stampDragRef.current && activeTool !== 'scissors') {
        const pt = stampDragRef.current;
        stampDragRef.current = null;
        setHoverPoint(null);
        const newCut: CutAction = {
          type: 'stamp',
          shape: activeTool,
          x: pt.x,
          y: pt.y,
          size: cutSize,
          angle: 0,
        };
        setCuts((prev) => [...prev, newCut]);
        setRedoStack([]);
        audioEngine.playTick(soundThemeRef.current);
        return;
      }

      if (!strokeRef.current) return;
      const points = strokeRef.current;
      strokeRef.current = null;
      setActiveStroke(null);

      if (points.length >= 2) {
        const cut: CutAction = {
          type: 'polygon',
          points,
          lineWidth: cutSize * 0.42,
        };
        setCuts((prev) => [...prev, cut]);
        setRedoStack([]);
        audioEngine.playTick(soundThemeRef.current);
      }
    },
    [activeTool, cutSize]
  );

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-1.5 sm:gap-2">
        {!isMobile && (
          <>
            <button
              onClick={handleUndo}
              disabled={cuts.length === 0}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-surface border-2 border-border text-text font-black text-xs uppercase tracking-wider disabled:opacity-40 hover:border-primary/40 transition-all active:scale-95"
              aria-label={intl.formatMessage({ id: 'snowflake.action.undo', defaultMessage: 'Undo' })}
            >
              <Undo2 size={14} aria-hidden="true" />
              <span className="hidden md:inline">
                <FormattedMessage id="snowflake.action.undo" defaultMessage="Undo" />
              </span>
            </button>

            <button
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-surface border-2 border-border text-text font-black text-xs uppercase tracking-wider disabled:opacity-40 hover:border-primary/40 transition-all active:scale-95"
              aria-label={intl.formatMessage({ id: 'snowflake.action.redo', defaultMessage: 'Redo' })}
            >
              <Redo2 size={14} aria-hidden="true" />
              <span className="hidden md:inline">
                <FormattedMessage id="snowflake.action.redo" defaultMessage="Redo" />
              </span>
            </button>
          </>
        )}

        <button
          onClick={handleSurprise}
          className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-info-bg border-2 border-info-border text-info font-black text-xs uppercase tracking-wider transition-all active:scale-95"
        >
          <Sparkles size={14} aria-hidden="true" />
          <span className="hidden sm:inline">
            <FormattedMessage id="snowflake.action.surprise" defaultMessage="Surprise" />
          </span>
        </button>

        <button
          onClick={handleSavePng}
          className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-success-bg border-2 border-success-border text-success font-black text-xs uppercase tracking-wider transition-all active:scale-95"
        >
          <Download size={14} aria-hidden="true" />
          <span className="hidden sm:inline">
            <FormattedMessage id="snowflake.action.save" defaultMessage="Save" />
          </span>
        </button>
      </div>
    ),
    [
      isMobile,
      handleUndo,
      handleRedo,
      handleSurprise,
      handleSavePng,
      cuts.length,
      redoStack.length,
      intl,
    ]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  useEffect(() => {
    setIsConfigOpen(!isMobile);
  }, [isMobile, setIsConfigOpen]);

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 lg:gap-6 h-full w-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'snowflake.config.title',
          defaultMessage: 'Snowflake Settings',
        })}
        compact
      >
        <div className="space-y-5">
          <div className="space-y-2.5">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
              <FormattedMessage id="snowflake.config.points" defaultMessage="Snowflake Points" />
            </span>
            <div className="grid grid-cols-4 gap-2">
              {FOLD_OPTIONS.map((pts) => {
                const active = foldPoints === pts;
                return (
                  <button
                    key={pts}
                    onClick={() => {
                      setFoldPoints(pts);
                      audioEngine.playTick(soundThemeRef.current);
                    }}
                    className={`py-2.5 rounded-xl text-sm font-black border-2 transition-all active:scale-95 ${
                      active
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface text-text border-border hover:border-primary/40'
                    }`}
                  >
                    {pts}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-4 bg-surface border-2 border-border rounded-2xl">
            <RangeSlider
              label={<FormattedMessage id="snowflake.config.cut_size" defaultMessage="Cut Size" />}
              value={Math.round(cutSize * 100)}
              min={5}
              max={22}
              step={1}
              displayValue={`${Math.round(cutSize * 100)}%`}
              onChange={(val) => setCutSize(val / 100)}
            />
          </div>

          <div className="space-y-2.5">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
              <FormattedMessage id="snowflake.config.theme" defaultMessage="Color Theme" />
            </span>
            <div className="grid grid-cols-5 gap-2">
              {SNOWFLAKE_PALETTES.map((item) => {
                const active = item.id === palette.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPaletteId(item.id)}
                    aria-label={item.id}
                    style={{ backgroundColor: item.bg }}
                    className={`h-10 rounded-xl border-4 flex items-center justify-center transition-transform active:scale-95 ${
                      active ? 'border-primary scale-105' : 'border-white/70'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full"
                      style={{ backgroundColor: item.paper }}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <SettingsToggle
            label={
              <FormattedMessage
                id="snowflake.config.show_lines"
                defaultMessage="Symmetry Lines"
              />
            }
            isOn={showSymmetryLines}
            onToggle={() => setShowSymmetryLines((prev) => !prev)}
          />
        </div>
      </SettingsPanel>

      <ToolPanel
        baseWidth={isMobile ? 480 : 1200}
        alignTop
        fluid
      >
        <div className="flex flex-col w-full h-full gap-3 min-h-0">
          {/* Cut Tools & Mobile View Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              {TOOL_BUTTONS.map((toolBtn) => {
                const Icon = toolBtn.icon;
                const active = activeTool === toolBtn.id;
                return (
                  <button
                    key={toolBtn.id}
                    type="button"
                    onClick={() => {
                      setActiveTool(toolBtn.id);
                      audioEngine.playTick(soundThemeRef.current);
                    }}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border-2 text-xs font-black uppercase tracking-wider transition-all active:scale-95 min-h-[42px] ${
                      active
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface-muted text-text border-border hover:border-primary/40'
                    }`}
                  >
                    <Icon size={15} aria-hidden="true" />
                    <span>
                      <FormattedMessage
                        id={toolBtn.labelId}
                        defaultMessage={toolBtn.defaultLabel}
                      />
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex lg:hidden items-center gap-1.5">
              {isMobile && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={cuts.length === 0}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-surface-muted border-2 border-border text-text disabled:opacity-40 active:scale-95 touch-manipulation"
                    aria-label={intl.formatMessage({ id: 'snowflake.action.undo', defaultMessage: 'Undo' })}
                  >
                    <Undo2 size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleRedo}
                    disabled={redoStack.length === 0}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-surface-muted border-2 border-border text-text disabled:opacity-40 active:scale-95 touch-manipulation"
                    aria-label={intl.formatMessage({ id: 'snowflake.action.redo', defaultMessage: 'Redo' })}
                  >
                    <Redo2 size={16} aria-hidden="true" />
                  </button>
                </div>
              )}

              <SegmentedControl
                value={mobileTab}
                onChange={setMobileTab}
                size="md"
                className="rounded-2xl border-2"
                options={[
                  { value: 'cut', label: <FormattedMessage id="snowflake.tab.cut" defaultMessage="Cut" /> },
                  { value: 'view', label: <FormattedMessage id="snowflake.tab.view" defaultMessage="Snowflake" /> },
                ]}
              />
            </div>
          </div>

          {/* Dual Canvas Workspace */}
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Folded Paper Cutter */}
            <div
              className={`${
                mobileTab === 'cut' ? 'flex' : 'hidden lg:flex'
              } flex-col min-h-[260px] rounded-3xl border-2 border-border overflow-hidden bg-surface-muted/40`}
            >
              <div className="px-4 py-2.5 border-b border-border flex items-center justify-between bg-surface">
                <span className="text-xs font-black uppercase tracking-widest text-slate-500">
                  <FormattedMessage id="snowflake.panel.folded" defaultMessage="Folded Paper" />
                </span>
                <span className="text-xs font-black text-primary">{foldPoints}×</span>
              </div>
              <div ref={editorContainerRef} className="flex-1 w-full min-h-0 relative">
                <canvas
                  ref={editorCanvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={finishScissorStroke}
                  onPointerCancel={finishScissorStroke}
                  onPointerLeave={(e) => {
                    if (e.pointerType !== 'touch') {
                      setHoverPoint(null);
                    }
                    if (activeTool === 'scissors' && strokeRef.current && e.pointerType === 'mouse') {
                      finishScissorStroke(e);
                    }
                  }}
                  className="w-full h-full block touch-none cursor-crosshair"
                />
              </div>
            </div>

            {/* Live Unfolded Snowflake Preview */}
            <div
              className={`${
                mobileTab === 'view' ? 'flex' : 'hidden lg:flex'
              } flex-col min-h-[260px] rounded-3xl border-2 border-border overflow-hidden bg-surface-muted/40`}
            >
              <div className="px-4 py-2 border-b border-border flex items-center justify-between bg-surface">
                <span className="text-xs font-black uppercase tracking-widest text-slate-500">
                  <FormattedMessage
                    id="snowflake.panel.unfolded"
                    defaultMessage="Your Snowflake"
                  />
                </span>
                <button
                  type="button"
                  onClick={() => setRotationDeg((prev) => (prev + 30) % 360)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-surface-muted border border-border text-xs font-black text-text hover:border-primary/40 active:scale-95 transition-all"
                >
                  <RotateCw size={13} aria-hidden="true" />
                  <span>
                    <FormattedMessage id="snowflake.action.rotate" defaultMessage="Spin" />
                  </span>
                </button>
              </div>
              <div ref={previewContainerRef} className="flex-1 w-full min-h-0 relative">
                <canvas ref={previewCanvasRef} className="w-full h-full block" />
              </div>
            </div>
          </div>
        </div>
      </ToolPanel>
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  Download,
  Eraser,
  Highlighter,
  Maximize2,
  Minus,
  PenTool,
  Redo2,
  Trash2,
  Undo2,
} from 'lucide-react';
import { HelpSteps, RangeSlider, SettingsSection, SettingsToggle, ToolShell } from '@shared';
import { getCanvasPoint, useIsMobile, useLocalStorage } from '@hooks';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, downloadDataUrl } from '@utils';
import {
  BACKGROUNDS,
  DEFAULT_WHITEBOARD_PREFS,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  PEN_COLORS,
  drawBackground,
  exportCompositeBoard,
  renderStrokesLayer,
} from './Whiteboard/canvas';
import type {
  BoardBackground,
  DrawTool,
  Stroke,
  WhiteboardPrefs,
} from './Whiteboard/types';

const HELP_CONTENT = (
  <HelpSteps prefix="whiteboard" stepCount={4} />
);

const BACKGROUND_LABELS: Record<BoardBackground, { id: string; defaultMessage: string }> = {
  blank: { id: 'whiteboard.bg.blank', defaultMessage: 'Blank' },
  grid: { id: 'whiteboard.bg.grid', defaultMessage: 'Grid' },
  lined: { id: 'whiteboard.bg.lined', defaultMessage: 'Lined' },
  dots: { id: 'whiteboard.bg.dots', defaultMessage: 'Dot Grid' },
  isometric: { id: 'whiteboard.bg.isometric', defaultMessage: 'Isometric' },
  music: { id: 'whiteboard.bg.music', defaultMessage: 'Music Stave' },
};

const SIZE_PRESETS = [
  { label: 'S', value: 3 },
  { label: 'M', value: 6 },
  { label: 'L', value: 12 },
] as const;

const MAX_STROKE_HISTORY = 200;

export const Whiteboard: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile(1024);
  const isDark = settings.theme === 'dark';

  const [prefs, setPrefs] = useLocalStorage<WhiteboardPrefs>(
    'whiteboard_prefs',
    DEFAULT_WHITEBOARD_PREFS
  );
  const [activeTool, setActiveTool] = useState<DrawTool>('pen');
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [redoStack, setRedoStack] = useState<Stroke[]>([]);
  const [activeStroke, setActiveStroke] = useState<Stroke | null>(null);
  const [penOnly, setPenOnly] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const bgCanvasRef = useRef<HTMLCanvasElement>(null);
  const strokeCanvasRef = useRef<HTMLCanvasElement>(null);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const touchPointsRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStateRef = useRef<{
    distance: number;
    zoom: number;
    centerX: number;
    centerY: number;
    panX: number;
    panY: number;
  } | null>(null);

  useEffect(() => {
    const canvas = bgCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    drawBackground(ctx, LOGICAL_WIDTH, LOGICAL_HEIGHT, prefs.background, isDark);
  }, [prefs.background, isDark]);

  useEffect(() => {
    const canvas = strokeCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    const list = activeStroke ? [...strokes, activeStroke] : strokes;
    renderStrokesLayer(ctx, LOGICAL_WIDTH, LOGICAL_HEIGHT, list);
  }, [strokes, activeStroke]);

  const handleUndo = useCallback(() => {
    setStrokes((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [...r.slice(-(MAX_STROKE_HISTORY - 1)), last]);
      return prev.slice(0, -1);
    });
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const nextStroke = prev[prev.length - 1];
      setStrokes((s) => [...s.slice(-(MAX_STROKE_HISTORY - 1)), nextStroke]);
      return prev.slice(0, -1);
    });
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const handleClear = useCallback(() => {
    setStrokes([]);
    setRedoStack([]);
    setActiveStroke(null);
    activeStrokeRef.current = null;
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const handleResetZoom = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const handleReset = useCallback(() => {
    handleClear();
    handleResetZoom();
    setPrefs(DEFAULT_WHITEBOARD_PREFS);
    setActiveTool('pen');
  }, [handleClear, handleResetZoom, setPrefs]);

  const handleSavePng = useCallback(() => {
    const url = exportCompositeBoard(strokes, prefs.background, isDark);
    if (url) {
      downloadDataUrl(url, `whiteboard-${Date.now()}.png`);
      audioEngine.playTick(settings.soundTheme);
    }
  }, [strokes, prefs.background, isDark, settings.soundTheme]);

  const headerActions = useMemo(
    () => (
      <button
        type="button"
        onClick={handleSavePng}
        aria-label={intl.formatMessage({ id: 'whiteboard.action.save', defaultMessage: 'Save PNG' })}
        className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest border-2 border-border bg-surface text-text/80 hover:border-primary/40 transition-all active:scale-95"
      >
        <Download size={14} />
        <span className="hidden sm:inline">
          <FormattedMessage id="whiteboard.action.save" defaultMessage="Save PNG" />
        </span>
      </button>
    ),
    [handleSavePng, intl]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = strokeCanvasRef.current;
    if (!canvas) return;

    if (e.pointerType === 'touch') {
      touchPointsRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touchPointsRef.current.size === 2) {
        // Begin 2-finger pinch-to-zoom & pan; cancel any in-progress touch stroke
        activeStrokeRef.current = null;
        setActiveStroke(null);
        activePointerIdRef.current = null;
        const pts = Array.from(touchPointsRef.current.values());
        pinchStateRef.current = {
          distance: Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)),
          zoom,
          centerX: (pts[0].x + pts[1].x) / 2,
          centerY: (pts[0].y + pts[1].y) / 2,
          panX: pan.x,
          panY: pan.y,
        };
        canvas.setPointerCapture?.(e.pointerId);
        return;
      }
      if (penOnly) {
        return;
      }
    }

    if (activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) {
      return;
    }
    if (pinchStateRef.current) return;

    activePointerIdRef.current = e.pointerId;
    canvas.setPointerCapture?.(e.pointerId);
    const pt = getCanvasPoint(e.clientX, e.clientY, canvas, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    const stroke: Stroke = {
      id: `stroke-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      tool: activeTool,
      color: prefs.penColor,
      size: prefs.strokeSize,
      points: [pt],
    };
    activeStrokeRef.current = stroke;
    setActiveStroke(stroke);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'touch' && touchPointsRef.current.has(e.pointerId)) {
      touchPointsRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinchStateRef.current && touchPointsRef.current.size >= 2) {
        const pts = Array.from(touchPointsRef.current.values());
        const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const cx = (pts[0].x + pts[1].x) / 2;
        const cy = (pts[0].y + pts[1].y) / 2;
        const nextZoom = Math.max(1, Math.min(4, pinchStateRef.current.zoom * (dist / pinchStateRef.current.distance)));
        setZoom(nextZoom);
        setPan({
          x: pinchStateRef.current.panX + (cx - pinchStateRef.current.centerX),
          y: pinchStateRef.current.panY + (cy - pinchStateRef.current.centerY),
        });
        return;
      }
    }

    if (activePointerIdRef.current !== e.pointerId) return;
    const current = activeStrokeRef.current;
    const canvas = strokeCanvasRef.current;
    if (!current || !canvas) return;
    const pt = getCanvasPoint(e.clientX, e.clientY, canvas, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    const updated: Stroke =
      current.tool === 'line'
        ? { ...current, points: [current.points[0], pt] }
        : { ...current, points: [...current.points, pt] };
    activeStrokeRef.current = updated;
    setActiveStroke(updated);
  };

  const commitActiveStroke = (pointerId?: number) => {
    if (pointerId !== undefined) {
      touchPointsRef.current.delete(pointerId);
      strokeCanvasRef.current?.releasePointerCapture?.(pointerId);
    }
    if (touchPointsRef.current.size < 2) {
      pinchStateRef.current = null;
    }
    if (pointerId !== undefined && activePointerIdRef.current !== pointerId) {
      return;
    }
    activePointerIdRef.current = null;
    const current = activeStrokeRef.current;
    if (!current) return;
    activeStrokeRef.current = null;
    setActiveStroke(null);
    setStrokes((prev) => [...prev.slice(-(MAX_STROKE_HISTORY - 1)), current]);
    setRedoStack([]);
  };

  const toolButtons: Array<{ id: DrawTool; icon: React.ReactNode; labelId: string; defaultLabel: string }> = [
    { id: 'pen', icon: <PenTool size={15} />, labelId: 'whiteboard.tool.pen', defaultLabel: 'Pen' },
    { id: 'highlighter', icon: <Highlighter size={15} />, labelId: 'whiteboard.tool.highlight', defaultLabel: 'Highlight' },
    { id: 'line', icon: <Minus size={15} />, labelId: 'whiteboard.tool.line', defaultLabel: 'Line' },
    { id: 'eraser', icon: <Eraser size={15} />, labelId: 'whiteboard.tool.eraser', defaultLabel: 'Eraser' },
  ];

  return (
    <ToolShell
      help={HELP_CONTENT}
      onReset={handleReset}
      actions={headerActions}
      settingsTitle={intl.formatMessage({ id: 'whiteboard.settings.title', defaultMessage: 'Settings' })}
      mobileBaseWidth={540}
      desktopBaseWidth={1140}
      padding={24}
      settings={
        <div className="space-y-6">
          <SettingsSection
            label={<FormattedMessage id="whiteboard.settings.background" defaultMessage="Background" />}
          >
            <div className="grid grid-cols-2 gap-2">
              {BACKGROUNDS.map((bg) => {
                const active = prefs.background === bg;
                return (
                  <button
                    key={bg}
                    type="button"
                    onClick={() => setPrefs((p) => ({ ...p, background: bg }))}
                    className={`py-2.5 px-3 rounded-xl border-2 text-xs font-black transition-all ${
                      active
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface text-text/80 border-border hover:border-primary/40'
                    }`}
                  >
                    <FormattedMessage {...BACKGROUND_LABELS[bg]} />
                  </button>
                );
              })}
            </div>
          </SettingsSection>

          <RangeSlider
            label={<FormattedMessage id="whiteboard.settings.size" defaultMessage="Pen Size" />}
            value={prefs.strokeSize}
            min={2}
            max={18}
            step={1}
            displayValue={`${prefs.strokeSize}px`}
            onChange={(val) => setPrefs((p) => ({ ...p, strokeSize: val }))}
          />

          <SettingsToggle
            label={
              <FormattedMessage id="whiteboard.action.pen_only" defaultMessage="Pen Only" />
            }
            isOn={penOnly}
            onToggle={() => setPenOnly((prev) => !prev)}
          />

          <button
            type="button"
            onClick={handleSavePng}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border-2 border-border bg-surface text-xs font-black uppercase tracking-wider text-text hover:border-primary/40 transition-all"
          >
            <Download size={15} />
            <FormattedMessage id="whiteboard.action.save" defaultMessage="Save PNG" />
          </button>
        </div>
      }
    >
        <div className="w-full h-full flex flex-col gap-3 min-h-0">
          {/* Drawing Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-1.5">
              {toolButtons.map((tb) => {
                const active = activeTool === tb.id;
                return (
                  <button
                    key={tb.id}
                    type="button"
                    onClick={() => setActiveTool(tb.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 text-xs font-black transition-all ${
                      active
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface-muted text-text/80 border-border hover:border-primary/40'
                    }`}
                  >
                    {tb.icon}
                    <FormattedMessage id={tb.labelId} defaultMessage={tb.defaultLabel} />
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {PEN_COLORS.map((color) => {
                  const selected = prefs.penColor === color && activeTool !== 'eraser';
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => {
                        setPrefs((p) => ({ ...p, penColor: color }));
                        if (activeTool === 'eraser') setActiveTool('pen');
                      }}
                      aria-label={`Color ${color}`}
                      style={{ backgroundColor: color }}
                      className={`w-9 h-9 sm:w-7 sm:h-7 rounded-full border-2 transition-transform touch-manipulation ${
                        selected ? 'border-primary scale-110' : 'border-border opacity-85 hover:opacity-100'
                      }`}
                    />
                  );
                })}
              </div>

              {(zoom > 1.01 || Math.abs(pan.x) > 1 || Math.abs(pan.y) > 1) && (
                <button
                  type="button"
                  onClick={handleResetZoom}
                  className="flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-xl border-2 border-primary/40 bg-primary/10 text-primary text-xs font-black touch-manipulation"
                >
                  <Maximize2 size={13} />
                  <FormattedMessage id="whiteboard.action.reset_zoom" defaultMessage="Reset Zoom" />
                </button>
              )}

              <div className="flex items-center gap-1">
                {SIZE_PRESETS.map((sp) => (
                  <button
                    key={sp.label}
                    type="button"
                    onClick={() => setPrefs((p) => ({ ...p, strokeSize: sp.value }))}
                    className={`w-7 h-7 rounded-lg border text-xs font-black ${
                      prefs.strokeSize === sp.value
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface-muted text-text/75 border-border'
                    }`}
                  >
                    {sp.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={strokes.length === 0}
                  aria-label={intl.formatMessage({ id: 'whiteboard.action.undo', defaultMessage: 'Undo' })}
                  className="p-2 rounded-xl border-2 border-border bg-surface-muted text-text disabled:opacity-35 hover:border-primary/40"
                >
                  <Undo2 size={15} />
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={redoStack.length === 0}
                  aria-label={intl.formatMessage({ id: 'whiteboard.action.redo', defaultMessage: 'Redo' })}
                  className="p-2 rounded-xl border-2 border-border bg-surface-muted text-text disabled:opacity-35 hover:border-primary/40"
                >
                  <Redo2 size={15} />
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  disabled={strokes.length === 0}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border-2 border-border bg-surface-muted text-xs font-black text-text/80 disabled:opacity-35 hover:border-rose-300 hover:text-rose-500"
                >
                  <Trash2 size={14} />
                  <FormattedMessage id="whiteboard.action.clear" defaultMessage="Clear" />
                </button>
              </div>
            </div>
          </div>

          {/* Layered Canvas Board */}
          <div className="flex-1 min-h-[260px] flex items-center justify-center overflow-hidden">
            <div
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: 'center center',
              }}
              className={`${
                isMobile ? 'relative w-full h-full max-h-full aspect-[5/3]' : 'relative h-full max-w-full aspect-[5/3]'
              } rounded-2xl border-2 border-border bg-surface overflow-hidden`}
            >
              <canvas
                ref={bgCanvasRef}
                width={LOGICAL_WIDTH}
                height={LOGICAL_HEIGHT}
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              />
              <canvas
                ref={strokeCanvasRef}
                width={LOGICAL_WIDTH}
                height={LOGICAL_HEIGHT}
                data-testid="whiteboard-canvas"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={(e) => commitActiveStroke(e.pointerId)}
                onPointerCancel={(e) => commitActiveStroke(e.pointerId)}
                className="absolute inset-0 w-full h-full touch-none cursor-crosshair"
              />
            </div>
          </div>
        </div>
    </ToolShell>
  );
};

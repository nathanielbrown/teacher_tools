import React, { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import {
  HelpSteps,
  SettingsPanel,
  SettingsToggle,
  RangeSlider,
  PlayPauseHeaderButton,
  ToolPanel,
} from '@shared';
import {
  useAnimationFrame,
  useCanvasResize,
  getCanvasPoint,
  useIsMobile,
  useLocalStorage,
} from '@hooks';
import {
  ThermalBlock,
  ThermalMaterialId,
  ThermalShapeId,
  createInitialBlocks,
  createThermalItem,
  findSpawnPosition,
  getResponsiveSpacing,
  clampBlocksToCanvas,
  hitTestBlock,
  moveBlockWithoutOverlap,
  touchBlocksTogether,
  separateBlocks,
  areBlocksTouching,
  getAvgEnergy,
  getHeatColor,
  stepThermalSimulation,
  drawThermalCanvas,
} from './ThermalConduction/simulation';

const MAX_ITEMS = 8;

interface ItemSummary {
  id: number;
  shape: ThermalShapeId;
  material: ThermalMaterialId;
  avg: number;
}

export const ThermalConduction: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const [newShape, setNewShape] = useState<ThermalShapeId>('rod');
  const [newMaterial, setNewMaterial] = useState<ThermalMaterialId>('copper');
  const [newTemp, setNewTemp] = useState<number>(80);
  const [showArrows, setShowArrows] = useLocalStorage<boolean>('thermal_show_arrows', true);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [selectedId, setSelectedId] = useState<number | null>(1);

  const canvasSizeRef = useRef<{ width: number; height: number }>({ width: 700, height: 420 });
  const spacingRef = useRef<number>(getResponsiveSpacing(700, 420));
  const nextIdRef = useRef<number>(3);
  const blocksRef = useRef<ThermalBlock[]>(createInitialBlocks(700, 420));

  const [itemSummaries, setItemSummaries] = useState<ItemSummary[]>(() => [
    { id: 1, shape: 'square', material: 'copper', avg: 100 },
    { id: 2, shape: 'square', material: 'copper', avg: 5 },
  ]);
  const [isTouching, setIsTouching] = useState<boolean>(false);

  const draggedBlockIdRef = useRef<number | null>(null);
  const dragOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const frameCounterRef = useRef<number>(0);
  const timeSecRef = useRef<number>(0);
  const soundThemeRef = useRef(settings.soundTheme);

  useEffect(() => {
    soundThemeRef.current = settings.soundTheme;
  }, [settings.soundTheme]);

  const simConfigRef = useRef({
    isPlaying,
    showArrows,
    selectedId,
  });

  useEffect(() => {
    simConfigRef.current = {
      isPlaying,
      showArrows,
      selectedId,
    };
  }, [isPlaying, showArrows, selectedId]);

  const syncSummaries = useCallback(() => {
    setItemSummaries(
      blocksRef.current.map((b) => ({
        id: b.id,
        shape: b.shape,
        material: b.material,
        avg: getAvgEnergy(b),
      }))
    );
    setIsTouching(areBlocksTouching(blocksRef.current, spacingRef.current));
  }, []);

  const resetExperiment = useCallback(() => {
    const { width, height } = canvasSizeRef.current;
    spacingRef.current = getResponsiveSpacing(width, height);
    blocksRef.current = createInitialBlocks(width, height);
    nextIdRef.current = 3;
    draggedBlockIdRef.current = null;
    setSelectedId(1);
    syncSummaries();
    audioEngine.playTick(soundThemeRef.current);
  }, [syncSummaries]);

  const handleAddItem = useCallback(() => {
    if (blocksRef.current.length >= MAX_ITEMS) return;
    const { width, height } = canvasSizeRef.current;
    const spacing = spacingRef.current;
    const pos = findSpawnPosition(newShape, blocksRef.current, width, height, spacing);
    const id = nextIdRef.current;
    nextIdRef.current += 1;

    const item = createThermalItem(id, newShape, newMaterial, newTemp, pos.x, pos.y);
    blocksRef.current = [...blocksRef.current, item];
    setSelectedId(id);
    syncSummaries();
    audioEngine.playTick(soundThemeRef.current);
  }, [newShape, newMaterial, newTemp, syncSummaries]);

  const handleRemoveItem = useCallback(
    (idToRemove: number) => {
      blocksRef.current = blocksRef.current.filter((b) => b.id !== idToRemove);
      if (draggedBlockIdRef.current === idToRemove) {
        draggedBlockIdRef.current = null;
      }
      setSelectedId((prev) => {
        if (prev !== idToRemove) return prev;
        return blocksRef.current[0]?.id ?? null;
      });
      syncSummaries();
      audioEngine.playTick(soundThemeRef.current);
    },
    [syncSummaries]
  );

  const handleTouchToggle = useCallback(() => {
    if (blocksRef.current.length < 2) return;
    const { width, height } = canvasSizeRef.current;
    const spacing = spacingRef.current;
    const currentlyTouching = areBlocksTouching(blocksRef.current, spacing);
    blocksRef.current = currentlyTouching
      ? separateBlocks(blocksRef.current, width, height, spacing)
      : touchBlocksTogether(blocksRef.current, width, height, spacing);
    syncSummaries();
    audioEngine.playTick(soundThemeRef.current);
  }, [syncSummaries]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && simConfigRef.current.selectedId !== null) {
        handleRemoveItem(simConfigRef.current.selectedId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRemoveItem]);

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-3">
        <PlayPauseHeaderButton
          isPaused={!isPlaying}
          onToggle={() => {
            setIsPlaying((prev) => !prev);
            audioEngine.playTick(soundThemeRef.current);
          }}
          pausedLabel={<FormattedMessage id="thermalconduction.action.play" defaultMessage="Play" />}
          runningLabel={
            <FormattedMessage id="thermalconduction.action.pause" defaultMessage="Pause" />
          }
        />
      </div>
    ),
    [isPlaying]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: resetExperiment,
    hasConfig: true,
    actions: headerActions,
  });

  useEffect(() => {
    setIsConfigOpen(!isMobile);
  }, [isMobile, setIsConfigOpen]);

  const handleResize = useCallback(
    (width: number, height: number) => {
      if (width < 40 || height < 40) return;
      const prevSize = canvasSizeRef.current;
      canvasSizeRef.current = { width, height };
      const nextSpacing = getResponsiveSpacing(width, height);
      spacingRef.current = nextSpacing;

      if (Math.abs(prevSize.width - width) > 40 || Math.abs(prevSize.height - height) > 40) {
        blocksRef.current = clampBlocksToCanvas(blocksRef.current, width, height, nextSpacing);
      }
      syncSummaries();
    },
    [syncSummaries]
  );

  useCanvasResize(canvasRef, stageRef, handleResize);

  const materialLabels: Record<ThermalMaterialId, string> = useMemo(
    () => ({
      copper: intl.formatMessage({
        id: 'thermalconduction.material.short_copper',
        defaultMessage: 'Metal',
      }),
      glass: intl.formatMessage({
        id: 'thermalconduction.material.short_glass',
        defaultMessage: 'Glass',
      }),
      wood: intl.formatMessage({
        id: 'thermalconduction.material.short_wood',
        defaultMessage: 'Wood',
      }),
    }),
    [intl]
  );

  const tick = useCallback(
    (deltaMs: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { width, height } = canvasSizeRef.current;
      const spacing = spacingRef.current;
      const { isPlaying: playing, showArrows: arrows, selectedId: activeId } = simConfigRef.current;

      if (playing) {
        timeSecRef.current += Math.min(deltaMs, 50) / 1000;
      }

      const step = stepThermalSimulation(blocksRef.current, deltaMs, spacing, playing);

      drawThermalCanvas(
        ctx,
        blocksRef.current,
        width,
        height,
        spacing,
        activeId,
        arrows,
        step,
        timeSecRef.current,
        materialLabels
      );

      frameCounterRef.current += 1;
      if (frameCounterRef.current % 10 === 0) {
        syncSummaries();
      }
    },
    [materialLabels, syncSummaries]
  );

  useAnimationFrame(tick, true);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { x: mx, y: my } = getCanvasPoint(e.clientX, e.clientY, canvas);
    const hit = hitTestBlock(blocksRef.current, mx, my, spacingRef.current);

    if (hit) {
      if (typeof canvas.setPointerCapture === 'function') {
        canvas.setPointerCapture(e.pointerId);
      }
      draggedBlockIdRef.current = hit.id;
      dragOffsetRef.current = { x: mx - hit.x, y: my - hit.y };
      setSelectedId(hit.id);
      audioEngine.playTick(soundThemeRef.current);
    } else {
      setSelectedId(null);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const draggedId = draggedBlockIdRef.current;
    if (draggedId === null || !canvas) return;
    const currentBlock = blocksRef.current.find((b) => b.id === draggedId);
    if (!currentBlock) return;

    const { x: mx, y: my } = getCanvasPoint(e.clientX, e.clientY, canvas);
    const { width, height } = canvasSizeRef.current;
    const spacing = spacingRef.current;

    const nextPos = moveBlockWithoutOverlap(
      draggedId,
      currentBlock.x,
      currentBlock.y,
      mx - dragOffsetRef.current.x,
      my - dragOffsetRef.current.y,
      blocksRef.current,
      width,
      height,
      spacing
    );

    blocksRef.current = blocksRef.current.map((b) =>
      b.id === draggedId ? { ...b, x: nextPos.x, y: nextPos.y } : b
    );
    syncSummaries();
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (
      canvas &&
      typeof canvas.hasPointerCapture === 'function' &&
      canvas.hasPointerCapture(e.pointerId)
    ) {
      canvas.releasePointerCapture(e.pointerId);
    }
    draggedBlockIdRef.current = null;
  };

  const overallAvg =
    itemSummaries.length > 0
      ? Math.round(itemSummaries.reduce((sum, item) => sum + item.avg, 0) / itemSummaries.length)
      : 0;

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 lg:gap-6 h-full w-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'thermalconduction.config.title',
          defaultMessage: 'Heat Settings',
        })}
        compact
      >
        <div className="space-y-4">
          {/* Add Item Section */}
          <div className="p-4 rounded-2xl bg-surface border-2 border-border space-y-3">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
              <FormattedMessage id="thermalconduction.config.add_section" defaultMessage="Add Item" />
            </span>

            {/* Shape Picker */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">
                <FormattedMessage id="thermalconduction.config.shape" defaultMessage="Shape" />
              </span>
              <div className="grid grid-cols-5 gap-1.5">
                {SHAPE_OPTIONS.map((opt) => {
                  const isActive = newShape === opt.id;
                  const label = intl.formatMessage({
                    id: opt.labelId,
                    defaultMessage: opt.defaultLabel,
                  });
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      title={label}
                      aria-label={label}
                      onClick={() => setNewShape(opt.id)}
                      className={`flex flex-col items-center justify-center p-2 rounded-xl border-2 transition-all active:scale-95 ${
                        isActive
                          ? 'bg-primary text-white border-primary'
                          : 'bg-surface-muted text-text border-border hover:border-primary/40'
                      }`}
                    >
                      <ShapePreviewSvg shape={opt.id} />
                    </button>
                  );
                })}
              </div>
              <p className="text-xs font-bold text-primary">
                <FormattedMessage
                  id={SHAPE_OPTIONS.find((s) => s.id === newShape)?.labelId ?? 'thermalconduction.shape.square'}
                  defaultMessage={
                    SHAPE_OPTIONS.find((s) => s.id === newShape)?.defaultLabel ?? 'Square'
                  }
                />
              </p>
            </div>

            {/* Material Picker */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">
                <FormattedMessage
                  id="thermalconduction.config.material"
                  defaultMessage="Material"
                />
              </span>
              <div className="grid grid-cols-1 gap-1.5">
                {MATERIAL_OPTIONS.map((opt) => {
                  const isActive = newMaterial === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setNewMaterial(opt.id)}
                      className={`flex items-center justify-between px-3 py-2 rounded-xl border-2 text-xs font-black uppercase tracking-wider transition-all active:scale-[0.99] ${
                        isActive
                          ? 'bg-primary text-white border-primary'
                          : 'bg-surface-muted text-text border-border hover:border-primary/40'
                      }`}
                    >
                      <FormattedMessage id={opt.labelId} defaultMessage={opt.defaultLabel} />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Start Temp Slider */}
            <RangeSlider
              label={
                <FormattedMessage
                  id="thermalconduction.config.start_temp"
                  defaultMessage="Start Temp"
                />
              }
              value={newTemp}
              min={0}
              max={100}
              step={5}
              displayValue={`${newTemp}°C`}
              accentColorClass={newTemp >= 50 ? 'bg-rose-500' : 'bg-sky-500'}
              onChange={(val) => setNewTemp(Math.round(val))}
            />

            <button
              type="button"
              disabled={itemSummaries.length >= MAX_ITEMS}
              onClick={handleAddItem}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-primary text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-40 active:scale-95 transition-transform"
            >
              <Plus size={16} aria-hidden="true" />
              <FormattedMessage id="thermalconduction.action.add_item" defaultMessage="Add Item" />
            </button>
          </div>

          <SettingsToggle
            label={
              <FormattedMessage
                id="thermalconduction.config.show_arrows"
                defaultMessage="Heat Arrows"
              />
            }
            isOn={showArrows}
            onToggle={() => setShowArrows((prev) => !prev)}
          />
        </div>
      </SettingsPanel>

      {/* Main Lab Stage */}
      <ToolPanel scalable={false} contentClassName="p-3 sm:p-5 gap-3 overflow-y-auto lg:overflow-hidden">
        {/* Top Action & Average Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="px-3.5 py-2 rounded-2xl bg-info-bg border-2 border-info-border flex items-center gap-2">
            <span className="text-[11px] font-black text-info uppercase tracking-wider">
              <FormattedMessage id="thermalconduction.hud.average" defaultMessage="Average" />
            </span>
            <span className="text-lg font-black text-info tabular-nums">{overallAvg}°C</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={itemSummaries.length < 2}
              onClick={handleTouchToggle}
              className={`min-h-[42px] px-3.5 py-2 rounded-2xl border-2 font-black text-xs uppercase tracking-wider transition-all active:scale-95 disabled:opacity-40 ${
                isTouching
                  ? 'bg-warning-bg border-warning-border text-warning'
                  : 'bg-primary border-primary text-white'
              }`}
            >
              {isTouching ? (
                <FormattedMessage id="thermalconduction.action.separate" defaultMessage="Separate" />
              ) : (
                <FormattedMessage id="thermalconduction.action.touch" defaultMessage="Touch Blocks" />
              )}
            </button>

            <button
              type="button"
              disabled={selectedId === null}
              onClick={() => selectedId !== null && handleRemoveItem(selectedId)}
              className="min-h-[42px] px-3.5 py-2 rounded-2xl border-2 border-caution-border bg-caution-bg text-caution font-black text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-40"
            >
              <Trash2 size={14} aria-hidden="true" />
              <FormattedMessage id="thermalconduction.action.remove" defaultMessage="Remove" />
            </button>
          </div>
        </div>

        {/* Active Items Strip */}
        {itemSummaries.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 shrink-0 custom-scrollbar">
            {itemSummaries.map((item) => {
              const isSelected = item.id === selectedId;
              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedId(item.id)}
                  className={`shrink-0 flex items-center gap-2 pl-2.5 pr-1.5 py-1.5 rounded-xl border-2 cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-primary/10 border-primary text-text'
                      : 'bg-surface-muted border-border text-text/80 hover:border-primary/30'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: getHeatColor(item.avg) }}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-black whitespace-nowrap tabular-nums">
                    {materialLabels[item.material]} • {Math.round(item.avg)}°C
                  </span>
                  <button
                    type="button"
                    aria-label={`${intl.formatMessage({
                      id: 'thermalconduction.action.remove',
                      defaultMessage: 'Remove',
                    })} ${materialLabels[item.material]}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveItem(item.id);
                    }}
                    className="p-2 min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-slate-400 hover:text-caution hover:bg-caution-bg transition-colors"
                  >
                    <X size={12} strokeWidth={3} aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Simulation Canvas */}
        <div
          ref={stageRef}
          className="flex-1 min-h-[240px] rounded-3xl border-4 border-border bg-[#0f172a] relative overflow-hidden cursor-grab active:cursor-grabbing"
        >
          <canvas
            ref={canvasRef}
            className="block w-full h-full touch-none"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
          />
          {itemSummaries.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center p-6 pointer-events-none text-center">
              <p className="text-sm font-black uppercase tracking-wider text-white/60">
                <FormattedMessage
                  id="thermalconduction.status.empty"
                  defaultMessage="Add an item from Settings to begin"
                />
              </p>
            </div>
          )}
        </div>

        {/* Mobile Inline Quick Add Controls */}
        {isMobile && (
          <div className="shrink-0 flex flex-col sm:flex-row sm:items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-surface-muted border-2 border-border">
            <div className="flex-1 min-w-0">
              <RangeSlider
                label={
                  <FormattedMessage
                    id="thermalconduction.config.start_temp"
                    defaultMessage="Start Temp"
                  />
                }
                value={newTemp}
                min={0}
                max={100}
                step={5}
                displayValue={`${newTemp}°C`}
                accentColorClass={newTemp >= 50 ? 'bg-rose-500' : 'bg-sky-500'}
                onChange={(val) => setNewTemp(Math.round(val))}
              />
            </div>
            <button
              type="button"
              disabled={itemSummaries.length >= MAX_ITEMS}
              onClick={handleAddItem}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-primary text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 disabled:opacity-40 active:scale-95 transition-transform shrink-0 touch-manipulation"
            >
              <Plus size={16} aria-hidden="true" />
              <FormattedMessage id="thermalconduction.action.add_item" defaultMessage="Add Item" />
            </button>
          </div>
        )}

        <p className="text-center text-xs font-bold text-slate-400 shrink-0">
          <FormattedMessage
            id="thermalconduction.status.drag_hint"
            defaultMessage="Drag the shapes together to watch heat flow"
          />
        </p>
      </ToolPanel>
    </div>
  );
};

// Subcomponents
const ShapePreviewSvg: React.FC<{ shape: ThermalShapeId }> = ({ shape }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    {shape === 'square' && <rect x="4" y="4" width="16" height="16" rx="2" />}
    {shape === 'rod' && <rect x="2" y="8" width="20" height="8" rx="2" />}
    {shape === 'circle' && <circle cx="12" cy="12" r="9" />}
    {shape === 'lshape' && <path d="M5 3h6v12h8v6H5z" />}
    {shape === 'ring' && <path fillRule="evenodd" d="M4 4h16v16H4V4zm4 4v8h8V8H8z" />}
  </svg>
);

// Static Content
interface ShapeOption {
  id: ThermalShapeId;
  labelId: string;
  defaultLabel: string;
}

const SHAPE_OPTIONS: readonly ShapeOption[] = [
  { id: 'square', labelId: 'thermalconduction.shape.square', defaultLabel: 'Square' },
  { id: 'rod', labelId: 'thermalconduction.shape.rod', defaultLabel: 'Rod' },
  { id: 'circle', labelId: 'thermalconduction.shape.circle', defaultLabel: 'Circle' },
  { id: 'lshape', labelId: 'thermalconduction.shape.lshape', defaultLabel: 'L-Shape' },
  { id: 'ring', labelId: 'thermalconduction.shape.ring', defaultLabel: 'Ring' },
];

interface MaterialOption {
  id: ThermalMaterialId;
  labelId: string;
  defaultLabel: string;
}

const MATERIAL_OPTIONS: readonly MaterialOption[] = [
  { id: 'copper', labelId: 'thermalconduction.material.copper', defaultLabel: 'Metal (Fast)' },
  { id: 'glass', labelId: 'thermalconduction.material.glass', defaultLabel: 'Glass (Medium)' },
  { id: 'wood', labelId: 'thermalconduction.material.wood', defaultLabel: 'Wood (Slow)' },
];

const HELP_CONTENT = (
  <HelpSteps prefix="thermalconduction" stepCount={3} />
);

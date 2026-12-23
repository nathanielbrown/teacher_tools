import React, { useCallback, useRef } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Eye, EyeOff, Minus, Plus, RotateCcw, Shuffle } from 'lucide-react';
import { HelpSteps, SettingsSection, SettingsToggle, ToolShell } from '@shared';
import { useLocalStorage } from '@hooks';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import {
  applyTenFrameQuickDelta,
  buildRandomNumberState,
  createDefaultTenFrameState,
  createEmptyCells,
  getRekenrekCounts,
  getTenFrameCounts,
  setRekenrekRowFromBeadClick,
} from './TenFrame/math';
import type {
  CounterColor,
  FrameCount,
  ManipulativeMode,
  TenFrameState,
} from './TenFrame/types';

const HELP_CONTENT = (
  <HelpSteps prefix="tenframe" stepCount={4} />
);

export const TenFrame: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();

  const [state, setState] = useLocalStorage<TenFrameState>(
    'ten_frame_state',
    createDefaultTenFrameState()
  );
  const paintRef = useRef<{
    pointerId: number | null;
    startIdx: number | null;
    targetColor: CounterColor | null;
    hasDragged: boolean;
    lastPaintedIdx: number | null;
  }>({ pointerId: null, startIdx: null, targetColor: null, hasDragged: false, lastPaintedIdx: null });
  const rodDragRef = useRef<{
    pointerId: number | null;
    rowIdx: 0 | 1 | null;
    startX: number;
    moved: boolean;
  }>({ pointerId: null, rowIdx: null, startX: 0, moved: false });

  const handleReset = useCallback(() => {
    setState(createDefaultTenFrameState());
    audioEngine.playTick(settings.soundTheme);
  }, [setState, settings.soundTheme]);

  const frameCounts = getTenFrameCounts(state.cells, state.frameCount);
  const rekenrekCounts = getRekenrekCounts(state.rekenrekRows, state.frameCount);
  const activeTotal =
    state.mode === 'tenframe' ? frameCounts.total : rekenrekCounts.total;

  const handleCellClick = (cellIdx: number) => {
    if (paintRef.current.hasDragged) {
      paintRef.current.hasDragged = false;
      return;
    }
    setState((prev) => {
      const next = [...prev.cells];
      if (next[cellIdx] === prev.activeColor) {
        next[cellIdx] = null;
      } else {
        next[cellIdx] = prev.activeColor;
      }
      return { ...prev, cells: next };
    });
    audioEngine.playTick(settings.soundTheme);
  };

  const handleCellPointerDown = (cellIdx: number, e: React.PointerEvent<HTMLButtonElement>) => {
    const targetColor: CounterColor | null =
      state.cells[cellIdx] === state.activeColor ? null : state.activeColor;
    paintRef.current = {
      pointerId: e.pointerId,
      startIdx: cellIdx,
      targetColor,
      hasDragged: false,
      lastPaintedIdx: null,
    };
  };

  const handleFramePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const paint = paintRef.current;
    if (paint.pointerId !== e.pointerId || paint.startIdx === null) return;
    if (typeof document.elementFromPoint !== 'function') return;
    const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-cell-idx]');
    if (!hit) return;
    const idxStr = hit.getAttribute('data-cell-idx');
    const hoveredIdx = idxStr !== null ? Number(idxStr) : NaN;
    if (!Number.isFinite(hoveredIdx)) return;

    if (!paint.hasDragged) {
      if (hoveredIdx === paint.startIdx) return;
      paint.hasDragged = true;
      const startIdx = paint.startIdx;
      const targetColor = paint.targetColor;
      setState((prev) => {
        const next = [...prev.cells];
        next[startIdx] = targetColor;
        next[hoveredIdx] = targetColor;
        return { ...prev, cells: next };
      });
      paint.lastPaintedIdx = hoveredIdx;
      audioEngine.playTick(settings.soundTheme);
      return;
    }

    if (paint.lastPaintedIdx !== hoveredIdx) {
      const targetColor = paint.targetColor;
      setState((prev) => {
        if (prev.cells[hoveredIdx] === targetColor) return prev;
        const next = [...prev.cells];
        next[hoveredIdx] = targetColor;
        return { ...prev, cells: next };
      });
      paint.lastPaintedIdx = hoveredIdx;
    }
  };

  const handleFramePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (paintRef.current.pointerId === e.pointerId) {
      paintRef.current.pointerId = null;
      paintRef.current.startIdx = null;
      paintRef.current.lastPaintedIdx = null;
    }
  };

  const handleQuickFill = (count: number) => {
    setState((prev) => {
      const next = createEmptyCells();
      for (let i = 0; i < Math.min(count, prev.frameCount * 10); i++) {
        next[i] = prev.activeColor;
      }
      return {
        ...prev,
        cells: next,
        rekenrekRows:
          prev.frameCount === 1
            ? [Math.min(10, count), 0]
            : [Math.min(10, count), Math.max(0, count - 10)],
      };
    });
    audioEngine.playTick(settings.soundTheme);
  };

  const handleClear = () => {
    setState((prev) => ({
      ...prev,
      cells: createEmptyCells(),
      rekenrekRows: [0, 0],
    }));
    audioEngine.playTick(settings.soundTheme);
  };

  const handleRandom = () => {
    const next = buildRandomNumberState(state.mode, state.frameCount);
    setState((prev) => ({
      ...prev,
      cells: next.cells,
      rekenrekRows: next.rekenrekRows,
    }));
    audioEngine.playTick(settings.soundTheme);
  };

  const handleBeadClick = (rowIdx: 0 | 1, beadIdx: number) => {
    if (rodDragRef.current.moved) {
      rodDragRef.current.moved = false;
      return;
    }
    setState((prev) => {
      const nextRows: [number, number] = [...prev.rekenrekRows] as [number, number];
      nextRows[rowIdx] = setRekenrekRowFromBeadClick(nextRows[rowIdx], beadIdx);
      return { ...prev, rekenrekRows: nextRows };
    });
    audioEngine.playTick(settings.soundTheme);
  };

  const handleRodPointerDown = (rowIdx: 0 | 1, e: React.PointerEvent<HTMLDivElement>) => {
    rodDragRef.current = {
      pointerId: e.pointerId,
      rowIdx,
      startX: e.clientX,
      moved: false,
    };
  };

  const handleRodPointerMove = (rowIdx: 0 | 1, e: React.PointerEvent<HTMLDivElement>) => {
    const drag = rodDragRef.current;
    if (drag.pointerId !== e.pointerId || drag.rowIdx !== rowIdx) return;
    if (!drag.moved && Math.abs(e.clientX - drag.startX) <= 10) return;
    if (!drag.moved) {
      drag.moved = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic events without pointer capture
      }
    }
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const nextCount = Math.max(
      0,
      Math.min(10, Math.round(((e.clientX - rect.left) / rect.width) * 10))
    );
    setState((prev) => {
      if (prev.rekenrekRows[rowIdx] === nextCount) return prev;
      const nextRows: [number, number] = [...prev.rekenrekRows] as [number, number];
      nextRows[rowIdx] = nextCount;
      audioEngine.playTick(settings.soundTheme);
      return { ...prev, rekenrekRows: nextRows };
    });
  };

  const handleRodPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (rodDragRef.current.pointerId === e.pointerId) {
      rodDragRef.current.pointerId = null;
      rodDragRef.current.rowIdx = null;
    }
  };

  const adjustRod = (rowIdx: 0 | 1, delta: number) => {
    setState((prev) => {
      const nextRows: [number, number] = [...prev.rekenrekRows] as [number, number];
      nextRows[rowIdx] = Math.max(0, Math.min(10, nextRows[rowIdx] + delta));
      return { ...prev, rekenrekRows: nextRows };
    });
    audioEngine.playTick(settings.soundTheme);
  };

  const renderFrame = (frameIndex: number) => {
    const start = frameIndex * 10;
    return (
      <div
        key={`frame-${frameIndex}`}
        data-testid={`ten-frame-grid-${frameIndex}`}
        onPointerMove={handleFramePointerMove}
        onPointerUp={handleFramePointerEnd}
        onPointerCancel={handleFramePointerEnd}
        className="w-full max-w-xl grid grid-cols-5 gap-2 sm:gap-3 p-3 sm:p-4 rounded-3xl border-4 border-text/75 bg-surface-muted touch-none select-none"
      >
        {Array.from({ length: 10 }).map((_, offset) => {
          const idx = start + offset;
          const cell = state.cells[idx];
          return (
            <button
              key={`cell-${idx}`}
              type="button"
              data-cell-idx={idx}
              data-testid={`tenframe-cell-${idx}`}
              onPointerDown={(e) => handleCellPointerDown(idx, e)}
              onClick={() => handleCellClick(idx)}
              aria-label={`Cell ${idx + 1}`}
              className="aspect-square rounded-2xl border-2 border-border bg-surface flex items-center justify-center transition-colors hover:border-primary/50"
            >
              {cell && (
                <span
                  data-testid={`counter-${cell}-${idx}`}
                  className={`w-[72%] h-[72%] rounded-full border-2 ${
                    cell === 'red'
                      ? 'bg-rose-500 border-rose-700'
                      : 'bg-amber-400 border-amber-600'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>
    );
  };

  const renderRekenrekRod = (rowIdx: 0 | 1) => {
    const leftCount = state.rekenrekRows[rowIdx];
    const rightCount = 10 - leftCount;

    return (
      <div
        key={`rod-${rowIdx}`}
        data-testid={`rekenrek-rod-${rowIdx}`}
        className="w-full max-w-2xl flex items-center gap-2 sm:gap-3"
      >
        <button
          type="button"
          onClick={() => adjustRod(rowIdx, -1)}
          disabled={leftCount === 0}
          aria-label={`Decrease rod ${rowIdx + 1}`}
          className="p-2 rounded-xl border-2 border-border bg-surface text-text disabled:opacity-35"
        >
          <Minus size={15} />
        </button>

        <div
          data-rod-track={rowIdx}
          onPointerDown={(e) => handleRodPointerDown(rowIdx, e)}
          onPointerMove={(e) => handleRodPointerMove(rowIdx, e)}
          onPointerUp={handleRodPointerEnd}
          onPointerCancel={handleRodPointerEnd}
          className="flex-1 relative h-14 sm:h-16 rounded-2xl border-4 border-text/75 bg-surface-muted px-2 sm:px-3 flex items-center justify-between overflow-hidden touch-none select-none"
        >
          <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-1.5 bg-text/30 pointer-events-none" />

          {/* Left side beads */}
          <div className="flex items-center gap-1 sm:gap-1.5 z-10">
            {Array.from({ length: leftCount }).map((_, beadIdx) => (
              <button
                key={`l-${beadIdx}`}
                type="button"
                data-testid={`rekenrek-bead-${rowIdx}-${beadIdx}`}
                onClick={() => handleBeadClick(rowIdx, beadIdx)}
                aria-label={`Bead ${beadIdx + 1}`}
                className={`w-8 h-10 sm:w-9 sm:h-11 rounded-full border-2 transition-transform active:scale-95 touch-manipulation ${
                  beadIdx < 5
                    ? 'bg-rose-500 border-rose-700'
                    : 'bg-slate-100 border-slate-600'
                }`}
              />
            ))}
          </div>

          {/* Right side beads */}
          <div className="flex items-center gap-1 sm:gap-1.5 z-10">
            {Array.from({ length: rightCount }).map((_, offset) => {
              const beadIdx = leftCount + offset;
              return (
                <button
                  key={`r-${beadIdx}`}
                  type="button"
                  data-testid={`rekenrek-bead-${rowIdx}-${beadIdx}`}
                  onClick={() => handleBeadClick(rowIdx, beadIdx)}
                  aria-label={`Bead ${beadIdx + 1}`}
                  className={`w-8 h-10 sm:w-9 sm:h-11 rounded-full border-2 transition-transform active:scale-95 touch-manipulation ${
                    beadIdx < 5
                      ? 'bg-rose-500 border-rose-700'
                      : 'bg-slate-100 border-slate-600'
                  }`}
                />
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => adjustRod(rowIdx, 1)}
          disabled={leftCount === 10}
          aria-label={`Increase rod ${rowIdx + 1}`}
          className="p-2 rounded-xl border-2 border-border bg-surface text-text disabled:opacity-35"
        >
          <Plus size={15} />
        </button>
      </div>
    );
  };

  return (
    <ToolShell
      help={HELP_CONTENT}
      onReset={handleReset}
      actions={null}
      settingsTitle={intl.formatMessage({ id: 'tenframe.settings.title', defaultMessage: 'Settings' })}
      mobileBaseWidth={540}
      desktopBaseWidth={1140}
      padding={24}
      settings={
        <div className="space-y-6">
          <SettingsSection
            label={<FormattedMessage id="tenframe.settings.mode" defaultMessage="Tool" />}
          >
            <div className="grid grid-cols-2 gap-2">
              {(['tenframe', 'rekenrek'] as ManipulativeMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setState((p) => ({ ...p, mode: m }))}
                  className={`py-2.5 px-3 rounded-xl border-2 text-xs font-black transition-all ${
                    state.mode === m
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text/80 border-border'
                  }`}
                >
                  {m === 'tenframe' ? (
                    <FormattedMessage id="tenframe.mode.tenframe" defaultMessage="Ten Frame" />
                  ) : (
                    <FormattedMessage id="tenframe.mode.rekenrek" defaultMessage="Rekenrek" />
                  )}
                </button>
              ))}
            </div>
          </SettingsSection>

          <SettingsSection
            label={<FormattedMessage id="tenframe.settings.max" defaultMessage="Count Up To" />}
          >
            <div className="grid grid-cols-2 gap-2">
              {([1, 2] as FrameCount[]).map((fc) => (
                <button
                  key={fc}
                  type="button"
                  onClick={() => setState((p) => ({ ...p, frameCount: fc }))}
                  className={`py-2.5 rounded-xl border-2 text-xs font-black ${
                    state.frameCount === fc
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text/80 border-border'
                  }`}
                >
                  {fc * 10}
                </button>
              ))}
            </div>
          </SettingsSection>

          <div className="space-y-3">
            <SettingsToggle
              label={<FormattedMessage id="tenframe.settings.show_total" defaultMessage="Show Total" />}
              isOn={state.showTotal}
              onToggle={() => setState((p) => ({ ...p, showTotal: !p.showTotal }))}
            />
            <SettingsToggle
              label={<FormattedMessage id="tenframe.settings.show_equation" defaultMessage="Show Equation" />}
              isOn={state.showEquation}
              onToggle={() => setState((p) => ({ ...p, showEquation: !p.showEquation }))}
            />
          </div>
        </div>
      }
    >
        <div className="w-full h-full flex flex-col gap-4 min-h-0">
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              {(['tenframe', 'rekenrek'] as ManipulativeMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setState((p) => ({ ...p, mode: m }))}
                  className={`px-3 py-1.5 rounded-xl border-2 text-xs font-black transition-all ${
                    state.mode === m
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface-muted text-text/80 border-border hover:border-primary/40'
                  }`}
                >
                  {m === 'tenframe' ? (
                    <FormattedMessage id="tenframe.mode.tenframe" defaultMessage="Ten Frame" />
                  ) : (
                    <FormattedMessage id="tenframe.mode.rekenrek" defaultMessage="Rekenrek" />
                  )}
                </button>
              ))}

              <div className="flex items-center gap-1 ml-1">
                {([1, 2] as FrameCount[]).map((fc) => (
                  <button
                    key={fc}
                    type="button"
                    onClick={() => setState((p) => ({ ...p, frameCount: fc }))}
                    className={`px-3 py-1.5 rounded-xl border-2 text-xs font-black ${
                      state.frameCount === fc
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface-muted text-text/80 border-border'
                    }`}
                  >
                    {fc * 10}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRandom}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 border-border bg-surface-muted text-xs font-black text-text hover:border-primary/40"
              >
                <Shuffle size={14} />
                <FormattedMessage id="tenframe.action.random" defaultMessage="Random" />
              </button>

              <button
                type="button"
                onClick={() => setState((p) => ({ ...p, showTotal: !p.showTotal }))}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 border-border bg-surface-muted text-xs font-black text-text/80 hover:border-primary/40"
              >
                {state.showTotal ? <EyeOff size={14} /> : <Eye size={14} />}
                {state.showTotal ? (
                  <FormattedMessage id="tenframe.action.hide" defaultMessage="Hide Total" />
                ) : (
                  <FormattedMessage id="tenframe.action.show" defaultMessage="Show Total" />
                )}
              </button>

              <button
                type="button"
                onClick={handleClear}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 border-border bg-surface-muted text-xs font-black text-text/80 hover:border-rose-300 hover:text-rose-500"
              >
                <RotateCcw size={14} />
                <FormattedMessage id="tenframe.action.clear" defaultMessage="Clear" />
              </button>
            </div>
          </div>

          {/* Interactive Stage */}
          <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-4 overflow-y-auto py-2">
            {state.mode === 'tenframe' ? (
              <>
                <div className="w-full flex flex-col items-center gap-4">
                  {renderFrame(0)}
                  {state.frameCount === 2 && renderFrame(1)}
                </div>

                {/* Counter Palette & Quick Add */}
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {(['red', 'yellow'] as CounterColor[]).map((color) => {
                    const active = state.activeColor === color;
                    return (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setState((p) => ({ ...p, activeColor: color }))}
                        aria-label={
                          color === 'red'
                            ? intl.formatMessage({ id: 'tenframe.color.red', defaultMessage: 'Red' })
                            : intl.formatMessage({ id: 'tenframe.color.yellow', defaultMessage: 'Yellow' })
                        }
                        className={`flex items-center gap-2 px-3.5 py-2 rounded-2xl border-2 text-xs font-black transition-all ${
                          active
                            ? 'border-primary bg-primary/10 text-text'
                            : 'border-border bg-surface-muted text-text/75'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded-full border ${
                            color === 'red'
                              ? 'bg-rose-500 border-rose-700'
                              : 'bg-amber-400 border-amber-600'
                          }`}
                        />
                        {color === 'red' ? (
                          <FormattedMessage id="tenframe.color.red" defaultMessage="Red" />
                        ) : (
                          <FormattedMessage id="tenframe.color.yellow" defaultMessage="Yellow" />
                        )}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() =>
                      setState((p) => ({
                        ...p,
                        cells: applyTenFrameQuickDelta(
                          p.cells,
                          p.frameCount,
                          -1,
                          p.activeColor
                        ),
                      }))
                    }
                    className="px-3 py-2 rounded-2xl border-2 border-border bg-surface-muted text-xs font-black text-text"
                  >
                    -1
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setState((p) => ({
                        ...p,
                        cells: applyTenFrameQuickDelta(
                          p.cells,
                          p.frameCount,
                          1,
                          p.activeColor
                        ),
                      }))
                    }
                    className="px-3 py-2 rounded-2xl border-2 border-border bg-surface-muted text-xs font-black text-text"
                  >
                    +1
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickFill(5)}
                    className="px-3 py-2 rounded-2xl border-2 border-border bg-surface-muted text-xs font-black text-text/80"
                  >
                    5
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickFill(10)}
                    className="px-3 py-2 rounded-2xl border-2 border-border bg-surface-muted text-xs font-black text-text/80"
                  >
                    10
                  </button>
                </div>
              </>
            ) : (
              <div className="w-full flex flex-col items-center gap-4">
                {renderRekenrekRod(0)}
                {state.frameCount === 2 && renderRekenrekRod(1)}
              </div>
            )}
          </div>

          {/* Live Readout Footer */}
          <div className="flex flex-wrap items-center justify-center gap-4 px-5 py-3 rounded-2xl bg-surface-muted border-2 border-border shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-text/55">
                <FormattedMessage id="tenframe.readout.total" defaultMessage="Total:" />
              </span>
              <span
                data-testid="tenframe-total"
                className="text-2xl sm:text-3xl font-black text-primary tabular-nums"
              >
                {state.showTotal ? activeTotal : '?'}
              </span>
            </div>

            {state.showEquation && state.showTotal && (
              <div
                data-testid="tenframe-equation"
                className="px-3.5 py-1 rounded-xl bg-surface border border-border text-sm sm:text-base font-black text-text tabular-nums"
              >
                {state.mode === 'tenframe'
                  ? `${frameCounts.red} + ${frameCounts.yellow} = ${frameCounts.total}`
                  : state.frameCount === 1
                  ? `${rekenrekCounts.top} + ${rekenrekCounts.remaining} = 10`
                  : `${rekenrekCounts.top} + ${rekenrekCounts.bottom} = ${rekenrekCounts.total}`}
              </div>
            )}
          </div>
        </div>
    </ToolShell>
  );
};

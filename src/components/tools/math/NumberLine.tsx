import React, { useState, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence, PanInfo, TapInfo } from 'framer-motion';
import { Eye, EyeOff, MousePointer2 } from 'lucide-react';
import { FormattedMessage } from 'react-intl';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { useIsMobile, useLocalStorage } from '@hooks';
import { TOOL_PALETTE } from '@data/palettes';
import { audioEngine, getSvgPoint } from '@utils';
import { ToolPanel, SettingsPanel, HelpSteps } from '@shared';

interface RangeState {
  start: number | string;
  end: number | string;
}

interface NumberPin {
  value: number;
  color: string;
}

interface NumberJump {
  start: number;
  end: number;
  color: string;
}

const WIDTH = 1200;
const HEIGHT = 400;
const PADDING = 80;
const LINE_Y = HEIGHT / 2 + 50;

const HELP_CONTENT = (
  <HelpSteps
    titleId="numberline.help.title"
    titleDefault="Number Line"
    steps={[
      {
        id: 'numberline.help.step1',
        defaultMessage: 'Set your numbers in the settings.',
        badgeClassName: 'bg-primary/5 text-primary',
      },
      {
        id: 'numberline.help.step2',
        defaultMessage: 'Click on any number to add a pin.',
        badgeClassName: 'bg-primary/5 text-primary',
      },
      {
        id: 'numberline.help.step3',
        defaultMessage: 'Drag from one number to another to make a jump.',
        badgeClassName: 'bg-primary/5 text-primary',
      },
      {
        id: 'numberline.help.step4',
        defaultMessage: 'Click a pin or jump to remove it.',
        badgeClassName: 'bg-primary/5 text-primary',
      },
    ]}
  />
);

const getX = (val: number, rangeStart: number, rangeEnd: number) => {
  const totalRange = rangeEnd - rangeStart;
  if (totalRange <= 0) return PADDING + (WIDTH - 2 * PADDING) / 2;
  const progress = (val - rangeStart) / totalRange;
  return PADDING + progress * (WIDTH - 2 * PADDING);
};

const getValueFromX = (svgX: number, rangeStart: number, rangeEnd: number, step: number) => {
  const totalWidth = WIDTH - 2 * PADDING;
  const progress = (svgX - PADDING) / totalWidth;
  const rawVal = rangeStart + progress * (rangeEnd - rangeStart);
  const snapped = Math.round((rawVal - rangeStart) / step) * step + rangeStart;
  return parseFloat(snapped.toFixed(2));
};

interface JumpArcProps {
  start: number;
  end: number;
  rangeStart: number;
  rangeEnd: number;
  color: string;
  isPreview?: boolean;
  onRemove?: () => void;
}

const JumpArc: React.FC<JumpArcProps> = ({
  start,
  end,
  rangeStart,
  rangeEnd,
  color,
  isPreview = false,
  onRemove,
}) => {
  const x1 = getX(start, rangeStart, rangeEnd);
  const x2 = getX(end, rangeStart, rangeEnd);
  const radius = Math.abs(x2 - x1) / 2;
  const centerX = (x1 + x2) / 2;
  const isPositive = end > start;
  const pathHeight = Math.max(radius * 0.7, 40);
  const path = `M ${x1} ${LINE_Y} A ${radius} ${pathHeight} 0 0 ${isPositive ? 1 : 0} ${x2} ${LINE_Y}`;
  const arrowPath = isPositive
    ? `M ${x2 - 16} ${LINE_Y - 16} L ${x2} ${LINE_Y} L ${x2 - 16} ${LINE_Y + 16}`
    : `M ${x2 + 16} ${LINE_Y - 16} L ${x2} ${LINE_Y} L ${x2 + 16} ${LINE_Y + 16}`;
  const diff = parseFloat((end - start).toFixed(2));

  const arcContent = (
    <>
      {!isPreview && (
        <path d={path} fill="none" stroke="transparent" strokeWidth="60" className="cursor-pointer" />
      )}
      <path
        d={path}
        fill="none"
        stroke={color}
        strokeWidth={isPreview ? 6 : 8}
        strokeDasharray={isPreview ? '16,12' : undefined}
        strokeLinecap="round"
        className={isPreview ? 'opacity-40' : 'opacity-60'}
      />
      <path
        d={arrowPath}
        fill="none"
        stroke={color}
        strokeWidth={isPreview ? 6 : 8}
        strokeLinecap="round"
        className={isPreview ? 'opacity-40' : undefined}
      />
      <g className={isPreview ? undefined : 'transition-all duration-300'}>
        <rect
          x={centerX - 45}
          y={LINE_Y - pathHeight - 65}
          width={90}
          height={50}
          rx="20"
          fill="white"
          stroke={color}
          strokeWidth={isPreview ? 3 : 4}
        />
        <text
          x={centerX}
          y={LINE_Y - pathHeight - 32}
          textAnchor="middle"
          className="font-black tabular-nums italic"
          style={{ fill: color, fontSize: '30px' }}
        >
          {isPositive ? '+' : ''}
          {diff}
        </text>
      </g>
    </>
  );

  if (isPreview) {
    return <g>{arcContent}</g>;
  }

  return (
    <motion.g
      className="interactive-item"
      initial={{ opacity: 0, pathLength: 0 }}
      animate={{ opacity: 1, pathLength: 1 }}
      exit={{ opacity: 0 }}
      onTap={(e) => {
        e.stopPropagation();
        onRemove?.();
      }}
    >
      {arcContent}
    </motion.g>
  );
};

export const NumberLine = () => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [range, setRange] = useLocalStorage<RangeState>('number_line_range', { start: 0, end: 20 });
  const [step, setStep] = useLocalStorage('number_line_step', 1);
  const [showLabels, setShowLabels] = useLocalStorage('number_line_labels', true);
  const [pins, setPins] = useLocalStorage<NumberPin[]>('number_line_pins', []);
  const [jumps, setJumps] = useLocalStorage<NumberJump[]>('number_line_jumps', []);

  const [dragStart, setDragStart] = useState<{ value: number; x: number } | null>(null);
  const [previewJump, setPreviewJump] = useState<{ start: number; end: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const isPanningRef = useRef(false);

  const { start: rangeStart, end: rangeEnd } = useMemo(
    () => ({
      start: parseFloat(String(range.start)) || 0,
      end: parseFloat(String(range.end)) || 0,
    }),
    [range.start, range.end]
  );

  const resetAll = useCallback(() => {
    setPins([]);
    setJumps([]);
    setRange({ start: 0, end: 20 });
    setStep(1);
    setShowLabels(true);
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme, setPins, setJumps, setRange, setStep, setShowLabels]);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    onReset: resetAll,
    help: HELP_CONTENT,
    hasConfig: true,
  });

  const markers = useMemo(() => {
    const m: number[] = [];
    const count = (rangeEnd - rangeStart) / step;
    if (count > 200 || Number.isNaN(count)) return [];
    for (let i = rangeStart; i <= rangeEnd; i += step) {
      m.push(parseFloat(i.toFixed(2)));
    }
    return m;
  }, [rangeStart, rangeEnd, step]);

  const togglePin = (val: number) => {
    setPins((prev) => {
      const existing = prev.find((p) => Math.abs(p.value - val) < step / 2);
      if (existing) {
        audioEngine.playTick(settings.soundTheme);
        return prev.filter((p) => p !== existing);
      }
      audioEngine.playTick(settings.soundTheme);
      return [...prev, { value: val, color: TOOL_PALETTE[prev.length % TOOL_PALETTE.length] }];
    });
  };

  const addJump = (s: number, e: number) => {
    if (s === e) return;
    setJumps((prev) => [
      ...prev,
      { start: s, end: e, color: TOOL_PALETTE[prev.length % TOOL_PALETTE.length] },
    ]);
    audioEngine.playTick(settings.soundTheme);
  };

  const getPointerSvgPoint = (clientX: number, clientY: number) => {
    if (!svgRef.current) return null;
    return getSvgPoint(svgRef.current, clientX, clientY);
  };

  const handlePanStart = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    isPanningRef.current = true;
    const pt = getPointerSvgPoint(info.point.x, info.point.y);
    if (!pt) return;
    const val = getValueFromX(pt.x, rangeStart, rangeEnd, step);
    if (val >= rangeStart && val <= rangeEnd) {
      setDragStart({ value: val, x: pt.x });
    }
  };

  const handlePan = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (!dragStart) return;
    const pt = getPointerSvgPoint(info.point.x, info.point.y);
    if (!pt) return;
    const val = getValueFromX(pt.x, rangeStart, rangeEnd, step);

    if (val >= rangeStart && val <= rangeEnd) {
      setPreviewJump({ start: dragStart.value, end: val });
    } else {
      setPreviewJump(null);
    }
  };

  const handleTap = (e: MouseEvent | TouchEvent | PointerEvent, info: TapInfo) => {
    if (isPanningRef.current) return;
    if (e.target instanceof Element && e.target.closest('.interactive-item')) return;

    const pt = getPointerSvgPoint(info.point.x, info.point.y);
    if (!pt) return;
    const val = getValueFromX(pt.x, rangeStart, rangeEnd, step);

    if (val >= rangeStart && val <= rangeEnd) {
      const existingPin = pins.find((p) => Math.abs(p.value - val) < step / 2);
      if (existingPin) {
        setPins((prev) => prev.filter((p) => p !== existingPin));
        audioEngine.playTick(settings.soundTheme);
        return;
      }

      const existingJump = jumps.find(
        (j) => Math.abs(j.start - val) < step / 2 || Math.abs(j.end - val) < step / 2
      );
      if (existingJump) {
        setJumps((prev) => prev.filter((j) => j !== existingJump));
        audioEngine.playTick(settings.soundTheme);
        return;
      }

      setPins((prev) => [...prev, { value: val, color: TOOL_PALETTE[prev.length % TOOL_PALETTE.length] }]);
      audioEngine.playTick(settings.soundTheme);
    }
  };

  const handlePanEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (dragStart) {
      const pt = getPointerSvgPoint(info.point.x, info.point.y);
      if (pt) {
        const endVal = getValueFromX(pt.x, rangeStart, rangeEnd, step);
        if (endVal >= rangeStart && endVal <= rangeEnd && Math.abs(pt.x - dragStart.x) >= 10) {
          addJump(dragStart.value, endVal);
        }
      }
    }

    setDragStart(null);
    setPreviewJump(null);
    setTimeout(() => {
      isPanningRef.current = false;
    }, 100);
  };

  return (
    <div className="flex flex-col lg:flex-row gap-8 h-full w-full italic">
      <ToolPanel
        baseWidth={isMobile ? 600 : 1200}
        baseHeight={800}
        fluid={isMobile}
        alignTop={isMobile}
      >
        <div className="w-full h-full flex flex-col items-center justify-center relative overflow-hidden group">
          <div className="tool-grid-bg opacity-20 pointer-events-none" />

          <div className="flex-1 flex flex-col justify-center min-h-0 p-2 md:p-8 w-full">
            <motion.svg
              ref={svgRef}
              viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
              onTap={handleTap}
              onPanStart={handlePanStart}
              onPan={handlePan}
              onPanEnd={handlePanEnd}
              className="w-full h-full cursor-crosshair touch-none select-none relative z-10"
              preserveAspectRatio="xMidYMid meet"
            >
              <path
                d={`M ${PADDING - 20} ${LINE_Y} L ${PADDING} ${LINE_Y - 15} M ${PADDING - 20} ${LINE_Y} L ${PADDING} ${LINE_Y + 15}`}
                stroke="#1e293b"
                strokeWidth="6"
                strokeLinecap="round"
              />
              <path
                d={`M ${WIDTH - PADDING + 20} ${LINE_Y} L ${WIDTH - PADDING} ${LINE_Y - 15} M ${WIDTH - PADDING + 20} ${LINE_Y} L ${WIDTH - PADDING} ${LINE_Y + 15}`}
                stroke="#1e293b"
                strokeWidth="6"
                strokeLinecap="round"
              />

              <line
                x1={PADDING}
                y1={LINE_Y}
                x2={WIDTH - PADDING}
                y2={LINE_Y}
                stroke="#1e293b"
                strokeWidth={isMobile ? 10 : 6}
                strokeLinecap="round"
              />

              {markers.map((val) => {
                const x = getX(val, rangeStart, rangeEnd);

                return (
                  <g key={val}>
                    <line
                      x1={x}
                      y1={LINE_Y - 25}
                      x2={x}
                      y2={LINE_Y + 25}
                      stroke="#1e293b"
                      strokeWidth="6"
                      strokeLinecap="round"
                    />
                    {showLabels && (
                      <text
                        x={x}
                        y={LINE_Y + 70}
                        textAnchor="middle"
                        className="font-black select-none pointer-events-none fill-slate-900 tracking-tighter italic"
                        style={{ fontSize: '38px' }}
                      >
                        {val}
                      </text>
                    )}
                    <rect
                      x={x - 25}
                      y={LINE_Y - 60}
                      width={50}
                      height={120}
                      fill="transparent"
                      className="cursor-pointer"
                    />
                  </g>
                );
              })}

              {previewJump && (
                <JumpArc
                  start={previewJump.start}
                  end={previewJump.end}
                  rangeStart={rangeStart}
                  rangeEnd={rangeEnd}
                  color={TOOL_PALETTE[0]}
                  isPreview
                />
              )}

              <AnimatePresence>
                {jumps.map((jump, i) => (
                  <JumpArc
                    key={`jump-${i}`}
                    start={jump.start}
                    end={jump.end}
                    rangeStart={rangeStart}
                    rangeEnd={rangeEnd}
                    color={jump.color}
                    onRemove={() => {
                      setJumps((prev) => prev.filter((_, idx) => idx !== i));
                      audioEngine.playTick(settings.soundTheme);
                    }}
                  />
                ))}
              </AnimatePresence>

              <AnimatePresence>
                {pins.map((pin) => {
                  const x = getX(pin.value, rangeStart, rangeEnd);
                  return (
                    <motion.g
                      key={`pin-${pin.value}`}
                      initial={{ opacity: 0, y: -40, scale: 0.8 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -40, scale: 0.8 }}
                      className="interactive-item cursor-pointer group/pin"
                      onTap={(e) => {
                        e.stopPropagation();
                        togglePin(pin.value);
                      }}
                    >
                      <rect x={x - 40} y={LINE_Y - 175} width={80} height={200} fill="transparent" />
                      <circle cx={x} cy={LINE_Y} r="12" fill={pin.color} stroke="white" strokeWidth="4" />
                      <line
                        x1={x}
                        y1={LINE_Y}
                        x2={x}
                        y2={LINE_Y - 120}
                        stroke={pin.color}
                        strokeWidth="8"
                        strokeLinecap="round"
                      />
                      <circle cx={x} cy={LINE_Y - 130} r="35" fill={pin.color} stroke="white" strokeWidth="4" />
                      <text
                        x={x}
                        y={LINE_Y - 120}
                        textAnchor="middle"
                        className="font-black fill-white pointer-events-none tabular-nums italic"
                        style={{ fontSize: '26px' }}
                      >
                        {pin.value}
                      </text>
                    </motion.g>
                  );
                })}
              </AnimatePresence>
            </motion.svg>
          </div>

          <div className="absolute bottom-12 right-12 flex items-center gap-6 z-20 bg-surface/80 border-2 border-border p-8 rounded-[3rem] backdrop-blur-md pointer-events-none">
            <div className="text-right">
              <p className="text-[10px] font-black text-text uppercase tracking-widest mt-2 leading-none">
                <FormattedMessage id="numberline.status.ready" />
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center text-white">
              <MousePointer2 size={24} strokeWidth={3} />
            </div>
          </div>
        </div>
      </ToolPanel>

      <SettingsPanel isOpen={isConfigOpen} onClose={() => setIsConfigOpen(false)} title="Settings">
        <div className="space-y-6">
          <div>
            <label className="text-xs font-black text-neutral-400 uppercase tracking-widest block mb-3">
              <FormattedMessage id="numberline.settings.range" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="text-[10px] font-black text-primary/70 uppercase tracking-widest block opacity-70">
                  <FormattedMessage id="numberline.settings.start" />
                </span>
                <input
                  type="number"
                  value={range.start}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '-' || val === '') {
                      setRange((prev) => ({ ...prev, start: val }));
                    } else {
                      const numVal = Number(val);
                      setRange((prev) => ({
                        start: numVal,
                        end: Math.max(numVal, parseFloat(String(prev.end)) || 0),
                      }));
                    }
                  }}
                  className="w-full bg-surface p-4 md:p-5 rounded-2xl border-4 border-border outline-none font-black text-xl md:text-2xl text-text tabular-nums text-center focus:border-indigo-500/50 transition-all"
                />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] font-black text-primary/70 uppercase tracking-widest block opacity-70">
                  <FormattedMessage id="numberline.settings.end" />
                </span>
                <input
                  type="number"
                  value={range.end}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '-' || val === '') {
                      setRange((prev) => ({ ...prev, end: val }));
                    } else {
                      const numVal = Number(val);
                      setRange((prev) => ({
                        start: Math.min(numVal, parseFloat(String(prev.start)) || 0),
                        end: numVal,
                      }));
                    }
                  }}
                  className="w-full bg-surface p-4 md:p-5 rounded-2xl border-4 border-border outline-none font-black text-xl md:text-2xl text-text tabular-nums text-center focus:border-indigo-500/50 transition-all"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs font-black text-neutral-400 uppercase tracking-widest block mb-3">
              <FormattedMessage id="numberline.settings.steps" />
            </label>
            <input
              type="number"
              value={step}
              step="0.1"
              onChange={(e) => setStep(Math.max(0.1, parseFloat(e.target.value) || 0.1))}
              className="w-full bg-surface p-4 md:p-5 rounded-2xl border-4 border-border outline-none font-black text-2xl md:text-3xl text-text tabular-nums text-center focus:border-indigo-500/50 transition-all"
            />
          </div>

          <button
            onClick={() => {
              setShowLabels(!showLabels);
              audioEngine.playTick(settings.soundTheme);
            }}
            className={`w-full h-16 md:h-20 rounded-2xl border-4 transition-all flex items-center justify-center gap-4 font-black text-sm uppercase tracking-widest ${
              showLabels
                ? 'bg-primary border-indigo-400 text-white'
                : 'bg-surface border-border text-neutral-400'
            }`}
          >
            {showLabels ? <Eye size={20} strokeWidth={3} /> : <EyeOff size={20} strokeWidth={3} />}
            <FormattedMessage id="numberline.settings.labels" />
          </button>
        </div>
      </SettingsPanel>
    </div>
  );
};

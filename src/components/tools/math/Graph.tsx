import React, { useState, useRef, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Target, TrendingUp, Terminal, Calculator, X } from 'lucide-react';
import { Expression, Parser } from 'expr-eval';
import { FormattedMessage } from 'react-intl';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { useLocalStorage, useIsMobile } from '@hooks';
import { audioEngine, getSvgPoint } from '@utils';
import { ToolPanel, HelpSteps, SettingsToggle } from '@shared';

interface MathElement {
  id: number | string;
  raw: string;
  color: string;
}

type ParsedElement =
  | (MathElement & { type: 'empty' })
  | (MathElement & { type: 'point'; x: number; y: number; label: string })
  | (MathElement & { type: 'formula'; formula: string; compiled: Expression; displayFormula: string })
  | (MathElement & { type: 'error'; error: string });

const SIZE = 1000;
const PADDING = 60;
const INNER_SIZE = SIZE - PADDING * 2;
const CENTER = SIZE / 2;

const PARSER = new Parser();

const HELP_CONTENT = (
  <HelpSteps
    italic
    steps={[1, 2, 3, 4].map((step) => ({
      id: `graph.help.step${step}`,
      badgeClassName: 'bg-primary/5 text-primary',
    }))}
  />
);

const prepareFormula = (f: string) =>
  f
    .replace(/(\d)([a-z])/gi, '$1*$2')
    .replace(/\)\(/g, ')*(')
    .replace(/([a-z])\(/gi, '$1*(')
    .replace(/\)([\d])/g, ')*$1');

const getRandomColor = () => `hsl(${Math.random() * 360}, 75%, 50%)`;

export const Graph = () => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [elements, setElements] = useLocalStorage<MathElement[]>('graph_elements', [
    { id: 1, raw: '(2, 3)', color: '#6366f1' },
    { id: 2, raw: '(-4, 1)', color: '#ec4899' },
    { id: 3, raw: 'x', color: '#10b981' },
    { id: 'initial-empty', raw: '', color: getRandomColor() },
  ]);

  const [gridConfig, setGridConfig] = useState({
    range: 10,
    step: 1,
    showLabels: true,
  });

  const svgRef = useRef<SVGSVGElement>(null);
  const touchPointerIdRef = useRef<number | null>(null);
  const skipNextClickRef = useRef<boolean>(false);
  const [touchPreview, setTouchPreview] = useState<{
    cartX: number;
    cartY: number;
    svgX: number;
    svgY: number;
  } | null>(null);

  const scale = INNER_SIZE / (gridConfig.range * 2);

  const toSvgX = (cartX: number) => CENTER + cartX * scale;
  const toSvgY = (cartY: number) => CENTER - cartY * scale;
  const toCartX = (svgX: number) => (svgX - CENTER) / scale;
  const toCartY = (svgY: number) => (CENTER - svgY) / scale;

  const parsedElements = useMemo<ParsedElement[]>(() => {
    let pointCount = 0;
    return elements.map((el) => {
      const clean = el.raw.trim();
      if (!clean) return { ...el, type: 'empty' };

      const pointMatch = clean.match(/^\s*\((-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\)\s*$/);
      if (pointMatch) {
        const label = String.fromCharCode(65 + (pointCount % 26));
        pointCount++;
        return {
          ...el,
          type: 'point',
          x: parseFloat(pointMatch[1]),
          y: parseFloat(pointMatch[2]),
          label,
        };
      }

      try {
        let f = clean;
        if (f.toLowerCase().startsWith('y=') || f.toLowerCase().startsWith('y =')) {
          f = f.substring(f.indexOf('=') + 1).trim();
        }

        const prepared = prepareFormula(f);
        const compiled = PARSER.parse(prepared);
        compiled.evaluate({ x: 0 });
        return { ...el, type: 'formula', formula: f, compiled, displayFormula: `y = ${f}` };
      } catch {
        return { ...el, type: 'error', error: 'Invalid format' };
      }
    });
  }, [elements]);

  const updateElement = (id: number | string, val: string) => {
    setElements((prev) => prev.map((el) => (el.id === id ? { ...el, raw: val } : el)));
    if (id === elements[elements.length - 1].id && val.trim()) {
      setElements((prev) => [...prev, { id: Date.now(), raw: '', color: getRandomColor() }]);
    }
    audioEngine.playTick(settings.soundTheme);
  };

  const removeElement = (id: number | string) => {
    if (elements.length > 1) {
      setElements((prev) => prev.filter((el) => el.id !== id));
      audioEngine.playTick(settings.soundTheme);
    }
  };

  const resetPlane = useCallback(() => {
    setElements([{ id: Date.now(), raw: '', color: getRandomColor() }]);
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme, setElements]);

  useToolHeader({
    hasConfig: false,
    onReset: resetPlane,
    help: HELP_CONTENT,
  });

  const readSnappedPoint = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    let svgP: { x: number; y: number } | null = null;
    if (typeof svg.getScreenCTM === 'function' && typeof svg.createSVGPoint === 'function') {
      svgP = getSvgPoint(svg, clientX, clientY);
    }
    if (!svgP) {
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      svgP = {
        x: ((clientX - rect.left) / rect.width) * SIZE,
        y: ((clientY - rect.top) / rect.height) * SIZE,
      };
    }
    const cartX = Math.round(toCartX(svgP.x) * 2) / 2;
    const cartY = Math.round(toCartY(svgP.y) * 2) / 2;
    if (Math.abs(cartX) > gridConfig.range || Math.abs(cartY) > gridConfig.range) {
      return null;
    }
    return {
      cartX,
      cartY,
      svgX: toSvgX(cartX),
      svgY: toSvgY(cartY),
    };
  };

  const plotPoint = (cartX: number, cartY: number) => {
    const newPoint: MathElement = {
      id: Date.now(),
      raw: `(${cartX}, ${cartY})`,
      color: getRandomColor(),
    };
    setElements((prev) => {
      const next = [...prev];
      next.splice(Math.max(0, next.length - 1), 0, newPoint);
      return next;
    });
    audioEngine.playTick(settings.soundTheme);
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType !== 'touch') return;
    touchPointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without pointer capture
    }
    setTouchPreview(readSnappedPoint(e.clientX, e.clientY));
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (touchPointerIdRef.current !== e.pointerId) return;
    setTouchPreview(readSnappedPoint(e.clientX, e.clientY));
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (touchPointerIdRef.current !== e.pointerId) return;
    touchPointerIdRef.current = null;
    const pt = readSnappedPoint(e.clientX, e.clientY) ?? touchPreview;
    setTouchPreview(null);
    if (pt) {
      skipNextClickRef.current = true;
      plotPoint(pt.cartX, pt.cartY);
    }
  };

  const handleSvgPointerCancel = (e: React.PointerEvent<SVGSVGElement>) => {
    if (touchPointerIdRef.current === e.pointerId) {
      touchPointerIdRef.current = null;
      setTouchPreview(null);
    }
  };

  const handleSvgClick = (e: React.MouseEvent) => {
    if (skipNextClickRef.current) {
      skipNextClickRef.current = false;
      return;
    }
    const pt = readSnappedPoint(e.clientX, e.clientY);
    if (pt) {
      plotPoint(pt.cartX, pt.cartY);
    }
  };

  const renderGrid = () => {
    const lines: React.ReactNode[] = [];
    const { range, step, showLabels } = gridConfig;

    for (let i = -range; i <= range; i += step) {
      const pos = toSvgX(i);
      const isAxis = i === 0;
      lines.push(
        <line
          key={`v-${i}`}
          x1={pos}
          y1={PADDING}
          x2={pos}
          y2={SIZE - PADDING}
          stroke={isAxis ? '#1e293b' : '#f1f5f9'}
          strokeWidth={isAxis ? 4 : 2}
          strokeOpacity={isAxis ? 1 : 0.5}
        />
      );
      const yPos = toSvgY(i);
      lines.push(
        <line
          key={`h-${i}`}
          x1={PADDING}
          y1={yPos}
          x2={SIZE - PADDING}
          y2={yPos}
          stroke={isAxis ? '#1e293b' : '#f1f5f9'}
          strokeWidth={isAxis ? 4 : 2}
          strokeOpacity={isAxis ? 1 : 0.5}
        />
      );

      if (showLabels && i !== 0) {
        lines.push(
          <text
            key={`xl-${i}`}
            x={pos}
            y={CENTER + 24}
            textAnchor="middle"
            className="text-[12px] font-black fill-slate-300 tabular-nums italic"
          >
            {i}
          </text>
        );
        lines.push(
          <text
            key={`yl-${i}`}
            x={CENTER - 24}
            y={yPos + 5}
            textAnchor="end"
            className="text-[12px] font-black fill-slate-300 tabular-nums italic"
          >
            {i}
          </text>
        );
      }
    }
    lines.push(
      <text
        key="origin"
        x={CENTER - 15}
        y={CENTER + 24}
        textAnchor="end"
        className="text-[12px] font-black fill-slate-400 italic"
      >
        0
      </text>
    );
    return lines;
  };

  const renderFormulaPath = (compiled: Expression) => {
    try {
      const points: string[] = [];
      const range = gridConfig.range;
      const step = range / 100;
      for (let x = -range; x <= range; x += step) {
        const y = compiled.evaluate({ x });
        if (Math.abs(y) > range * 5) continue;
        points.push(`${toSvgX(x)},${toSvgY(y)}`);
      }
      return points.join(' ');
    } catch {
      return '';
    }
  };

  return (
    <ToolPanel alignTop fluid contentClassName="italic" baseWidth={isMobile ? 500 : 1200} baseHeight={800}>
      <div className="flex-1 w-full h-full min-h-0 overflow-y-auto custom-scrollbar flex flex-col-reverse lg:flex-row gap-4 lg:gap-8 p-3 sm:p-4 lg:p-8">
        {/* Sidebar (Formulas) */}
        <div className="w-full lg:w-[320px] shrink-0 flex-1 lg:flex-none flex flex-col justify-center lg:justify-start gap-4 relative z-20">
          <div className="flex-1 bg-surface/50 p-6 rounded-[2rem] border-4 border-border flex flex-col gap-4 min-h-0">
            <div className="flex items-center justify-between shrink-0 border-b-4 border-border pb-1 text-left">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-white">
                  <Terminal size={20} strokeWidth={3} />
                </div>
                <div className="flex flex-col">
                  <h4 className="text-lg font-black text-text uppercase tracking-tight leading-none">
                    <FormattedMessage id="graph.title" defaultMessage="Formulas" />
                  </h4>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar pr-2 pb-4 space-y-2">
              <AnimatePresence initial={false}>
                {elements.map((element, index) => {
                  const parsed = parsedElements[index];
                  const isInvalid = parsed.type === 'error';
                  const isPoint = parsed.type === 'point';
                  const isFormula = parsed.type === 'formula';

                  return (
                    <motion.div
                      key={element.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      className={`p-3 lg:p-4 rounded-xl border-4 transition-all flex flex-col gap-1 italic ${
                        isInvalid
                          ? 'border-caution-border bg-caution-bg/20'
                          : 'bg-surface border-border hover:border-primary/20'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-10 h-10 rounded-lg shrink-0 flex items-center justify-center text-white font-black"
                          style={{ backgroundColor: element.raw.trim() ? element.color : '#f1f5f9' }}
                        >
                          {isPoint ? (
                            <Target size={18} strokeWidth={3} />
                          ) : isFormula ? (
                            <TrendingUp size={18} strokeWidth={3} />
                          ) : (
                            <Calculator size={18} strokeWidth={3} className="opacity-20 text-neutral-400" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <input
                            type="text"
                            value={element.raw}
                            onChange={(e) => updateElement(element.id, e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                            placeholder={index === elements.length - 1 ? 'Add' : 'x, y or y=...'}
                            className="w-full bg-transparent border-none focus:ring-0 text-base sm:text-lg lg:text-xl font-black font-['Outfit'] text-text placeholder:text-slate-200 p-0 leading-none italic"
                          />
                        </div>
                        {index < elements.length - 1 && (
                          <button
                            onClick={() => removeElement(element.id)}
                            className="min-w-[36px] min-h-[36px] flex items-center justify-center text-text/45 hover:text-caution transition-all shrink-0 rounded-xl"
                            aria-label="Remove item"
                          >
                            <X size={16} strokeWidth={3} />
                          </button>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Primary Stage (Grid) */}
        <div className="flex-none lg:flex-1 shrink-0 bg-surface/50 rounded-[2rem] border-4 border-border flex flex-col items-center justify-center relative overflow-hidden p-6 lg:p-8">
          <div className="w-full lg:max-w-[700px] lg:max-h-[500px] xl:max-h-[600px] aspect-square flex items-center justify-center">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${SIZE} ${SIZE}`}
              className="w-full h-full cursor-crosshair select-none touch-none"
              onClick={handleSvgClick}
              onPointerDown={handleSvgPointerDown}
              onPointerMove={handleSvgPointerMove}
              onPointerUp={handleSvgPointerUp}
              onPointerCancel={handleSvgPointerCancel}
            >
              <defs>
                <filter id="plot-glow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="6" result="coloredBlur" />
                  <feMerge>
                    <feMergeNode in="coloredBlur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {renderGrid()}

              {parsedElements.map((el) => {
                if (el.type === 'formula') {
                  const pathData = renderFormulaPath(el.compiled);
                  if (!pathData) return null;
                  return (
                    <motion.polyline
                      key={`svg-f-${el.id}`}
                      initial={{ pathLength: 0, opacity: 0 }}
                      animate={{ pathLength: 1, opacity: 1 }}
                      transition={{ duration: 1.5, ease: 'easeInOut' }}
                      points={pathData}
                      stroke={el.color}
                      strokeWidth="10"
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ filter: 'url(#plot-glow)' }}
                    />
                  );
                }
                if (el.type === 'point') {
                  return (
                    <motion.g
                      key={`svg-p-${el.id}`}
                      initial={{ scale: 0 }}
                      animate={{ scale: 1, x: toSvgX(el.x), y: toSvgY(el.y) }}
                      transition={{ type: 'spring', damping: 12 }}
                    >
                      <circle
                        r="14"
                        fill={el.color}
                        stroke="white"
                        strokeWidth="5"
                        style={{ filter: 'url(#plot-glow)' }}
                      />
                      <text
                        y="-40"
                        textAnchor="middle"
                        className="text-[24px] font-black fill-slate-800 uppercase tracking-tighter italic"
                        style={{ pointerEvents: 'none' }}
                      >
                        {el.label} ({el.x}, {el.y})
                      </text>
                    </motion.g>
                  );
                }
                return null;
              })}

              {/* Touch Crosshair & Floating Coordinate Callout */}
              {touchPreview && (
                <g pointerEvents="none">
                  <line
                    x1={touchPreview.svgX}
                    y1={PADDING}
                    x2={touchPreview.svgX}
                    y2={SIZE - PADDING}
                    stroke="#6366f1"
                    strokeWidth={3}
                    strokeDasharray="10 8"
                    opacity={0.7}
                  />
                  <line
                    x1={PADDING}
                    y1={touchPreview.svgY}
                    x2={SIZE - PADDING}
                    y2={touchPreview.svgY}
                    stroke="#6366f1"
                    strokeWidth={3}
                    strokeDasharray="10 8"
                    opacity={0.7}
                  />
                  <circle
                    cx={touchPreview.svgX}
                    cy={touchPreview.svgY}
                    r={16}
                    fill="#6366f1"
                    stroke="#ffffff"
                    strokeWidth={5}
                  />
                  <g data-testid="graph-touch-callout">
                    <rect
                      x={Math.max(PADDING + 4, Math.min(SIZE - PADDING - 156, touchPreview.svgX - 76))}
                      y={Math.max(PADDING + 4, touchPreview.svgY - 96)}
                      width={152}
                      height={48}
                      rx={24}
                      fill="#0f172a"
                      stroke="#ffffff"
                      strokeWidth={4}
                    />
                    <text
                      x={Math.max(PADDING + 80, Math.min(SIZE - PADDING - 80, touchPreview.svgX))}
                      y={Math.max(PADDING + 28, touchPreview.svgY - 72)}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={24}
                      fontWeight={900}
                      fill="#ffffff"
                    >
                      {`(${touchPreview.cartX}, ${touchPreview.cartY})`}
                    </text>
                  </g>
                </g>
              )}
            </svg>
          </div>

          {/* Grid Settings Below */}
          <div className="mt-4 lg:mt-6 flex flex-col sm:flex-row items-center gap-6 bg-surface/80 backdrop-blur-md p-4 lg:p-5 px-8 rounded-[2rem] border-4 border-border relative z-30">
            <div className="flex items-center gap-4 min-w-[240px]">
              <span className="text-xs lg:text-sm font-black text-neutral-400 uppercase tracking-widest italic shrink-0">
                <FormattedMessage id="graph.settings.resolution" defaultMessage="Grid Size" />
              </span>
              <input
                type="range"
                min="5"
                max="50"
                step="5"
                value={gridConfig.range}
                onChange={(e) => setGridConfig({ ...gridConfig, range: parseInt(e.target.value, 10) })}
                className="w-full accent-indigo-600 h-1.5 bg-surface-muted rounded-full appearance-none cursor-pointer"
              />
              <span className="text-sm font-black text-primary italic tabular-nums w-8 text-right">
                ±{gridConfig.range}
              </span>
            </div>

            <div className="w-px h-6 bg-border hidden sm:block" />

            <SettingsToggle
              label={<FormattedMessage id="graph.settings.labels" defaultMessage="Show Numbers" />}
              isOn={gridConfig.showLabels}
              onToggle={() => {
                setGridConfig((prev) => ({ ...prev, showLabels: !prev.showLabels }));
                audioEngine.playTick(settings.soundTheme);
              }}
              className="!w-auto gap-4 !py-2 !px-4"
            />
          </div>
        </div>
      </div>
    </ToolPanel>
  );
};

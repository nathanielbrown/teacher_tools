import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  PenTool,
  ArrowRight,
  Award,
  Eraser,
  X
} from 'lucide-react';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { useLocalStorage, useIsMobile } from '@hooks';
import { audioEngine } from '@utils';
import { useIntl, FormattedMessage } from 'react-intl';
import { ToolPanel, HelpSteps, PaginationBar } from '@shared';

// 1. Constants
const CANVAS_SIZE = 800;
const FONT_SIZE = 600;
const BRUSH_SIZE = 40;
const CHAR_SETS = {
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lower: 'abcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789'
};

type CharSetKey = keyof typeof CHAR_SETS;

const CHAR_SET_GROUPS: Array<{ label: string; set: string; key: CharSetKey }> = [
  { label: 'ABC', set: CHAR_SETS.upper, key: 'upper' },
  { label: 'abc', set: CHAR_SETS.lower, key: 'lower' },
  { label: '123', set: CHAR_SETS.numbers, key: 'numbers' },
];

// 2. Text (Help and Info)
const HELP_CONTENT = (
  <HelpSteps prefix="lettertracing" stepCount={4} />
);

export const LetterTracing = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [charSet, setCharSet] = useState<CharSetKey>('upper');
  const [currentLetter, setCurrentLetter] = useState('A');
  const [score, setScore] = useState<{ accuracy: number; msg: string } | null>(null);
  const [mastery, setMastery] = useLocalStorage<Record<string, number>>('letter_tracing_mastery', {});
  const [isFontLoaded, setIsFontLoaded] = useState(false);
  const [masteryPage, setMasteryPage] = useState(0);
  const [isMobileMasteryOpen, setIsMobileMasteryOpen] = useState(false);

  const baseCanvasRef = useRef<HTMLCanvasElement>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement>(null);
  const hiddenCanvasRef = useRef<HTMLCanvasElement>(null);

  const isDrawing = useRef(false);
  const lastPos = useRef({ x: 0, y: 0 });
  const userPath = useRef<Array<Array<{ x: number; y: number }>>>([]);

  const getCoordinates = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  };

  const drawTemplate = useCallback(() => {
    const canvas = baseCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    ctx.font = `400 ${FONT_SIZE}px "QLD Beginners", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    // Draw solid light template
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(currentLetter, CANVAS_SIZE / 2, CANVAS_SIZE / 2 + 10);
    
    // Draw dashed outline
    ctx.setLineDash([12, 12]);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 4;
    ctx.strokeText(currentLetter, CANVAS_SIZE / 2, CANVAS_SIZE / 2 + 10);
    ctx.setLineDash([]);
  }, [currentLetter]);

  const clearDrawing = useCallback(() => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    userPath.current = [];
    setScore(null);
  }, []);

  // Persistence handled by useLocalStorage

  useEffect(() => {
    if (document.fonts && document.fonts.load) {
      document.fonts.load(`${FONT_SIZE}px "QLD Beginners"`).then(() => {
        setIsFontLoaded(true);
      });
    } else {
      setIsFontLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!isFontLoaded) return;
    drawTemplate();
    clearDrawing();
  }, [currentLetter, drawTemplate, clearDrawing, isFontLoaded]);

  useEffect(() => {
    if (!isMobile || !isMobileMasteryOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMobileMasteryOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobile, isMobileMasteryOpen]);

  const handleSelectLetter = useCallback(
    (groupKey: CharSetKey, char: string) => {
      setCharSet(groupKey);
      setCurrentLetter(char);
      audioEngine.playTick(settings.soundTheme);
      setIsMobileMasteryOpen(false);
    },
    [settings.soundTheme]
  );

  const startDrawing = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pos = getCoordinates(e);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    isDrawing.current = true;
    lastPos.current = pos;
    userPath.current.push([{ x: pos.x, y: pos.y }]);

    const canvas = drawCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (ctx) {
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, BRUSH_SIZE / 2, 0, Math.PI * 2);
      ctx.fillStyle = '#3b82f6';
      ctx.fill();
    }
  };

  const draw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing.current) return;
    const pos = getCoordinates(e);
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    ctx.beginPath();
    ctx.moveTo(lastPos.current.x, lastPos.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = BRUSH_SIZE;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    lastPos.current = pos;
    userPath.current[userPath.current.length - 1].push({ x: pos.x, y: pos.y });
  };

  const stopDrawing = (e?: React.PointerEvent<HTMLCanvasElement>) => {
    if (e && e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    isDrawing.current = false;
  };

  const renderPathToContext = (
    ctx: CanvasRenderingContext2D,
    path: Array<Array<{ x: number; y: number }>>,
    lineWidth: number
  ) => {
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    if (path.length === 0) return;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    path.forEach(stroke => {
      if (stroke.length < 2) {
        ctx.beginPath();
        ctx.arc(stroke[0].x, stroke[0].y, lineWidth / 2, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      ctx.beginPath();
      ctx.moveTo(stroke[0].x, stroke[0].y);
      for (let i = 1; i < stroke.length; i++) {
        ctx.lineTo(stroke[i].x, stroke[i].y);
      }
      ctx.stroke();
    });
  };

  const checkScore = useCallback(() => {
    if (userPath.current.length === 0) return;

    const hiddenCanvas = hiddenCanvasRef.current;
    if (!hiddenCanvas) return;
    const ctx = hiddenCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    ctx.font = `400 ${FONT_SIZE}px "QLD Beginners", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#000000';
    ctx.fillText(currentLetter, CANVAS_SIZE / 2, CANVAS_SIZE / 2 + 10);
    const exactTemplateData = ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE).data;

    ctx.lineWidth = 40;
    ctx.strokeStyle = '#000000';
    ctx.strokeText(currentLetter, CANVAS_SIZE / 2, CANVAS_SIZE / 2 + 10);
    const safeZoneData = ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE).data;

    renderPathToContext(ctx, userPath.current, BRUSH_SIZE);
    const userStandardData = ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE).data;

    renderPathToContext(ctx, userPath.current, 100); 
    const userDilatedData = ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE).data;

    let userPixelsTotal = 0;
    let userPixelsInsideSafe = 0;
    let templatePixelsTotal = 0;
    let templatePixelsCovered = 0;

    for (let i = 0; i < exactTemplateData.length; i += 4) {
      const isExactTemplate = exactTemplateData[i + 3] > 64;
      const isSafeZone = safeZoneData[i + 3] > 64;
      const isUserStandard = userStandardData[i + 3] > 64;
      const isUserDilated = userDilatedData[i + 3] > 64;

      if (isUserStandard) {
        userPixelsTotal++;
        if (isSafeZone) userPixelsInsideSafe++;
      }
      if (isExactTemplate) {
        templatePixelsTotal++;
        if (isUserDilated) templatePixelsCovered++;
      }
    }

    const pctInside = userPixelsTotal === 0 ? 0 : userPixelsInsideSafe / userPixelsTotal;
    const pctOutside = userPixelsTotal === 0 ? 0 : (userPixelsTotal - userPixelsInsideSafe) / userPixelsTotal;
    const coverage = templatePixelsTotal === 0 ? 0 : templatePixelsCovered / templatePixelsTotal;
    
    // Simple formula: (Inside% - Outside%) * Coverage%
    const baseAccuracy = (pctInside - pctOutside) * coverage * 100;
    const finalAccuracy = Math.max(0, Math.round(baseAccuracy));
    
    let msgId = "lettertracing.msg.tryagain";
    if (finalAccuracy > 90) msgId = "lettertracing.msg.excellent";
    else if (finalAccuracy > 70) msgId = "lettertracing.msg.great";
    else if (finalAccuracy > 50) msgId = "lettertracing.msg.good";

    audioEngine.playTick(settings.soundTheme);
    setScore({ accuracy: finalAccuracy, msg: intl.formatMessage({ id: msgId }) });
    setMastery((prev) => ({ ...prev, [currentLetter]: Math.max(prev[currentLetter] || 0, finalAccuracy) }));
  }, [currentLetter, settings.soundTheme, intl, setMastery]);

  const nextLetter = () => {
    const set = CHAR_SETS[charSet];
    const idx = set.indexOf(currentLetter);
    if (idx === -1 || idx === set.length - 1) setCurrentLetter(set[0]);
    else setCurrentLetter(set[idx + 1]);
    clearDrawing();
  };

  const prevLetter = () => {
    const set = CHAR_SETS[charSet];
    const idx = set.indexOf(currentLetter);
    if (idx <= 0) setCurrentLetter(set[set.length - 1]);
    else setCurrentLetter(set[idx - 1]);
    clearDrawing();
  };

  useToolHeader({
    help: HELP_CONTENT,
    onReset: clearDrawing,
  });

  const activeGroupLabel = CHAR_SET_GROUPS.find((group) => group.key === charSet)?.label ?? 'ABC';
  const currentMastery = mastery[currentLetter] || 0;

  return (
    <div className="flex flex-col lg:flex-row gap-2.5 lg:gap-4 h-full w-full min-h-0 overflow-hidden transition-all duration-500 ease-in-out">
      <ToolPanel scalable={false}>
        <div className="w-full h-full flex-1 min-h-0 flex flex-col items-center justify-between gap-2 sm:gap-3 p-2.5 sm:p-5 relative overflow-hidden">
          <div className="tool-grid-bg opacity-20 pointer-events-none" />
          
          <div className="w-full flex items-center gap-2.5 sm:gap-3 shrink-0 z-10">
             <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-2xl bg-primary flex items-center justify-center text-white -rotate-3 border-2 border-white shrink-0">
                <PenTool size={18} strokeWidth={3} className="sm:w-5 sm:h-5" />
             </div>
             <div>
                <h3 className="text-base sm:text-2xl font-black text-text tracking-tighter uppercase leading-none">
                  <FormattedMessage id="lettertracing.label.trace" />
                </h3>
                <p className="text-[10px] font-black text-neutral-400 uppercase tracking-[0.4em] leading-none mt-1">
                  <FormattedMessage id="lettertracing.label.letter" />: {currentLetter}
                </p>
             </div>
          </div>

          <div
            data-testid="lettertracing-canvas-stage"
            style={{ containerType: 'size' }}
            className="flex-1 min-h-0 w-full flex items-center justify-center relative z-10"
          >
            <div
              style={{
                width: 'min(100cqw, 100cqh, 520px)',
                height: 'min(100cqw, 100cqh, 520px)',
              }}
              className="relative rounded-card border-[8px] sm:border-[10px] lg:border-[16px] border-white bg-surface group"
            >
              <canvas ref={baseCanvasRef} width={CANVAS_SIZE} height={CANVAS_SIZE} className="absolute top-0 left-0 w-full h-full rounded-card pointer-events-none" />
              <canvas
                ref={drawCanvasRef}
                width={CANVAS_SIZE}
                height={CANVAS_SIZE}
                className="absolute top-0 left-0 w-full h-full cursor-crosshair touch-none z-10"
                onPointerDown={startDrawing}
                onPointerMove={draw}
                onPointerUp={stopDrawing}
                onPointerCancel={stopDrawing}
              />
              <canvas ref={hiddenCanvasRef} width={CANVAS_SIZE} height={CANVAS_SIZE} className="hidden" />

              <AnimatePresence>
                {score && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.8 }} 
                    animate={{ opacity: 1, scale: 1 }} 
                    exit={{ opacity: 0, scale: 0.8 }}
                    className="absolute inset-0 bg-surface/90 backdrop-blur-sm rounded-card flex flex-col items-center justify-center z-20 p-3 sm:p-4 text-center"
                  >
                    <div className="w-20 h-20 sm:w-32 sm:h-32 rounded-full bg-primary border-4 sm:border-8 border-white flex flex-col items-center justify-center mb-2 sm:mb-3">
                       <span className="text-2xl sm:text-4xl font-black text-white">{score.accuracy}%</span>
                    </div>
                    <h3 className="text-xl sm:text-3xl font-black text-text uppercase tracking-tighter leading-none mb-1">{score.msg}</h3>
                    <p className="text-xs font-black text-primary/70 uppercase tracking-widest mb-2.5 sm:mb-4">
                      <FormattedMessage id="lettertracing.label.precision" />
                    </p>
                    <button onClick={nextLetter} className="py-2.5 sm:py-3 px-5 sm:px-6 bg-primary text-white rounded-full font-black text-xs uppercase tracking-widest hover:bg-primary/90 transition-all flex items-center justify-center gap-3">
                      <FormattedMessage id="lettertracing.label.next" /> <ArrowRight size={16} />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="w-full flex flex-wrap items-center justify-center gap-1.5 sm:gap-3 shrink-0 z-10">
            <button
              onClick={prevLetter}
              aria-label="Previous letter"
              className="min-w-[44px] min-h-[44px] p-2.5 bg-surface border-2 border-border rounded-2xl text-text/70 hover:text-primary hover:border-primary/40 transition-all active:scale-90 flex items-center justify-center"
            >
              <ChevronLeft size={22} strokeWidth={3} />
            </button>
            <button
              onClick={checkScore}
              className="min-h-[44px] flex items-center gap-2 px-4 sm:px-6 py-2.5 bg-primary text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-primary/90 transition-all"
            >
              <CheckCircle size={16} /> <FormattedMessage id="lettertracing.label.verify" />
            </button>
            <button
              onClick={clearDrawing}
              className="min-h-[44px] flex items-center gap-2 px-3.5 sm:px-5 py-2.5 bg-surface border-2 border-border text-text/70 rounded-2xl font-black text-xs uppercase tracking-widest hover:border-caution-border hover:text-caution transition-all"
            >
              <Eraser size={16} /> <FormattedMessage id="lettertracing.label.clear" />
            </button>
            <button
              onClick={nextLetter}
              aria-label="Next letter"
              className="min-w-[44px] min-h-[44px] p-2.5 bg-surface border-2 border-border rounded-2xl text-text/70 hover:text-primary hover:border-primary/40 transition-all active:scale-90 flex items-center justify-center"
            >
              <ChevronRight size={22} strokeWidth={3} />
            </button>
          </div>
        </div>
      </ToolPanel>

      {isMobile ? (
        <>
          <button
            type="button"
            onClick={() => setIsMobileMasteryOpen(true)}
            aria-expanded={isMobileMasteryOpen}
            className="shrink-0 w-full bg-surface px-4 py-2.5 rounded-card border-card border-border flex items-center justify-between gap-3 active:scale-[0.99] transition-transform"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-primary/5 flex items-center justify-center text-primary shrink-0">
                <Award size={18} strokeWidth={3} />
              </div>
              <span className="font-black text-text uppercase tracking-widest text-xs">
                <FormattedMessage id="lettertracing.label.mastery" />
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-surface-muted border border-border text-[10px] font-black text-text/70 tracking-widest shrink-0">
                {activeGroupLabel}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-black text-primary tabular-nums">
                {currentMastery}%
              </span>
              <ChevronUp size={18} strokeWidth={3} className="text-text/60" aria-hidden="true" />
            </div>
          </button>

          <AnimatePresence>
            {isMobileMasteryOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[100] p-4 bg-slate-900/30 backdrop-blur-md flex items-end sm:items-center justify-center"
                onClick={() => setIsMobileMasteryOpen(false)}
              >
                <motion.div
                  initial={{ opacity: 0, y: 24, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 24, scale: 0.96 }}
                  className="w-full max-w-md max-h-[80vh] flex flex-col"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MasteryCard
                    masteryPage={masteryPage}
                    onPageChange={setMasteryPage}
                    mastery={mastery}
                    currentLetter={currentLetter}
                    onSelectLetter={handleSelectLetter}
                    onClose={() => setIsMobileMasteryOpen(false)}
                  />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      ) : (
        <div className="lg:flex-none lg:w-72 min-h-0 flex flex-col gap-4 lg:gap-8">
          <MasteryCard
            masteryPage={masteryPage}
            onPageChange={setMasteryPage}
            mastery={mastery}
            currentLetter={currentLetter}
            onSelectLetter={handleSelectLetter}
          />
        </div>
      )}
    </div>
  );
};

interface MasteryCardProps {
  masteryPage: number;
  onPageChange: (page: number) => void;
  mastery: Record<string, number>;
  currentLetter: string;
  onSelectLetter: (groupKey: CharSetKey, char: string) => void;
  onClose?: () => void;
}

const MasteryCard: React.FC<MasteryCardProps> = ({
  masteryPage,
  onPageChange,
  mastery,
  currentLetter,
  onSelectLetter,
  onClose,
}) => (
  <div className="flex-1 min-h-0 bg-surface p-4 lg:p-6 rounded-card border-card border-border flex flex-col gap-4 relative overflow-hidden">
    <div className="flex items-center justify-between border-b-4 border-border pb-4 gap-2 shrink-0">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-9 h-9 lg:w-10 lg:h-10 rounded-xl bg-primary/5 flex items-center justify-center text-primary shrink-0">
          <Award size={20} strokeWidth={3} />
        </div>
        <h4 className="font-black text-text uppercase tracking-widest text-xs truncate">
          <FormattedMessage id="lettertracing.label.mastery" />
        </h4>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <PaginationBar
          currentPage={masteryPage + 1}
          totalPages={3}
          onPageChange={(page) => onPageChange(page - 1)}
          label={`${masteryPage + 1} / 3`}
          className="gap-2"
        />
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center p-2 bg-surface-muted border-2 border-border text-text/70 hover:text-caution hover:border-caution-border rounded-xl transition-all active:scale-90"
          >
            <X size={16} strokeWidth={3} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>

    <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar overflow-x-visible">
      <div className="flex flex-col gap-4 lg:gap-6">
        {CHAR_SET_GROUPS.filter((_, idx) => idx === masteryPage).map((group) => (
          <div key={group.label} className="flex flex-col gap-2 items-start">
            <div className="w-full flex items-center gap-2">
              <span className="text-[10px] font-black text-slate-300 tracking-widest">{group.label}</span>
              <div className="flex-1 h-px bg-surface-muted" />
            </div>
            <div className="grid grid-cols-6 sm:grid-cols-9 lg:grid-cols-5 gap-1.5 lg:gap-2 flex-1 w-full p-1 lg:p-2">
              {group.set.split('').map((char) => {
                const charScore = mastery[char] || 0;
                return (
                  <button
                    key={char}
                    type="button"
                    onClick={() => onSelectLetter(group.key, char)}
                    className={`w-full min-h-[36px] aspect-square rounded-lg lg:rounded-xl font-black text-xs lg:text-sm transition-all border-2 flex items-center justify-center relative overflow-hidden ${
                      currentLetter === char
                        ? 'border-indigo-600 bg-surface text-primary scale-110 z-10'
                        : 'border-border bg-background text-slate-300 hover:border-primary/20'
                    }`}
                  >
                    <div
                      className="absolute bottom-0 left-0 w-full bg-emerald-500/20"
                      style={{ height: `${charScore}%` }}
                    />
                    <span className="relative z-10">{char}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);


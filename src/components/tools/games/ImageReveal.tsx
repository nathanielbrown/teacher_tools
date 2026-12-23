import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Image as ImageIcon,
  Upload,
  Play,
  Pause,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Trash2,
} from 'lucide-react';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { useIsMobile, useLocalStorage } from '@hooks';
import { audioEngine } from '@utils';
import { FormattedMessage, useIntl } from 'react-intl';
import { ToolPanel, SettingsPanel, HelpSteps, SettingsSection } from '@shared';

// 1. Constants
const REVEAL_EFFECTS = [
  { id: 'blur', label: 'Soft Blur' },
  { id: 'grid', label: 'Mosaic Grid' },
  { id: 'pixel', label: 'Pixelate' },
];

// 2. Config (None)

// 3. Text (Help and Info)
const HELP_INFO = (
  <HelpSteps prefix="imagereveal" stepCount={4} />
);

// 4. Local Storage (None)

// 5. Classes (None)

// 6. Functions (Sub-components)
const PixelatedImage = ({ src, progress }: { src: string, progress: number }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    
    img.onload = () => {
      const w = 1200;
      const h = 900;
      canvas.width = w;
      canvas.height = h;

      const pixelSize = Math.max(1, Math.floor(100 * Math.pow(1 - progress / 100, 2)));
      
      if (pixelSize <= 1) {
        ctx.drawImage(img, 0, 0, w, h);
        return;
      }

      const sw = Math.ceil(w / pixelSize);
      const sh = Math.ceil(h / pixelSize);
      
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = sw;
      tempCanvas.height = sh;
      const tCtx = tempCanvas.getContext('2d');
      if (!tCtx) return;
      tCtx.drawImage(img, 0, 0, sw, sh);
      
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(tempCanvas, 0, 0, sw, sh, 0, 0, w, h);
    };
    img.src = src;
  }, [src, progress]);

  return (
    <canvas ref={canvasRef} className="w-full h-full object-contain bg-dark-bg" />
  );
};

// 7. Component
export const ImageReveal = () => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();
  const intl = useIntl();
  const [storedImages, setStoredImages] = useLocalStorage<string[]>('imagereveal_images', []);
  const [sessionImages, setSessionImages] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [mode, setMode] = useLocalStorage<'reveal' | 'lightsOut'>('imagereveal_mode', 'reveal');
  const [revealEffect, setRevealEffect] = useLocalStorage('imagereveal_effect', 'blur');
  const [revealSpeed, setRevealSpeed] = useLocalStorage('imagereveal_speed', 1);
  const [progress, setProgress] = useState(0);
  const [isRevealing, setIsRevealing] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 50, y: 50 });
  const [gridState, setGridState] = useState<boolean[]>([]);
  const [flashAdd, setFlashAdd] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const revealTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const progressRef = useRef(0);
  const objectUrlsRef = useRef<string[]>([]);

  const validStoredImages = useMemo(
    () => storedImages.filter((url) => !url.startsWith('blob:')),
    [storedImages]
  );

  const images = useMemo(
    () => [...validStoredImages, ...sessionImages],
    [validStoredImages, sessionImages]
  );

  // Purge any previously persisted ephemeral blob: URLs from localStorage
  useEffect(() => {
    if (storedImages.some((url) => url.startsWith('blob:'))) {
      setStoredImages((prev) => prev.filter((url) => !url.startsWith('blob:')));
    }
  }, [storedImages, setStoredImages]);

  // Revoke session object URLs on unmount
  useEffect(() => {
    return () => {
      objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      objectUrlsRef.current = [];
    };
  }, []);

  const triggerFlash = useCallback(() => {
    setFlashAdd(true);
    audioEngine.playTick(settings.soundTheme);
    setTimeout(() => setFlashAdd(false), 2000);
  }, [settings.soundTheme]);

  const resetReveal = useCallback(() => {
    setIsRevealing(false);
    progressRef.current = 0;
    setProgress(0);
    if (revealEffect === 'grid') {
      setGridState(Array(100).fill(true));
    }
    audioEngine.playTick(settings.soundTheme);
  }, [revealEffect, settings.soundTheme]);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    hasConfig: true,
    help: HELP_INFO,
    onReset: resetReveal,
  });

  useEffect(() => {
    setIsConfigOpen(!isMobile);
  }, [isMobile, setIsConfigOpen]);

  const handleEmptyClick = () => {
    if (images.length === 0) {
      setIsConfigOpen(true);
      triggerFlash();
    }
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const newImages = files.map((file) => URL.createObjectURL(file));
    objectUrlsRef.current.push(...newImages);
    setSessionImages((prev) => [...prev, ...newImages]);
    if (images.length === 0) setCurrentIndex(0);
    audioEngine.playTick(settings.soundTheme);
  };

  useEffect(() => {
    if (isRevealing && mode === 'reveal') {
      const duration = 15000 / revealSpeed;
      const intervalTime = 100;
      const step = (intervalTime / duration) * 100;

      revealTimerRef.current = setInterval(() => {
        const prevProgress = progressRef.current;
        const nextProgress = Math.min(100, prevProgress + step);
        progressRef.current = nextProgress;

        setProgress((prev) => {
          if (prev >= 100) return 100;
          return Math.min(100, prev + step);
        });

        if (nextProgress >= 100) {
          setIsRevealing(false);
          if (revealTimerRef.current) clearInterval(revealTimerRef.current);
        }

        if (revealEffect === 'grid') {
          setGridState((prev) => {
            const next = [...prev];
            const hiddenIndices = next.map((v, i) => (v ? i : -1)).filter((i) => i !== -1);
            if (hiddenIndices.length > 0) {
              const remaining = Math.max(1, 100 - prevProgress);
              const toReveal = Math.ceil(hiddenIndices.length * (step / remaining));
              for (let i = 0; i < toReveal && hiddenIndices.length > 0; i++) {
                const rand = Math.floor(Math.random() * hiddenIndices.length);
                next[hiddenIndices[rand]] = false;
                hiddenIndices.splice(rand, 1);
              }
            }
            return next;
          });
        }
      }, intervalTime);
    } else if (revealTimerRef.current) {
      clearInterval(revealTimerRef.current);
    }
    return () => {
      if (revealTimerRef.current) clearInterval(revealTimerRef.current);
    };
  }, [isRevealing, mode, revealEffect, revealSpeed]);

  const toggleReveal = () => {
    if (progress >= 100) {
      resetReveal();
    } else {
      setIsRevealing(!isRevealing);
      audioEngine.playTick(settings.soundTheme);
    }
  };

  const updateSpotlightFromClient = (clientX: number, clientY: number, isTouch: boolean) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const offsetY = isTouch ? -48 : 0;
    const x = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((clientY + offsetY - rect.top) / rect.height) * 100));
    setMousePos({ x, y });
  };

  const handleSpotlightPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== 'lightsOut') return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    updateSpotlightFromClient(e.clientX, e.clientY, e.pointerType === 'touch');
  };

  const handleSpotlightPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== 'lightsOut') return;
    if (e.pointerType === 'touch' && e.buttons === 0 && !e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      return;
    }
    updateSpotlightFromClient(e.clientX, e.clientY, e.pointerType === 'touch');
  };

  const handleSpotlightPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const revealGridTile = (index: number) => {
    setGridState((prev) => {
      if (!prev[index]) return prev;
      const next = [...prev];
      next[index] = false;
      const remaining = next.filter(Boolean).length;
      setProgress(Math.round(((100 - remaining) / 100) * 100));
      return next;
    });
    audioEngine.playTick(settings.soundTheme);
  };

  const removeImage = (idx: number) => {
    const targetUrl = images[idx];
    if (targetUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(targetUrl);
      objectUrlsRef.current = objectUrlsRef.current.filter((url) => url !== targetUrl);
      setSessionImages((prev) => prev.filter((url) => url !== targetUrl));
    } else {
      setStoredImages((prev) => prev.filter((url) => url !== targetUrl));
    }
    if (currentIndex >= images.length - 1) setCurrentIndex(Math.max(0, images.length - 2));
    audioEngine.playTick(settings.soundTheme);
  };

  const clearAllImages = () => {
    objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    objectUrlsRef.current = [];
    setSessionImages([]);
    setStoredImages([]);
    setCurrentIndex(0);
  };

  return (
    <div className="flex flex-col lg:flex-row gap-8 w-full h-full italic overflow-hidden relative">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        className="shrink-0 lg:h-full"
        compact
        title={intl.formatMessage({ id: 'imagereveal.config.title', defaultMessage: 'Settings' })}
      >
        <div className="space-y-6">
          {/* Mode Selection */}
          <SettingsSection
            label={<FormattedMessage id="imagereveal.config.mode" defaultMessage="Game Mode" />} className="space-y-3"
          >
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => { setMode('reveal'); resetReveal(); }}
                className={`px-1 py-3 rounded-xl border-2 transition-all italic uppercase font-black text-[9px] tracking-widest text-center ${mode === 'reveal' ? 'bg-primary border-indigo-400 text-white' : 'bg-surface border-border text-slate-300 hover:border-primary/20'}`}
              >
                <FormattedMessage id="imagereveal.mode.reveal" defaultMessage="Reveal" />
              </button>
              <button
                onClick={() => { setMode('lightsOut'); resetReveal(); }}
                className={`px-1 py-3 rounded-xl border-2 transition-all italic uppercase font-black text-[9px] tracking-widest text-center ${mode === 'lightsOut' ? 'bg-primary border-indigo-400 text-white' : 'bg-surface border-border text-slate-300 hover:border-primary/20'}`}
              >
                <FormattedMessage id="imagereveal.mode.flashlight" defaultMessage="Flashlight" />
              </button>
            </div>
          </SettingsSection>

          {/* Reveal Effect Selection */}
          <SettingsSection
            label={<FormattedMessage id="imagereveal.config.effect" defaultMessage="Reveal Effect" />} className="space-y-3"
          >
            <div className="grid grid-cols-3 gap-1.5">
              {REVEAL_EFFECTS.map(effect => (
                <button
                  key={effect.id}
                  onClick={() => { setRevealEffect(effect.id); resetReveal(); }}
                  className={`px-1 py-3 rounded-xl border-2 transition-all italic uppercase font-black text-[9px] tracking-widest text-center ${revealEffect === effect.id ? 'bg-primary border-indigo-400 text-white' : 'bg-surface border-border text-slate-300 hover:border-primary/20'}`}
                >
                  <FormattedMessage id={`imagereveal.effect.${effect.id}`} defaultMessage={effect.label} />
                </button>
              ))}
            </div>
          </SettingsSection>

          {/* Reveal Speed Selection */}
          <div className="space-y-3">
            <div className="flex flex-row items-center justify-between px-4 py-3 bg-surface border-2 border-border rounded-[1.5rem] italic">
              <div className="flex items-center gap-3">
                <div className="p-1.5 rounded-lg bg-primary/5 text-primary">
                  <Play size={14} />
                </div>
                <div className="text-xs font-black text-text uppercase">
                  <FormattedMessage id="imagereveal.config.speed" defaultMessage="Speed" />
                </div>
              </div>
              <div className="text-sm font-black text-primary tabular-nums">{revealSpeed}x</div>
            </div>
            <div className="px-2">
              <input
                type="range" min="0.5" max="3" step="0.5" value={revealSpeed}
                onChange={(e) => setRevealSpeed(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-surface-muted rounded-full appearance-none cursor-pointer accent-indigo-600"
              />
            </div>
          </div>

          {/* Manage Images */}
          <div className="space-y-3 pt-4 border-t-2 border-border">
            <div className="flex items-center justify-between px-2">
              <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest opacity-60">
                <FormattedMessage id="imagereveal.config.images" defaultMessage="Images" />
              </label>
              {images.length > 0 && (
                <button
                  onClick={clearAllImages}
                  className="text-[9px] font-black uppercase tracking-widest text-caution hover:text-caution transition-colors"
                >
                  <FormattedMessage id="shared.history.clear" defaultMessage="Clear All" />
                </button>
              )}
            </div>

            <motion.label
              animate={flashAdd ? { scale: [1, 1.05, 1], backgroundColor: ['#f8fafc', '#e0e7ff', '#f8fafc'] } : {}}
              className="flex items-center gap-3 p-4 rounded-[1.5rem] border-4 border-dashed border-border bg-background hover:border-indigo-400 hover:bg-surface transition-all cursor-pointer text-slate-300 hover:text-primary group"
            >
              <input type="file" multiple accept="image/*" onChange={handleUpload} className="hidden" />
              <div className="w-10 h-10 rounded-xl bg-surface flex items-center justify-center border-2 border-border group-hover:border-primary/30">
                <Upload size={20} strokeWidth={3} />
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest">
                <FormattedMessage id="imagereveal.action.add" defaultMessage="Add New Image" />
              </span>
            </motion.label>

            <div className="space-y-2">
              <AnimatePresence initial={false} mode="popLayout">
                {images.map((img, idx) => (
                  <motion.div
                    layout
                    key={img}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    onClick={() => { setCurrentIndex(idx); resetReveal(); if (isMobile) setIsConfigOpen(false); }}
                    className={`relative flex items-center gap-4 p-3 rounded-[1.5rem] border-2 transition-all cursor-pointer ${currentIndex === idx ? 'border-indigo-600 bg-primary/5' : 'border-border bg-surface hover:border-primary/20'}`}
                  >
                    <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 border-2 border-white">
                      <img src={img} width={48} height={48} className="w-full h-full object-cover" alt="Thumbnail" />
                    </div>
                    <span className="flex-1 text-[10px] font-black text-text/80 uppercase truncate tracking-widest">
                      <FormattedMessage id="imagereveal.imageIndex" values={{ index: idx + 1 }} defaultMessage={`Image ${idx + 1}`} />
                    </span>
                    <button
                      onClick={(e) => { e.stopPropagation(); removeImage(idx); }}
                      className="p-2 bg-caution-bg text-caution rounded-xl hover:bg-rose-500 hover:text-white transition-all"
                    >
                      <Trash2 size={12} strokeWidth={3} />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </SettingsPanel>

      <ToolPanel
        alignTop
        fluid={true}
        contentClassName="select-none"
        baseWidth={isMobile ? 460 : 1000}
        baseHeight={isMobile ? 900 : 800}
      >
        <div className="w-full h-full flex-1 min-h-0 flex flex-col gap-4 lg:gap-6 relative z-10 overflow-y-auto p-2 sm:p-4">
          {/* Main Display Area */}
          <div className="flex-1 min-h-[280px] relative bg-surface rounded-card border-4 border-border overflow-hidden flex flex-col">
            <div 
              ref={containerRef}
              onPointerDown={handleSpotlightPointerDown}
              onPointerMove={handleSpotlightPointerMove}
              onPointerUp={handleSpotlightPointerUp}
              onPointerCancel={handleSpotlightPointerUp}
              onClick={handleEmptyClick}
              className={`flex-1 relative cursor-crosshair group overflow-hidden ${mode === 'lightsOut' ? 'touch-none' : ''}`}
            >
              {images.length > 0 ? (
                <>
                  <motion.img 
                    layoutId="active-img"
                    src={images[currentIndex]} 
                    alt="Mystery" 
                    className="w-full h-full object-contain select-none p-6 lg:p-12 cursor-pointer"
                    onClick={() => { if (mode === 'reveal') toggleReveal(); }}
                  />
                  
                  <AnimatePresence mode="wait">
                    {mode === 'lightsOut' ? (
                      <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="absolute inset-0 z-10 pointer-events-none"
                        style={{
                          background: `radial-gradient(circle ${isMobile ? '160px' : '220px'} at ${mousePos.x}% ${mousePos.y}%, transparent 0%, rgba(15, 23, 42, 0.99) 100%)`
                        }}
                      />
                    ) : (
                      <motion.div className="absolute inset-0 z-10 pointer-events-none">
                        {revealEffect === 'blur' && (
                          <div 
                            className="absolute inset-0 backdrop-blur-3xl"
                            style={{ 
                              backdropFilter: `blur(${Math.pow(1 - progress / 100, 2) * 100}px)`,
                              opacity: progress >= 100 ? 0 : 1,
                              backgroundColor: `rgba(255, 255, 255, ${Math.max(0, 0.8 * (1 - progress/100))})`
                            }}
                          />
                        )}

                        {revealEffect === 'pixel' && (
                          <div className="absolute inset-0">
                            <PixelatedImage src={images[currentIndex]} progress={progress} />
                          </div>
                        )}

                        {revealEffect === 'grid' && (
                          <div className="absolute inset-0 grid grid-cols-10 grid-rows-10 pointer-events-auto">
                            {gridState.map((active, i) => (
                              <button
                                key={i}
                                type="button"
                                disabled={!active}
                                aria-label={`Reveal tile ${i + 1}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  revealGridTile(i);
                                }}
                                style={{ opacity: active ? 1 : 0 }}
                                className="bg-slate-200 border border-white transition-opacity touch-manipulation"
                              />
                            ))}
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Desktop Only Navigation Arrows */}
                  {!isMobile && images.length > 1 && (
                    <div className="absolute inset-y-0 left-0 right-0 flex items-center justify-between px-10 pointer-events-none z-30">
                      <button
                        onClick={(e) => { e.stopPropagation(); setCurrentIndex(prev => (prev - 1 + images.length) % images.length); resetReveal(); }}
                        className="p-4 bg-surface/80 backdrop-blur-md rounded-2xl text-text hover:bg-primary hover:text-white transition-all active:scale-90 pointer-events-auto border-2 border-white"
                      >
                        <ChevronLeft size={32} strokeWidth={3} />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); setCurrentIndex(prev => (prev + 1) % images.length); resetReveal(); }}
                        className="p-4 bg-surface/80 backdrop-blur-md rounded-2xl text-text hover:bg-primary hover:text-white transition-all active:scale-90 pointer-events-auto border-2 border-white"
                      >
                        <ChevronRight size={32} strokeWidth={3} />
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-200 gap-8">
                  <div className="w-40 h-40 bg-surface rounded-card border-4 border-border flex items-center justify-center rotate-6">
                    <ImageIcon size={80} strokeWidth={1} className="text-slate-100" />
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-300">Add images to start</span>
                </div>
              )}

              {/* Progress Bar Container */}
              {mode === 'reveal' && images.length > 0 && (
                <div className="absolute bottom-0 left-0 right-0 h-3 bg-background overflow-hidden z-20">
                  <motion.div 
                    className="h-full bg-primary"
                    animate={{ width: `${progress}%` }}
                    transition={{ ease: "linear", duration: 0.1 }}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Bottom Control Bar */}
          <div className="flex items-center gap-4 px-2 lg:px-0">
            {images.length > 1 && isMobile && (
              <div className="flex gap-2">
                <button 
                  onClick={() => { setCurrentIndex(prev => (prev - 1 + images.length) % images.length); resetReveal(); }}
                  className="w-16 h-16 lg:w-20 lg:h-20 bg-surface border-4 border-border rounded-2xl flex items-center justify-center text-neutral-400 hover:text-primary hover:border-primary/20 transition-all active:scale-95"
                >
                  <ChevronLeft size={32} strokeWidth={3} />
                </button>
                <button 
                  onClick={() => { setCurrentIndex(prev => (prev + 1) % images.length); resetReveal(); }}
                  className="w-16 h-16 lg:w-20 lg:h-20 bg-surface border-4 border-border rounded-2xl flex items-center justify-center text-neutral-400 hover:text-primary hover:border-primary/20 transition-all active:scale-95"
                >
                  <ChevronRight size={32} strokeWidth={3} />
                </button>
              </div>
            )}

            <div className="flex-1 flex gap-4">
              <button
                onClick={toggleReveal}
                disabled={images.length === 0 || mode !== 'reveal'}
                className={`flex-1 h-16 lg:h-24 rounded-[2rem] flex items-center justify-center gap-4 text-lg lg:text-2xl font-black uppercase tracking-widest transition-all active:scale-[0.98] ${
                  isRevealing
                    ? 'bg-rose-500 text-white'
                    : 'bg-primary text-white'
                } disabled:opacity-30`}
              >
                {isRevealing ? <Pause size={32} fill="currentColor" /> : <Play size={32} fill="currentColor" />}
                <span className="hidden sm:inline">
                  {isRevealing ? <FormattedMessage id="imagereveal.action.pause" defaultMessage="Pause" /> : <FormattedMessage id="imagereveal.action.play" defaultMessage="Play" />}
                </span>
              </button>

              <button
                onClick={resetReveal}
                disabled={images.length === 0 || (progress === 0 && !isRevealing)}
                className="w-16 h-16 lg:w-24 lg:h-24 bg-surface border-4 border-border rounded-[2rem] flex items-center justify-center text-neutral-400 hover:text-caution hover:border-caution-border transition-all active:scale-95 disabled:opacity-30"
              >
                <RotateCcw size={isMobile ? 28 : 36} strokeWidth={3} />
              </button>
            </div>
          </div>
        </div>
      </ToolPanel>

      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-primary/5 rounded-full blur-[120px] opacity-30 -z-10 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-caution-bg rounded-full blur-[120px] opacity-30 -z-10 pointer-events-none" />
    </div>
  );
};


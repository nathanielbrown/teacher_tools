import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import { Hash, Palette, Zap, Eraser, EyeOff, Volume2, VolumeX, MessageCircle, Play, Square } from 'lucide-react';
import { useIntl, FormattedMessage, IntlShape } from 'react-intl';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { useIsMobile, useLocalStorage } from '@hooks';
import { audioEngine, speak, isLanguageSupported } from '@utils';
import { ToolPanel, SettingsPanel, HelpSteps, FlagIcon } from '@shared';

const getColors = (intl: IntlShape) => [
  { id: 'white', value: '#ffffff', label: intl.formatMessage({ id: 'hundredschart.colors.clear', defaultMessage: 'Clear' }), icon: Eraser },
  { id: 'black', value: '#000000', label: intl.formatMessage({ id: 'hundredschart.colors.hide', defaultMessage: 'Hide' }), icon: EyeOff },
  { id: 'red', value: '#ef4444', label: intl.formatMessage({ id: 'hundredschart.colors.red', defaultMessage: 'Red' }) },
  { id: 'blue', value: '#3b82f6', label: intl.formatMessage({ id: 'hundredschart.colors.blue', defaultMessage: 'Blue' }) },
  { id: 'green', value: '#10b981', label: intl.formatMessage({ id: 'hundredschart.colors.green', defaultMessage: 'Green' }) },
  { id: 'yellow', value: '#f59e0b', label: intl.formatMessage({ id: 'hundredschart.colors.yellow', defaultMessage: 'Yellow' }) },
  { id: 'orange', value: '#f97316', label: intl.formatMessage({ id: 'hundredschart.colors.orange', defaultMessage: 'Orange' }) },
  { id: 'purple', value: '#8b5cf6', label: intl.formatMessage({ id: 'hundredschart.colors.purple', defaultMessage: 'Purple' }) },
];

const getAnimationSpeeds = (intl: IntlShape) => [
  { label: intl.formatMessage({ id: 'hundredschart.speed.slow', defaultMessage: '2 Seconds' }), value: 2000 },
  { label: intl.formatMessage({ id: 'hundredschart.speed.fast', defaultMessage: '1 Second' }), value: 1000 },
  { label: intl.formatMessage({ id: 'hundredschart.speed.instant', defaultMessage: 'Instant' }), value: 0 },
];

const LANGUAGES = [
  { code: 'en-AU', country: 'AU', label: 'English', hello: 'Hello' },
  { code: 'zh-CN', country: 'CN', label: '中文', hello: '你好' },
  { code: 'fr-FR', country: 'FR', label: 'Français', hello: 'Bonjour' },
  { code: 'ja-JP', country: 'JP', label: '日本語', hello: 'こんにちは' },
  { code: 'vi-VN', country: 'VN', label: 'Tiếng Việt', hello: 'Xin chào' },
  { code: 'th-TH', country: 'TH', label: 'ไทย', hello: 'สวัสดี' },
];

const HELP_CONTENT = (
  <HelpSteps prefix="hundredschart" stepCount={4} title="" italic />
);

const applyColorToNumbers = (
  numbers: number[],
  color: string | null,
  prevHighlighted: Record<number, string>,
  prevHidden: number[],
  toggle = false
): { highlighted: Record<number, string>; hidden: number[] } => {
  const nextHighlighted = { ...prevHighlighted };
  const nextHidden = new Set(prevHidden);

  for (const num of numbers) {
    if (color === '#000000') {
      if (toggle && nextHidden.has(num)) {
        nextHidden.delete(num);
      } else {
        nextHidden.add(num);
        delete nextHighlighted[num];
      }
    } else if (color === '#ffffff') {
      nextHidden.delete(num);
      delete nextHighlighted[num];
    } else if (color) {
      if (toggle && nextHighlighted[num] === color) {
        delete nextHighlighted[num];
      } else {
        nextHighlighted[num] = color;
        nextHidden.delete(num);
      }
    }
  }

  return {
    highlighted: nextHighlighted,
    hidden: Array.from(nextHidden),
  };
};

interface ChartCellProps {
  num: number;
  isHidden: boolean;
  highlightColor: string | null;
  onClick: (n: number) => void;
}

const ChartCell: React.FC<ChartCellProps> = ({ num, isHidden, highlightColor, onClick }) => {
  const isCurrentlyVisible = highlightColor !== null ? highlightColor !== '#000000' : !isHidden;

  return (
    <motion.button
      onClick={() => onClick(num)}
      animate={{
        backgroundColor:
          highlightColor && highlightColor !== '#000000'
            ? `${highlightColor}20`
            : isCurrentlyVisible
            ? '#ffffff'
            : '#f8fafc',
        color:
          highlightColor && highlightColor !== '#000000'
            ? highlightColor
            : isCurrentlyVisible
            ? '#0f172a'
            : 'transparent',
        borderColor: highlightColor && highlightColor !== '#000000' ? highlightColor : '#f1f5f9',
      }}
      transition={{ duration: 0.3 }}
      className={`w-full h-full flex items-center justify-center relative overflow-hidden text-xl sm:text-2xl font-black border-[0.5px] ${
        isCurrentlyVisible ? '' : 'bg-background'
      }`}
    >
      <motion.div
        key={highlightColor || (isHidden ? 'hidden' : 'visible')}
        initial={false}
        animate={highlightColor && highlightColor !== '#000000' ? { scale: [1, 0.9, 1.1, 1] } : {}}
        transition={{ duration: 0.4, ease: 'easeInOut' }}
        className="flex items-center justify-center w-full h-full"
      >
        {isCurrentlyVisible ? num : <Hash size={14} className="text-slate-200" />}
      </motion.div>
    </motion.button>
  );
};

export const HundredsChart = () => {
  const { settings } = useSettings();
  const intl = useIntl();
  const isMobile = useIsMobile();

  const colors = getColors(intl);
  const animationSpeeds = getAnimationSpeeds(intl);

  const [hiddenNumbersArr, setHiddenNumbersArr] = useLocalStorage<number[]>('hundredschart_hidden', []);
  const hiddenNumbers = useMemo(() => new Set(hiddenNumbersArr), [hiddenNumbersArr]);

  const [highlighted, setHighlighted] = useLocalStorage<Record<number, string>>('hundredschart_highlighted', {});
  const [activeColor, setActiveColor] = useLocalStorage<string | null>('hundredschart_color', colors[2].value);
  const [animSpeed, setAnimSpeed] = useLocalStorage('hundredschart_speed', 2000);
  const [animState, setAnimState] = useState({ isRunning: false, multiple: 2, current: 1 });
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hasInitializedConfigRef = useRef(false);

  const [soundMode, setSoundMode] = useLocalStorage<'speak' | 'sound' | 'mute'>('hundreds_chart_sound_mode', 'sound');
  const [speakLanguage, setSpeakLanguage] = useLocalStorage('hundreds_chart_lang', 'en-AU');
  const [availableLangs, setAvailableLangs] = useState<string[]>([]);

  useEffect(() => {
    const updateAvailable = () => {
      const supported = LANGUAGES.filter((l) => isLanguageSupported(l.code)).map((l) => l.code);
      setAvailableLangs(supported);
    };

    updateAvailable();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.addEventListener('voiceschanged', updateAvailable);
      return () => window.speechSynthesis.removeEventListener('voiceschanged', updateAvailable);
    }
  }, []);

  const playSound = useCallback(
    (num: number, onEnd?: () => void) => {
      if (soundMode === 'speak') {
        const isEnglish = speakLanguage.startsWith('en');

        if (isEnglish) {
          if (!audioRef.current) audioRef.current = new Audio();
          const audio = audioRef.current;

          audio.pause();
          audio.onended = null;
          audio.onerror = null;

          let finished = false;
          const done = () => {
            if (finished) return;
            finished = true;
            onEnd?.();
          };

          audio.src = `/premium/audio/${num}.ogg`;
          audio.onended = done;
          audio.onerror = () => speak(num.toString(), 1.2, done, speakLanguage);

          const safetyTimeout = setTimeout(done, 4000);

          audio
            .play()
            .then(() => {
              // Playback started successfully
            })
            .catch(() => {
              clearTimeout(safetyTimeout);
              speak(num.toString(), 1.2, done, speakLanguage);
            });

          return () => {
            clearTimeout(safetyTimeout);
            audio.onended = null;
            audio.onerror = null;
          };
        } else {
          speak(num.toString(), 1.0, onEnd, speakLanguage);
          return () => {};
        }
      } else if (soundMode === 'sound') {
        audioEngine.playTick(settings.soundTheme);
        onEnd?.();
      } else {
        onEnd?.();
      }
      return () => {};
    },
    [soundMode, settings.soundTheme, speakLanguage]
  );

  const clearAll = useCallback(() => {
    setHiddenNumbersArr([]);
    setHighlighted({});
    setAnimState({ isRunning: false, multiple: 1, current: 1 });

    if (soundMode !== 'mute') audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme, soundMode, setHiddenNumbersArr, setHighlighted]);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    hasConfig: true,
    onReset: clearAll,
    help: HELP_CONTENT,
  });

  useEffect(() => {
    if (!hasInitializedConfigRef.current) {
      hasInitializedConfigRef.current = true;
      if (!isMobile) setIsConfigOpen(true);
    }
  }, [isMobile, setIsConfigOpen]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
        audioRef.current = null;
      }
    };
  }, []);

  const handleCellClick = (num: number) => {
    playSound(num);
    const next = applyColorToNumbers([num], activeColor, highlighted, hiddenNumbersArr, true);
    setHighlighted(next.highlighted);
    setHiddenNumbersArr(next.hidden);
  };

  const handlePlay = () => {
    if (soundMode !== 'mute') audioEngine.playTick(settings.soundTheme);
    setAnimState((prev) => ({ ...prev, isRunning: true, current: prev.multiple }));
  };

  const handleStop = () => {
    if (soundMode !== 'mute') audioEngine.playTick(settings.soundTheme);
    setAnimState((prev) => ({ ...prev, isRunning: false }));
  };

  useEffect(() => {
    if (!animState.isRunning) return;

    if (animState.current > 100) {
      setAnimState((prev) => ({ ...prev, isRunning: false }));
      return;
    }

    if (animSpeed === 0) {
      const targetNumbers: number[] = [];
      for (let c = animState.current; c <= 100; c += animState.multiple) {
        targetNumbers.push(c);
      }

      setHighlighted((prevH) => applyColorToNumbers(targetNumbers, activeColor, prevH, []).highlighted);
      setHiddenNumbersArr((prevArr) => applyColorToNumbers(targetNumbers, activeColor, {}, prevArr).hidden);
      setAnimState((prev) => ({ ...prev, isRunning: false }));
      return;
    }

    const num = animState.current;

    setHighlighted((prevH) => applyColorToNumbers([num], activeColor, prevH, []).highlighted);
    setHiddenNumbersArr((prevArr) => applyColorToNumbers([num], activeColor, {}, prevArr).hidden);

    let timer: ReturnType<typeof setTimeout>;
    const cleanupSound = playSound(num, () => {
      timer = setTimeout(() => {
        setAnimState((prev) => ({ ...prev, current: prev.current + prev.multiple }));
      }, animSpeed);
    });

    return () => {
      cleanupSound();
      if (timer) clearTimeout(timer);
    };
  }, [animState, activeColor, animSpeed, playSound, setHiddenNumbersArr, setHighlighted]);

  const rows = useMemo(() => {
    const r: number[][] = [];
    for (let i = 0; i < 10; i++) {
      const row: number[] = [];
      for (let j = 1; j <= 10; j++) row.push(i * 10 + j);
      r.push(row);
    }
    return r;
  }, []);

  return (
    <div className="flex flex-col lg:flex-row gap-8 w-full h-full italic overflow-hidden relative">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        className="lg:w-[320px] lg:h-fit"
        compact
        title={intl.formatMessage({ id: 'hundredschart.settings.title', defaultMessage: 'Config' })}
      >
        <div className="space-y-6">
          {/* Color Selection */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-primary opacity-60">
              <Palette size={14} />
              <label className="text-[10px] font-black uppercase tracking-widest block">
                <FormattedMessage id="hundredschart.sidebar.tools" defaultMessage="Colors" />
              </label>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {colors.map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    setActiveColor(c.value);
                    if (soundMode !== 'mute') audioEngine.playTick(settings.soundTheme);
                  }}
                  className={`aspect-square rounded-xl transition-all border-2 flex items-center justify-center ${
                    activeColor === c.value ? 'scale-105 border-slate-900' : 'border-white opacity-60 hover:opacity-100'
                  }`}
                  style={{
                    backgroundColor:
                      c.id === 'white' || c.id === 'black' ? (c.id === 'white' ? '#f8fafc' : '#1e293b') : c.value,
                  }}
                  title={c.label}
                >
                  {c.icon && <c.icon size={14} className={c.id === 'white' ? 'text-neutral-400' : 'text-white'} />}
                </button>
              ))}
            </div>
          </div>

          {/* Sound Selection */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-primary opacity-60">
              <Volume2 size={14} />
              <label className="text-[10px] font-black uppercase tracking-widest block">
                <FormattedMessage id="hundredschart.sidebar.sound" defaultMessage="Sound" />
              </label>
            </div>
            <div className="space-y-2">
              <div className="flex bg-background p-1 rounded-2xl border-4 border-white">
                <button
                  onClick={() => {
                    setSoundMode('speak');
                    const currentLang = LANGUAGES.find((l) => l.code === speakLanguage) || LANGUAGES[0];
                    speak(currentLang.hello, 1.0, undefined, speakLanguage);
                  }}
                  className={`flex-1 py-2 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all flex items-center justify-center gap-2 ${
                    soundMode === 'speak' ? 'bg-primary text-white' : 'text-neutral-400 hover:text-slate-600'
                  }`}
                >
                  <MessageCircle size={12} />
                  <FormattedMessage id="hundredschart.sound.speak" defaultMessage="Speak" />
                </button>
                <button
                  onClick={() => {
                    setSoundMode('sound');
                    audioEngine.playTick(settings.soundTheme);
                  }}
                  className={`flex-1 py-2 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all flex items-center justify-center gap-2 ${
                    soundMode === 'sound' ? 'bg-primary text-white' : 'text-neutral-400 hover:text-slate-600'
                  }`}
                >
                  <Volume2 size={12} />
                  <FormattedMessage id="hundredschart.sound.sound" defaultMessage="Sound" />
                </button>
                <button
                  onClick={() => setSoundMode('mute')}
                  className={`flex-1 py-2 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all flex items-center justify-center gap-2 ${
                    soundMode === 'mute' ? 'bg-primary text-white' : 'text-neutral-400 hover:text-slate-600'
                  }`}
                >
                  <VolumeX size={12} />
                  <FormattedMessage id="hundredschart.sound.mute" defaultMessage="Mute" />
                </button>
              </div>

              {soundMode === 'speak' && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="grid grid-cols-6 gap-1 p-1 bg-surface rounded-xl border border-border"
                >
                  {LANGUAGES.filter((l) => availableLangs.includes(l.code)).map((lang) => (
                    <button
                      key={lang.code}
                      onClick={() => {
                        setSpeakLanguage(lang.code);
                        speak(lang.hello, 1.0, undefined, lang.code);
                      }}
                      className={`aspect-square rounded-lg transition-all flex items-center justify-center ${
                        speakLanguage === lang.code
                          ? 'bg-primary/5 border-primary/30'
                          : 'hover:bg-slate-50 border-transparent'
                      } border`}
                      title={lang.label}
                    >
                      <FlagIcon country={lang.country} className="w-5 h-5 rounded-sm overflow-hidden" />
                    </button>
                  ))}
                </motion.div>
              )}
            </div>
          </div>

          {/* Multiples Selection */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-primary opacity-60">
              <Zap size={14} />
              <label className="text-[10px] font-black uppercase tracking-widest block">
                <FormattedMessage id="hundredschart.sidebar.highlight" defaultMessage="Patterns" />
              </label>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((m) => (
                <button
                  key={m}
                  onClick={() => {
                    setAnimState((prev) => ({ ...prev, multiple: m }));
                    if (soundMode !== 'mute') audioEngine.playTick(settings.soundTheme);
                  }}
                  className={`aspect-square flex items-center justify-center rounded-xl border-2 transition-all font-black text-xs ${
                    animState.multiple === m
                      ? 'bg-primary border-indigo-600 text-white'
                      : 'bg-surface border-border text-neutral-400 hover:border-primary/20'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* Speed Selection */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-primary opacity-60">
              <Zap size={14} />
              <label className="text-[10px] font-black uppercase tracking-widest block">
                <FormattedMessage id="hundredschart.sidebar.animation" defaultMessage="Speed" />
              </label>
            </div>
            <div className="flex bg-background p-1 rounded-2xl border-4 border-white">
              {animationSpeeds.map((s) => (
                <button
                  key={s.label}
                  onClick={() => {
                    setAnimSpeed(s.value);
                    if (soundMode !== 'mute') audioEngine.playTick(settings.soundTheme);
                  }}
                  className={`flex-1 py-2 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all ${
                    animSpeed === s.value ? 'bg-primary text-white' : 'text-neutral-400 hover:text-slate-600'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </SettingsPanel>

      <ToolPanel alignTop fluid contentClassName="italic" baseWidth={isMobile ? 500 : 1100} baseHeight={800}>
        <div className="flex-1 w-full h-full min-h-0 overflow-y-auto custom-scrollbar flex flex-col items-center justify-center relative gap-4 lg:gap-8 p-3 sm:p-6">
          {/* Quick Inline Color Strip on Mobile/Tablet */}
          {isMobile && (
            <div className="flex flex-wrap items-center justify-center gap-1.5 w-full">
              {colors.map((c) => {
                const IconComp = c.icon;
                const isActive = activeColor === c.value;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setActiveColor(c.value);
                      if (soundMode !== 'mute') audioEngine.playTick(settings.soundTheme);
                    }}
                    aria-label={c.label}
                    className={`w-10 h-10 rounded-xl border-2 flex items-center justify-center transition-all active:scale-90 ${
                      isActive ? 'border-primary ring-2 ring-primary/30 scale-105' : 'border-border'
                    }`}
                    style={{ backgroundColor: c.value }}
                  >
                    {IconComp && (
                      <IconComp
                        size={16}
                        className={c.id === 'black' ? 'text-white' : 'text-text/70'}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-col lg:flex-row items-center gap-4 lg:gap-12 w-full justify-center">
            {/* Play Button (desktop left) */}
            <button
              onClick={handlePlay}
              disabled={animState.isRunning}
              className={`hidden lg:flex w-24 h-24 rounded-full items-center justify-center transition-all border-4 active:scale-90 ${
                animState.isRunning
                  ? 'bg-background border-white text-slate-200'
                  : 'bg-surface border-white text-primary hover:bg-primary/5 hover:text-primary'
              }`}
              title="Play Pattern"
            >
              <Play size={40} fill="currentColor" />
            </button>

            {/* Chart */}
            <div className="w-full max-w-xl aspect-square relative z-10 p-2 sm:p-4 bg-surface rounded-3xl border-4 border-border overflow-hidden">
              <div className="grid grid-cols-10 h-full bg-surface rounded-none overflow-hidden border-none">
                {rows.flat().map((num) => (
                  <div key={num} className="aspect-square">
                    <ChartCell
                      num={num}
                      isHidden={hiddenNumbers.has(num)}
                      highlightColor={highlighted[num] || null}
                      onClick={handleCellClick}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Stop Button (desktop right) */}
            <button
              onClick={handleStop}
              disabled={!animState.isRunning}
              className={`hidden lg:flex w-24 h-24 rounded-full items-center justify-center transition-all border-4 active:scale-90 ${
                !animState.isRunning
                  ? 'bg-background border-white text-slate-200'
                  : 'bg-surface border-white text-caution hover:bg-caution-bg hover:text-rose-700'
              }`}
              title="Stop Pattern"
            >
              <Square size={40} fill="currentColor" />
            </button>
          </div>

          <div className="flex items-center gap-3 flex-wrap justify-center">
            {isMobile && (
              <>
                <button
                  onClick={handlePlay}
                  disabled={animState.isRunning}
                  className="min-w-[52px] min-h-[52px] rounded-2xl flex items-center justify-center transition-all border-2 bg-surface border-border text-primary disabled:opacity-40 active:scale-90"
                  title="Play Pattern"
                >
                  <Play size={22} fill="currentColor" />
                </button>
                <button
                  onClick={handleStop}
                  disabled={!animState.isRunning}
                  className="min-w-[52px] min-h-[52px] rounded-2xl flex items-center justify-center transition-all border-2 bg-surface border-border text-caution disabled:opacity-40 active:scale-90"
                  title="Stop Pattern"
                >
                  <Square size={22} fill="currentColor" />
                </button>
              </>
            )}
            <button
              onClick={clearAll}
              className="min-h-[52px] flex items-center gap-2 px-8 lg:px-12 py-3 lg:py-4 bg-surface border-2 border-border rounded-2xl lg:rounded-3xl text-xs lg:text-sm font-black text-neutral-400 hover:border-primary/20 hover:text-primary transition-all active:scale-95 uppercase tracking-[0.2em]"
            >
              <Eraser size={20} />
              <FormattedMessage id="hundredschart.clearall" defaultMessage="Clear All" />
            </button>
          </div>
        </div>
      </ToolPanel>

      <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-primary/5 rounded-full blur-[150px] opacity-40 -z-10 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[800px] h-[800px] bg-caution-bg rounded-full blur-[150px] opacity-40 -z-10 pointer-events-none" />
    </div>
  );
};

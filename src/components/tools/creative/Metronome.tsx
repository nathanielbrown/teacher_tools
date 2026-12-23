import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import { Plus, Minus, Play, Pause, Volume2, VolumeX } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { ToolPanel, SettingsPanel, HelpSteps, SettingsToggle, SoundThemePicker, SettingsSection } from '@shared';
import { audioEngine, SOUND_THEMES } from '@utils';
import { useLocalStorage, useIsMobile } from '@hooks';

export const Metronome = () => {
  const { settings } = useSettings();
  const intl = useIntl();
  const isMobile = useIsMobile();

  const [bpm, setBpm] = useLocalStorage('metronome_bpm', 120);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentBeat, setCurrentBeat] = useState(0);
  const [beatsPerMeasure, setBeatsPerMeasure] = useLocalStorage('metronome_beats', 4);
  const [tickSound, setTickSound] = useLocalStorage('metronome_sound', 'classic');
  const [isMuted, setIsMuted] = useLocalStorage('metronome_muted', false);

  const nextNoteTimeRef = useRef(0);
  const timerIDRef = useRef<number | null>(null);
  const beatRef = useRef(0);
  const tapTimesRef = useRef<number[]>([]);
  const holdDelayRef = useRef<number | null>(null);
  const holdIntervalRef = useRef<number | null>(null);

  const stopHoldRepeat = useCallback(() => {
    if (holdDelayRef.current !== null) {
      window.clearTimeout(holdDelayRef.current);
      holdDelayRef.current = null;
    }
    if (holdIntervalRef.current !== null) {
      window.clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
  }, []);

  const startHoldRepeat = useCallback(
    (delta: number) => {
      stopHoldRepeat();
      setBpm((prev) => Math.max(MIN_BPM, Math.min(MAX_BPM, prev + delta)));
      holdDelayRef.current = window.setTimeout(() => {
        holdIntervalRef.current = window.setInterval(() => {
          setBpm((prev) => Math.max(MIN_BPM, Math.min(MAX_BPM, prev + delta)));
        }, 70);
      }, 320);
    },
    [setBpm, stopHoldRepeat]
  );

  const handleTapTempo = useCallback(() => {
    const now = performance.now();
    const recent = tapTimesRef.current;
    if (recent.length > 0 && now - recent[recent.length - 1] > 2500) {
      recent.length = 0;
    }
    recent.push(now);
    if (recent.length > 5) {
      recent.shift();
    }
    if (recent.length >= 2) {
      let sum = 0;
      for (let i = 1; i < recent.length; i++) {
        sum += recent[i] - recent[i - 1];
      }
      const avgMs = sum / (recent.length - 1);
      if (avgMs > 0) {
        const nextBpm = Math.round(60000 / avgMs);
        setBpm(Math.max(MIN_BPM, Math.min(MAX_BPM, nextBpm)));
      }
    }
    audioEngine.playTick(tickSound);
  }, [setBpm, tickSound]);

  useEffect(() => {
    return () => {
      stopHoldRepeat();
    };
  }, [stopHoldRepeat]);

  const scheduler = useCallback(() => {
    const ctx = audioEngine.getContext();
    if (!isPlaying || !ctx) return;

    while (nextNoteTimeRef.current < ctx.currentTime + 0.1) {
      const scheduleTime = nextNoteTimeRef.current;
      const isDownbeat = beatRef.current === 0;

      if (!isMuted) {
        audioEngine.playTick(tickSound, scheduleTime, isDownbeat);
      }

      const currentBeatVal = beatRef.current;
      const delay = (scheduleTime - ctx.currentTime) * 1000;

      setTimeout(() => {
        setCurrentBeat(currentBeatVal);
      }, Math.max(0, delay));

      const secondsPerBeat = 60.0 / bpm;
      nextNoteTimeRef.current += secondsPerBeat;
      beatRef.current = (beatRef.current + 1) % beatsPerMeasure;
    }
    timerIDRef.current = window.setTimeout(scheduler, 25);
  }, [bpm, beatsPerMeasure, tickSound, isPlaying, isMuted]);

  const toggleMetronome = useCallback(() => {
    const ctx = audioEngine.getContext();
    if (!ctx) return;

    if (!isPlaying) {
      nextNoteTimeRef.current = ctx.currentTime;
      setIsPlaying(true);
      beatRef.current = 0;
      setCurrentBeat(0);
    } else {
      setIsPlaying(false);
      if (timerIDRef.current) clearTimeout(timerIDRef.current);
    }
  }, [isPlaying]);

  useEffect(() => {
    if (isPlaying) {
      scheduler();
    } else if (timerIDRef.current) {
      clearTimeout(timerIDRef.current);
    }
    return () => {
      if (timerIDRef.current) clearTimeout(timerIDRef.current);
    };
  }, [isPlaying, scheduler]);

  const resetMetronome = useCallback(() => {
    setIsPlaying(false);
    setBpm(120);
    setBeatsPerMeasure(4);
    setTickSound('classic');
    setIsMuted(false);
    setCurrentBeat(0);
    beatRef.current = 0;
    if (timerIDRef.current) clearTimeout(timerIDRef.current);
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme, setBpm, setBeatsPerMeasure, setTickSound, setIsMuted]);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: resetMetronome,
    hasConfig: true,
  });

  return (
    <div className="flex flex-col lg:flex-row gap-8 w-full h-full italic overflow-hidden relative">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        compact
        title={intl.formatMessage({ id: 'metronome.settings.title', defaultMessage: 'Config' })}
      >
        <div className="space-y-8">
          <SettingsToggle
            label={<FormattedMessage id="metronome.settings.mute" defaultMessage="Mute" />}
            isOn={isMuted}
            onToggle={() => setIsMuted(!isMuted)}
            icon={
              <div className={`p-1.5 rounded-lg ${isMuted ? 'bg-caution-bg text-caution' : 'bg-primary/5 text-primary'}`}>
                {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              </div>
            }
          />

          <SettingsSection
            label={<FormattedMessage id="metronome.settings.beats" defaultMessage="Beats" />} className="space-y-3"
          >
            <div className="grid grid-cols-4 gap-1.5">
              {BEAT_OPTIONS.map((num) => (
                <button
                  key={num}
                  onClick={() => setBeatsPerMeasure(num)}
                  className={`py-2 rounded-xl border-2 transition-all font-black text-xs ${
                    beatsPerMeasure === num
                      ? 'bg-primary border-indigo-400 text-white'
                      : 'bg-surface border-border text-neutral-400 hover:border-primary/20'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
          </SettingsSection>

          <SoundThemePicker
            value={tickSound}
            options={SOUND_THEMES}
            label={<FormattedMessage id="metronome.settings.sound" defaultMessage="Sound" />}
            onChange={(theme) => {
              setTickSound(theme);
              audioEngine.playTick(theme);
            }}
            getOptionLabel={(theme) => (
              <FormattedMessage id={`metronome.sound.${theme}`} defaultMessage={theme} />
            )}
          />
        </div>
      </SettingsPanel>

      <ToolPanel
        alignTop
        fluid
        contentClassName="select-none"
        baseWidth={isMobile ? 460 : 1100}
        baseHeight={800}
      >
        <div className="w-full h-full overflow-y-auto flex flex-col items-center justify-center p-3 sm:p-6">
          <div className="w-full max-w-3xl flex flex-col items-center gap-6 sm:gap-10 relative z-10 my-auto">
            <div className={`text-center ${isMobile ? 'space-y-2' : 'space-y-6'}`}>
              <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black text-text tracking-tighter uppercase leading-none">
                <FormattedMessage id="metronome.title" defaultMessage="Metronome" />
              </h1>

              <div className="flex justify-center gap-2 sm:gap-3 h-6 w-full max-w-md mx-auto">
                {Array.from({ length: beatsPerMeasure }).map((_, i) => (
                  <motion.div
                    key={i}
                    animate={{
                      scale: currentBeat === i && isPlaying ? 1.2 : 1,
                      backgroundColor:
                        currentBeat === i && isPlaying ? (i === 0 ? '#ef4444' : '#6366f1') : '#e2e8f0',
                    }}
                    className={`flex-1 rounded-full border-2 border-white ${
                      isMobile ? 'max-w-[30px] h-4 md:max-w-[40px] md:h-6' : 'max-w-[40px] h-6'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="w-full bg-surface/40 backdrop-blur-md rounded-card border-4 border-white p-5 sm:p-8 lg:p-14 flex flex-col items-center relative overflow-hidden">
              <div className="relative flex flex-col items-center w-full">
                <div className="flex items-center justify-center gap-4 sm:gap-8 lg:gap-12 w-full">
                  <button
                    type="button"
                    onPointerDown={() => startHoldRepeat(-1)}
                    onPointerUp={stopHoldRepeat}
                    onPointerLeave={stopHoldRepeat}
                    onPointerCancel={stopHoldRepeat}
                    className="w-12 h-12 sm:w-16 sm:h-16 shrink-0 bg-surface rounded-2xl flex items-center justify-center text-neutral-400 hover:text-primary active:scale-95 transition-all border-2 border-border touch-manipulation select-none"
                    aria-label="Decrease BPM"
                  >
                    <Minus size={isMobile ? 24 : 28} strokeWidth={3} />
                  </button>

                  <div className="text-center min-w-0">
                    <div className="text-6xl sm:text-8xl lg:text-[10rem] font-black text-text tabular-nums leading-none tracking-tighter">
                      {bpm}
                    </div>
                    <div className="text-xs sm:text-sm mt-2 sm:mt-4 font-black text-primary uppercase tracking-[0.5em] sm:tracking-[0.8em] ml-2 sm:ml-4">
                      <FormattedMessage id="metronome.bpm" defaultMessage="BPM" />
                    </div>
                  </div>

                  <button
                    type="button"
                    onPointerDown={() => startHoldRepeat(1)}
                    onPointerUp={stopHoldRepeat}
                    onPointerLeave={stopHoldRepeat}
                    onPointerCancel={stopHoldRepeat}
                    className="w-12 h-12 sm:w-16 sm:h-16 shrink-0 bg-surface rounded-2xl flex items-center justify-center text-neutral-400 hover:text-primary active:scale-95 transition-all border-2 border-border touch-manipulation select-none"
                    aria-label="Increase BPM"
                  >
                    <Plus size={isMobile ? 24 : 28} strokeWidth={3} />
                  </button>
                </div>
              </div>

              <div className="w-full mt-8 sm:mt-12 px-2 sm:px-4 h-10 flex items-center">
                <input
                  type="range"
                  min={MIN_BPM}
                  max={MAX_BPM}
                  value={bpm}
                  onChange={(e) => setBpm(parseInt(e.target.value, 10))}
                  className="w-full h-3 bg-slate-200/50 rounded-full appearance-none cursor-pointer accent-indigo-600"
                  aria-label="BPM slider"
                />
              </div>
            </div>

            <div className="w-full flex flex-col sm:flex-row items-center justify-center gap-3 mt-2">
              <button
                type="button"
                onClick={toggleMetronome}
                className={`w-full sm:flex-1 max-w-md py-5 sm:py-7 rounded-card flex items-center justify-center gap-4 font-black uppercase tracking-[0.2em] text-lg transition-all active:scale-95 border-4 border-white touch-manipulation ${
                  isPlaying
                    ? 'bg-rose-500 text-white hover:bg-rose-600'
                    : 'bg-emerald-500 text-white hover:bg-emerald-600'
                }`}
              >
                {isPlaying ? (
                  <>
                    <Pause size={24} fill="currentColor" />
                    <FormattedMessage id="metronome.stop" defaultMessage="Stop" />
                  </>
                ) : (
                  <>
                    <Play size={24} fill="currentColor" className="ml-1" />
                    <FormattedMessage id="metronome.start" defaultMessage="Start" />
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleTapTempo}
                className="w-full sm:w-auto min-h-[56px] px-7 py-4 sm:py-7 rounded-card bg-surface border-4 border-border text-text font-black uppercase tracking-widest text-sm hover:border-primary/40 active:scale-95 transition-all touch-manipulation shrink-0"
              >
                <FormattedMessage id="metronome.tap_tempo" defaultMessage="Tap Tempo" />
              </button>
            </div>
          </div>

          <div className="hidden sm:block absolute top-0 right-0 w-[600px] h-[600px] bg-primary/5 rounded-full blur-[140px] -z-10 pointer-events-none" />
          <div className="hidden sm:block absolute bottom-0 left-0 w-[600px] h-[600px] bg-purple-50/30 rounded-full blur-[140px] -z-10 pointer-events-none" />
        </div>
      </ToolPanel>
    </div>
  );
};

// Static content
const MIN_BPM = 20;
const MAX_BPM = 280;
const BEAT_OPTIONS = [2, 3, 4, 6, 8, 12];

const HELP_CONTENT = (
  <HelpSteps prefix="metronome" stepCount={2} />
);

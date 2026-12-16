import React, { useRef } from 'react';
import { Plus, Minus } from 'lucide-react';
import { motion } from 'framer-motion';
import { FormattedMessage } from 'react-intl';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { useIsMobile, useLocalStorage } from '@hooks';
import { TOOL_PALETTE } from '@data/palettes';
import { audioEngine } from '@utils';
import { ToolPanel, SettingsPanel, HelpSteps } from '@shared';

const DEFAULT_COLOR = '#ef4444';

const HELP_CONTENT = (
  <HelpSteps
    italic
    steps={[
      {
        id: 'fractionTool.help.step1',
        defaultMessage: 'Use the arrows to change the top number (numerator) and bottom number (denominator).',
        badgeClassName: 'bg-primary/5 text-primary',
      },
      {
        id: 'fractionTool.help.step2',
        defaultMessage: 'Watch the rectangle and number line change to show your fraction.',
        badgeClassName: 'bg-primary/5 text-primary',
      },
      {
        id: 'fractionTool.help.step3',
        defaultMessage: 'Click on pieces of the rectangle to select how many you have.',
        badgeClassName: 'bg-primary/5 text-primary',
      },
      {
        id: 'fractionTool.help.step4',
        defaultMessage: 'Open the Colors menu to change the color of your fraction.',
        badgeClassName: 'bg-primary/5 text-primary',
      },
    ]}
  />
);

export const FractionTool = () => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [numerator, setNumerator] = useLocalStorage('fractiontool_numerator', 2);
  const [denominator, setDenominator] = useLocalStorage('fractiontool_denominator', 4);
  const [activeColor, setActiveColor] = useLocalStorage('fractiontool_color', DEFAULT_COLOR);

  const lineRef = useRef<HTMLDivElement>(null);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    hasConfig: true,
    onReset: () => {
      setNumerator(2);
      setDenominator(4);
      setActiveColor(DEFAULT_COLOR);
      setIsConfigOpen(false);
      audioEngine.playTick(settings.soundTheme);
    },
    help: HELP_CONTENT,
  });

  const updateNumerator = (delta: number) => {
    const next = Math.max(0, Math.min(denominator, numerator + delta));
    if (next !== numerator) {
      setNumerator(next);
      audioEngine.playTick(settings.soundTheme);
    }
  };

  const updateDenominator = (delta: number) => {
    const next = Math.max(1, Math.min(20, denominator + delta));
    if (next !== denominator) {
      setDenominator(next);
      if (numerator > next) setNumerator(next);
      audioEngine.playTick(settings.soundTheme);
    }
  };

  const updateNumeratorFromClientX = (clientX: number) => {
    if (!lineRef.current) return;
    const rect = lineRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const percent = Math.max(0, Math.min(1, x / rect.width));
    const closestVal = Math.round(percent * denominator);
    if (closestVal !== numerator) {
      setNumerator(closestVal);
      audioEngine.playTick(settings.soundTheme);
    }
  };

  const endpoints = [
    { value: 0, positionClass: 'left-0' },
    { value: denominator, positionClass: 'right-0' },
  ];

  return (
    <div className="flex flex-col lg:flex-row gap-8 w-full h-full font-['Outfit'] select-none overflow-hidden relative">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        compact
        className="lg:w-[320px]"
      >
        <div className="space-y-6">
          <div className="space-y-3">
            <h4 className="text-[10px] font-black uppercase tracking-widest text-neutral-400 italic">
              <FormattedMessage id="fractionTool.settings.color" defaultMessage="Fraction Color" />
            </h4>
            <div className="grid grid-cols-4 gap-4">
              {TOOL_PALETTE.map((color) => (
                <button
                  key={color}
                  onClick={() => {
                    setActiveColor(color);
                    audioEngine.playTick(settings.soundTheme);
                  }}
                  className={`aspect-square rounded-2xl border-4 transition-all hover:scale-110 flex items-center justify-center ${
                    activeColor === color ? 'border-indigo-600 scale-110' : 'border-white'
                  }`}
                  style={{ backgroundColor: color }}
                  aria-label={`Select color ${color}`}
                >
                  {activeColor === color && <div className="w-4 h-4 rounded-full bg-surface" />}
                </button>
              ))}
            </div>
          </div>
        </div>
      </SettingsPanel>

      <ToolPanel
        className="flex-1 italic"
        baseWidth={isMobile ? 400 : 1200}
        baseHeight={800}
        fluid={isMobile}
      >
        <div className="flex flex-col lg:flex-row gap-4 lg:gap-8 w-full h-full relative z-10 p-4 lg:p-8 overflow-y-auto lg:overflow-hidden custom-scrollbar">
          {/* Left: Fraction Readout Core */}
          <div className="w-full lg:w-[400px] shrink-0 bg-surface rounded-[2rem] lg:rounded-[4rem] border-4 border-white flex flex-col items-center justify-center relative overflow-hidden group py-2 md:py-12 lg:py-0">
            <div className="flex flex-col items-center gap-2 lg:gap-4 bg-surface p-2 md:p-6 lg:p-8 rounded-[2rem] lg:rounded-[5rem] border-4 border-white relative group/core">
              <div className="flex items-center gap-2 md:gap-6 lg:gap-8">
                <button
                  onClick={() => updateNumerator(-1)}
                  className="text-slate-200 hover:text-primary transition-all active:scale-95"
                  aria-label="Decrease numerator"
                >
                  <Minus size={isMobile ? 24 : 48} strokeWidth={4} />
                </button>
                <span className="text-[4rem] md:text-[10rem] font-black leading-none text-text tabular-nums tracking-tighter">
                  {numerator}
                </span>
                <button
                  onClick={() => updateNumerator(1)}
                  className="text-slate-200 hover:text-primary transition-all active:scale-95"
                  aria-label="Increase numerator"
                >
                  <Plus size={isMobile ? 24 : 48} strokeWidth={4} />
                </button>
              </div>

              <div className="w-full h-1.5 md:h-4 bg-slate-800 rounded-full" />

              <div className="flex items-center gap-2 md:gap-6 lg:gap-8">
                <button
                  onClick={() => updateDenominator(-1)}
                  className="text-slate-200 hover:text-primary transition-all active:scale-95"
                  aria-label="Decrease denominator"
                >
                  <Minus size={isMobile ? 24 : 48} strokeWidth={4} />
                </button>
                <span className="text-[4rem] md:text-[10rem] font-black leading-none text-text tabular-nums tracking-tighter">
                  {denominator}
                </span>
                <button
                  onClick={() => updateDenominator(1)}
                  className="text-slate-200 hover:text-primary transition-all active:scale-95"
                  aria-label="Increase denominator"
                >
                  <Plus size={isMobile ? 24 : 48} strokeWidth={4} />
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Rectangle (Top) and Line (Bottom) */}
          <div className="flex-1 flex flex-col gap-8">
            {/* Rectangle Visualization Module */}
            <div className="flex-1 bg-surface rounded-[2.5rem] md:rounded-[4rem] border-4 border-white flex items-center justify-center relative overflow-hidden p-4 md:p-8">
              <div className="w-full max-w-[900px] h-24 md:h-32 border-4 border-border rounded-[1.5rem] md:rounded-[2rem] overflow-hidden flex bg-background relative group/rect">
                {Array.from({ length: denominator }).map((_, i) => {
                  const isActive = i < numerator;
                  return (
                    <motion.div
                      key={i}
                      initial={false}
                      animate={{
                        backgroundColor: isActive ? activeColor : '#ffffff',
                      }}
                      onClick={() => {
                        setNumerator(i + 1);
                        audioEngine.playTick(settings.soundTheme);
                      }}
                      className="flex-1 border-r-4 last:border-r-0 border-white cursor-pointer hover:brightness-95 transition-all relative"
                    />
                  );
                })}
              </div>
            </div>

            {/* Number Line Module */}
            <div className="h-[140px] md:h-[250px] bg-surface p-2 md:p-8 rounded-[1.5rem] md:rounded-[4rem] border-4 border-white flex flex-col justify-end pb-4 md:pb-12 relative overflow-hidden shrink-0 select-none">
              <div className="px-4 md:px-8 pt-16 md:pt-24 pb-4 md:pb-8 relative z-10">
                <div
                  ref={lineRef}
                  onClick={(e) => updateNumeratorFromClientX(e.clientX)}
                  className="h-4 bg-background rounded-full w-full relative cursor-pointer group"
                >
                  {endpoints.map(({ value, positionClass }) => (
                    <div
                      key={positionClass}
                      className={`absolute top-1/2 -translate-y-1/2 ${positionClass} h-8 md:h-16 w-1 bg-surface-muted`}
                    >
                      <div className="absolute -top-10 md:-top-12 left-1/2 -translate-x-1/2 flex flex-col items-center">
                        <span className="text-xs md:text-sm font-black text-neutral-400">{value}</span>
                        <div className="w-4 h-0.5 bg-slate-200 my-0.5" />
                        <span className="text-xs md:text-sm font-black text-neutral-400">{denominator}</span>
                      </div>
                    </div>
                  ))}
                  {denominator > 1 &&
                    Array.from({ length: denominator - 1 }).map((_, i) => (
                      <div
                        key={i}
                        className="absolute top-1/2 -translate-y-1/2 w-0.5 h-4 md:h-8 bg-surface-muted"
                        style={{ left: `${((i + 1) / denominator) * 100}%` }}
                      >
                        <div className="absolute -top-12 md:-top-20 left-1/2 -translate-x-1/2 flex flex-col items-center">
                          <span
                            className={`text-sm md:text-xl font-black text-neutral-400 ${
                              denominator > 12 ? 'hidden sm:block' : ''
                            }`}
                          >
                            {i + 1}
                          </span>
                          <div
                            className={`w-4 md:w-6 h-1 bg-slate-200 my-0.5 ${
                              denominator > 12 ? 'hidden sm:block' : ''
                            }`}
                          />
                          <span
                            className={`text-sm md:text-xl font-black text-neutral-400 ${
                              denominator > 12 ? 'hidden sm:block' : ''
                            }`}
                          >
                            {denominator}
                          </span>
                        </div>
                      </div>
                    ))}
                  <motion.div
                    onPan={(_, info) => updateNumeratorFromClientX(info.point.x)}
                    className="absolute top-1/2 -translate-y-1/2 w-8 h-8 md:w-12 md:h-12 rounded-xl md:rounded-2xl border-4 border-white flex items-center justify-center z-10 cursor-grab active:cursor-grabbing"
                    style={{
                      left: `calc(${(numerator / denominator) * 100}% - ${isMobile ? '1rem' : '1.5rem'})`,
                      backgroundColor: activeColor,
                    }}
                    transition={{ type: 'spring', damping: 25, stiffness: 600 }}
                  >
                    <div className="w-2 h-2 rounded-full bg-surface/50" />
                  </motion.div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-primary/5 rounded-full blur-[150px] opacity-40 -z-10 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[800px] h-[800px] bg-caution-bg rounded-full blur-[150px] opacity-40 -z-10 pointer-events-none" />
      </ToolPanel>
    </div>
  );
};

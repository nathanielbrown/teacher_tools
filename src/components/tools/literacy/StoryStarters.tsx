import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Star,
  History,
  RefreshCcw
} from 'lucide-react';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import { useIntl, FormattedMessage } from 'react-intl';
import { ToolPanel, HelpSteps, PaginationBar, HistoryPanel } from '@shared';
import { useLocalStorage, useIsMobile } from '@hooks';

// 1. Types
interface StoryPrompt {
  id: string;
  text: string;
}

// 2. Constants
const STORY_PROMPTS: Record<number, StoryPrompt[]> = {
  1: [
    { id: 'magic_bone', text: "Once upon a time, a little dog found a magic bone..." },
    { id: 'friendly_bear', text: "In a dark forest, a friendly bear woke up and..." },
    { id: 'blue_drops', text: "The sun was shining when suddenly it started raining blue drops..." },
    { id: 'brave_kitten', text: "A brave kitten wanted to climb the highest tree..." },
    { id: 'shiny_coin', text: "Under the sea, a tiny fish found a shiny coin..." }
  ],
  2: [
    { id: 'toy_box', text: "The old toy box in the attic started making a strange noise..." },
    { id: 'missing_moon', text: "When I looked out my window, the moon was missing!" },
    { id: 'paintbrush', text: "A magical paintbrush drew things that came to life." },
    { id: 'candy_world', text: "The secret door in the library led to a world of candy." },
    { id: 'walking_opposite', text: "My shadow started walking the opposite way I was going!" }
  ],
  3: [
    { id: 'sky_x', text: "The map had an X, but it wasn't on the ground, it was in the sky." },
    { id: 'clock_thirteen', text: "Every time the clock struck thirteen, time would freeze." },
    { id: 'tail_backpack', text: "The new kid at school had a tail sticking out of his backpack." },
    { id: 'invisible_ink', text: "A message in a bottle washed ashore, written in invisible ink." },
    { id: 'swapped_voices', text: "The zoo animals swapped voices for a day." }
  ],
  4: [
    { id: 'bug_spaceship', text: "The spaceship landed in our backyard, but it was the size of a bug." },
    { id: 'grandma_superhero', text: "I discovered my grandma was a retired superhero." },
    { id: 'animal_coin', text: "The ancient coin allowed whoever held it to speak to animals." },
    { id: 'winking_painting', text: "The painting in the museum winked at me when no one was looking." },
    { id: 'train_ticket', text: "We found a train ticket with tomorrow's date and an unknown destination." }
  ],
  5: [
    { id: 'storm_creatures', text: "The storm brought more than rain; it brought creatures of wind and lightning." },
    { id: 'self_writing_book', text: "The last library on Earth contained a book that wrote itself." },
    { id: 'mirror_worlds', text: "Every reflection in the mirror showed a slightly different world." },
    { id: 'deleting_invention', text: "The invention was meant to clean rooms, but it started deleting them instead." },
    { id: 'mysterious_signal', text: "A mysterious signal interrupted every screen in the city." }
  ],
  6: [
    { id: 'time_left', text: "The chronometer didn't tell time; it told you how much time you had left." },
    { id: 'floating_city', text: "The city floated above the clouds, anchored by massive chains that were rusting." },
    { id: 'forgotten_event', text: "Nobody remembered the event, except for the photographs that proved it happened." },
    { id: 'forgotten_memories', text: "The artifact hummed with a frequency that unlocked forgotten memories." },
    { id: 'shrinking_perimeter', text: "We were warned never to go past the perimeter, but the perimeter was shrinking." }
  ]
};

// 3. Text (Help and Info)
const HELP_CONTENT = (
  <HelpSteps prefix="storystarters" stepCount={4} />
);

// 4. Component
export const StoryStarters = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [yearLevel, setYearLevel] = useLocalStorage<number>('story_starters_year_level', 3);
  const [hasSelectedYear, setHasSelectedYear] = useLocalStorage<boolean>('story_star_year_selected', false);
  const [prompt, setPrompt] = useLocalStorage<StoryPrompt | null>('story_starters_prompt', null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isMobileHistoryOpen, setIsMobileHistoryOpen] = useState(false);
  const [history, setHistory] = useLocalStorage<StoryPrompt[]>('story_starters_history', []);
  const [historyIndex, setHistoryIndex] = useState(0);

  const generatePrompt = useCallback(() => {
    setIsGenerating(true);
    setPrompt(null);
    audioEngine.playTick(settings.soundTheme);
    
    setTimeout(() => {
      const currentYear = (yearLevel >= 1 && yearLevel <= 6) ? yearLevel : 3;
      const prompts = STORY_PROMPTS[currentYear];
      const randomPrompt = prompts[Math.floor(Math.random() * prompts.length)];
      
      if (randomPrompt) {
        setPrompt(randomPrompt);
        setHistory(prev => [randomPrompt, ...prev].slice(0, 50));
        setHistoryIndex(0);
      }
      setIsGenerating(false);
    }, 600);
  }, [yearLevel, settings.soundTheme, setPrompt, setHistory, setIsGenerating]);

  const resetTool = useCallback(() => {
    setPrompt(null);
    setHistory([]);
    setHistoryIndex(0);
    setHasSelectedYear(false);
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme, setPrompt, setHistory, setHasSelectedYear]);

  useToolHeader({
    help: HELP_CONTENT,
    onReset: resetTool,
    hasConfig: false,
  });

  return (
    <div className="flex flex-col lg:flex-row gap-4 lg:gap-8 h-full w-full italic min-h-0 overflow-hidden">
      <ToolPanel 
        alignTop
        fluid={true}
        baseWidth={isMobile ? 420 : 1000} 
        baseHeight={800}
      >
        <div className="w-full h-full flex-1 min-h-0 flex flex-col items-center py-6 md:py-12 relative overflow-y-auto">
          <div className="flex-1 w-full max-w-4xl flex flex-col items-center justify-center relative z-10 px-6 md:px-12 text-center">
            <AnimatePresence mode="wait">
              {prompt ? (
                <motion.div
                  key={prompt.id}
                  initial={{ opacity: 0, scale: 0.95, y: 30 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 1.05, y: -30 }}
                  className="space-y-6 md:space-y-12"
                >

                  
                  <h2 className="text-2xl md:text-5xl lg:text-7xl font-black text-text leading-[1.1] tracking-tighter italic uppercase ">
                    <FormattedMessage 
                      id={`storystarters.prompt.${prompt?.id || 'unknown'}`} 
                      defaultMessage={prompt?.text || ''} 
                    />
                  </h2>
                  
                  <div className="flex items-center justify-center gap-4">
                    <div className="h-1 w-8 sm:w-12 bg-surface-muted rounded-full" />
                    <button
                      type="button"
                      onClick={() => {
                        setHasSelectedYear(false);
                        setPrompt(null);
                        audioEngine.playTick(settings.soundTheme);
                      }}
                      className="min-h-[40px] px-6 py-2.5 bg-surface border-2 border-border hover:border-primary/40 rounded-full flex items-center gap-2.5 transition-colors active:scale-95"
                    >
                      <Star size={18} className="text-amber-400 fill-amber-400" />
                      <span className="text-xs font-black text-text/70 uppercase tracking-widest">
                        <FormattedMessage id="storystarters.label.level" values={{ n: yearLevel }} />
                      </span>
                    </button>
                    <div className="h-1 w-8 sm:w-12 bg-surface-muted rounded-full" />
                  </div>
                </motion.div>
              ) : !hasSelectedYear ? (
                <motion.div
                  key="year-selection"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-col items-center gap-12"
                >
                  <div className="space-y-4">
                    <h3 className="text-2xl md:text-5xl font-black text-text tracking-tighter italic uppercase leading-none">
                      <FormattedMessage id="storystarters.label.select_year" defaultMessage="Select Year Level" />
                    </h3>
                  </div>
                  <div className="grid grid-cols-3 gap-6 w-full max-w-xl">
                    {[1, 2, 3, 4, 5, 6].map(year => (
                      <button
                        key={year}
                        onClick={() => { setYearLevel(year); setHasSelectedYear(true); audioEngine.playTick(settings.soundTheme); }}
                        className={`h-16 md:h-24 rounded-2xl md:rounded-3xl border-4 flex items-center justify-center text-2xl md:text-3xl font-black transition-all bg-surface border-border text-neutral-400 hover:border-indigo-400 hover:text-primary hover:scale-105 `}
                      >
                        {year}
                      </button>
                    ))}
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="idle"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex flex-col items-center gap-12"
                >
                  <div className="space-y-4">
                    <h3 className="text-3xl md:text-6xl font-black text-text tracking-tighter italic uppercase leading-none">
                      <FormattedMessage id="storystarters.title" />
                    </h3>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            {hasSelectedYear && (
              <div className="relative z-30 mt-auto md:mt-8">
                <button
                  onClick={generatePrompt}
                  disabled={isGenerating}
                  className="group flex items-center gap-4 md:gap-8 h-16 md:h-24 px-8 md:px-12 bg-orange-600 text-white rounded-card font-black text-lg md:text-2xl  hover:bg-dark-bg transition-all tracking-tighter italic uppercase border-4 md:border-8 border-white active:scale-95 disabled:opacity-50"
                >
                  {isGenerating && <RefreshCcw size={32} strokeWidth={3} className="animate-spin" />}
                  {isGenerating ? <FormattedMessage id="storystarters.generating" /> : <FormattedMessage id="storystarters.generate" />}
                </button>
              </div>
            )}
          </div>
        </div>
      </ToolPanel>

      <div className="w-full lg:w-[320px] shrink-0 flex flex-col gap-4">
      {isMobile ? (
        <AnimatePresence mode="wait">
          {history.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="w-full bg-surface rounded-[2rem] border-4 border-white p-4 space-y-4 relative overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setIsMobileHistoryOpen((prev) => !prev)}
                className="w-full flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-primary/5 flex items-center justify-center text-primary">
                    <History size={18} strokeWidth={3} />
                  </div>
                  <h4 className="text-sm font-black text-text uppercase tracking-tighter italic">
                    <FormattedMessage id="storystarters.history.title" /> ({history.length})
                  </h4>
                </div>
                <span className="text-xs font-black text-primary uppercase">
                  {isMobileHistoryOpen ? '−' : '+'}
                </span>
              </button>

              {isMobileHistoryOpen && (
                <>
                  <div className="flex justify-center">
                    <PaginationBar
                      currentPage={historyIndex + 1}
                      totalPages={history.length}
                      onPageChange={(page) => {
                        setHistoryIndex(page - 1);
                        audioEngine.playTick(settings.soundTheme);
                      }}
                      label={`${historyIndex + 1} / ${history.length}`}
                      className="gap-2"
                    />
                  </div>
                  <div className="relative p-4 bg-background rounded-[1.5rem] border-2 border-border min-h-[80px] flex items-center justify-center text-center">
                     <AnimatePresence mode="wait">
                       <motion.p 
                         key={historyIndex}
                         initial={{ opacity: 0, scale: 0.9 }}
                         animate={{ opacity: 1, scale: 1 }}
                         exit={{ opacity: 0, scale: 1.1 }}
                         className="text-sm font-black text-text italic leading-tight"
                       >
                         "<FormattedMessage 
                           id={`storystarters.prompt.${history[historyIndex]?.id || 'unknown'}`} 
                           defaultMessage={history[historyIndex]?.text || ''} 
                         />"
                       </motion.p>
                     </AnimatePresence>
                  </div>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      ) : (
        <HistoryPanel
          title={intl.formatMessage({ id: 'storystarters.history.title' })}
          items={history}
          onClear={resetTool}
          emptyMessage={intl.formatMessage({ id: 'storystarters.history.empty' })}
          icon={History}
          renderItem={(item, index) => (
            <motion.div
              key={index}
              layout
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="p-6 bg-surface rounded-[2rem] border-4 border-white  flex flex-col items-start gap-2 transition-all hover:scale-[1.02]  hover:border-primary/20"
            >
              <div className="flex items-center gap-2">
                 <div className="w-8 h-8 rounded-lg bg-background flex items-center justify-center text-neutral-400">
                    <Star size={14} strokeWidth={3} />
                 </div>
                 <span className="text-[8px] font-black text-neutral-400 uppercase tracking-widest">
                   <FormattedMessage id="storystarters.history.item" />
                 </span>
              </div>
              <p className="text-xs font-black text-text italic leading-relaxed truncate w-full">
                "<FormattedMessage 
                  id={`storystarters.prompt.${item?.id || 'unknown'}`} 
                  defaultMessage={item?.text || ''} 
                />"
              </p>
            </motion.div>
          )}
        />
      )}
      </div>
    </div>
  );
};


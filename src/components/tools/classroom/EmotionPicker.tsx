import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart } from 'lucide-react';
import { useIntl, FormattedMessage } from 'react-intl';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { useIsMobile, useLocalStorage } from '@hooks';
import { audioEngine } from '@utils';
import { ToolPanel, HelpSteps } from '@shared';

// 1. Constants
const EMOTIONS = [
  { emoji: '😀', id: 'emotion.happy', label: 'Happy', color: '#10b981', category: 'Positive' },
  { emoji: '😂', id: 'emotion.joyful', label: 'Joyful', color: '#f59e0b', category: 'Positive' },
  { emoji: '😊', id: 'emotion.content', label: 'Content', color: '#34d399', category: 'Positive' },
  { emoji: '🥰', id: 'emotion.loved', label: 'Loved', color: '#fb7185', category: 'Positive' },
  { emoji: '😎', id: 'emotion.cool', label: 'Cool', color: '#6366f1', category: 'Positive' },
  { emoji: '🤩', id: 'emotion.excited', label: 'Excited', color: '#facc15', category: 'Positive' },
  { emoji: '🤔', id: 'emotion.curious', label: 'Curious', color: '#818cf8', category: 'Neutral' },
  { emoji: '😐', id: 'emotion.neutral', label: 'Neutral', color: '#94a3b8', category: 'Neutral' },
  { emoji: '🥱', id: 'emotion.tired', label: 'Tired', color: '#64748b', category: 'Neutral' },
  { emoji: '😴', id: 'emotion.sleepy', label: 'Sleepy', color: '#475569', category: 'Neutral' },
  { emoji: '😕', id: 'emotion.confused', label: 'Confused', color: '#fbbf24', category: 'Neutral' },
  { emoji: '😟', id: 'emotion.worried', label: 'Worried', color: '#f87171', category: 'Intense' },
  { emoji: '😢', id: 'emotion.sad', label: 'Sad', color: '#60a5fa', category: 'Intense' },
  { emoji: '😭', id: 'emotion.upset', label: 'Upset', color: '#3b82f6', category: 'Intense' },
  { emoji: '😤', id: 'emotion.frustrated', label: 'Frustrated', color: '#f97316', category: 'Intense' },
  { emoji: '😡', id: 'emotion.angry', label: 'Angry', color: '#ef4444', category: 'Intense' },
  { emoji: '🤯', id: 'emotion.overwhelmed', label: 'Overwhelmed', color: '#a855f7', category: 'Intense' },
  { emoji: '🤢', id: 'emotion.sick', label: 'Sick', color: '#22c55e', category: 'Physical' },
  { emoji: '🤒', id: 'emotion.unwell', label: 'Unwell', color: '#4ade80', category: 'Physical' },
  { emoji: '🤫', id: 'emotion.quiet', label: 'Quiet', color: '#94a3b8', category: 'Neutral' },
];

// 2. Config (None)

// 3. Text (Help and Info)
const HELP_INFO = (
  <HelpSteps
    italic
    titleId="emotion.help.title"
    titleDefault="How to Use the Emotion Picker"
    steps={[
      {
        id: 'emotion.help.step1',
        defaultMessage: 'Look at the different emojis and choose the one that best matches how you feel right now.',
      },
      {
        id: 'emotion.help.step2',
        defaultMessage: 'Click on an <b>Emoji</b> to see it full screen and read the emotion name.',
      },
      {
        id: 'emotion.help.step3',
        defaultMessage: 'If you want to pick a different one, click the <b>Change</b> button.',
        badgeClassName: 'bg-caution-bg text-caution',
      },
    ]}
  />
);

// 4. Local Storage (None)

// 5. Classes (None)

// 6. Functions (None)

// 7. Component
export const EmotionPicker = () => {
  const [selectedEmotion, setSelectedEmotion] = useState<(typeof EMOTIONS)[number] | null>(null);
  const [lastSelectedId, setLastSelectedId] = useLocalStorage<string | null>('emotion_picker_last_selected', null);
  const { settings } = useSettings();
  const isMobile = useIsMobile();
  const intl = useIntl();

  const resetTool = useCallback(() => {
    setSelectedEmotion(null);
    setLastSelectedId(null);
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme, setLastSelectedId]);

  useToolHeader({ help: HELP_INFO, onReset: resetTool, actions: null });

  return (
    <ToolPanel 
      baseWidth={isMobile ? 400 : 1400} 
      baseHeight={isMobile ? 900 : 900} 
      fluid={isMobile}
      alignTop
    >
      <div className="w-full flex flex-col items-center gap-4 md:gap-6 lg:gap-8 relative z-10 px-4 md:px-10">
        
        <div className="text-center space-y-2 shrink-0">
          <h1 className="text-4xl md:text-6xl font-black text-text tracking-tighter uppercase leading-none">
            <FormattedMessage id="emotion.title" defaultMessage="Emotion Picker" />
          </h1>
        </div>

        {/* Emotion Display Container - Stabilized Height */}
        <div className="w-full bg-slate-50/50 backdrop-blur-xl rounded-[2.5rem] md:rounded-[3.5rem] border-4 border-white p-4 md:p-6 lg:p-8 min-h-[450px] md:min-h-[520px] flex items-center justify-center relative overflow-hidden">
           <div className="tool-grid-bg opacity-10 pointer-events-none" />
           
           <AnimatePresence mode="wait">
             {!selectedEmotion ? (
               <motion.div 
                 key="grid"
                 initial={{ opacity: 0, scale: 0.98 }}
                 animate={{ opacity: 1, scale: 1 }}
                 exit={{ opacity: 0, scale: 0.95, filter: 'blur(10px)' }}
                 className="w-full"
               >
                  <div className="grid grid-cols-4 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 md:gap-6">
                    {EMOTIONS.map((emotion, index) => {
                      const isSelected = emotion.id === lastSelectedId;
                      return (
                        <motion.button
                          key={emotion.label}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: index * 0.02 }}
                          onClick={() => {
                            setSelectedEmotion(emotion);
                            setLastSelectedId(emotion.id);
                            audioEngine.playTick(settings.soundTheme);
                          }}
                          className={`group relative aspect-square lg:aspect-auto w-full bg-surface rounded-2xl md:rounded-3xl hover:bg-caution-bg/50 transition-all active:scale-95 flex flex-col items-center justify-center gap-1 md:gap-2 lg:gap-2.5 xl:gap-3 p-2 md:p-3 lg:py-2.5 lg:px-6 xl:py-3.5 xl:px-8 border-4 ${
                            isSelected ? '' : 'border-transparent'
                          }`}
                          style={isSelected ? { borderColor: emotion.color } : undefined}
                        >
                          {isSelected && (
                            <div 
                              className="absolute top-2 right-2 w-5 h-5 md:w-6 md:h-6 rounded-full flex items-center justify-center text-white"
                              style={{ backgroundColor: emotion.color }}
                            >
                              <Heart size={10} className="md:w-3 md:h-3" fill="currentColor" />
                            </div>
                          )}
                          <span className="text-4xl md:text-6xl lg:text-7xl xl:text-[5rem] transition-transform group-hover:scale-110 duration-500">
                            {emotion.emoji}
                          </span>
                          <span className={`text-[7px] md:text-[9px] lg:text-xl xl:text-[1.35rem] font-black uppercase tracking-widest lg:tracking-wide xl:tracking-normal leading-tight text-center px-2 transition-colors ${
                            isSelected ? 'text-text font-extrabold' : 'text-neutral-400'
                          }`}>
                            {intl.formatMessage({ id: emotion.id, defaultMessage: emotion.label })}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
               </motion.div>
             ) : (
               <motion.div
                 key="result"
                 initial={{ opacity: 0, scale: 0.9 }}
                 animate={{ opacity: 1, scale: 1 }}
                 exit={{ opacity: 0, scale: 0.9 }}
                 className="flex flex-col items-center gap-12"
               >
                 <motion.div
                   initial={{ rotate: -10, scale: 0.5 }}
                   animate={{ rotate: 0, scale: 1 }}
                   className="text-[12rem] md:text-[15rem]"
                 >
                    {selectedEmotion.emoji}
                 </motion.div>
                 
                  <div className="text-center space-y-2">
                     <h3 className="text-6xl md:text-7xl font-black text-text uppercase tracking-tighter leading-none">
                       {intl.formatMessage({ id: selectedEmotion.id, defaultMessage: selectedEmotion.label })}
                     </h3>
                  </div>

                  <button 
                    onClick={() => {
                      setSelectedEmotion(null);
                      audioEngine.playTick(settings.soundTheme);
                    }}
                    className="px-12 py-6 bg-surface text-text border-4 border-border rounded-[2.5rem] font-black uppercase tracking-[0.2em] text-sm hover:bg-slate-50 transition-all active:scale-95 "
                  >
                    <FormattedMessage id="emotion.change" defaultMessage="Change" />
                  </button>
               </motion.div>
             )}
           </AnimatePresence>
        </div>
      </div>

      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-caution-bg rounded-full blur-[120px] opacity-40 -z-10 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-primary/5 rounded-full blur-[120px] opacity-40 -z-10 pointer-events-none" />
    </ToolPanel>
  );
};


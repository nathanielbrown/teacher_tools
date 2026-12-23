import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart } from 'lucide-react';
import { useIntl, FormattedMessage } from 'react-intl';
import { useSettings } from '@contexts/SettingsContext';
import { useLocalStorage } from '@hooks';
import { audioEngine } from '@utils';
import { ToolShell, HelpSteps } from '@shared';

// 1. Constants
type EmotionCategory = 'Positive' | 'Neutral' | 'Intense' | 'Physical';

interface EmotionItem {
  emoji: string;
  id: string;
  label: string;
  color: string;
  category: EmotionCategory;
}

const EMOTIONS: EmotionItem[] = [
  { emoji: '😀', id: 'emotion.happy', label: 'Happy', color: '#10b981', category: 'Positive' },
  { emoji: '😂', id: 'emotion.joyful', label: 'Joyful', color: '#f59e0b', category: 'Positive' },
  { emoji: '😊', id: 'emotion.content', label: 'Content', color: '#34d399', category: 'Positive' },
  { emoji: '🥰', id: 'emotion.loved', label: 'Loved', color: '#fb7185', category: 'Positive' },
  { emoji: '😎', id: 'emotion.cool', label: 'Cool', color: '#6366f1', category: 'Positive' },
  { emoji: '🤩', id: 'emotion.excited', label: 'Excited', color: '#facc15', category: 'Positive' },
  { emoji: '🤔', id: 'emotion.curious', label: 'Curious', color: '#818cf8', category: 'Neutral' },
  { emoji: '😐', id: 'emotion.neutral', label: 'Neutral', color: '#94a3b8', category: 'Neutral' },
  { emoji: '🤫', id: 'emotion.quiet', label: 'Quiet', color: '#94a3b8', category: 'Neutral' },
  { emoji: '😕', id: 'emotion.confused', label: 'Confused', color: '#fbbf24', category: 'Neutral' },
  { emoji: '🥱', id: 'emotion.tired', label: 'Tired', color: '#64748b', category: 'Neutral' },
  { emoji: '😴', id: 'emotion.sleepy', label: 'Sleepy', color: '#475569', category: 'Neutral' },
  { emoji: '😟', id: 'emotion.worried', label: 'Worried', color: '#f87171', category: 'Intense' },
  { emoji: '😢', id: 'emotion.sad', label: 'Sad', color: '#60a5fa', category: 'Intense' },
  { emoji: '😭', id: 'emotion.upset', label: 'Upset', color: '#3b82f6', category: 'Intense' },
  { emoji: '😤', id: 'emotion.frustrated', label: 'Frustrated', color: '#f97316', category: 'Intense' },
  { emoji: '😡', id: 'emotion.angry', label: 'Angry', color: '#ef4444', category: 'Intense' },
  { emoji: '🤯', id: 'emotion.overwhelmed', label: 'Overwhelmed', color: '#a855f7', category: 'Intense' },
  { emoji: '🤢', id: 'emotion.sick', label: 'Sick', color: '#22c55e', category: 'Physical' },
  { emoji: '🤒', id: 'emotion.unwell', label: 'Unwell', color: '#4ade80', category: 'Physical' },
];

const EMOTION_GROUPS: Array<{
  id: string;
  category: EmotionCategory;
  labelId: string;
  defaultLabel: string;
  accent: string;
}> = [
  { id: 'happy', category: 'Positive', labelId: 'emotion.group.happy', defaultLabel: 'Happy', accent: '#10b981' },
  { id: 'calm', category: 'Neutral', labelId: 'emotion.group.calm', defaultLabel: 'Calm & Tired', accent: '#6366f1' },
  { id: 'big', category: 'Intense', labelId: 'emotion.group.big', defaultLabel: 'Big Feelings', accent: '#ef4444' },
  { id: 'body', category: 'Physical', labelId: 'emotion.group.body', defaultLabel: 'Body', accent: '#22c55e' },
];

// 2. Text (Help and Info)
const HELP_INFO = (
  <HelpSteps prefix="emotion" stepCount={3} italic />
);

// 3. Component
export const EmotionPicker = () => {
  const [selectedEmotion, setSelectedEmotion] = useState<EmotionItem | null>(null);
  const [lastSelectedId, setLastSelectedId] = useLocalStorage<string | null>('emotion_picker_last_selected', null);
  const { settings } = useSettings();
  const intl = useIntl();

  const resetTool = useCallback(() => {
    setSelectedEmotion(null);
    setLastSelectedId(null);
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme, setLastSelectedId]);

  const selectedGroup = selectedEmotion
    ? EMOTION_GROUPS.find((g) => g.category === selectedEmotion.category)
    : null;

  return (
    <ToolShell
      help={HELP_INFO}
      onReset={resetTool}
      actions={null}
      scalable={false}
    >
      <div
        data-testid="emotionpicker-stage"
        className="w-full h-full flex-1 flex flex-col items-center gap-2 sm:gap-3 md:gap-4 relative z-10 p-2 sm:p-4 md:p-6 min-h-0 overflow-hidden"
      >
        <div className="text-center shrink-0">
          <h1 className="text-lg sm:text-2xl md:text-4xl font-black text-text tracking-tighter uppercase leading-none">
            <FormattedMessage id="emotion.title" defaultMessage="Emotion Picker" />
          </h1>
        </div>

        {/* Emotion Display Container */}
        <div
          data-testid="emotionpicker-scroll"
          className="w-full flex-1 min-h-0 bg-surface-muted/70 backdrop-blur-xl rounded-card border-2 md:border-4 border-border p-2.5 sm:p-3 md:p-5 flex flex-col relative overflow-y-auto lg:overflow-hidden"
        >
          <div className="tool-grid-bg opacity-10 pointer-events-none" />

          <AnimatePresence mode="wait">
            {!selectedEmotion ? (
              <motion.div
                key="grid"
                data-testid="emotionpicker-grid"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="w-full shrink-0 lg:shrink lg:flex-1 lg:h-full lg:min-h-0 grid grid-cols-1 lg:grid-cols-2 lg:grid-rows-2 gap-2.5 sm:gap-3 md:gap-4 relative z-10"
              >
                {EMOTION_GROUPS.map((group) => {
                  const groupEmotions = EMOTIONS.filter((e) => e.category === group.category);
                  const isTwoItemGroup = groupEmotions.length <= 2;
                  return (
                    <section
                      key={group.id}
                      data-testid={`emotion-group-${group.id}`}
                      className="bg-surface/80 rounded-2xl md:rounded-3xl border-2 border-border p-2.5 sm:p-3 md:p-4 flex flex-col gap-2 md:gap-2.5 lg:h-full lg:min-h-0"
                    >
                      <div className="flex items-center gap-2 px-1 shrink-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: group.accent }}
                        />
                        <h2 className="text-xs md:text-sm font-black uppercase tracking-widest text-text/80">
                          <FormattedMessage id={group.labelId} defaultMessage={group.defaultLabel} />
                        </h2>
                      </div>

                      <div
                        className={`grid gap-1.5 sm:gap-2 md:gap-3 lg:flex-1 lg:min-h-0 ${
                          isTwoItemGroup
                            ? 'grid-cols-2'
                            : 'grid-cols-3 lg:grid-rows-2'
                        }`}
                      >
                        {groupEmotions.map((emotion, index) => {
                          const isSelected = emotion.id === lastSelectedId;
                          return (
                            <motion.button
                              key={emotion.id}
                              type="button"
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: index * 0.02 }}
                              onClick={() => {
                                setSelectedEmotion(emotion);
                                setLastSelectedId(emotion.id);
                                audioEngine.playTick(settings.soundTheme);
                              }}
                              className={`group relative min-h-[70px] sm:min-h-[82px] lg:min-h-0 lg:h-full w-full bg-surface-muted/70 rounded-xl md:rounded-2xl hover:bg-caution-bg/50 transition-all active:scale-95 flex flex-col items-center justify-center gap-1 sm:gap-1.5 md:gap-2 p-1.5 sm:p-2 md:p-3 border-2 touch-manipulation ${
                                isSelected ? '' : 'border-transparent hover:border-border'
                              }`}
                              style={isSelected ? { borderColor: emotion.color } : undefined}
                            >
                              {isSelected && (
                                <div
                                  className="absolute top-1 right-1 sm:top-1.5 sm:right-1.5 w-4 h-4 md:w-5 md:h-5 rounded-full flex items-center justify-center text-white"
                                  style={{ backgroundColor: emotion.color }}
                                >
                                  <Heart size={9} fill="currentColor" />
                                </div>
                              )}
                              <span className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl transition-transform group-hover:scale-110 duration-300 leading-none">
                                {emotion.emoji}
                              </span>
                              <span
                                className={`text-[10px] sm:text-xs md:text-sm lg:text-base xl:text-lg font-black uppercase tracking-normal sm:tracking-wide leading-tight text-center truncate max-w-full px-0.5 ${
                                  isSelected ? 'text-text' : 'text-text/65'
                                }`}
                              >
                                {intl.formatMessage({ id: emotion.id, defaultMessage: emotion.label })}
                              </span>
                            </motion.button>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </motion.div>
            ) : (
              <motion.div
                key="result"
                data-testid="emotionpicker-result"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="w-full h-full flex-1 min-h-0 flex flex-col items-center justify-between py-3 sm:py-4 md:py-8 gap-3 sm:gap-4 relative z-10"
              >
                {selectedGroup && (
                  <span
                    className="px-4 py-1.5 rounded-full text-xs md:text-sm font-black uppercase tracking-widest border-2 bg-surface text-text/80 shrink-0"
                    style={{ borderColor: selectedGroup.accent }}
                  >
                    <FormattedMessage
                      id={selectedGroup.labelId}
                      defaultMessage={selectedGroup.defaultLabel}
                    />
                  </span>
                )}

                <div className="flex-1 flex flex-col items-center justify-center gap-4 md:gap-6 min-h-0 overflow-y-auto px-2">
                  <motion.div
                    initial={{ rotate: -10, scale: 0.5 }}
                    animate={{ rotate: 0, scale: 1 }}
                    className="text-[6.5rem] sm:text-[11rem] lg:text-[18rem] leading-none"
                  >
                    {selectedEmotion.emoji}
                  </motion.div>

                  <div className="text-center space-y-2 max-w-full">
                    <h3 className="text-3xl sm:text-6xl lg:text-8xl font-black text-text uppercase tracking-tighter leading-none break-words">
                      {intl.formatMessage({ id: selectedEmotion.id, defaultMessage: selectedEmotion.label })}
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedEmotion(null);
                    audioEngine.playTick(settings.soundTheme);
                  }}
                  className="px-8 py-3.5 sm:px-12 sm:py-5 bg-surface text-text border-4 border-border rounded-2xl sm:rounded-3xl font-black uppercase tracking-[0.2em] text-sm md:text-base hover:border-primary/50 transition-all active:scale-95 shrink-0 touch-manipulation"
                >
                  <FormattedMessage id="emotion.change" defaultMessage="Change" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="hidden sm:block absolute top-0 right-0 w-[500px] h-[500px] bg-caution-bg rounded-full blur-[120px] opacity-40 -z-10 pointer-events-none" />
        <div className="hidden sm:block absolute bottom-0 left-0 w-[500px] h-[500px] bg-primary/5 rounded-full blur-[120px] opacity-40 -z-10 pointer-events-none" />
      </div>
    </ToolShell>
  );
};

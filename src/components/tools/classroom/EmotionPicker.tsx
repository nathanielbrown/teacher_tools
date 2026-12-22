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

// 3. Component
export const EmotionPicker = () => {
  const [selectedEmotion, setSelectedEmotion] = useState<EmotionItem | null>(null);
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

  const selectedGroup = selectedEmotion
    ? EMOTION_GROUPS.find((g) => g.category === selectedEmotion.category)
    : null;

  return (
    <ToolPanel
      baseWidth={isMobile ? 400 : 1280}
      baseHeight={isMobile ? 900 : 860}
      fluid={true}
      alignTop
      padding={isMobile ? 8 : 12}
    >
      <div className="w-full h-full flex-1 flex flex-col items-center gap-3 md:gap-4 relative z-10 px-3 md:px-6 py-2 min-h-0">
        <div className="text-center shrink-0">
          <h1 className="text-2xl md:text-4xl font-black text-text tracking-tighter uppercase leading-none">
            <FormattedMessage id="emotion.title" defaultMessage="Emotion Picker" />
          </h1>
        </div>

        {/* Emotion Display Container */}
        <div className="w-full flex-1 min-h-0 bg-surface-muted/70 backdrop-blur-xl rounded-[2rem] md:rounded-[3rem] border-2 md:border-4 border-border p-3 md:p-5 flex flex-col relative overflow-y-auto lg:overflow-hidden">
          <div className="tool-grid-bg opacity-10 pointer-events-none" />

          <AnimatePresence mode="wait">
            {!selectedEmotion ? (
              <motion.div
                key="grid"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="w-full flex-1 lg:h-full grid grid-cols-1 lg:grid-cols-2 lg:grid-rows-2 gap-3 md:gap-4 relative z-10 min-h-0"
              >
                {EMOTION_GROUPS.map((group) => {
                  const groupEmotions = EMOTIONS.filter((e) => e.category === group.category);
                  const isTwoItemGroup = groupEmotions.length <= 2;
                  return (
                    <section
                      key={group.id}
                      data-testid={`emotion-group-${group.id}`}
                      className="bg-surface/80 rounded-2xl md:rounded-3xl border-2 border-border p-3 md:p-4 flex flex-col gap-2.5 lg:h-full min-h-0"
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
                        className={`flex-1 grid gap-2 md:gap-3 min-h-0 ${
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
                              className={`group relative h-full min-h-[84px] lg:min-h-0 w-full bg-surface-muted/70 rounded-xl md:rounded-2xl hover:bg-caution-bg/50 transition-all active:scale-95 flex flex-col items-center justify-center gap-1.5 md:gap-2 p-2 md:p-3 border-2 ${
                                isSelected ? '' : 'border-transparent hover:border-border'
                              }`}
                              style={isSelected ? { borderColor: emotion.color } : undefined}
                            >
                              {isSelected && (
                                <div
                                  className="absolute top-1.5 right-1.5 w-4 h-4 md:w-5 md:h-5 rounded-full flex items-center justify-center text-white"
                                  style={{ backgroundColor: emotion.color }}
                                >
                                  <Heart size={9} fill="currentColor" />
                                </div>
                              )}
                              <span className="text-4xl md:text-5xl lg:text-6xl xl:text-7xl transition-transform group-hover:scale-110 duration-300 leading-none">
                                {emotion.emoji}
                              </span>
                              <span
                                className={`text-[11px] md:text-sm lg:text-base xl:text-lg font-black uppercase tracking-wide leading-tight text-center truncate max-w-full px-1 ${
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
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="w-full h-full flex-1 flex flex-col items-center justify-between py-4 md:py-8 gap-4 relative z-10"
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

                <div className="flex-1 flex flex-col items-center justify-center gap-4 md:gap-6 min-h-0">
                  <motion.div
                    initial={{ rotate: -10, scale: 0.5 }}
                    animate={{ rotate: 0, scale: 1 }}
                    className="text-[10rem] sm:text-[13rem] lg:text-[18rem] leading-none"
                  >
                    {selectedEmotion.emoji}
                  </motion.div>

                  <div className="text-center space-y-2">
                    <h3 className="text-5xl sm:text-6xl lg:text-8xl font-black text-text uppercase tracking-tighter leading-none">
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
                  className="px-12 py-5 bg-surface text-text border-4 border-border rounded-[2rem] font-black uppercase tracking-[0.2em] text-sm md:text-base hover:border-primary/50 transition-all active:scale-95 shrink-0"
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

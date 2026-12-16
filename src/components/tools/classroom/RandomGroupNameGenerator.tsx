import { useState, useCallback } from 'react';
import { RefreshCw, Users } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useToolHeader } from '@contexts/HeaderContext';
import { audioEngine } from '@utils';
import { useSettings } from '@contexts/SettingsContext';
import { useIsMobile } from '@hooks';
import { FormattedMessage, useIntl } from 'react-intl';
import { ToolPanel, HelpSteps } from '@shared';

// 1. Constants
const ADJECTIVES = [
  'Brave', 'Clever', 'Mighty', 'Swift', 'Happy', 'Bright', 'Golden', 'Silver',
  'Cosmic', 'Magic', 'Super', 'Awesome', 'Fantastic', 'Brilliant', 'Fearless',
  'Creative', 'Dazzling', 'Fierce', 'Gentle', 'Honest', 'Jolly', 'Kind',
  'Lucky', 'Noble', 'Proud', 'Quiet', 'Rapid', 'Silent', 'Smart', 'Wise'
];

const NOUNS = [
  'Lions', 'Tigers', 'Bears', 'Eagles', 'Falcons', 'Hawks', 'Sharks', 'Dolphins',
  'Whales', 'Dragons', 'Unicorns', 'Phoenixes', 'Stars', 'Comets', 'Meteors',
  'Planets', 'Galaxies', 'Rockets', 'Lasers', 'Ninjas', 'Knights', 'Wizards',
  'Explorers', 'Inventors', 'Creators', 'Heroes', 'Legends', 'Champions',
  'Warriors', 'Scholars'
];

// Help Content
const HELP_CONTENT = (
  <HelpSteps
    italic
    steps={[1, 2, 3, 4].map((step) => ({
      id: `groupnamegenerator.help.step${step}`,
      badgeClassName: 'bg-primary/5 text-primary',
    }))}
  />
);

export const RandomGroupNameGenerator = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();
  const [groups, setGroups] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);

  const generateGroups = useCallback(() => {
    setIsGenerating(true);
    setGroups([]);
    audioEngine.playTick(settings.soundTheme);

    setTimeout(() => {
      const newGroups = [];
      for (let i = 0; i < 6; i++) {
        const randomAdj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
        const randomNoun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
        
        const adj = intl.formatMessage({ 
          id: `groupname.adj.${randomAdj.toLowerCase()}`, 
          defaultMessage: randomAdj 
        });
        const noun = intl.formatMessage({ 
          id: `groupname.noun.${randomNoun.toLowerCase()}`, 
          defaultMessage: randomNoun 
        });
        
        newGroups.push(`${adj} ${noun}`);
      }
      setGroups(newGroups);
      setIsGenerating(false);
      audioEngine.playSuccess(settings.soundTheme);
    }, 800);
  }, [settings.soundTheme, intl]);

  useToolHeader({
    help: HELP_CONTENT,
  });

  return (
    <ToolPanel 
      baseWidth={isMobile ? 400 : 1000} 
      baseHeight={800} 
      fluid={isMobile}
      className="italic"
    >
      <div className="w-full h-full flex flex-col items-center justify-start relative overflow-hidden">
        <div className="w-full max-w-4xl flex flex-col items-center relative z-10 px-3 lg:px-12 h-full py-2 lg:py-4">
          
          <div className="w-full flex-1 flex flex-col justify-start italic">
            <AnimatePresence mode="wait">
              {groups.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 lg:gap-4 w-full">
                    {groups.map((name, index) => (
                      <motion.div
                        key={index}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: index * 0.05 }}
                        className={`flex items-center gap-4 py-3 lg:py-4 px-4 md:px-6 bg-surface rounded-[1.5rem] md:rounded-[2rem] border-4 border-border hover:border-primary/20 transition-all w-full ${index === groups.length - 1 && groups.length % 2 !== 0 ? 'md:col-span-2' : ''}`}
                      >
                        <div className="w-10 h-10 lg:w-10 lg:h-10 rounded-xl bg-primary flex items-center justify-center text-white font-black text-lg lg:text-lg shrink-0">
                          {index + 1}
                        </div>
                        <span className="text-xl md:text-5xl lg:text-2xl font-black text-text tracking-tight">
                          {name}
                        </span>
                      </motion.div>
                    ))}
                  </div>
              ) : (
                <div className="flex flex-col items-center justify-center text-center py-12 opacity-30 italic">
                  {isGenerating ? (
                    <div className="relative">
                      <RefreshCw size={64} className="text-primary animate-spin" />
                    </div>
                  ) : (
                    <>
                      <div className="w-24 h-24 bg-background rounded-[2.5rem] flex items-center justify-center text-neutral-400 mb-6">
                        <Users size={48} />
                      </div>
                    </>
                  )}
                </div>
              )}
            </AnimatePresence>
          </div>

          <div className="w-full shrink-0 mt-4">
            <button
              onClick={generateGroups}
              disabled={isGenerating}
              className="w-full py-5 lg:py-5 bg-primary text-white rounded-[1.5rem] md:rounded-[2rem] font-black text-xl md:text-4xl lg:text-xl uppercase tracking-[0.2em] hover:bg-primary/90 active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-4 md:gap-6 group italic border-4 border-white"
            >
              {isGenerating ? (
                <RefreshCw size={32} className="animate-spin" />
              ) : (
                <FormattedMessage id="groupnamegenerator.generate" />
              )}
            </button>
          </div>
        </div>
      </div>
    </ToolPanel>
  );
};


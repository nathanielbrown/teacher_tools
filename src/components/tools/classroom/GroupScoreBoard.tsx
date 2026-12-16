import React, { useState, useCallback } from 'react';
import {
  Plus,
  Minus,
  Trophy,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import { useToolHeader } from '@contexts/HeaderContext';
import { useLocalStorage, useIsMobile } from '@hooks';
import { ToolPanel, HelpSteps } from '@shared';
import { FormattedMessage, useIntl } from 'react-intl';

// Help Content
const HELP_CONTENT = (
  <HelpSteps
    titleId="groupscoreboard.help.title"
    titleDefault="How to Use the Group Score Board"
    steps={[
      {
        id: 'groupscoreboard.help.step1',
        defaultMessage: 'Click the <b>Plus (+)</b> button to add a new group.',
      },
      {
        id: 'groupscoreboard.help.step2',
        defaultMessage: 'Click a <b>Group Name</b> to change it.',
        badgeClassName: 'bg-info-bg text-info',
      },
      {
        id: 'groupscoreboard.help.step3',
        defaultMessage: 'Use the <b>Plus and Minus</b> buttons to change scores.',
      },
      {
        id: 'groupscoreboard.help.step4',
        defaultMessage: 'The leader will show a <b>Trophy (🏆)</b> next to their name.',
      },
    ]}
  />
);

export const GroupScoreBoard = () => {
  const { settings } = useSettings();
  const intl = useIntl();
  const isMobile = useIsMobile();

  const [groups, setGroups] = useLocalStorage<Array<{ id: string; name: string; score: number }>>('group_score_board_scores', [
    { id: '1', name: 'Group 1', score: 0 },
    { id: '2', name: 'Group 2', score: 0 },
  ]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  // Persistence handled by useLocalStorage

  const addGroup = useCallback(() => {
    const newGroup = {
      id: Date.now().toString(),
      name: intl.formatMessage({ id: 'groupscoreboard.group_name', defaultMessage: 'Group {n}' }, { n: groups.length + 1 }),
      score: 0
    };
    setGroups([...groups, newGroup]);
    audioEngine.playTick(settings.soundTheme);
  }, [groups, settings.soundTheme, intl, setGroups]);

  const removeGroup = (id: string) => {
    setGroups(groups.filter(g => g.id !== id));
    audioEngine.playTick(settings.soundTheme);
  };

  const updateScore = (id: string, delta: number) => {
    audioEngine.playTick(settings.soundTheme);
    setGroups(groups.map(g => {
      if (g.id === id) {
        return { ...g, score: Math.max(0, g.score + delta) };
      }
      return g;
    }));
  };

  const startEditing = (id: string, name: string) => {
    setEditingId(id);
    setEditName(name);
  };

  const saveEdit = (id: string) => {
    if (editName.trim()) {
      setGroups(groups.map(g => g.id === id ? { ...g, name: editName.trim() } : g));
    }
    setEditingId(null);
  };

  const handleKeyPress = (e: React.KeyboardEvent, id: string) => {
    if (e.key === 'Enter') saveEdit(id);
    if (e.key === 'Escape') setEditingId(null);
  };

  const resetAllScores = useCallback(() => {
    setGroups(groups.map(g => ({ ...g, score: 0 })));
    audioEngine.playTick(settings.soundTheme);
  }, [groups, settings.soundTheme, setGroups]);

  useToolHeader({
    help: HELP_CONTENT,
    onReset: resetAllScores,
    actions: null,
  });

  const maxScore = Math.max(0, ...groups.map(g => g.score));
  
  return (
    <ToolPanel 
      className="italic" 
      baseWidth={isMobile ? 400 : 1200} 
      baseHeight={800} 
      fluid={isMobile}
    >
      <div className="w-full flex flex-col items-center gap-4 md:gap-12 relative z-10 h-full overflow-hidden">
        
        {/* Branding Header */}
        <div className="text-center space-y-2 shrink-0 mb-0 md:mb-4">
          <div className="space-y-1">
             <h1 className="text-4xl lg:text-6xl font-black text-text tracking-tighter uppercase leading-none">
               <FormattedMessage id="groupscoreboard.title" defaultMessage="Group Scores" />
             </h1>
          </div>
        </div>

        {/* Board Area */}
        <div className="flex-1 w-full overflow-y-auto no-scrollbar pb-10">
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-8 items-start px-4">
            <AnimatePresence mode="popLayout">
              {groups.map((group) => {
                const isLeader = group.score > 0 && group.score === maxScore;
                
                return (
                  <motion.div
                    key={group.id}
                    layout
                    initial={{ opacity: 0, scale: 0.9, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9, y: 20 }}
                    className="bg-surface rounded-[2.5rem] md:rounded-[3.5rem] flex flex-col overflow-hidden border-4 border-white group/card relative transition-all"
                  >
                    {/* Card Header */}
                    <div className="bg-surface px-8 py-3 flex items-center justify-between border-b-4 border-white">
                      <div className="flex items-center gap-4 overflow-hidden flex-1 text-left">
                        {editingId === group.id ? (
                          <input
                            autoFocus
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            onBlur={() => saveEdit(group.id)}
                            onKeyDown={(e) => handleKeyPress(e, group.id)}
                             className="bg-surface border-2 md:border-4 border-primary/20 rounded-xl px-2 md:px-4 py-1 md:py-2 text-xs md:text-base font-black outline-none w-full text-primary tracking-widest"
                          />
                        ) : (
                          <>
                            <span 
                               className="text-text font-black text-xs md:text-base tracking-widest truncate cursor-pointer hover:text-primary transition-colors"
                              onClick={() => startEditing(group.id, group.name)}
                            >
                              {group.name}
                            </span>
                            {isLeader && (
                              <motion.div
                                initial={{ scale: 0 }}
                                animate={{ scale: 1 }}
                                className="bg-amber-400 text-white w-6 h-6 rounded-full flex items-center justify-center text-[10px]"
                              >
                                <Trophy size={12} fill="currentColor" />
                              </motion.div>
                            )}
                          </>
                        )}
                      </div>
                      <button 
                        onClick={() => removeGroup(group.id)}
                        className="text-slate-200 hover:text-caution transition-all p-2 hover:bg-caution-bg rounded-xl ml-2"
                      >
                        <X size={18} strokeWidth={3} />
                      </button>
                    </div>

                    {/* Score Area */}
                    <div className="flex-1 flex flex-col items-center justify-center py-4 md:py-6 px-4 md:px-8 min-h-[80px] md:min-h-[120px] relative overflow-hidden bg-background">
                      <div className="tool-grid-bg opacity-10 pointer-events-none" />
                      <AnimatePresence mode="wait">
                        <motion.span
                          key={group.score}
                          initial={{ scale: 1.5, opacity: 0, y: 10 }}
                          animate={{ scale: 1, opacity: 1, y: 0 }}
                          className="text-6xl md:text-8xl font-black text-text tabular-nums tracking-tighter leading-none relative z-10"
                        >
                          {group.score}
                        </motion.span>
                      </AnimatePresence>
                      <span className="text-[10px] font-black text-slate-300 uppercase tracking-[0.4em] mt-2 md:mt-4 relative z-10">
                        <FormattedMessage id="groupscoreboard.points" defaultMessage="Points" />
                      </span>
                    </div>

                    {/* Score Controls */}
                    <div className="flex gap-2 md:gap-4 p-2 md:p-4 bg-surface shrink-0">
                      <button
                        onClick={() => updateScore(group.id, -1)}
                        disabled={group.score === 0}
                        className="flex-1 h-14 md:h-12 rounded-[1rem] md:rounded-[1.5rem] flex justify-center items-center bg-background border-4 border-border text-caution hover:bg-caution hover:text-white disabled:opacity-20 transition-all active:scale-95"
                      >
                        <Minus size={isMobile ? 24 : 20} strokeWidth={4} />
                      </button>
                      <button
                        onClick={() => updateScore(group.id, 1)}
                        className="flex-1 h-14 md:h-12 rounded-[1rem] md:rounded-[1.5rem] flex justify-center items-center bg-background border-4 border-border text-success hover:bg-success hover:text-white transition-all active:scale-95"
                      >
                        <Plus size={isMobile ? 24 : 20} strokeWidth={4} />
                      </button>
                    </div>
                  </motion.div>
                );
              })}

              {/* Add Group Button */}
              <motion.button
                layout
                onClick={() => addGroup()}
                className="bg-neutral-50/50 rounded-[2.5rem] md:rounded-[3.5rem] border-4 border-dashed border-border hover:border-primary hover:bg-surface transition-all flex flex-col items-center justify-center min-h-[200px] md:min-h-[240px] group/add"
              >
                <div className="w-16 h-16 md:w-20 md:h-20 bg-surface rounded-[2rem] flex items-center justify-center border-4 border-background group-hover/add:scale-110 transition-transform group-hover/add:rotate-90">
                  <Plus size={isMobile ? 28 : 32} strokeWidth={3} className="text-slate-300 group-hover/add:text-primary transition-colors" />
                </div>
                <span className="text-[8px] md:text-[10px] font-black text-slate-300 uppercase tracking-[0.5em] mt-6 group-hover/add:text-primary/70">
                  <FormattedMessage id="groupscoreboard.add_group" defaultMessage="Add Group" />
                </span>
              </motion.button>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </ToolPanel>
  );
};


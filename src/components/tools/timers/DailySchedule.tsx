import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Trash2,
  RotateCcw,
  Calendar,
  Trash,
} from 'lucide-react';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import { defaultSchedules, DAYS, SCHOOL_EMOJIS } from './DailySchedule/scheduleData';
import { useLocalStorage, useIsMobile } from '@hooks';
import { ToolPanel, HelpSteps, ModalDialog } from '@shared';
import { useIntl, FormattedMessage } from 'react-intl';

// Help Content
const HELP_CONTENT = (
  <HelpSteps prefix="dailyschedule" stepCount={4} italic />
);

interface ScheduleItem {
  id: string;
  startTime: string;
  endTime: string;
  activity: string;
  emoji: string;
}

type WeeklySchedules = Record<string, ScheduleItem[]>;

export const DailySchedule = () => {
  const { settings } = useSettings();
  const intl = useIntl();
  const isMobile = useIsMobile();

  const [currentDay, setCurrentDay] = useState(() => {
    const dayIndex = new Date().getDay();
    // DAYS is ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
    // Monday is 1, Friday is 5. Sunday is 0, Saturday is 6.
    if (dayIndex >= 1 && dayIndex <= 5) {
      return DAYS[dayIndex - 1];
    }
    return DAYS[0]; // Default to Monday on weekends
  });
  const [allSchedules, setAllSchedules] = useLocalStorage<WeeklySchedules>('daily_schedule_list', defaultSchedules);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState('');

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
      setCurrentTime(timeStr);
    };
    updateTime();
    const interval = setInterval(updateTime, 10000); 
    return () => clearInterval(interval);
  }, []);

  const calculateProgress = useCallback((startTime: string, endTime: string) => {
    if (!currentTime) return 0;
    if (currentTime >= endTime) return 100;
    if (currentTime < startTime) return 0;

    const [startH, startM] = startTime.split(':').map(Number);
    const [endH, endM] = endTime.split(':').map(Number);
    const [currH, currM] = currentTime.split(':').map(Number);

    const startTotal = startH * 60 + startM;
    const endTotal = endH * 60 + endM;
    const currTotal = currH * 60 + currM;

    const totalDuration = endTotal - startTotal;
    if (totalDuration <= 0) return 0;

    const elapsed = currTotal - startTotal;
    return Math.min(100, Math.max(0, (elapsed / totalDuration) * 100));
  }, [currentTime]);

  const getEventStatus = useCallback((item: ScheduleItem) => {
    if (!currentTime) return 'future';
    if (currentTime < item.startTime) return 'future';
    if (currentTime >= item.startTime && currentTime < item.endTime) return 'current';
    return 'past';
  }, [currentTime]);

  const currentSchedule = useMemo(() => allSchedules[currentDay] || [], [allSchedules, currentDay]);


  // Persistence handled by useLocalStorage

  const resetSchedule = useCallback(() => {
    setAllSchedules(prev => ({
      ...prev,
      [currentDay]: defaultSchedules[currentDay]
    }));
    audioEngine.playTick(settings.soundTheme);
  }, [currentDay, settings.soundTheme, setAllSchedules]);

  const clearDay = () => {
    setAllSchedules(prev => ({
      ...prev,
      [currentDay]: []
    }));
    audioEngine.playTick(settings.soundTheme);
  };

  const updateSchedule = (newSchedule: ScheduleItem[]) => {
    setAllSchedules(prev => ({
      ...prev,
      [currentDay]: newSchedule.sort((a, b) => a.startTime.localeCompare(b.startTime))
    }));
  };

  const addItem = (startTime = '09:00', endTime = '10:00') => {
    const newItem = {
      id: Date.now().toString(),
      startTime,
      endTime,
      activity: 'New Activity',
      emoji: '⭐'
    };
    updateSchedule([...currentSchedule, newItem]);
    audioEngine.playTick(settings.soundTheme);
  };

  const handleIconClick = (item: ScheduleItem) => {
    if (!selectedId) {
      setSelectedId(item.id);
    } else if (selectedId === item.id) {
      setSelectedId(null);
    } else {
      // Copy icon from clicked item to selected item
      updateItem(selectedId, { emoji: item.emoji });
      setSelectedId(null);
    }
    audioEngine.playTick(settings.soundTheme);
  };

  const handlePaletteClick = (emoji: string) => {
    if (selectedId) {
      updateItem(selectedId, { emoji });
      setSelectedId(null);
      audioEngine.playTick(settings.soundTheme);
    }
  };

  const removeItem = (id: string) => {
    updateSchedule(currentSchedule.filter(item => item.id !== id));
    audioEngine.playTick(settings.soundTheme);
  };

  const updateItem = (id: string, updates: Partial<ScheduleItem>) => {
    updateSchedule(currentSchedule.map(item => item.id === id ? { ...item, ...updates } : item));
  };

  const fillGap = (index: number) => {
    const prevItem = currentSchedule[index - 1];
    const nextItem = currentSchedule[index];
    if (!prevItem || !nextItem) return;

    const newItem = {
      id: Date.now().toString(),
      startTime: prevItem.endTime,
      endTime: nextItem.startTime,
      activity: 'New Activity',
      emoji: '➕'
    };
    updateSchedule([...currentSchedule, newItem]);
    audioEngine.playTick(settings.soundTheme);
  };

  useToolHeader({
    help: HELP_CONTENT,
    onReset: resetSchedule,
    actions: null,
  });

  const lastScrolledDayRef = useRef<string | null>(null);

  useEffect(() => {
    if (!currentTime || currentSchedule.length === 0) return;
    if (lastScrolledDayRef.current === currentDay) return;
    const currentIdx = currentSchedule.findIndex((item) => getEventStatus(item) === 'current');
    if (currentIdx !== -1) {
      lastScrolledDayRef.current = currentDay;
      const targetId = currentSchedule[currentIdx].id;
      const timer = setTimeout(() => {
        const element = document.getElementById(`schedule-item-${targetId}`);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [currentDay, currentTime, currentSchedule, getEventStatus]);

  return (
    <>
    <ToolPanel contentClassName="select-none italic" baseWidth={isMobile ? 420 : 1024} baseHeight={800} alignTop={true}>
      {/* Main Content Area */}
      <div className="w-full flex flex-col h-full min-h-0 relative z-10">

        {/* Simplified Title Section */}
        <div className="pt-2 pb-0 flex flex-col items-center shrink-0">
          <h2 className="text-3xl sm:text-5xl font-black text-black uppercase tracking-tighter italic leading-none">{currentDay}</h2>
        </div>

        <div className="px-2 sm:px-6 py-2 sm:py-3 flex flex-wrap items-center justify-center gap-2 sm:gap-6 shrink-0 relative z-20">
          <div className="flex bg-surface/20 backdrop-blur-md p-1 sm:p-1.5 rounded-[2rem] border-2 border-white/30">
            {DAYS.map(day => (
              <button
                key={day}
                onClick={() => {
                  setCurrentDay(day);
                  setSelectedId(null);
                  audioEngine.playTick(settings.soundTheme);
                }}
                className={`min-h-[38px] px-2.5 sm:px-5 py-1.5 sm:py-2 rounded-2xl text-[10px] font-black uppercase tracking-wider sm:tracking-widest transition-all ${currentDay === day
                    ? 'bg-surface/60 text-black scale-105'
                    : 'text-black/50 hover:text-black hover:bg-surface/10'
                  }`}
              >
                {day.slice(0, 3)}
              </button>
            ))}
          </div>

          <div className="h-8 w-px bg-slate-200 hidden lg:block" />

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={resetSchedule}
              className="min-h-[38px] flex items-center gap-1 sm:gap-2 px-3 sm:px-6 py-2 bg-surface/40 backdrop-blur-md text-black rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-surface/60 border-2 border-white/30 transition-all active:scale-95"
              title={intl.formatMessage({ id: 'dailyschedule.controls.reset', defaultMessage: 'Reset' })}
            >
              <RotateCcw size={14} strokeWidth={3} /> <span className="hidden sm:inline"><FormattedMessage id="dailyschedule.controls.reset" defaultMessage="Reset" /></span>
            </button>
            <button
              onClick={clearDay}
              className="min-h-[38px] flex items-center gap-1 sm:gap-2 px-3 sm:px-6 py-2 bg-surface/40 backdrop-blur-md text-black rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-surface/60 border-2 border-white/30 transition-all active:scale-95"
              title={intl.formatMessage({ id: 'dailyschedule.controls.clear', defaultMessage: 'Clear' })}
            >
              <Trash size={14} strokeWidth={3} /> <span className="hidden sm:inline"><FormattedMessage id="dailyschedule.controls.clear" defaultMessage="Clear" /></span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 sm:p-4 no-scrollbar" ref={scrollRef}>
          <div className="tool-grid-bg opacity-30 pointer-events-none" />
          <div className="flex flex-col items-center gap-2 max-w-5xl mx-auto relative z-10 pb-6">

            <AnimatePresence mode="popLayout">
              <motion.div
                key={currentDay}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.02 }}
                className="w-full relative bg-surface/30 backdrop-blur-lg border-4 border-white rounded-2xl"
              >
                {/* Table Header (desktop only) */}
                <div className="hidden lg:grid lg:grid-cols-[280px_80px_1fr_64px] gap-4 px-6 py-2 bg-black/5 border-b border-black/5 shrink-0 rounded-t-xl">
                  <div className="text-xs font-black text-black uppercase tracking-[0.2em] flex items-center">
                    <FormattedMessage id="dailyschedule.table.time" defaultMessage="Time Interval" />
                  </div>
                  <div className="text-xs font-black text-black uppercase tracking-[0.2em] text-center">
                    <FormattedMessage id="dailyschedule.table.icon" defaultMessage="Icon" />
                  </div>
                  <div className="text-xs font-black text-black uppercase tracking-[0.2em] flex items-center">
                    <FormattedMessage id="dailyschedule.table.activity" defaultMessage="Activity Name" />
                  </div>
                  <div />
                </div>

                {/* Add Top Button Row */}
                <div className="p-2 flex justify-center bg-surface/10 border-b border-white/10">
                  <button
                    onClick={() => addItem('08:00', '09:00')}
                    className="min-h-[40px] flex items-center gap-2 px-4 py-2 bg-surface/40 text-black hover:bg-surface/60 border border-white/20 rounded-xl text-xs sm:text-[10px] font-black uppercase tracking-widest transition-all italic"
                  >
                    <Plus size={14} /> <FormattedMessage id="dailyschedule.controls.add" defaultMessage="Add Activity" />
                  </button>
                </div>

                <div className="divide-y divide-slate-50">
                  {currentSchedule.map((item, index: number) => {
                    const status = getEventStatus(item);
                    return (
                      <React.Fragment key={item.id}>
                        {/* Schedule Item / Row */}
                        <motion.div
                          layout
                          id={`schedule-item-${item.id}`}
                          className={`group relative grid grid-cols-[auto_1fr_auto] lg:grid-cols-[280px_80px_1fr_64px] items-center gap-2 sm:gap-4 px-3 sm:px-6 py-2.5 sm:py-3 transition-all ${status === 'current'
                              ? 'bg-surface/40 z-10'
                              : index % 2 !== 0 ? 'bg-black/[0.02]' : 'bg-transparent'
                            } hover:bg-surface/10`}
                        >
                          {/* Progress Highlight */}
                          <motion.div
                            initial={false}
                            animate={{ width: `${calculateProgress(item.startTime, item.endTime)}%` }}
                            className="absolute left-0 top-0 bottom-0 bg-black/[0.04] pointer-events-none"
                            transition={{ type: "spring", bounce: 0, duration: 1 }}
                          />

                          {/* Status Side Indicator */}
                          {status === 'current' && (
                            <div className="absolute left-0 top-0 bottom-0 w-2 bg-black" />
                          )}

                          {/* Time Controls (stacked below on mobile/tablet) */}
                          <div className="col-span-3 lg:col-span-1 order-2 lg:order-none flex flex-row items-center gap-1.5 shrink-0">
                            <input
                              type="time"
                              value={item.startTime}
                              onChange={(e) => updateItem(item.id, { startTime: e.target.value })}
                              className="text-base sm:text-sm font-bold text-black bg-surface/40 px-2 py-1 rounded-lg outline-none w-[118px] sm:w-[125px] border border-transparent focus:border-white/40 focus:bg-surface/60 transition-all tabular-nums"
                            />
                            <span className="text-[10px] font-black text-black/60 leading-none">–</span>
                            <input
                              type="time"
                              value={item.endTime}
                              onChange={(e) => updateItem(item.id, { endTime: e.target.value })}
                              className="text-base sm:text-sm font-bold text-black bg-surface/40 px-2 py-1 rounded-lg outline-none w-[118px] sm:w-[125px] border border-transparent focus:border-white/40 focus:bg-surface/60 transition-all tabular-nums"
                            />
                          </div>

                          {/* Emoji Selector */}
                          <div className="relative flex justify-center order-1 lg:order-none">
                            <button
                              type="button"
                              onClick={() => handleIconClick(item)}
                              aria-label="Choose icon"
                              className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl transition-all border ${selectedId === item.id
                                  ? 'bg-surface/80 border-black ring-2 ring-black ring-offset-2 scale-110'
                                  : status === 'current'
                                    ? 'bg-surface/60 border-black/20'
                                    : 'bg-surface/40 border-white/30 hover:border-white/60'
                                }`}
                            >
                              {item.emoji}
                            </button>
                          </div>

                          {/* Activity Name */}
                          <div className="flex-1 min-w-0 flex items-center gap-2 order-1 lg:order-none">
                            <textarea
                              rows={1}
                              value={item.activity}
                              onChange={(e) => {
                                updateItem(item.id, { activity: e.target.value });
                                e.target.style.height = 'auto';
                                e.target.style.height = e.target.scrollHeight + 'px';
                              }}
                              onFocus={(e) => {
                                e.target.style.height = 'auto';
                                e.target.style.height = e.target.scrollHeight + 'px';
                              }}
                              placeholder={intl.formatMessage({ id: 'dailyschedule.table.placeholder', defaultMessage: 'Activity Name...' })}
                              className="w-full text-base sm:text-sm font-semibold bg-transparent border-none outline-none focus:placeholder:opacity-0 italic text-black resize-none overflow-hidden py-1 leading-tight min-h-[1.5rem]"
                            />
                            {status === 'current' && (
                              <div className="flex items-center gap-1.5 shrink-0 px-2.5 py-1 bg-black text-white rounded-full">
                                <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-surface animate-pulse" />
                                <span className="text-[10px] font-black uppercase tracking-widest">
                                  <FormattedMessage id="dailyschedule.table.now" defaultMessage="NOW" />
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Remove Button (always visible on touch) */}
                          <div className="flex justify-end order-1 lg:order-none">
                            <button
                              type="button"
                              onClick={() => removeItem(item.id)}
                              aria-label="Remove activity"
                              className="min-w-[40px] min-h-[40px] flex items-center justify-center p-2 text-black/50 hover:text-black hover:bg-black/5 rounded-xl transition-all opacity-100 lg:opacity-0 lg:group-hover:opacity-100"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </motion.div>

                        {/* Subtle Gap Filler / Add Between Row */}
                        {index < currentSchedule.length - 1 && currentSchedule[index].endTime < currentSchedule[index + 1].startTime && (
                          <div className="relative py-1 flex items-center justify-center group/gap">
                            <div className="absolute left-6 right-6 h-px bg-background" />
                            <button
                              type="button"
                              onClick={() => fillGap(index + 1)}
                              className="relative z-10 min-h-[30px] flex items-center gap-1.5 px-3 py-1 bg-surface text-black hover:border-black/20 border border-border rounded-full text-[10px] font-black uppercase tracking-tight transition-all opacity-100 lg:opacity-0 lg:group-hover/gap:opacity-100 italic"
                            >
                              <Plus size={10} /> <FormattedMessage id="dailyschedule.table.fill_gap" defaultMessage="Fill Gap" />
                            </button>
                          </div>
                        )}
                      </React.Fragment>
                    );
                  })}

                  {/* Add Bottom Button Row */}
                  <div className="p-2 flex justify-center bg-surface/5 rounded-b-xl">
                    <button
                      onClick={() => {
                        if (currentSchedule.length > 0) {
                          const lastItem = currentSchedule[currentSchedule.length - 1];
                          addItem(lastItem.endTime, lastItem.endTime);
                        } else {
                          addItem();
                        }
                      }}
                      className="min-h-[40px] flex items-center gap-2 px-4 py-2 bg-surface/40 text-black hover:bg-surface/60 border border-white/20 rounded-xl text-xs sm:text-[10px] font-black uppercase tracking-widest transition-all italic"
                    >
                      <Plus size={14} /> <FormattedMessage id="dailyschedule.controls.add" defaultMessage="Add Activity" />
                    </button>
                  </div>
                </div>

                {currentSchedule.length === 0 && (
                  <div className="py-16 flex flex-col items-center justify-center text-black/20 gap-4">
                    <Calendar size={64} strokeWidth={1} />
                    <p className="text-sm font-black uppercase tracking-[0.2em] italic text-black/40">
                      <FormattedMessage id="dailyschedule.table.empty" defaultMessage="Empty Schedule" />
                    </p>
                    <button
                      onClick={() => addItem()}
                      className="px-6 py-3 bg-black text-white rounded-2xl font-black hover:bg-black/80 transition-all italic uppercase tracking-widest"
                    >
                      <FormattedMessage id="dailyschedule.table.add_first" defaultMessage="Add First Activity" />
                    </button>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </ToolPanel>

    <ModalDialog
      isOpen={Boolean(selectedId)}
      onClose={() => setSelectedId(null)}
      title={<FormattedMessage id="dailyschedule.table.icon" defaultMessage="Icon" />}
      maxWidthClass="max-w-md"
    >
      <div className="flex flex-wrap justify-center gap-2">
        {SCHOOL_EMOJIS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => handlePaletteClick(emoji)}
            className="w-12 h-12 flex items-center justify-center text-2xl rounded-xl bg-surface-muted hover:bg-primary/10 border-2 border-border hover:border-primary/40 transition-all active:scale-95"
          >
            {emoji}
          </button>
        ))}
      </div>
    </ModalDialog>
    </>
  );
};


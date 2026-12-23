import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Shuffle,
  RotateCcw,
  Users,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLocalStorage, useIsMobile, useResizeObserver, useSelectedClass } from '@hooks';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { audioEngine, navigateTo, shuffle } from '@utils';
import { ToolPanel, ClassPanel, HelpSteps, PaginationBar } from '@shared';
import { FormattedMessage, useIntl } from 'react-intl';

// Help Content
const HELP_CONTENT = (
  <HelpSteps prefix="groupmaker" stepCount={4} />
);

export const GroupMaker = () => {
  const { settings } = useSettings();
  const intl = useIntl();
  const isMobile = useIsMobile();
  const { selectedClassId, setSelectedClassId } = useSelectedClass({
    storageKey: 'group_maker_class_id',
    fallbackClassId: 'blank',
  });
  const defaultClassId = settings.classes[0]?.id ?? 'blank';
  const defaultStudents = useMemo(
    () => settings.classes.find((c) => c.id === defaultClassId)?.students ?? [],
    [settings.classes, defaultClassId]
  );
  const [editedStudents, setEditedStudents] = useLocalStorage<string[]>('group_maker_students', defaultStudents);
  const [mode, setMode] = useLocalStorage<'groups' | 'students'>('group_maker_mode', 'groups');
  const [count, setCount] = useLocalStorage('group_maker_count', 4);
  const [groups, setGroups] = useLocalStorage<string[][]>('group_maker_groups', []);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isClassPanelOpen, setIsClassPanelOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const displayAreaRef = useRef<HTMLDivElement>(null);
  const [displayAreaHeight, setDisplayAreaHeight] = useState(480);

  useResizeObserver(displayAreaRef, (el) => {
    setDisplayAreaHeight(el.clientHeight);
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [groups]);

  const pages = useMemo(() => {
    if (groups.length === 0) return [];
    
    const columns = isMobile ? 2 : 4;
    const cardHeightFn = (members: string[]) => {
      if (isMobile) {
        return 61 + members.length * 20;
      } else {
        return 88 + members.length * 24;
      }
    };
    const rowGap = isMobile ? 6 : 14;
    // Dynamically use measured available height of the display container (with a small buffer)
    const maxDisplayHeight = displayAreaHeight - 12;

    const resultPages: string[][][] = [];
    let currentPageGroups: string[][] = [];
    let currentHeight = 0;

    for (let i = 0; i < groups.length; i += columns) {
      // Get the next row of groups
      const rowGroups = groups.slice(i, i + columns);
      // Calculate row height as max height of cards in this row
      const rowCardHeights = rowGroups.map(cardHeightFn);
      const rowHeight = Math.max(...rowCardHeights, 0);

      // Height of this row including the gap (if not the first row on this page)
      const addedHeight = currentPageGroups.length === 0 ? rowHeight : rowHeight + rowGap;

      // If adding this row exceeds the height budget, and we already have some groups on the page,
      // push the current page and start a new one.
      if (currentPageGroups.length > 0 && currentHeight + addedHeight > maxDisplayHeight) {
        resultPages.push(currentPageGroups);
        currentPageGroups = [...rowGroups];
        currentHeight = rowHeight;
      } else {
        currentPageGroups.push(...rowGroups);
        currentHeight += addedHeight;
      }
    }

    if (currentPageGroups.length > 0) {
      resultPages.push(currentPageGroups);
    }

    return resultPages;
  }, [groups, isMobile, displayAreaHeight]);

  const totalPages = pages.length || 1;
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedGroups = pages[safeCurrentPage - 1] || [];

  const pageStartIndex = useMemo(() => {
    let count = 0;
    for (let p = 0; p < safeCurrentPage - 1; p++) {
      if (pages[p]) {
        count += pages[p].length;
      }
    }
    return count;
  }, [pages, safeCurrentPage]);

  const prevClassIdRef = useRef(selectedClassId);

  useEffect(() => {
    if (selectedClassId !== 'blank' && !settings.classes.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(defaultClassId);
      return;
    }

    if (prevClassIdRef.current !== selectedClassId) {
      const cls = settings.classes.find((c) => c.id === selectedClassId);
      if (cls) {
        setEditedStudents(cls.students);
        setGroups([]);
      } else if (selectedClassId === 'blank') {
        setEditedStudents([]);
        setGroups([]);
      }
      prevClassIdRef.current = selectedClassId;
    } else if (selectedClassId !== 'blank' && editedStudents.length === 0) {
      const cls = settings.classes.find((c) => c.id === selectedClassId);
      if (cls && cls.students.length > 0) {
        setEditedStudents(cls.students);
      }
    }
  }, [
    selectedClassId,
    defaultClassId,
    settings.classes,
    editedStudents.length,
    setSelectedClassId,
    setEditedStudents,
    setGroups,
  ]);

  const activeClass = useMemo(
    () => settings.classes.find((c) => c.id === selectedClassId),
    [settings.classes, selectedClassId]
  );
  const selectedClassName = activeClass
    ? activeClass.name
    : intl.formatMessage({ id: 'classpanel.option.blank', defaultMessage: '(Blank)' });

  const makeGroups = () => {
    if (!editedStudents.length) return;
    setIsGenerating(true);
    setGroups([]);
    audioEngine.playTick(settings.soundTheme);

    setTimeout(() => {
      const shuffled = shuffle([...editedStudents]);
      let newGroups: string[][] = [];
      
      if (mode === 'groups') {
        newGroups = Array.from({ length: count }, () => []);
        shuffled.forEach((student, index) => {
          newGroups[index % count].push(student);
        });
      } else {
        const numGroups = Math.ceil(editedStudents.length / count);
        newGroups = Array.from({ length: numGroups }, () => []);
        shuffled.forEach((student, index) => {
          newGroups[Math.floor(index / count)].push(student);
        });
      }

      setGroups(newGroups);
      setIsGenerating(false);
      audioEngine.playSuccess(settings.soundTheme);
    }, 800);
  };

  const resetGroups = useCallback(() => {
    setGroups([]);
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme, setGroups]);

  useToolHeader({
    help: HELP_CONTENT,
    hasConfig: true,
    onReset: resetGroups,
    onConfigToggle: () => setIsClassPanelOpen((prev) => !prev),
  });

  const handleManageClasses = () => {
    navigateTo('/config/classes');
  };

  return (
    <div 
      className="flex h-full w-full italic overflow-hidden transition-all duration-500 ease-in-out"
      style={{ gap: isClassPanelOpen && !isMobile ? '2rem' : '0' }}
    >
      <ClassPanel
        isOpen={isClassPanelOpen}
        onClose={() => setIsClassPanelOpen(false)}
        selectedClassId={selectedClassId}
        onClassChange={setSelectedClassId}
        students={editedStudents}
        onStudentsChange={setEditedStudents}
        onManageClasses={handleManageClasses}
      >
        {isMobile && (
          <div className="mt-2.5">
            <button 
              onClick={() => { makeGroups(); setIsClassPanelOpen(false); }}
              className="w-full py-3 bg-primary text-white rounded-[1.25rem] font-black uppercase tracking-[0.2em] text-sm flex items-center justify-center gap-3 active:scale-95 border-2 border-indigo-400"
            >
              <Shuffle size={18} strokeWidth={3} />
              <FormattedMessage id="groupmaker.generate" defaultMessage="Make Groups" />
            </button>
          </div>
        )}
      </ClassPanel>

      <ToolPanel 
        contentClassName="italic" 
        baseWidth={isMobile ? 400 : 1200} 
        fluid={true}
        alignTop
      >
        <div className="w-full flex flex-col gap-2 md:gap-4 relative z-10 h-full overflow-hidden p-2.5 md:p-6">
          {/* Selected Class Indicator */}
          <div className="flex items-center justify-center shrink-0">
            <button
              type="button"
              data-testid="groupmaker-selected-class"
              onClick={() => {
                setIsClassPanelOpen((prev) => !prev);
                audioEngine.playTick(settings.soundTheme);
              }}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-surface border-2 border-border hover:border-primary/50 transition-colors text-xs md:text-sm font-black text-text"
            >
              <Users size={15} className="text-primary shrink-0" />
              <span className="text-text/60 uppercase tracking-wider">
                <FormattedMessage id="groupmaker.selected_class" defaultMessage="Class:" />
              </span>
              <span className="text-primary">{selectedClassName}</span>
              <span className="px-2 py-0.5 rounded-full bg-surface-muted text-text/70 text-[11px] tabular-nums">
                {editedStudents.length}
              </span>
            </button>
          </div>

          {/* Top Control Bar (Config) */}
          <div className="h-auto md:h-[120px] p-2.5 md:p-0 flex items-center justify-center bg-surface/60 backdrop-blur-md rounded-card border-2 md:border-4 border-border shrink-0 w-full">
            <div className="flex flex-col md:flex-row items-center gap-2 md:gap-8 w-full md:w-auto">
              <div className="flex flex-row items-center gap-2 md:gap-8 w-full md:w-auto justify-between md:justify-start">
                {/* Mode Toggle */}
                <div className="flex-1 md:flex-none bg-surface/60 p-1 md:p-2 rounded-card flex items-center h-11 md:h-20 border-2 md:border-4 border-border shrink-0">
                  <button 
                    onClick={() => { setMode('groups'); audioEngine.playTick(settings.soundTheme); }}
                    className={`w-1/2 md:w-auto h-full px-2 md:px-8 rounded-[0.75rem] md:rounded-2xl text-[9px] md:text-base font-black uppercase tracking-widest transition-all ${mode === 'groups' ? 'bg-primary text-white scale-105 z-10' : 'text-neutral-400 hover:text-text'}`}
                  >
                    <FormattedMessage id="groupmaker.mode.groups" defaultMessage="Total Groups" />
                  </button>
                  <button 
                    onClick={() => { setMode('students'); audioEngine.playTick(settings.soundTheme); }}
                    className={`w-1/2 md:w-auto h-full px-2 md:px-10 rounded-[0.75rem] md:rounded-2xl text-[9px] md:text-base font-black uppercase tracking-widest transition-all ${mode === 'students' ? 'bg-primary text-white scale-105 z-10' : 'text-neutral-400 hover:text-text'}`}
                  >
                    <FormattedMessage id="groupmaker.mode.size" defaultMessage="Size Limit" />
                  </button>
                </div>

                {/* Count Input with Touch Steppers */}
                <div className="flex items-center gap-1 h-11 md:h-20 shrink-0">
                  <button
                    type="button"
                    onClick={() => { setCount((c) => Math.max(1, c - 1)); audioEngine.playTick(settings.soundTheme); }}
                    className="h-full w-9 md:w-10 rounded-xl bg-surface/80 border-2 border-border text-text font-black text-lg flex items-center justify-center active:scale-90"
                    aria-label="Decrease count"
                  >
                    −
                  </button>
                  <input 
                    type="number"
                    inputMode="numeric"
                    value={count}
                    min={1}
                    max={editedStudents.length || 100}
                    onChange={(e) => { setCount(parseInt(e.target.value) || 1); audioEngine.playTick(settings.soundTheme); }}
                    className="w-12 md:w-20 h-full bg-surface/80 border-2 md:border-4 border-border focus:border-primary rounded-[1rem] md:rounded-2xl text-center font-black text-base md:text-4xl text-text outline-none transition-all italic"
                  />
                  <button
                    type="button"
                    onClick={() => { setCount((c) => Math.min(editedStudents.length || 100, c + 1)); audioEngine.playTick(settings.soundTheme); }}
                    className="h-full w-9 md:w-10 rounded-xl bg-surface/80 border-2 border-border text-text font-black text-lg flex items-center justify-center active:scale-90"
                    aria-label="Increase count"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Generate and Clear Buttons */}
              <div className="flex flex-col gap-1 md:gap-2 shrink-0 w-full md:w-auto">
                <button
                  onClick={makeGroups}
                  disabled={isGenerating || !editedStudents.length}
                  className={`h-11 md:h-20 flex items-center justify-center gap-2 md:gap-4 w-full md:w-auto px-6 md:px-10 rounded-card font-black text-white transition-all active:scale-95 ${isGenerating ? 'bg-slate-300 cursor-not-allowed' : 'bg-primary hover:bg-primary/90'}`}
                >
                  {isGenerating ? <RotateCcw size={16} className="animate-spin md:w-7 md:h-7" /> : <Shuffle size={16} className="md:w-7 md:h-7" strokeWidth={3} />}
                  <span className="uppercase tracking-[0.2em] text-[11px] md:text-xl">
                    <FormattedMessage id="groupmaker.generate" defaultMessage="Make Groups" />
                  </span>
                </button>
                {groups.length > 0 && (
                  <button
                    onClick={resetGroups}
                    className="text-[9px] md:text-xs font-black text-neutral-400 hover:text-caution uppercase tracking-widest transition-colors flex items-center justify-center gap-1 mt-0.5 md:mt-0"
                  >
                    <RotateCcw size={12} />
                    <FormattedMessage id="groupmaker.clear" defaultMessage="Clear Groups" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Main Display Area (Expanded to floor) */}
          <div ref={displayAreaRef} className="flex-1 overflow-y-auto no-scrollbar pt-1 md:pt-4">
            <AnimatePresence mode="wait">
              {groups.length > 0 ? (
                <motion.div 
                  key={`groups-grid-page-${safeCurrentPage}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="grid grid-cols-2 lg:grid-cols-4 gap-1.5 md:gap-3.5"
                >
                  {paginatedGroups.map((members, index) => {
                    const idx = pageStartIndex + index;
                    return (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                        className="bg-surface rounded-[1rem] md:rounded-[2rem] border-2 md:border-4 border-border overflow-hidden flex flex-col h-fit transition-all group/card"
                      >
                        <div className="px-2.5 md:px-5 py-1.5 md:py-3.5 flex flex-col md:flex-row items-center justify-between border-b-2 md:border-b-4 border-border bg-surface-muted/60 shrink-0 gap-1 md:gap-0">
                          <h3 className="font-black text-primary text-xs md:text-base tracking-widest text-center md:text-left">
                            <FormattedMessage id="groupmaker.team" defaultMessage="Team {n}" values={{ n: idx + 1 }} />
                          </h3>
                          <div className="bg-surface px-1.5 md:px-3 py-0.5 md:py-1.5 rounded-full flex items-center justify-center">
                            <span className="text-[9px] md:text-sm font-black text-neutral-400 tabular-nums whitespace-nowrap">
                              <FormattedMessage id="groupmaker.students_count" defaultMessage="{count} Students" values={{ count: members.length }} />
                            </span>
                          </div>
                        </div>
                        
                        <div className="px-2.5 md:px-5 py-1.5 md:py-3 flex flex-col gap-0.5 md:gap-1.5 text-left">
                          {members.map((member, mIdx) => (
                            <motion.div 
                              key={mIdx}
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: index * 0.05 + mIdx * 0.02 }}
                              className="flex items-start md:items-center gap-1 md:gap-2 group/item mt-0.5 md:mt-0"
                            >
                              <div className="w-1 md:w-2 h-1 md:h-2 rounded-full bg-surface-muted border border-slate-300 group-hover/item:bg-indigo-400 transition-colors shrink-0 mt-1 md:mt-0" />
                              <span className="text-xs md:text-lg font-black text-text group-hover/item:text-primary transition-colors break-words leading-tight">{member}</span>
                            </motion.div>
                          ))}
                        </div>
                      </motion.div>
                    );
                  })}
                </motion.div>
              ) : isGenerating ? (
                <div className="h-full flex flex-col items-center justify-center py-20 bg-slate-50/30 rounded-card border-4 border-dashed border-border">
                  <div className="relative">
                    <div className="absolute inset-0 bg-primary blur-[60px] opacity-20 animate-pulse" />
                    <RotateCcw size={80} strokeWidth={1} className="text-primary animate-spin relative z-10" />
                  </div>
                  <p className="text-[10px] font-black text-neutral-400 uppercase tracking-[0.5em] mt-8 animate-pulse italic">
                    <FormattedMessage id="groupmaker.status.making" defaultMessage="Making Groups..." />
                  </p>
                </div>
              ) : (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="h-full flex flex-col items-center justify-center py-20 bg-surface/10 rounded-card border-8 border-dashed border-border"
                />
              )}
            </AnimatePresence>
          </div>

          {/* Pagination Controls */}
          <PaginationBar
            currentPage={safeCurrentPage}
            totalPages={totalPages}
            onPageChange={(page) => {
              setCurrentPage(page);
              audioEngine.playTick(settings.soundTheme);
            }}
            className="pt-1.5 md:pt-3 border-t-2 md:border-t-4 border-border select-none w-full bg-surface/40 backdrop-blur-md px-3 py-1.5 md:px-4 md:py-2 rounded-[1rem] md:rounded-2xl justify-between"
            label={
              <FormattedMessage
                id="starchart.pagination.page"
                defaultMessage="Page {currentPage} of {totalPages}"
                values={{ currentPage: safeCurrentPage, totalPages }}
              />
            }
          />
        </div>
      </ToolPanel>
    </div>
  );
};


import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Check,
  Pencil,
  Trash2,
  GraduationCap,
  Archive
} from 'lucide-react';
import { ToolPanel, HelpSteps, ModalDialog } from '@shared';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { audioEngine } from '@utils';
import { RECOMMENDED_DATA, YEAR_LEVELS } from '@data/wordLists';
import { STORAGE_KEYS } from '@data/storageKeys';
import { useLocalStorage, useIsMobile } from '@hooks';

// 1. Types
interface ManagedWordList {
  id: string;
  name: string;
  words: string[];
  sourceWords?: string[];
}

interface EditingListState {
  id: string;
  name: string;
  words: string;
  isCurriculum: boolean;
  isNew?: boolean;
}

// 2. Text (Help and Info)
const HELP_INFO = (
  <HelpSteps
    title="How to Use"
    steps={[
      { content: <>Pick a <b>Year Level</b> to see word lists.</> },
      { content: <>Click <b>Add</b> to save a list to your lists.</> },
      { content: <><b>Modify</b> lists in your lists to suit your needs.</> }
    ]}
  />
);

// 3. Component
export const WordManager = ({ preActions }: { preActions?: React.ReactNode }) => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [selectedYear, setSelectedYear] = useState<number | string>(1);
  const [myLists, setMyLists] = useLocalStorage<ManagedWordList[]>(STORAGE_KEYS.WORD_LISTS, []);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [editingList, setEditingList] = useState<EditingListState | null>(null);

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-4 italic">
        {preActions}
      </div>
    ),
    [preActions]
  );

  useToolHeader({
    help: HELP_INFO,
    actions: headerActions,
  });

  const handleEditClick = (list: ManagedWordList, isCurriculum: boolean) => {
    setEditingList({
      id: list.id,
      name: list.name,
      words: list.words.join(', '),
      isCurriculum
    });
  };

  const handleSaveEdit = () => {
    if (!editingList || !editingList.name.trim() || !editingList.words.trim()) return;
    
    const wordsArray = editingList.words.split(',').map((w: string) => w.trim()).filter((w: string) => w);
    
    if (editingList.isNew) {
      const newMyLists = [...myLists, { id: editingList.id, name: editingList.name, words: wordsArray, sourceWords: wordsArray }];
      setMyLists(newMyLists);
      setSuccessMessage('New list created');
      setSelectedYear('saved');
    } else {
      const newMyLists = myLists.map((l) => l.id === editingList.id ? { ...l, name: editingList.name, words: wordsArray } : l);
      setMyLists(newMyLists);
      setSuccessMessage('Saved list updated');
    }
    setEditingList(null);
    audioEngine.playTick(settings.soundTheme);
    setTimeout(() => setSuccessMessage(null), 3000);
  };

  const handleCreateList = () => {
    setEditingList({
      id: Date.now().toString() + Math.random(),
      name: '',
      words: '',
      isCurriculum: false,
      isNew: true
    });
  };

  const handleDeleteCustom = (id: string) => {
    if (window.confirm('Are you sure you want to delete this custom list?')) {
      const newMyLists = myLists.filter((l) => l.id !== id);
      setMyLists(newMyLists);
    }
  };

  const addToList = (list: ManagedWordList) => {
    const newList: ManagedWordList = {
      id: Date.now().toString() + Math.random(),
      name: list.name,
      words: list.words,
      sourceWords: list.words // Keep original words for diffing
    };
    
    const updated = [...myLists, newList];
    setMyLists(updated);
    
    setSuccessMessage(`Added "${list.name}"!`);
    audioEngine.playTick(settings.soundTheme);
    setTimeout(() => setSuccessMessage(null), 3000);
  };

  const recommendedMap = RECOMMENDED_DATA as Record<number, ManagedWordList[]>;
  const currentData: ManagedWordList[] = selectedYear === 'saved' ? myLists : (recommendedMap[selectedYear as number] ?? []);

  return (
    <>
    <ToolPanel alignTop fluid contentClassName="italic" baseWidth={isMobile ? 440 : 1200} baseHeight={800}>
      <div className="flex flex-col lg:flex-row gap-4 lg:gap-8 w-full h-full min-h-0 p-3 sm:p-4 lg:py-6 lg:px-12 overflow-y-auto lg:overflow-hidden">
        {/* Navigation Sidebar */}
        <div className="w-full lg:w-[280px] shrink-0 flex flex-col gap-8 relative z-20 lg:h-full">
          <div className="bg-background p-6 rounded-[2rem] border-4 border-white flex flex-col gap-6 relative overflow-visible lg:overflow-hidden shrink-0 lg:h-full">
             <div className="flex items-center justify-between lg:justify-start gap-4 relative z-10">
                <div className="flex items-center gap-4">
                  <div className="w-8 h-8 rounded-xl bg-primary flex items-center justify-center text-white shrink-0">
                     <GraduationCap size={20} strokeWidth={3} />
                  </div>
                  <h4 className="text-sm font-black text-text uppercase tracking-tight">Word Lists</h4>
                </div>

                {/* Mobile Dropdown */}
                <div className="lg:hidden relative flex-1 max-w-[200px]">
                  <select
                    value={selectedYear.toString()}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === 'create_new') {
                        handleCreateList();
                        audioEngine.playTick(settings.soundTheme);
                      } else {
                        setSelectedYear(val === 'saved' ? 'saved' : parseInt(val));
                        audioEngine.playTick(settings.soundTheme);
                      }
                    }}
                    className="appearance-none w-full bg-surface pl-4 pr-10 py-2.5 rounded-xl border-2 border-border text-text font-black text-base sm:text-xs uppercase tracking-widest outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <optgroup label="Grade Lists">
                      {YEAR_LEVELS.map(year => (
                        <option key={year} value={year.toString()}>
                          Year {year}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="My Lists">
                      <option value="create_new">Create New</option>
                      <option value="saved">My Lists</option>
                    </optgroup>
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-500">
                    <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
                  </div>
                </div>
             </div>

             {/* Desktop Navigation */}
             <div className="hidden lg:flex flex-col gap-6 flex-1 overflow-hidden">

             <div className="space-y-2 relative z-10 flex-1 overflow-y-auto no-scrollbar pr-2">
               <span className="text-[9px] font-black text-primary/70 uppercase tracking-[0.4em] ml-1">Grade Lists</span>
               <div className="flex flex-col gap-1">
                 {YEAR_LEVELS.map(year => (
                   <button
                     key={year}
                     onClick={() => { setSelectedYear(year); audioEngine.playTick(settings.soundTheme); }}
                     className={`w-full h-12 rounded-xl border-2 flex items-center justify-between px-4 transition-all ${
                       selectedYear === year 
                         ? 'bg-primary border-indigo-400 text-white' 
                         : 'bg-surface border-transparent text-text/80 hover:bg-slate-100'
                     }`}
                   >
                     <div className="flex items-center gap-2">
                        <div className={`w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-black ${selectedYear === year ? 'bg-surface/20 text-white' : 'bg-slate-200 text-slate-500'}`}>
                          {year}
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-[0.2em]">Year {year}</span>
                     </div>
                     {selectedYear === year && <Check size={14} strokeWidth={4} />}
                   </button>
                 ))}
               </div>
             </div>

             <button
               onClick={() => { handleCreateList(); audioEngine.playTick(settings.soundTheme); }}
               className="w-full h-16 rounded-xl border-4 border-white bg-surface text-slate-500 hover:bg-slate-100 transition-all flex flex-row items-center justify-center gap-4 relative z-10 mt-auto mb-2"
             >
               <Plus size={20} strokeWidth={3} />
               <div className="flex flex-col items-start leading-none">
                  <span className="text-[10px] font-black uppercase tracking-[0.2em]">My Lists</span>
                  <span className="text-[8px] font-black opacity-60 uppercase mt-1">Create New</span>
               </div>
             </button>

             <button
               onClick={() => { setSelectedYear('saved'); audioEngine.playTick(settings.soundTheme); }}
               className={`w-full h-16 rounded-xl border-4 transition-all flex flex-row items-center justify-center gap-4 relative z-10 ${
                 selectedYear === 'saved'
                   ? 'bg-primary/5 text-primary border-primary/30'
                   : 'bg-surface text-slate-500 border-white hover:bg-slate-100'
               }`}
             >
               <Archive size={20} strokeWidth={3} />
               <div className="flex flex-col items-start leading-none">
                  <span className="text-[10px] font-black uppercase tracking-[0.2em]">My Lists</span>
                  <span className="text-[8px] font-black opacity-60 uppercase mt-1">{myLists.length} lists</span>
               </div>
             </button>
             </div>
          </div>


          <AnimatePresence>
            {successMessage && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="px-10 py-5 bg-emerald-500 rounded-card text-[10px] font-black text-white text-center border-4 border-white uppercase tracking-[0.2em] relative z-20"
              >
                {successMessage}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col bg-slate-50/50 rounded-[2rem] border-4 border-white relative overflow-hidden group h-full">
           <div className="tool-grid-bg opacity-20 pointer-events-none" />
           
            <div className="flex-1 overflow-auto no-scrollbar relative z-10 rounded-[2rem]">
               {/* Mobile Stacked Cards */}
               <div className="md:hidden divide-y-2 divide-white">
                 {currentData.map((item, idx) => {
                   const isCurriculumView = selectedYear !== 'saved';
                   const isAlreadyAdded = myLists.some((l) => l.name === item.name);
                   return (
                     <div key={item.id} className="p-4 bg-surface/70 flex flex-col gap-3">
                       <div className="flex items-start justify-between gap-2">
                         <div className="min-w-0">
                           <span className="text-[10px] font-black text-slate-300 tabular-nums mr-2">
                             {(idx + 1).toString().padStart(2, '0')}
                           </span>
                           <span className="text-sm font-black text-text uppercase tracking-tight italic">
                             {item.name}
                           </span>
                         </div>
                         <div className="flex items-center gap-2 shrink-0">
                           {isCurriculumView ? (
                             <button
                               onClick={() => addToList(item)}
                               disabled={isAlreadyAdded}
                               className={`w-10 h-10 flex items-center justify-center rounded-xl transition-all ${isAlreadyAdded ? 'bg-emerald-500 text-white' : 'bg-primary text-white hover:bg-primary/90'} disabled:opacity-30`}
                               title="Add"
                             >
                               {isAlreadyAdded ? <Check size={18} strokeWidth={4} /> : <Plus size={18} strokeWidth={4} />}
                             </button>
                           ) : (
                             <>
                               <button
                                 onClick={() => handleEditClick(item, false)}
                                 className="w-10 h-10 flex items-center justify-center text-text/60 hover:text-primary bg-surface rounded-xl border-2 border-border transition-all"
                                 title="Edit"
                               >
                                 <Pencil size={18} strokeWidth={2.5} />
                               </button>
                               <button
                                 onClick={() => handleDeleteCustom(item.id)}
                                 className="w-10 h-10 flex items-center justify-center text-text/60 hover:text-caution bg-surface rounded-xl border-2 border-border transition-all"
                                 title="Delete"
                               >
                                 <Trash2 size={18} strokeWidth={2.5} />
                               </button>
                             </>
                           )}
                         </div>
                       </div>
                       <div className="flex flex-wrap gap-1.5">
                         {item.words.map((word: string, i: number) => (
                           <span key={i} className="px-2 py-1 bg-surface border border-border rounded-lg text-[10px] font-black text-text/60 uppercase tracking-wider">
                             {word}
                           </span>
                         ))}
                       </div>
                     </div>
                   );
                 })}
               </div>

               <table className="hidden md:table w-full text-left border-separate border-spacing-0">
                  <thead className="sticky top-0 z-20">
                     <tr className="bg-surface/80 backdrop-blur-md border-b-4 border-white overflow-hidden rounded-t-[2rem]">
                       <th className="pl-4 py-2 text-[10px] font-black text-slate-300 uppercase tracking-[0.3em] w-12">#</th>
                       <th className="px-4 py-3 text-[10px] font-black text-slate-300 uppercase tracking-[0.3em]">Name</th>
                       <th className="px-4 py-3 text-[10px] font-black text-slate-300 uppercase tracking-[0.3em]">Words</th>
                       <th className="pr-6 py-3 text-[10px] font-black text-slate-300 uppercase tracking-[0.3em] text-right">Actions</th>
                    </tr>
                 </thead>
                 <tbody className="divide-y-2 divide-white">
                    {currentData.map((item, idx) => {
                      const isCurriculumView = selectedYear !== 'saved';
                      const isAlreadyAdded = myLists.some((l) => l.name === item.name);

                      // For Archive diffing
                      let sourceWords = item.sourceWords;
                      if (!isCurriculumView && !sourceWords) {
                         // Attempt to find original words if sourceWords is missing (legacy data)
                         const flatRecommended = Object.values(recommendedMap).flat();
                         const match = flatRecommended.find(r => r.name === item.name);
                         if (match) sourceWords = match.words;
                      }

                      return (
                        <tr key={item.id} className="group transition-all hover:bg-surface">
                          <td className="pl-4 py-2">
                            <span className="text-xs font-black text-slate-200 tabular-nums">
                              {(idx + 1).toString().padStart(2, '0')}
                            </span>
                          </td>
                          <td className="px-4 py-2">
                            <div className="flex flex-col gap-1">
                              <span className="text-sm font-black text-text group-hover:text-primary transition-colors uppercase tracking-tight italic leading-none">
                                {item.name}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-2">
                            <div className="flex flex-wrap gap-1">
                              {/* Show current words + highlighting */}
                              {item.words.map((word: string, i: number) => {
                                const isAdded = !isCurriculumView && sourceWords && !sourceWords.includes(word);
                                return (
                                  <span key={i} className={`px-2 py-1 border-2 rounded-xl text-[10px] font-black uppercase tracking-widest ${
                                    isAdded 
                                      ? 'bg-success-bg border-emerald-200 text-success' 
                                      : 'bg-surface border-border text-neutral-400'
                                  }`}>
                                    {word}
                                  </span>
                                );
                              })}
                              
                              {/* Show removed words from source */}
                              {!isCurriculumView && sourceWords && sourceWords.map((word: string, i: number) => {
                                if (!item.words.includes(word)) {
                                  return (
                                    <span key={`rem-${i}`} className="px-2 py-1 bg-caution-bg border-2 border-rose-200 rounded-xl text-[10px] font-black text-rose-400 uppercase tracking-widest line-through">
                                      {word}
                                    </span>
                                  );
                                }
                                return null;
                              })}
                            </div>
                          </td>
                          <td className="pr-6 py-2 text-right">
                            <div className="flex items-center justify-end gap-2 transition-all opacity-100">
                              {isCurriculumView ? (
                                <>
                                  <button onClick={() => addToList(item)} disabled={isAlreadyAdded} className={`w-8 h-8 flex items-center justify-center rounded-xl transition-all ${isAlreadyAdded ? 'bg-emerald-500 text-white' : 'bg-primary text-white hover:bg-primary/90'} disabled:opacity-30`} title="Add">
                                    {isAlreadyAdded ? <Check size={16} strokeWidth={4} /> : <Plus size={16} strokeWidth={4} />}
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button onClick={() => handleEditClick(item, false)} className="w-8 h-8 flex items-center justify-center text-slate-300 hover:text-primary bg-surface rounded-xl border-2 border-border transition-all" title="Edit">
                                    <Pencil size={16} strokeWidth={3} />
                                  </button>
                                  <button onClick={() => handleDeleteCustom(item.id)} className="w-8 h-8 flex items-center justify-center text-slate-300 hover:text-caution bg-surface rounded-xl border-2 border-border transition-all" title="Delete">
                                    <Trash2 size={16} strokeWidth={3} />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                 </tbody>
              </table>
              
              {currentData.length === 0 && (
                <div className="flex flex-col items-center justify-center p-40 text-center gap-8">
                  <div className="w-24 h-24 bg-surface rounded-card flex items-center justify-center border-4 border-border">
                    <Archive size={40} className="text-slate-100" />
                  </div>
                  <div className="space-y-2">
                     <p className="text-xl font-black text-slate-300 uppercase tracking-[0.4em] italic">Empty</p>
                     <p className="text-[10px] font-black text-slate-200 uppercase tracking-widest">No lists found in your lists</p>
                  </div>
                </div>
              )}
           </div>
        </div>
      </div>
    </ToolPanel>

      {/* Editor Modal */}
      <ModalDialog
        isOpen={Boolean(editingList)}
        onClose={() => setEditingList(null)}
        maxWidthClass="max-w-2xl"
        title={
          <div className="flex items-center gap-4 italic">
            <div className="w-10 h-10 lg:w-12 lg:h-12 rounded-2xl bg-primary flex items-center justify-center text-white shrink-0">
              <Pencil size={20} strokeWidth={3} />
            </div>
            <div className="flex flex-col text-left">
              <span className="text-xl lg:text-2xl font-black text-text tracking-tight uppercase leading-none">
                {editingList?.isNew ? 'Create List' : 'Edit List'}
              </span>
              <span className="text-[9px] lg:text-[11px] font-black text-neutral-400 uppercase tracking-[0.4em] mt-1">
                {editingList?.isNew ? 'Add your own words' : 'Changing words'}
              </span>
            </div>
          </div>
        }
      >
        {editingList && (
          <div className="flex flex-col gap-6 italic">
            <div className="space-y-3">
              <label className="text-[10px] font-black text-neutral-400 uppercase tracking-[0.4em] ml-2 block">Name</label>
              <input
                type="text"
                value={editingList.name}
                onChange={(e) => setEditingList({ ...editingList, name: e.target.value })}
                className="w-full h-14 px-4 bg-background border-4 border-transparent rounded-2xl text-base font-black text-text outline-none focus:bg-surface focus:border-primary/20 transition-all uppercase tracking-widest"
                placeholder="e.g., Spelling Week 1"
              />
            </div>

            <div className="flex flex-col space-y-3">
              <label className="text-[10px] font-black text-neutral-400 uppercase tracking-[0.4em] ml-2 block">Words (comma separated)</label>
              <textarea
                value={editingList.words}
                onChange={(e) => setEditingList({ ...editingList, words: e.target.value })}
                rows={5}
                className="w-full bg-background border-4 border-transparent rounded-[2rem] p-5 text-base font-black text-text/80 outline-none focus:bg-surface focus:border-primary/20 transition-all resize-none no-scrollbar italic leading-relaxed"
                placeholder="apple, banana, cherry..."
              />
            </div>

            <div className="flex gap-4">
              <button
                onClick={() => setEditingList(null)}
                className="flex-1 h-14 rounded-2xl text-xs font-black text-neutral-400 uppercase tracking-[0.3em] hover:bg-slate-50 transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveEdit}
                className="flex-1 h-14 bg-primary text-white rounded-2xl text-xs lg:text-sm font-black uppercase tracking-[0.3em] hover:bg-primary/90 transition-all active:scale-95"
              >
                Save
              </button>
            </div>
          </div>
        )}
      </ModalDialog>
    </>
  );
};


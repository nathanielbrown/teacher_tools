import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Trees, Sparkles, Moon } from 'lucide-react';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, SOUND_THEMES, downloadJSON, readFileAsText, storage } from '@utils';
import { STORAGE_KEYS } from '@data/storageKeys';
import { FormattedMessage, useIntl } from 'react-intl';
import { FlagIcon } from '@shared';
import { WordManager } from '../literacy/WordManager';
import { StatsDashboard } from './Config/StatsDashboard';
import {
  MAX_BACKUP_BYTES,
  isSafeBackupStorageKey,
  parseBackupPayload,
  sanitizeImportedSettings,
} from './Config/backup';
import { useToolHeader } from '@contexts/HeaderContext';

const SOUND_THEME_META: Record<string, { defaultLabel: string; emoji: string }> = {
  none: { defaultLabel: 'None', emoji: '🔇' },
  classic: { defaultLabel: 'Classic', emoji: '🔔' },
  digital: { defaultLabel: 'Digital', emoji: '🕹️' },
  soft: { defaultLabel: 'Soft', emoji: '🎵' },
  bubbly: { defaultLabel: 'Bubbly', emoji: '🫧' },
  cosmic: { defaultLabel: 'Cosmic', emoji: '🚀' },
};

const CONFIG_SOUND_THEMES = ['none', ...SOUND_THEMES.filter((theme) => theme in SOUND_THEME_META)] as const;

const ConfigHeaderSync: React.FC<{ actions: React.ReactNode }> = ({ actions }) => {
  useToolHeader({ actions });
  return null;
};

export const Config = () => {
  const { settings, updateTheme, setSoundTheme, addClass, updateClass, deleteClass, setSettings, updateLanguage } = useSettings();
  const intl = useIntl();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [newClassName, setNewClassName] = useState('');
  const [newClassStudents, setNewClassStudents] = useState('');
  
  const currentPath = window.location.pathname;
  const initialTab = currentPath.includes('/wordmanager')
    ? 'words'
    : currentPath.includes('/classes')
      ? 'classes'
      : currentPath.includes('/stats')
        ? 'stats'
        : 'general';
  const [activeTab, setActiveTab] = useState(initialTab);

  const navigateToTab = useCallback((tab: string) => {
    setActiveTab(tab);
    const path =
      tab === 'words'
        ? '/config/wordmanager'
        : tab === 'classes'
          ? '/config/classes'
          : tab === 'stats'
            ? '/config/stats'
            : '/config';
    window.history.pushState({}, '', path);
  }, []);

  const configTabs = useMemo(() => {
    const tabs = [
      { id: 'general', name: intl.formatMessage({ id: 'config.tabs.general', defaultMessage: 'General' }), emoji: '⚙️' },
      { id: 'classes', name: intl.formatMessage({ id: 'config.tabs.classes', defaultMessage: 'Class Manager' }), emoji: '👥' },
      { id: 'words', name: intl.formatMessage({ id: 'config.tabs.words', defaultMessage: 'Word Manager' }), emoji: '📖' },
      { id: 'stats', name: intl.formatMessage({ id: 'config.tabs.stats', defaultMessage: 'Stats' }), emoji: '📊' },
    ];

    return (
      <div className="flex items-center">
        {/* Mobile Dropdown */}
        <div className="md:hidden relative">
          <select
            value={activeTab}
            onChange={(e) => navigateToTab(e.target.value)}
            className="appearance-none bg-slate-100/60 pl-3 pr-8 py-2 rounded-xl border border-slate-200/50 backdrop-blur-md text-text font-black text-[10px] uppercase tracking-widest outline-none focus:ring-2 focus:ring-primary/20"
          >
            {tabs.map(tab => (
              <option key={tab.id} value={tab.id}>
                {tab.emoji} {tab.name}
              </option>
            ))}
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-500">
            <svg className="fill-current h-3 w-3" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
          </div>
        </div>

        {/* Desktop Tabs */}
        <div className="hidden md:flex items-center gap-1.5 bg-slate-100/60 p-1 rounded-2xl border border-slate-200/50 backdrop-blur-md">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => navigateToTab(tab.id)}
              className={`flex items-center gap-2 px-3 lg:px-4 py-2 rounded-xl font-black text-[9px] uppercase tracking-widest transition-all duration-300 ${
                activeTab === tab.id
                  ? 'bg-primary text-white '
                  : 'text-neutral-400 hover:text-slate-600 hover:bg-surface/80'
              }`}
            >
              <span className="text-base">{tab.emoji}</span>
              <span>{tab.name}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }, [intl, activeTab, navigateToTab]);

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-2 sm:gap-4 sm:mr-4">
        {configTabs}
      </div>
    ),
    [configTabs]
  );

  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      if (path.includes('/wordmanager')) setActiveTab('words');
      else if (path.includes('/classes')) setActiveTab('classes');
      else if (path.includes('/stats')) setActiveTab('stats');
      else setActiveTab('general');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);
  
  const storageUsage = useMemo(() => {
    let total = 0;
    try {
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key) {
          const item = storage.getItem(key);
          if (item) {
            total += (item.length + key.length) * 2;
          }
        }
      }
    } catch (e) {
      console.error('Failed to calculate storage usage', e);
    }
    return total;
  }, []);

  const storageLimit = 5 * 1024 * 1024; // 5MB
  const storagePercentage = Math.min((storageUsage / storageLimit) * 100, 100);

  const handleAddClass = () => {
    if (!newClassName.trim() || !newClassStudents.trim()) return;

    const studentsList = newClassStudents
      .split('\n')
      .map(s => s.trim())
      .filter(s => s.length > 0);

    if (studentsList.length === 0) return;

    addClass({
      id: `class-${Date.now()}`,
      name: newClassName.trim(),
      students: studentsList
    });

    setNewClassName('');
    setNewClassStudents('');
  };

  const handleUpdateClass = (id: string, newStudentsString: string) => {
    const studentsList = newStudentsString
      .split('\n')
      .map(s => s.trim())
      .filter(s => s.length > 0);

    const cls = settings.classes.find(c => c.id === id);
    if (cls) {
      updateClass({ ...cls, students: studentsList });
    }
  };

  const handleExport = () => {
    const dataToExport: Record<string, unknown> = {};
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key && isSafeBackupStorageKey(key)) {
        const item = storage.getItem(key);
        if (item !== null) {
          try {
            dataToExport[key] = JSON.parse(item);
          } catch {
            dataToExport[key] = item;
          }
        }
      }
    }

    downloadJSON(dataToExport, `teacher_tools_backup_${new Date().toISOString().split('T')[0]}.json`);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_BACKUP_BYTES) {
      alert(intl.formatMessage({ id: 'config.alert.import_failed', defaultMessage: "Failed to parse the imported JSON file. Please make sure it's a valid backup." }));
      e.target.value = '';
      return;
    }

    void readFileAsText(file)
      .then((text) => {
        const { entries, rawSettings } = parseBackupPayload(text);

        entries.forEach(([key, serialized]) => {
          storage.setItem(key, serialized);
        });

        if (rawSettings !== undefined) {
          const sanitized = sanitizeImportedSettings(rawSettings, settings);
          storage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(sanitized));
          setSettings(sanitized);
        }

        window.location.reload();
      })
      .catch((err) => {
        alert(intl.formatMessage({ id: 'config.alert.import_failed', defaultMessage: "Failed to parse the imported JSON file. Please make sure it's a valid backup." }));
        console.error(err);
      });
    e.target.value = '';
  };

  const handleClearData = () => {
    if (window.confirm(intl.formatMessage({ id: 'config.confirm.clear_data', defaultMessage: "Are you sure you want to clear all data? This will reset your settings and delete all class lists." }))) {
      const keysToRemove: string[] = [];
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        const isAppKey = key && (key.startsWith('teacherTools') || key.includes('_') || key === 'gdprConsent');
        if (isAppKey) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach(key => storage.removeItem(key));
      window.location.reload();
    }
  };

  return (
    <div className="flex-1 flex flex-col space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {activeTab !== 'words' && activeTab !== 'stats' && <ConfigHeaderSync actions={headerActions} />}
      {activeTab === 'general' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="space-y-8">
            {/* Theme Selection */}
            <section className="glass-card p-6 rounded-[2rem] space-y-4">
              <div className="flex items-center gap-3">
                <h3 className="text-lg font-black text-text tracking-tight">
                  <FormattedMessage id="config.theme.title" defaultMessage="Theme" />
                </h3>
                <div className="flex-1 h-px bg-surface-muted" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { id: 'primary', name: intl.formatMessage({ id: 'config.theme.primary.name', defaultMessage: 'Primary' }), desc: intl.formatMessage({ id: 'config.theme.primary.desc', defaultMessage: 'Nature inspired' }), emoji: '🌳', icon: Trees },
                  { id: 'secondary', name: intl.formatMessage({ id: 'config.theme.secondary.name', defaultMessage: 'Secondary' }), desc: intl.formatMessage({ id: 'config.theme.secondary.desc', defaultMessage: 'Modern & sleek' }), icon: Sparkles },
                  { id: 'dark', name: intl.formatMessage({ id: 'config.theme.dark.name', defaultMessage: 'Dark Mode' }), desc: intl.formatMessage({ id: 'config.theme.dark.desc', defaultMessage: 'Easy on the eyes' }), icon: Moon },
                ].map(theme => (
                  <button
                    key={theme.id}
                    onClick={() => updateTheme(theme.id)}
                    className={`p-4 rounded-2xl border-2 text-left transition-all duration-300 ${settings.theme === theme.id
                      ? 'border-primary bg-primary/5   scale-[1.02]'
                      : 'border-border bg-surface hover:border-primary/30 hover:bg-slate-50'
                      }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      {theme.id === 'primary' ? (
                        <span className="text-xl" aria-hidden="true">{theme.emoji}</span>
                      ) : (
                        <theme.icon className={`w-5 h-5 ${settings.theme === theme.id ? 'text-primary' : 'text-neutral-400'}`} />
                      )}
                      <span className="font-bold text-text text-sm">{theme.name}</span>
                    </div>
                    <div className="text-[10px] text-slate-500 font-medium">{theme.desc}</div>
                  </button>
                ))}
              </div>
            </section>

            {/* Sound Settings */}
            <section className="glass-card p-6 rounded-[2rem] space-y-4">
              <div className="flex items-center gap-3">
                <h3 className="text-lg font-black text-text tracking-tight">
                  <FormattedMessage id="config.audio.title" defaultMessage="Audio Effects" />
                </h3>
                <div className="flex-1 h-px bg-surface-muted" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {CONFIG_SOUND_THEMES.map((id) => {
                  const meta = SOUND_THEME_META[id];
                  const name = intl.formatMessage({ id: `config.audio.${id}`, defaultMessage: meta.defaultLabel });
                  return (
                    <button
                      key={id}
                      onClick={() => {
                        setSoundTheme(id);
                        if (id !== 'none') {
                          audioEngine.playAlarm(id);
                        }
                      }}
                      className={`p-3 rounded-2xl border-2 text-center transition-all duration-300 flex flex-col items-center gap-1 ${
                        settings.soundTheme === id
                          ? 'border-primary bg-primary/5 text-primary'
                          : 'border-border bg-surface hover:border-primary/30 text-slate-500 hover:text-primary hover:bg-slate-50'
                      }`}
                    >
                      <span className="text-2xl">{meta.emoji}</span>
                      <span className="font-bold text-[10px] uppercase tracking-wider">{name}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Data Management */}
            <section className="glass-card p-6 rounded-[2rem] space-y-4">
              <div className="flex items-center gap-3">
                <h3 className="text-lg font-black text-text tracking-tight">
                  <FormattedMessage id="config.data.title" defaultMessage="Data Management" />
                </h3>
                <div className="flex-1 h-px bg-surface-muted" />
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={handleExport}
                  className="flex-1 flex items-center justify-center space-x-2 bg-background hover:bg-slate-100 border border-border text-text px-4 py-3 rounded-xl text-sm font-bold transition-all active:scale-95"
                >
                  <span className="text-xl">📤</span>
                  <span>
                    <FormattedMessage id="config.data.export" defaultMessage="Export Backup" />
                  </span>
                </button>

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 flex items-center justify-center space-x-2 bg-background hover:bg-slate-100 border border-border text-text px-4 py-3 rounded-xl text-sm font-bold transition-all active:scale-95"
                >
                  <span className="text-xl">📥</span>
                  <span>
                    <FormattedMessage id="config.data.import" defaultMessage="Import Backup" />
                  </span>
                </button>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleImport}
                  accept=".json,application/json"
                  className="hidden"
                />

                <button
                  onClick={handleClearData}
                  className="flex-1 flex items-center justify-center space-x-2 bg-background hover:bg-slate-100 border border-border text-text px-4 py-3 rounded-xl text-sm font-bold transition-all active:scale-95"
                >
                  <span className="text-xl">🧹</span>
                  <span>
                    <FormattedMessage id="config.data.clear" defaultMessage="Clear Database" />
                  </span>
                </button>
              </div>
              
              <div className="space-y-3 mt-4 bg-slate-50/50 p-6 rounded-2xl border border-border">
                <div className="flex justify-between text-xs font-bold text-text/80 mb-1">
                  <span className="uppercase tracking-wider">
                    <FormattedMessage id="config.data.usage" defaultMessage="Local Storage Usage" />
                  </span>
                  <span>{(storageUsage / 1024).toFixed(1)} KB / 5.0 MB</span>
                </div>
                <div className="h-3 w-full bg-slate-200 rounded-full overflow-hidden ">
                  <div 
                    className={`h-full transition-all duration-1000 ease-out rounded-full ${
                      storagePercentage > 90 ? 'bg-rose-500' : storagePercentage > 70 ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                    style={{ width: `${storagePercentage}%` }}
                  />
                </div>
                <p className="text-[10px] text-neutral-400 font-medium">
                  <FormattedMessage id="config.data.usage_desc" defaultMessage="LocalStorage is used to save your settings, classes, and tool data directly in your browser." />
                </p>
              </div>
            </section>
          </div>

          <div className="space-y-8">
            {/* Language Selection */}
            <section className="glass-card p-6 rounded-[2rem] space-y-4">
              <div className="flex items-center gap-3">
                <h3 className="text-lg font-black text-text tracking-tight">
                  <FormattedMessage id="settings.language" defaultMessage="Language" />
                </h3>
                <div className="flex-1 h-px bg-surface-muted" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { id: 'en', name: intl.formatMessage({ id: 'settings.language.en', defaultMessage: 'English' }), country: 'AU' },
                  { id: 'zh', name: intl.formatMessage({ id: 'settings.language.zh', defaultMessage: 'Chinese' }), country: 'CN' },
                  { id: 'fr', name: intl.formatMessage({ id: 'settings.language.fr', defaultMessage: 'French' }), country: 'FR' },
                  { id: 'th', name: intl.formatMessage({ id: 'settings.language.th', defaultMessage: 'Thai' }), country: 'TH' },
                  { id: 'vi', name: intl.formatMessage({ id: 'settings.language.vi', defaultMessage: 'Vietnamese' }), country: 'VN' },
                  { id: 'ja', name: intl.formatMessage({ id: 'settings.language.ja', defaultMessage: 'Japanese' }), country: 'JP' },
                ].map(lang => (
                  <button
                    key={lang.id}
                    onClick={() => updateLanguage(lang.id)}
                    className={`p-4 rounded-2xl border-2 text-left transition-all duration-300 ${settings.language === lang.id
                      ? 'border-primary bg-primary/5  '
                      : 'border-border bg-surface hover:border-primary/30 hover:bg-slate-50'
                      }`}
                  >
                    <div className="flex items-center gap-2">
                      <FlagIcon country={lang.country} className="w-6 h-4  rounded-sm" />
                      <span className="font-bold text-text text-sm">{lang.name}</span>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Year Level Selection */}
            <section className="glass-card p-6 rounded-[2rem] space-y-4">
              <div className="flex items-center gap-3">
                <h3 className="text-lg font-black text-text tracking-tight">
                  <FormattedMessage id="config.year_level.title" defaultMessage="Year Level Filter" />
                </h3>
                <div className="flex-1 h-px bg-surface-muted" />
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                {['All', 'Prep', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'].map(year => (
                  <button
                    key={year}
                    onClick={() => setSettings(prev => ({ ...prev, selectedYear: year }))}
                    className={`min-h-[38px] px-1 py-2 rounded-lg border-2 font-bold text-[10px] sm:text-[9px] transition-all duration-300 ${
                      settings.selectedYear === year
                        ? 'border-primary bg-primary text-white  scale-105 z-10'
                        : 'border-border bg-surface text-slate-500 hover:border-primary/30 hover:bg-slate-50'
                    }`}
                  >
                    {year === 'Prep' ? 'Prep' : year === 'All' ? 'All' : `Yr ${year}`}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-neutral-400 font-medium italic">
                <FormattedMessage id="config.year_level.desc" defaultMessage="Filter tools on the dashboard by year level." />
              </p>
            </section>
          </div>
      </div>
    )}

    {activeTab === 'classes' && (
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 h-full">
        {/* Class Management */}
        <section className="glass-card p-4 md:p-8 rounded-card space-y-6 w-full h-full flex flex-col">
          <div className="flex items-center gap-3">
            <h3 className="text-xl font-black text-text tracking-tight">
              <FormattedMessage id="config.classes.title" defaultMessage="Class Lists" />
            </h3>
            <div className="flex-1 h-px bg-surface-muted" />
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Add New Class */}
            <div className="bg-surface border border-border p-6 rounded-3xl space-y-4 transition-all">
              <h4 className="font-bold text-text text-lg">
                <FormattedMessage id="config.classes.create.title" defaultMessage="Create New Class" />
              </h4>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 ml-1 uppercase tracking-wider">
                    <FormattedMessage id="config.classes.create.name_label" defaultMessage="Class Name" />
                  </label>
                  <input
                    type="text"
                    value={newClassName}
                    onChange={(e) => setNewClassName(e.target.value)}
                    placeholder={intl.formatMessage({ id: 'config.classes.create.name_placeholder', defaultMessage: 'e.g. Year 3 Red' })}
                    className="w-full p-4 text-sm bg-surface border border-border rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all font-bold "
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 ml-1 uppercase tracking-wider">
                    <FormattedMessage id="config.classes.create.students_label" defaultMessage="Students (One per line)" />
                  </label>
                  <textarea
                    value={newClassStudents}
                    onChange={(e) => setNewClassStudents(e.target.value)}
                    placeholder={intl.formatMessage({ id: 'config.classes.create.students_placeholder', defaultMessage: 'Alice\nBob\nCharlie' })}
                    rows={6}
                    className="w-full p-4 text-sm bg-surface border border-border rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all font-bold  resize-none"
                  />
                </div>
                <div className="flex items-center gap-2 px-4 py-2 bg-success-bg text-emerald-700 rounded-xl border border-success-border animate-pulse-subtle">
                  <span className="text-sm">🔒</span>
                  <span className="text-[10px] font-black uppercase tracking-wider">
                    <FormattedMessage id="config.classes.create.privacy_tip" defaultMessage="Privacy Tip: Use first names or initials only." />
                  </span>
                </div>
              </div>
              <button
                onClick={handleAddClass}
                disabled={!newClassName.trim() || !newClassStudents.trim()}
                className="w-full flex items-center justify-center space-x-2 bg-primary text-white px-6 py-4 rounded-xl text-sm font-bold   transition-all active:scale-[0.98] disabled:opacity-30 mt-2"
              >
                <span className="text-xl">➕</span>
                <span>
                  <FormattedMessage id="config.classes.create.submit" defaultMessage="Add Class to Database" />
                </span>
              </button>
            </div>

            {/* Existing Classes */}
            <div className="space-y-4">
              <h4 className="font-bold text-text text-lg ml-1">
                <FormattedMessage id="config.classes.list.title" defaultMessage="Current Classes" />
              </h4>
              {settings.classes.length === 0 ? (
                <div className="bg-background border-2 border-dashed border-border rounded-3xl p-12 text-center text-neutral-400 font-bold italic">
                  <FormattedMessage id="config.classes.list.empty" defaultMessage="No classes added yet" />
                </div>
              ) : (
                <div className="space-y-4 overflow-y-auto max-h-[900px] pr-2 custom-scrollbar">
                  {settings.classes.map(cls => (
                    <div key={cls.id} className="bg-surface border border-border p-6 rounded-3xl flex gap-4   transition-all">
                      <div className="flex-1 space-y-3">
                        <div className="flex items-center justify-between">
                          <h5 className="text-md font-bold text-text">{cls.name}</h5>
                          <span className="bg-surface-muted text-slate-500 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter">
                            {cls.students.length} students
                          </span>
                        </div>
                        <textarea
                          defaultValue={cls.students.join('\n')}
                          onBlur={(e) => handleUpdateClass(cls.id, e.target.value)}
                          rows={4}
                          className="w-full p-4 text-sm bg-background border border-border rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all font-bold"
                        />
                      </div>
                      <button
                        onClick={() => deleteClass(cls.id)}
                        className="self-start p-3 text-neutral-400 hover:bg-slate-100 rounded-xl transition-all active:scale-90"
                        title={intl.formatMessage({ id: 'config.classes.list.delete', defaultMessage: 'Delete Class' })}
                      >
                        <span className="text-xl">🗑️</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    )}

    {activeTab === 'words' && (
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 flex-1 w-full md:h-[calc(100vh-280px)]">
        <WordManager preActions={configTabs} />
      </div>
    )}

    {activeTab === 'stats' && (
      <StatsDashboard preActions={configTabs} onOpenWordManager={() => navigateToTab('words')} />
    )}
    </div>
  );
};



import React, { createContext, useContext, useState, useEffect, ReactNode, Dispatch, SetStateAction } from 'react';
import { storage } from '@utils';
import { STORAGE_KEYS } from '@data/storageKeys';
import { isSupportedLocale } from '../i18n';

const getUrlLocale = (): string | null => {
  if (typeof window === 'undefined') return null;
  const firstSegment = window.location.pathname.split('/').filter(Boolean)[0];
  if (isSupportedLocale(firstSegment)) return firstSegment;
  const langParam = new URLSearchParams(window.location.search).get('lang');
  return isSupportedLocale(langParam) ? langParam : null;
};

const demoStudents = Array.from({ length: 28 }, (_, i) => `Student ${i + 1}`);

export interface Class {
  id: string;
  name: string;
  students: string[];
}

export interface Settings {
  theme: string; // 'primary', 'secondary', 'dark'
  soundTheme: string; // 'none', 'classic', 'digital', 'soft', 'bubbly'
  selectedYear: string;
  classes: Class[];
  language: string;
}

const defaultSettings: Settings = {
  theme: 'secondary',
  soundTheme: 'classic',
  selectedYear: 'All',
  classes: [{ id: 'class-demo', name: 'Demo', students: demoStudents }],
  language: 'en'
};

interface SettingsContextType {
  settings: Settings;
  updateTheme: (theme: string) => void;
  setSoundTheme: (soundTheme: string) => void;
  addClass: (newClass: Class) => void;
  updateClass: (updatedClass: Class) => void;
  deleteClass: (classId: string) => void;
  setSettings: Dispatch<SetStateAction<Settings>>;
  updateLanguage: (language: string) => void;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

// eslint-disable-next-line react-refresh/only-export-components
export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
};

export const SettingsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<Settings>(() => {
    const urlLocale = getUrlLocale();
    const savedSettings = storage.getItem(STORAGE_KEYS.SETTINGS);
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings);
        if (parsed && typeof parsed === 'object') {
          // Migrate removed early-years theme to primary
          if (parsed.theme === 'early-years') {
            parsed.theme = 'primary';
          }

          // Migrate old soundsEnabled to soundTheme
          if (parsed.soundsEnabled !== undefined && parsed.soundTheme === undefined) {
            parsed.soundTheme = parsed.soundsEnabled ? 'classic' : 'none';
            delete parsed.soundsEnabled;
          }

          // Ensure there's always at least one class
          if (!Array.isArray(parsed.classes) || parsed.classes.length === 0) {
            parsed.classes = [{ id: 'class-demo', name: 'Demo', students: demoStudents }];
          }

          return {
            ...defaultSettings,
            ...parsed,
            ...(urlLocale ? { language: urlLocale } : {}),
          };
        }
      } catch (err) {
        console.error('Failed to parse saved settings, falling back to defaults:', err);
      }
    }
    return urlLocale ? { ...defaultSettings, language: urlLocale } : defaultSettings;
  });

  useEffect(() => {
    storage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    document.documentElement.setAttribute('data-theme', settings.theme);
    document.documentElement.lang = settings.language || 'en';
  }, [settings]);

  useEffect(() => {
    const handlePopState = () => {
      const urlLocale = getUrlLocale();
      if (urlLocale) {
        setSettings((prev) => (prev.language === urlLocale ? prev : { ...prev, language: urlLocale }));
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const updateTheme = (theme: string) =>
    setSettings(prev => ({ ...prev, theme: theme === 'early-years' ? 'primary' : theme }));
  const setSoundTheme = (soundTheme: string) => setSettings(prev => ({ ...prev, soundTheme }));

  const addClass = (newClass: Class) => {
    setSettings(prev => ({
      ...prev,
      classes: [...prev.classes, newClass]
    }));
  };

  const updateClass = (updatedClass: Class) => {
    setSettings(prev => ({
      ...prev,
      classes: prev.classes.map(c => c.id === updatedClass.id ? updatedClass : c)
    }));
  };

  const deleteClass = (classId: string) => {
    setSettings(prev => {
      const newClasses = prev.classes.filter(c => c.id !== classId);
      if (newClasses.length === 0) {
        newClasses.push({ id: 'class-demo', name: 'Demo', students: demoStudents });
      }
      return {
        ...prev,
        classes: newClasses
      };
    });
  };

  return (
    <SettingsContext.Provider value={{
      settings,
      updateTheme,
      setSoundTheme,
      addClass,
      updateClass,
      deleteClass,
      setSettings,
      updateLanguage: (language: string) => setSettings(prev => ({ ...prev, language }))
    }}>
      {children}
    </SettingsContext.Provider>
  );
};

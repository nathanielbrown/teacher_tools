import { useState, useEffect, useCallback } from 'react';
import { tools } from '@data/tools';
import { STORAGE_KEYS } from '@data/storageKeys';
import { storage, initSpeech } from '@utils';
import { DEFAULT_LOCALE, isSupportedLocale, type Locale } from '../i18n';

export const VALID_TABS_MAP: Record<string, string> = {
  TeacherTools: 'Teacher Tools',
  StudentTools: 'Student Tools',
  ClassroomGames: 'Classroom Games',
};

export const VALID_TABS_REVERSE_MAP: Record<string, string> = {
  'Teacher Tools': 'TeacherTools',
  'Student Tools': 'StudentTools',
  'Classroom Games': 'ClassroomGames',
};

export const stripLocaleFromPath = (
  pathParts: string[]
): { locale: Locale | null; rest: string[] } => {
  if (pathParts.length > 0 && isSupportedLocale(pathParts[0])) {
    return { locale: pathParts[0], rest: pathParts.slice(1) };
  }
  return { locale: null, rest: pathParts };
};

export const parseLocaleFromPath = (
  pathname = window.location.pathname,
  search = window.location.search
): Locale | null => {
  const pathParts = pathname.split('/').filter(Boolean);
  const { locale } = stripLocaleFromPath(pathParts);
  if (locale) return locale;
  const langParam = new URLSearchParams(search).get('lang');
  if (isSupportedLocale(langParam)) return langParam;
  return null;
};

export const buildLocalizedPathname = (basePathname: string, locale: Locale): string => {
  const normalized = basePathname.startsWith('/') ? basePathname : `/${basePathname}`;
  if (locale === DEFAULT_LOCALE) return normalized;
  return normalized === '/' ? `/${locale}` : `/${locale}${normalized}`;
};

export const isEmbedQuery = (search = window.location.search): boolean =>
  new URLSearchParams(search).get('embed') === '1';

export const parseToolFromPath = (pathParts: string[]): string | null => {
  const { rest } = stripLocaleFromPath(pathParts);
  if (rest[0] === 'config') return 'config';
  if (rest.length > 1) return rest[1];
  if (rest.length === 1 && !VALID_TABS_MAP[rest[0]]) return rest[0];
  return null;
};

export const resolveRouteState = (
  useStorageFallback: boolean,
  pathname = window.location.pathname,
  search = window.location.search
): { tool: string; tab: string | null } => {
  const rawParts = pathname.split('/').filter(Boolean);
  const { rest: pathParts } = stripLocaleFromPath(rawParts);
  const params = new URLSearchParams(search);

  let tool = parseToolFromPath(rawParts) || params.get('tool');
  if (!tool) {
    tool = useStorageFallback ? storage.getItem(STORAGE_KEYS.CURRENT_TOOL) || 'home' : 'home';
  }
  if (tool === 'teachermath') {
    tool = 'graph';
  }

  let tab: string | null = null;
  if (pathParts.length > 0 && VALID_TABS_MAP[pathParts[0]]) {
    tab = VALID_TABS_MAP[pathParts[0]];
  } else if (params.get('tab')) {
    tab = params.get('tab');
  } else if (useStorageFallback) {
    tab = storage.getItem(STORAGE_KEYS.ACTIVE_TAB) || 'Teacher Tools';
  }

  if (tool !== 'home' && tool !== 'privacy' && tool !== 'privacy-policy' && tool !== 'about') {
    const matchingTools = tools.filter((t) => t.id === tool);
    if (matchingTools.length > 0 && !matchingTools.some((t) => t.mainSection === tab)) {
      tab = matchingTools[0].mainSection;
    }
  }

  return { tool, tab };
};

export const buildExpectedPathname = (
  currentTool: string,
  activeTab: string,
  currentPathname = window.location.pathname
): string => {
  const tabPath = VALID_TABS_REVERSE_MAP[activeTab] || 'TeacherTools';
  if (currentTool === 'about') {
    return '/about';
  }
  if (currentTool === 'privacy' || currentTool === 'privacy-policy') {
    return `/${currentTool}`;
  }
  if (currentTool === 'config') {
    const rawParts = currentPathname.split('/').filter(Boolean);
    const { rest } = stripLocaleFromPath(rawParts);
    const unlocalized = `/${rest.join('/')}`;
    return unlocalized.startsWith('/config/') ? unlocalized : '/config';
  }
  if (currentTool !== 'home') {
    return `/${tabPath}/${currentTool}`;
  }
  return `/${tabPath}`;
};

export const upsertHeadTag = (
  tag: 'meta' | 'link',
  selector: string,
  attrs: Record<string, string>
): void => {
  let element = document.querySelector(selector);
  if (!element) {
    element = document.createElement(tag);
    document.head.appendChild(element);
  }
  Object.entries(attrs).forEach(([key, value]) => element!.setAttribute(key, value));
};

export const usePwaAndSpeech = (): void => {
  useEffect(() => {
    const cleanup = initSpeech();

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      window.deferredPrompt = e as BeforeInstallPromptEvent;
      window.dispatchEvent(new CustomEvent('pwa-installable', { detail: e }));
    };

    const handleAppInstalled = () => {
      window.deferredPrompt = null;
      window.dispatchEvent(new CustomEvent('pwa-installed'));
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      cleanup?.();
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);
};

export const useAppRoute = (locale: Locale = DEFAULT_LOCALE) => {
  const [currentTool, setCurrentTool] = useState<string>(() => resolveRouteState(true).tool);
  const [activeTab, setActiveTab] = useState<string>(
    () => resolveRouteState(true).tab || 'Teacher Tools'
  );
  const [isEmbedMode, setIsEmbedMode] = useState<boolean>(() => isEmbedQuery());

  useEffect(() => {
    const handlePopState = () => {
      const { tool, tab } = resolveRouteState(false);
      setCurrentTool(tool);
      if (tab) setActiveTab(tab);
      setIsEmbedMode(isEmbedQuery());
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    const pathParts = url.pathname.split('/').filter(Boolean);
    const prevTool = parseToolFromPath(pathParts) || 'home';

    let hasChanged = false;
    const baseExpectedPathname = buildExpectedPathname(
      currentTool,
      activeTab,
      window.location.pathname
    );
    const expectedPathname = buildLocalizedPathname(baseExpectedPathname, locale);

    if (url.pathname !== expectedPathname) {
      url.pathname = expectedPathname;
      hasChanged = true;
    }

    ['tab', 'tool', 'lang'].forEach((param) => {
      if (url.searchParams.has(param)) {
        url.searchParams.delete(param);
        hasChanged = true;
      }
    });

    if (hasChanged) {
      if (currentTool !== prevTool) {
        window.history.pushState({}, '', url.toString());
      } else {
        window.history.replaceState({}, '', url.toString());
      }
    }

    storage.setItem(STORAGE_KEYS.CURRENT_TOOL, currentTool);
    storage.setItem(STORAGE_KEYS.ACTIVE_TAB, activeTab);
  }, [currentTool, activeTab, locale]);

  const handleTabChange = useCallback((tab: string) => {
    setActiveTab(tab);
    setCurrentTool('home');
  }, []);

  return {
    currentTool,
    setCurrentTool,
    activeTab,
    setActiveTab,
    handleTabChange,
    isEmbedMode,
  };
};

import enMessages from './en.json';

export const SUPPORTED_LOCALES = ['en', 'fr', 'ja', 'th', 'vi', 'zh'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

export const isSupportedLocale = (val: string | null | undefined): val is Locale =>
  Boolean(val) && (SUPPORTED_LOCALES as readonly string[]).includes(val as string);

export { enMessages };

// Keep English eagerly bundled for instant first paint; lazy-load all other locales
export const loadMessages = async (locale: Locale): Promise<Record<string, string>> => {
  switch (locale) {
    case 'zh':
      return (await import('./zh.json')).default;
    case 'fr':
      return (await import('./fr.json')).default;
    case 'th':
      return (await import('./th.json')).default;
    case 'vi':
      return (await import('./vi.json')).default;
    case 'ja':
      return (await import('./ja.json')).default;
    default:
      return enMessages;
  }
};

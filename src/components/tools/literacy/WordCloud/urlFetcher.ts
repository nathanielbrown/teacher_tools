export type UrlFetchErrorCode =
  | 'INVALID_URL'
  | 'CORS_OR_NETWORK'
  | 'HTTP_ERROR'
  | 'EMPTY_TEXT';

export interface UrlFetchError extends Error {
  code: UrlFetchErrorCode;
}

export interface UrlFetchResult {
  text: string;
  resolvedUrl: string;
  sourceType: 'wikipedia' | 'direct';
}

const SKIP_WIKI_PREFIXES = [
  'special:',
  'file:',
  'help:',
  'category:',
  'talk:',
  'portal:',
  'template:',
  'wikipedia:',
];

export const createUrlFetchError = (code: UrlFetchErrorCode, message: string): UrlFetchError => {
  const err = new Error(message) as UrlFetchError;
  err.name = 'UrlFetchError';
  err.code = code;
  return err;
};

export const isUrlFetchError = (err: unknown): err is UrlFetchError =>
  err instanceof Error && 'code' in err && typeof (err as { code?: unknown }).code === 'string';

/**
 * Validates and normalizes a user-supplied URL string, defaulting to https:// if no scheme is given.
 */
export const normalizeInputUrl = (raw: string): URL | null => {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    if (host !== 'localhost' && !host.includes('.')) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

/**
 * Converts a Wikipedia article URL to its CORS-enabled MediaWiki plain-text extract API URL.
 */
export const getWikipediaExtractUrl = (url: URL): string | null => {
  const host = url.hostname.toLowerCase();
  if (!/^[a-z-]+\.wikipedia\.org$/.test(host)) {
    return null;
  }

  const wikiPrefix = '/wiki/';
  if (!url.pathname.startsWith(wikiPrefix)) {
    return null;
  }

  const rawTitle = url.pathname.slice(wikiPrefix.length);
  if (!rawTitle) return null;

  let decodedTitle: string;
  try {
    decodedTitle = decodeURIComponent(rawTitle);
  } catch {
    decodedTitle = rawTitle;
  }

  const lowerTitle = decodedTitle.toLowerCase();
  if (SKIP_WIKI_PREFIXES.some((prefix) => lowerTitle.startsWith(prefix))) {
    return null;
  }

  return `https://${host}/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&titles=${encodeURIComponent(decodedTitle)}&format=json&origin=*`;
};

/**
 * Parses an HTML string and extracts readable body text while stripping boilerplate tags.
 */
export const extractReadableTextFromHtml = (html: string): string => {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  const removeSelectors = [
    'script',
    'style',
    'noscript',
    'svg',
    'nav',
    'footer',
    'header',
    'aside',
    'iframe',
    'form',
    'button',
    'select',
    'option',
  ];

  for (const selector of removeSelectors) {
    doc.querySelectorAll(selector).forEach((el) => el.remove());
  }

  const article = doc.querySelector('article');
  const main = doc.querySelector('main');
  const articleText = article?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const mainText = main?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

  if (articleText.length >= 180) return articleText;
  if (mainText.length >= 180) return mainText;

  return doc.body?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
};

interface WikipediaApiResponse {
  query?: {
    pages?: Record<string, { extract?: string }>;
  };
}

/**
 * Fetches readable text from a URL directly or via the Wikipedia API.
 */
export const fetchTextFromUrl = async (
  rawUrl: string,
  externalSignal?: AbortSignal
): Promise<UrlFetchResult> => {
  const url = normalizeInputUrl(rawUrl);
  if (!url) {
    throw createUrlFetchError('INVALID_URL', 'Please enter a valid http(s) URL.');
  }

  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => {
    controller.abort();
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timer = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 12000);

  try {
    const wikiUrl = getWikipediaExtractUrl(url);
    if (wikiUrl) {
      const response = await fetch(wikiUrl, { signal: controller.signal });
      if (!response.ok) {
        throw createUrlFetchError('HTTP_ERROR', `HTTP ${response.status}`);
      }
      const data = (await response.json()) as WikipediaApiResponse;
      const pages = data.query?.pages;
      const firstPage = pages ? Object.values(pages)[0] : undefined;
      const extract = firstPage?.extract?.replace(/\s+/g, ' ').trim() ?? '';
      if (extract.length >= 3) {
        return { text: extract, resolvedUrl: url.href, sourceType: 'wikipedia' };
      }
      throw createUrlFetchError('EMPTY_TEXT', 'No readable article text found.');
    }

    const response = await fetch(url.href, { signal: controller.signal });
    if (!response.ok) {
      throw createUrlFetchError('HTTP_ERROR', `HTTP ${response.status}`);
    }

    const contentType = response.headers?.get?.('content-type')?.toLowerCase() ?? '';
    const body = await response.text();
    const isHtml = contentType.includes('html') || /^\s*</.test(body);
    const text = isHtml ? extractReadableTextFromHtml(body) : body.replace(/\s+/g, ' ').trim();

    if (text.length < 3) {
      throw createUrlFetchError('EMPTY_TEXT', 'No readable text found on this page.');
    }

    return { text, resolvedUrl: url.href, sourceType: 'direct' };
  } catch (err) {
    if (isUrlFetchError(err)) {
      throw err;
    }
    if (err instanceof DOMException && err.name === 'AbortError' && !timedOut) {
      throw err;
    }
    throw createUrlFetchError(
      'CORS_OR_NETWORK',
      'This website blocked direct browser reading or could not be reached.'
    );
  } finally {
    globalThis.clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
};

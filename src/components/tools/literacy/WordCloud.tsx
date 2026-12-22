import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  Check,
  Circle,
  Cloud,
  Download,
  EyeOff,
  FileSpreadsheet,
  Globe,
  Heart,
  Loader2,
  Maximize2,
  Pencil,
  Shuffle,
  Star,
  Trash2,
  Undo2,
  Volume2,
  X,
} from 'lucide-react';
import { HelpSteps, RangeSlider, SettingsPanel, SettingsToggle, ToolPanel } from '@shared';
import { useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, downloadCSV, downloadDataUrl, speak } from '@utils';
import {
  DEFAULT_SAMPLE_TEXT,
  SAMPLE_PASSAGES,
  extractWordFrequencies,
} from './WordCloud/stopWords';
import {
  fetchTextFromUrl,
  isUrlFetchError,
  type UrlFetchErrorCode,
} from './WordCloud/urlFetcher';
import {
  buildShapeMask,
} from './WordCloud/shapeMask';
import {
  CLOUD_FONT_FAMILY,
  CLOUD_PALETTES,
  computeCloudViewBox,
  exportCloudToPng,
  generateWordCloudLayout,
} from './WordCloud/layout';
import { OutlinePad } from './WordCloud/OutlinePad';
import type {
  CloudOrientation,
  CloudPaletteId,
  CloudShapeId,
  InputSourceTab,
  OutlineStroke,
  PlacedWord,
  SamplePassageId,
  WordCloudPrefs,
} from './WordCloud/types';

const MAX_PERSISTED_TEXT = 25000;

const DEFAULT_PREFS: WordCloudPrefs = {
  text: DEFAULT_SAMPLE_TEXT,
  removeCommonWords: true,
  customStopWords: '',
  shape: 'cloud',
  customOutline: [],
  showOutline: true,
  maxWords: 90,
  orientation: 'mixed',
  palette: 'vibrant',
  seed: 1,
};

const HELP_CONTENT = (
  <HelpSteps
    titleId="wordcloud.help.title"
    titleDefault="How to Use Word Cloud"
    steps={[
      {
        id: 'wordcloud.help.step1',
        defaultMessage: 'Open <b>Settings</b> to paste text or load words from a web page URL.',
      },
      {
        id: 'wordcloud.help.step2',
        defaultMessage: 'Turn on <b>Remove common words</b> to hide words like a, an, I, and the.',
      },
      {
        id: 'wordcloud.help.step3',
        defaultMessage: 'Pick a shape or click <b>Draw Shape</b> to sketch your own outline.',
      },
      {
        id: 'wordcloud.help.step4',
        defaultMessage: 'Click any word to hear it or hide it, then <b>Save PNG</b> or export CSV.',
      },
    ]}
  />
);

const SHAPE_OPTIONS: Array<{
  id: CloudShapeId;
  labelId: string;
  defaultMessage: string;
  icon: React.FC<{ size?: number; className?: string }>;
}> = [
  { id: 'cloud', labelId: 'wordcloud.shape.cloud', defaultMessage: 'Cloud', icon: Cloud },
  { id: 'circle', labelId: 'wordcloud.shape.circle', defaultMessage: 'Circle', icon: Circle },
  { id: 'heart', labelId: 'wordcloud.shape.heart', defaultMessage: 'Heart', icon: Heart },
  { id: 'star', labelId: 'wordcloud.shape.star', defaultMessage: 'Star', icon: Star },
  { id: 'custom', labelId: 'wordcloud.shape.custom', defaultMessage: 'Draw', icon: Pencil },
];

const PALETTE_OPTIONS: Array<{
  id: CloudPaletteId;
  labelId: string;
  defaultMessage: string;
}> = [
  { id: 'vibrant', labelId: 'wordcloud.palette.vibrant', defaultMessage: 'Vibrant' },
  { id: 'playful', labelId: 'wordcloud.palette.playful', defaultMessage: 'Playful' },
  { id: 'ocean', labelId: 'wordcloud.palette.ocean', defaultMessage: 'Ocean' },
  { id: 'warm', labelId: 'wordcloud.palette.warm', defaultMessage: 'Warm' },
  { id: 'mono', labelId: 'wordcloud.palette.mono', defaultMessage: 'Mono' },
];

const SAMPLE_OPTIONS: Array<{
  id: SamplePassageId;
  labelId: string;
  defaultMessage: string;
}> = [
  { id: 'space', labelId: 'wordcloud.sample.space', defaultMessage: 'Space' },
  { id: 'rainforest', labelId: 'wordcloud.sample.rainforest', defaultMessage: 'Rainforest' },
  { id: 'kindness', labelId: 'wordcloud.sample.kindness', defaultMessage: 'Kindness' },
];

interface UrlStatus {
  type: 'success' | 'error';
  message: string;
  errorCode?: UrlFetchErrorCode;
}

const capText = (value: string): string =>
  value.length > MAX_PERSISTED_TEXT ? value.slice(0, MAX_PERSISTED_TEXT) : value;

export const WordCloud: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isDark = settings.theme === 'dark';

  const [prefs, setPrefs] = useLocalStorage<WordCloudPrefs>('wordcloud_prefs', DEFAULT_PREFS);
  const [sourceTab, setSourceTab] = useState<InputSourceTab>('paste');
  const [urlInput, setUrlInput] = useState('');
  const [isFetchingUrl, setIsFetchingUrl] = useState(false);
  const [urlStatus, setUrlStatus] = useState<UrlStatus | null>(null);
  const [isDrawingOnStage, setIsDrawingOnStage] = useState(false);
  const [selectedWord, setSelectedWord] = useState<PlacedWord | null>(null);

  const fetchAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      fetchAbortRef.current?.abort();
    };
  }, []);

  const freqResult = useMemo(
    () =>
      extractWordFrequencies(prefs.text, {
        removeCommonWords: prefs.removeCommonWords,
        customStopWords: prefs.customStopWords,
        maxWords: prefs.maxWords,
      }),
    [prefs.text, prefs.removeCommonWords, prefs.customStopWords, prefs.maxWords]
  );

  const shapeMask = useMemo(
    () => buildShapeMask(prefs.shape, prefs.customOutline),
    [prefs.shape, prefs.customOutline]
  );

  const placedWords = useMemo(
    () =>
      generateWordCloudLayout(freqResult.words, shapeMask, {
        orientation: prefs.orientation,
        palette: prefs.palette,
        isDark,
        seed: prefs.seed,
      }),
    [freqResult.words, shapeMask, prefs.orientation, prefs.palette, isDark, prefs.seed]
  );

  const cloudViewBox = useMemo(
    () => computeCloudViewBox(placedWords, shapeMask, prefs.showOutline),
    [placedWords, shapeMask, prefs.showOutline]
  );

  const updatePrefs = useCallback(
    (patch: Partial<WordCloudPrefs>) => {
      setPrefs((prev) => ({
        ...prev,
        ...patch,
        text: patch.text !== undefined ? capText(patch.text) : prev.text,
      }));
    },
    [setPrefs]
  );

  const handleShuffle = useCallback(() => {
    setPrefs((prev) => ({ ...prev, seed: prev.seed + 1 }));
    setSelectedWord(null);
    audioEngine.playTick(settings.soundTheme);
  }, [setPrefs, settings.soundTheme]);

  const handleOutlineChange = useCallback(
    (next: OutlineStroke[]) => {
      setPrefs((prev) => ({
        ...prev,
        shape: 'custom',
        customOutline: next,
      }));
    },
    [setPrefs]
  );

  const handleUndoOutline = useCallback(() => {
    setPrefs((prev) => ({
      ...prev,
      customOutline: prev.customOutline.slice(0, -1),
    }));
    audioEngine.playTick(settings.soundTheme);
  }, [setPrefs, settings.soundTheme]);

  const handleClearOutline = useCallback(() => {
    setPrefs((prev) => ({
      ...prev,
      customOutline: [],
    }));
    audioEngine.playTick(settings.soundTheme);
  }, [setPrefs, settings.soundTheme]);

  const handleToggleStageDraw = useCallback(() => {
    setSelectedWord(null);
    setPrefs((prev) => ({ ...prev, shape: 'custom' }));
    setIsDrawingOnStage((prev) => !prev);
    audioEngine.playTick(settings.soundTheme);
  }, [setPrefs, settings.soundTheme]);

  const handleSavePng = useCallback(() => {
    const dataUrl = exportCloudToPng(
      placedWords,
      shapeMask,
      prefs.showOutline,
      isDark
    );
    if (dataUrl) {
      downloadDataUrl(dataUrl, 'word-cloud.png');
      audioEngine.playTick(settings.soundTheme);
    }
  }, [placedWords, shapeMask, prefs.showOutline, isDark, settings.soundTheme]);

  const handleExportCsv = useCallback(() => {
    if (freqResult.words.length === 0) return;
    downloadCSV(
      freqResult.words.map((w) => ({ word: w.word, count: w.count })),
      'word-cloud-counts.csv'
    );
    audioEngine.playTick(settings.soundTheme);
  }, [freqResult.words, settings.soundTheme]);

  const handleHideSelectedWord = useCallback(() => {
    if (!selectedWord) return;
    setPrefs((prev) => {
      const existing = prev.customStopWords.trim();
      const nextStop = existing
        ? `${existing}, ${selectedWord.normalized}`
        : selectedWord.normalized;
      return { ...prev, customStopWords: nextStop };
    });
    setSelectedWord(null);
    audioEngine.playTick(settings.soundTheme);
  }, [selectedWord, setPrefs, settings.soundTheme]);

  const handleSpeakWord = useCallback((word: string) => {
    speak(word, 0.9, undefined, settings.language);
  }, [settings.language]);

  const handleFetchUrl = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!urlInput.trim() || isFetchingUrl) return;

      fetchAbortRef.current?.abort();
      const controller = new AbortController();
      fetchAbortRef.current = controller;

      setIsFetchingUrl(true);
      setUrlStatus(null);
      setSelectedWord(null);

      try {
        const result = await fetchTextFromUrl(urlInput, controller.signal);
        const capped = capText(result.text);
        setPrefs((prev) => ({ ...prev, text: capped }));
        const count = extractWordFrequencies(capped, {
          removeCommonWords: prefs.removeCommonWords,
          customStopWords: prefs.customStopWords,
          maxWords: 5000,
        }).totalTokens;

        setUrlStatus({
          type: 'success',
          message: intl.formatMessage(
            {
              id: 'wordcloud.url.success',
              defaultMessage: 'Loaded {count} words from page.',
            },
            { count }
          ),
        });
        audioEngine.playTick(settings.soundTheme);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        const code: UrlFetchErrorCode = isUrlFetchError(err) ? err.code : 'CORS_OR_NETWORK';
        let message = '';
        if (code === 'INVALID_URL') {
          message = intl.formatMessage({
            id: 'wordcloud.url.error_invalid',
            defaultMessage: 'Please enter a valid web address (e.g. https://en.wikipedia.org/wiki/Solar_System).',
          });
        } else if (code === 'EMPTY_TEXT') {
          message = intl.formatMessage({
            id: 'wordcloud.url.error_empty',
            defaultMessage: 'No readable words were found on that page.',
          });
        } else if (code === 'HTTP_ERROR') {
          message = intl.formatMessage({
            id: 'wordcloud.url.error_http',
            defaultMessage: 'That page could not be loaded. Try another link or paste the text.',
          });
        } else {
          message = intl.formatMessage({
            id: 'wordcloud.url.error_cors',
            defaultMessage:
              'This site blocks direct reading in the browser. Wikipedia links work, or copy and paste the text.',
          });
        }
        setUrlStatus({ type: 'error', message, errorCode: code });
      } finally {
        if (fetchAbortRef.current === controller) {
          fetchAbortRef.current = null;
        }
        setIsFetchingUrl(false);
      }
    },
    [
      urlInput,
      isFetchingUrl,
      setPrefs,
      prefs.removeCommonWords,
      prefs.customStopWords,
      intl,
      settings.soundTheme,
    ]
  );

  const handleReset = useCallback(() => {
    fetchAbortRef.current?.abort();
    fetchAbortRef.current = null;
    setPrefs(DEFAULT_PREFS);
    setUrlInput('');
    setUrlStatus(null);
    setIsFetchingUrl(false);
    setIsDrawingOnStage(false);
    setSelectedWord(null);
    audioEngine.playTick(settings.soundTheme);
  }, [setPrefs, settings.soundTheme]);

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-1.5 sm:gap-2">
        <button
          onClick={handleShuffle}
          disabled={placedWords.length === 0}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface border-2 border-border text-text hover:border-primary/40 disabled:opacity-40 text-[10px] font-black uppercase tracking-wider transition-all active:scale-95"
          aria-label={intl.formatMessage({ id: 'wordcloud.action.shuffle', defaultMessage: 'Shuffle' })}
        >
          <Shuffle size={14} aria-hidden="true" />
          <span className="hidden sm:inline">
            <FormattedMessage id="wordcloud.action.shuffle" defaultMessage="Shuffle" />
          </span>
        </button>

        <button
          onClick={handleToggleStageDraw}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border-2 text-[10px] font-black uppercase tracking-wider transition-all active:scale-95 ${
            isDrawingOnStage
              ? 'bg-primary text-white border-primary'
              : 'bg-surface border-border text-text hover:border-primary/40'
          }`}
        >
          <Pencil size={14} aria-hidden="true" />
          <span className="hidden sm:inline">
            <FormattedMessage id="wordcloud.action.draw_shape" defaultMessage="Draw Shape" />
          </span>
        </button>

        <button
          onClick={handleSavePng}
          disabled={placedWords.length === 0}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface border-2 border-border text-text hover:border-primary/40 disabled:opacity-40 text-[10px] font-black uppercase tracking-wider transition-all active:scale-95"
          aria-label={intl.formatMessage({ id: 'wordcloud.action.save_png', defaultMessage: 'Save PNG' })}
        >
          <Download size={14} aria-hidden="true" />
          <span className="hidden md:inline">
            <FormattedMessage id="wordcloud.action.save_png" defaultMessage="Save PNG" />
          </span>
        </button>
      </div>
    ),
    [handleShuffle, handleToggleStageDraw, handleSavePng, isDrawingOnStage, placedWords.length, intl]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  const handleOpenDrawBigger = useCallback(() => {
    updatePrefs({ shape: 'custom' });
    setIsDrawingOnStage(true);
    setIsConfigOpen(false);
  }, [updatePrefs, setIsConfigOpen]);

  const outlineNeedsDrawing = prefs.shape === 'custom' && prefs.customOutline.length === 0;

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel
        compact
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({ id: 'wordcloud.settings.title', defaultMessage: 'Word Cloud' })}
      >
        {/* 1. Text Source */}
        <div className="space-y-3">
          <label className="text-[10px] font-black text-text/50 uppercase tracking-widest block">
            <FormattedMessage id="wordcloud.source.label" defaultMessage="Text Source" />
          </label>
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-surface-muted border border-border">
            <button
              type="button"
              onClick={() => setSourceTab('paste')}
              className={`py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                sourceTab === 'paste' ? 'bg-primary text-white' : 'text-text/60 hover:text-text'
              }`}
            >
              <FormattedMessage id="wordcloud.source.paste" defaultMessage="Paste Text" />
            </button>
            <button
              type="button"
              onClick={() => setSourceTab('url')}
              className={`py-2 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1 transition-all ${
                sourceTab === 'url' ? 'bg-primary text-white' : 'text-text/60 hover:text-text'
              }`}
            >
              <Globe size={12} aria-hidden="true" />
              <FormattedMessage id="wordcloud.source.url" defaultMessage="From URL" />
            </button>
          </div>

          {sourceTab === 'paste' ? (
            <div className="space-y-2">
              <textarea
                value={prefs.text}
                onChange={(e) => {
                  updatePrefs({ text: e.target.value });
                  setSelectedWord(null);
                }}
                rows={4}
                placeholder={intl.formatMessage({
                  id: 'wordcloud.source.paste_placeholder',
                  defaultMessage: 'Paste a story, article, or word list here...',
                })}
                className="w-full rounded-xl bg-surface border-2 border-border focus:border-primary px-3 py-2 text-xs font-medium text-text placeholder:text-text/40 outline-none resize-y custom-scrollbar"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                {SAMPLE_OPTIONS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => {
                      updatePrefs({ text: SAMPLE_PASSAGES[sample.id] });
                      setSelectedWord(null);
                      audioEngine.playTick(settings.soundTheme);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-surface-muted border border-border hover:border-primary/40 text-[10px] font-bold text-text/70 hover:text-primary transition-all"
                  >
                    <FormattedMessage id={sample.labelId} defaultMessage={sample.defaultMessage} />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    updatePrefs({ text: '' });
                    setSelectedWord(null);
                  }}
                  className="ml-auto px-2.5 py-1 rounded-lg bg-surface border border-border hover:border-rose-300 text-[10px] font-bold text-text/60 hover:text-rose-600 transition-all"
                >
                  <FormattedMessage id="wordcloud.action.clear" defaultMessage="Clear" />
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleFetchUrl} className="space-y-2">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  inputMode="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder={intl.formatMessage({
                    id: 'wordcloud.url.placeholder',
                    defaultMessage: 'https://en.wikipedia.org/wiki/Solar_System',
                  })}
                  className="flex-1 min-w-0 rounded-xl bg-surface border-2 border-border focus:border-primary px-3 py-2 text-xs font-medium text-text placeholder:text-text/40 outline-none"
                />
                <button
                  type="submit"
                  disabled={isFetchingUrl || !urlInput.trim()}
                  className="px-3 py-2 rounded-xl bg-primary text-white disabled:opacity-40 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shrink-0 transition-all active:scale-95"
                >
                  {isFetchingUrl ? (
                    <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                  ) : null}
                  <FormattedMessage id="wordcloud.url.load" defaultMessage="Load" />
                </button>
              </div>

              <p className="text-[10px] text-text/50 leading-snug">
                <FormattedMessage
                  id="wordcloud.url.hint"
                  defaultMessage="Tip: Wikipedia pages work reliably. Some websites block direct browser access."
                />
              </p>

              {urlStatus && (
                <div
                  role="status"
                  className={`rounded-xl border px-3 py-2 text-[11px] font-semibold space-y-1.5 ${
                    urlStatus.type === 'success'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  <p>{urlStatus.message}</p>
                  {urlStatus.type === 'error' && urlStatus.errorCode === 'CORS_OR_NETWORK' && (
                    <button
                      type="button"
                      onClick={() => setSourceTab('paste')}
                      className="underline font-black text-[10px] uppercase tracking-wider"
                    >
                      <FormattedMessage
                        id="wordcloud.url.switch_paste"
                        defaultMessage="Switch to Paste Text"
                      />
                    </button>
                  )}
                </div>
              )}
            </form>
          )}
        </div>

        {/* 2. Common Words Filter */}
        <div className="space-y-2.5 pt-2 border-t border-border">
          <SettingsToggle
            label={
              <FormattedMessage
                id="wordcloud.filter.common_words"
                defaultMessage="Remove common words"
              />
            }
            isOn={prefs.removeCommonWords}
            onToggle={() => {
              updatePrefs({ removeCommonWords: !prefs.removeCommonWords });
              setSelectedWord(null);
              audioEngine.playTick(settings.soundTheme);
            }}
          />
          <p className="text-[10px] text-text/50 px-1">
            <FormattedMessage
              id="wordcloud.filter.common_hint"
              defaultMessage="Skips a, an, I, the, and, is, and other everyday words."
            />
          </p>

          <div className="space-y-1">
            <label className="text-[10px] font-black text-text/50 uppercase tracking-widest block">
              <FormattedMessage
                id="wordcloud.filter.custom_label"
                defaultMessage="Extra words to hide"
              />
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={prefs.customStopWords}
                onChange={(e) => updatePrefs({ customStopWords: e.target.value })}
                placeholder={intl.formatMessage({
                  id: 'wordcloud.filter.custom_placeholder',
                  defaultMessage: 'e.g. said, went, chapter',
                })}
                className="flex-1 min-w-0 rounded-xl bg-surface border-2 border-border focus:border-primary px-3 py-1.5 text-xs font-medium text-text placeholder:text-text/40 outline-none"
              />
              {prefs.customStopWords.trim() && (
                <button
                  type="button"
                  onClick={() => updatePrefs({ customStopWords: '' })}
                  className="p-2 rounded-xl bg-surface border-2 border-border text-text/50 hover:text-rose-600 transition-all"
                  aria-label={intl.formatMessage({
                    id: 'wordcloud.action.clear',
                    defaultMessage: 'Clear',
                  })}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 3. Cloud Shape */}
        <div className="space-y-2.5 pt-2 border-t border-border">
          <label className="text-[10px] font-black text-text/50 uppercase tracking-widest block">
            <FormattedMessage id="wordcloud.shape.label" defaultMessage="Cloud Shape" />
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {SHAPE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const isActive = prefs.shape === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    updatePrefs({ shape: opt.id });
                    if (opt.id !== 'custom') setIsDrawingOnStage(false);
                    audioEngine.playTick(settings.soundTheme);
                  }}
                  className={`flex flex-col items-center justify-center gap-1 py-2 px-1.5 rounded-xl border-2 text-[10px] font-black uppercase tracking-wider transition-all active:scale-95 ${
                    isActive
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text/70 border-border hover:border-primary/30'
                  }`}
                >
                  <Icon size={15} aria-hidden="true" />
                  <span>
                    <FormattedMessage id={opt.labelId} defaultMessage={opt.defaultMessage} />
                  </span>
                </button>
              );
            })}
          </div>

          {prefs.shape === 'custom' && (
            <div className="space-y-2">
              <OutlinePad
                strokes={prefs.customOutline}
                onChange={handleOutlineChange}
                compact
                className="w-full aspect-[4/3]"
                hintText={intl.formatMessage({
                  id: 'wordcloud.draw.hint_compact',
                  defaultMessage: 'Draw a closed loop here',
                })}
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleUndoOutline}
                  disabled={prefs.customOutline.length === 0}
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-surface border border-border disabled:opacity-40 text-[10px] font-bold text-text"
                >
                  <Undo2 size={12} aria-hidden="true" />
                  <FormattedMessage id="wordcloud.action.undo" defaultMessage="Undo" />
                </button>
                <button
                  type="button"
                  onClick={handleClearOutline}
                  disabled={prefs.customOutline.length === 0}
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-surface border border-border disabled:opacity-40 text-[10px] font-bold text-text"
                >
                  <Trash2 size={12} aria-hidden="true" />
                  <FormattedMessage id="wordcloud.action.clear" defaultMessage="Clear" />
                </button>
                <button
                  type="button"
                  onClick={handleOpenDrawBigger}
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-primary text-white text-[10px] font-bold"
                >
                  <Maximize2 size={12} aria-hidden="true" />
                  <FormattedMessage id="wordcloud.draw.bigger" defaultMessage="Bigger" />
                </button>
              </div>
            </div>
          )}

          <SettingsToggle
            label={
              <FormattedMessage id="wordcloud.shape.show_outline" defaultMessage="Show outline" />
            }
            isOn={prefs.showOutline}
            onToggle={() => {
              updatePrefs({ showOutline: !prefs.showOutline });
              audioEngine.playTick(settings.soundTheme);
            }}
          />
        </div>

        {/* 4. Appearance */}
        <div className="space-y-3 pt-2 border-t border-border">
          <RangeSlider
            label={<FormattedMessage id="wordcloud.max_words" defaultMessage="Max Words" />}
            value={prefs.maxWords}
            min={15}
            max={150}
            step={5}
            displayValue={prefs.maxWords}
            onChange={(val) => updatePrefs({ maxWords: val })}
          />

          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-text/50 uppercase tracking-widest block">
              <FormattedMessage id="wordcloud.orientation.label" defaultMessage="Direction" />
            </label>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-surface-muted border border-border">
              {(['horizontal', 'mixed'] as CloudOrientation[]).map((ori) => (
                <button
                  key={ori}
                  type="button"
                  onClick={() => {
                    updatePrefs({ orientation: ori });
                    audioEngine.playTick(settings.soundTheme);
                  }}
                  className={`py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                    prefs.orientation === ori
                      ? 'bg-primary text-white'
                      : 'text-text/60 hover:text-text'
                  }`}
                >
                  {ori === 'horizontal' ? (
                    <FormattedMessage
                      id="wordcloud.orientation.horizontal"
                      defaultMessage="Horizontal"
                    />
                  ) : (
                    <FormattedMessage id="wordcloud.orientation.mixed" defaultMessage="Mixed" />
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-text/50 uppercase tracking-widest block">
              <FormattedMessage id="wordcloud.palette.label" defaultMessage="Colours" />
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {PALETTE_OPTIONS.map((pal) => {
                const swatches = (isDark ? CLOUD_PALETTES[pal.id].dark : CLOUD_PALETTES[pal.id].light).slice(0, 4);
                const isActive = prefs.palette === pal.id;
                return (
                  <button
                    key={pal.id}
                    type="button"
                    onClick={() => {
                      updatePrefs({ palette: pal.id });
                      audioEngine.playTick(settings.soundTheme);
                    }}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border-2 text-[10px] font-black uppercase tracking-wider transition-all ${
                      isActive
                        ? 'bg-primary/10 border-primary text-primary'
                        : 'bg-surface border-border text-text/70 hover:border-primary/30'
                    }`}
                  >
                    <span className="flex items-center gap-0.5 shrink-0">
                      {swatches.map((hex, i) => (
                        <span
                          key={i}
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </span>
                    <span className="truncate">
                      <FormattedMessage id={pal.labelId} defaultMessage={pal.defaultMessage} />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={handleSavePng}
              disabled={placedWords.length === 0}
              className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-surface border-2 border-border hover:border-primary/40 disabled:opacity-40 text-[10px] font-black uppercase tracking-wider text-text transition-all"
            >
              <Download size={13} aria-hidden="true" />
              <FormattedMessage id="wordcloud.action.save_png" defaultMessage="Save PNG" />
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={freqResult.words.length === 0}
              className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-surface border-2 border-border hover:border-primary/40 disabled:opacity-40 text-[10px] font-black uppercase tracking-wider text-text transition-all"
            >
              <FileSpreadsheet size={13} aria-hidden="true" />
              <FormattedMessage id="wordcloud.action.export_csv" defaultMessage="CSV" />
            </button>
          </div>
        </div>
      </SettingsPanel>

      <ToolPanel className="p-2 lg:p-3 bg-surface text-text border-border relative overflow-hidden">
        {isDrawingOnStage ? (
          <div className="flex-1 flex flex-col gap-3 min-h-0">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-surface-muted border border-border">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-text">
                <Pencil size={16} className="text-primary shrink-0" aria-hidden="true" />
                <FormattedMessage
                  id="wordcloud.draw.banner"
                  defaultMessage="Draw your shape outline on the canvas"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleUndoOutline}
                  disabled={prefs.customOutline.length === 0}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-surface border border-border disabled:opacity-40 text-xs font-bold text-text transition-all"
                >
                  <Undo2 size={14} aria-hidden="true" />
                  <FormattedMessage id="wordcloud.action.undo" defaultMessage="Undo" />
                </button>
                <button
                  type="button"
                  onClick={handleClearOutline}
                  disabled={prefs.customOutline.length === 0}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-surface border border-border disabled:opacity-40 text-xs font-bold text-text transition-all"
                >
                  <Trash2 size={14} aria-hidden="true" />
                  <FormattedMessage id="wordcloud.action.clear" defaultMessage="Clear" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsDrawingOnStage(false);
                    audioEngine.playTick(settings.soundTheme);
                  }}
                  className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-primary text-white text-xs font-black uppercase tracking-wider transition-all active:scale-95"
                >
                  <Check size={14} strokeWidth={3} aria-hidden="true" />
                  <FormattedMessage id="wordcloud.draw.done" defaultMessage="Done" />
                </button>
              </div>
            </div>

            <OutlinePad
              strokes={prefs.customOutline}
              onChange={handleOutlineChange}
              className="flex-1 min-h-[260px]"
              hintText={intl.formatMessage({
                id: 'wordcloud.draw.hint',
                defaultMessage: 'Draw a big closed shape like a star, animal, or letter',
              })}
            />
          </div>
        ) : (
          <div className="flex-1 flex flex-col min-h-0 relative">
            {/* Subtle stats pill */}
            <div className="absolute top-1 right-1 z-10 flex items-center gap-2">
              {outlineNeedsDrawing && (
                <button
                  type="button"
                  onClick={() => setIsDrawingOnStage(true)}
                  className="flex items-center gap-1 px-3 py-1 rounded-full bg-primary text-white text-[10px] font-black uppercase tracking-wider transition-all active:scale-95"
                >
                  <Pencil size={12} aria-hidden="true" />
                  <FormattedMessage id="wordcloud.draw.prompt" defaultMessage="Draw outline" />
                </button>
              )}
              <span className="px-3 py-1 rounded-full bg-surface-muted border border-border text-[10px] font-black uppercase tracking-wider text-text/60 tabular-nums">
                <FormattedMessage
                  id="wordcloud.stats.words"
                  defaultMessage="{count} words"
                  values={{ count: placedWords.length }}
                />
              </span>
            </div>

            {placedWords.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 p-6">
                <Cloud size={56} className="text-text/20" aria-hidden="true" />
                <div className="space-y-1 max-w-sm">
                  <p className="text-lg font-black text-text">
                    <FormattedMessage id="wordcloud.empty.title" defaultMessage="No words yet" />
                  </p>
                  <p className="text-sm text-text/60">
                    <FormattedMessage
                      id="wordcloud.empty.desc"
                      defaultMessage="Paste text or load a URL in Settings to build your word cloud."
                    />
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsConfigOpen(true)}
                    className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-black uppercase tracking-wider transition-all active:scale-95"
                  >
                    <FormattedMessage
                      id="wordcloud.empty.open_settings"
                      defaultMessage="Open Settings"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => updatePrefs({ text: DEFAULT_SAMPLE_TEXT })}
                    className="px-4 py-2 rounded-xl bg-surface-muted border-2 border-border text-text text-xs font-black uppercase tracking-wider transition-all active:scale-95"
                  >
                    <FormattedMessage
                      id="wordcloud.empty.load_sample"
                      defaultMessage="Load Sample"
                    />
                  </button>
                </div>
              </div>
            ) : (
              <div
                className="flex-1 min-h-0 flex items-center justify-center"
                onClick={() => setSelectedWord(null)}
              >
                <svg
                  viewBox={`${cloudViewBox.x} ${cloudViewBox.y} ${cloudViewBox.width} ${cloudViewBox.height}`}
                  preserveAspectRatio="xMidYMid meet"
                  className="w-full h-full max-h-full select-none"
                  role="img"
                  aria-label={intl.formatMessage({
                    id: 'tool.wordcloud.name',
                    defaultMessage: 'Word Cloud',
                  })}
                >
                  {prefs.showOutline &&
                    shapeMask.outlinePaths.map((d, idx) => (
                      <path
                        key={idx}
                        d={d}
                        fill="none"
                        className="stroke-border"
                        strokeWidth={4}
                        strokeDasharray="12 10"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                    ))}

                  {placedWords.map((word) => {
                    const isSelected = selectedWord?.normalized === word.normalized;
                    return (
                      <text
                        key={word.normalized}
                        x={word.x}
                        y={word.y}
                        transform={
                          word.angle !== 0
                            ? `rotate(${word.angle} ${word.x} ${word.y})`
                            : undefined
                        }
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill={word.color}
                        opacity={selectedWord && !isSelected ? 0.35 : 1}
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedWord(isSelected ? null : word);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedWord(isSelected ? null : word);
                          }
                        }}
                        className="cursor-pointer transition-opacity duration-150 focus:outline-none"
                        style={{
                          fontFamily: CLOUD_FONT_FAMILY,
                          fontSize: `${word.fontSize}px`,
                          fontWeight: 900,
                        }}
                      >
                        {word.word}
                      </text>
                    );
                  })}
                </svg>
              </div>
            )}

            {/* Selected word action pill */}
            {selectedWord && (
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 px-3 py-2 rounded-2xl bg-surface border-2 border-primary max-w-[95%]">
                <span className="font-black text-sm text-text truncate">{selectedWord.word}</span>
                <span className="px-2 py-0.5 rounded-full bg-surface-muted text-[10px] font-black text-text/70 tabular-nums">
                  {selectedWord.count}x
                </span>
                <button
                  type="button"
                  onClick={() => handleSpeakWord(selectedWord.word)}
                  className="p-1.5 rounded-lg bg-surface-muted hover:bg-primary/10 text-text hover:text-primary transition-all"
                  aria-label={intl.formatMessage({
                    id: 'wordcloud.action.speak',
                    defaultMessage: 'Speak word',
                  })}
                >
                  <Volume2 size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleHideSelectedWord}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-300 text-[10px] font-black uppercase tracking-wider transition-all"
                >
                  <EyeOff size={12} aria-hidden="true" />
                  <FormattedMessage id="wordcloud.action.hide_word" defaultMessage="Hide" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedWord(null)}
                  className="p-1 rounded-lg text-text/50 hover:text-text"
                  aria-label={intl.formatMessage({
                    id: 'wordcloud.action.close',
                    defaultMessage: 'Close',
                  })}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        )}
      </ToolPanel>
    </div>
  );
};

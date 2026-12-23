import React, { useEffect, useMemo, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  BookOpen,
  Check,
  ClipboardPaste,
  Download,
  Library,
  Search,
  Sparkles,
  Theater,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { SHAKESPEARE_CATALOG } from './shakespeareCatalog';
import { getPlayBestScore } from './progress';
import {
  downloadAllShakespearePlays,
  getCachedShakespeareCount,
} from './shakespeareLoader';
import type {
  ProgressMap,
  SavedPlay,
  ShakespeareCatalogEntry,
  ShakespeareCategory,
} from './types';

interface PlaySelectorProps {
  savedPlays: SavedPlay[];
  progressMap: ProgressMap;
  loadingSlug: string | null;
  errorMessage: string | null;
  onOpenSavedPlay: (play: SavedPlay) => void;
  onDeleteSavedPlay: (playId: string) => void;
  onOpenShakespeare: (entry: ShakespeareCatalogEntry) => void;
  onOpenImport: () => void;
}

type LibraryTab = 'my' | 'shakespeare';
type CategoryFilter = 'all' | ShakespeareCategory;

export const PlaySelector: React.FC<PlaySelectorProps> = ({
  savedPlays,
  progressMap,
  loadingSlug,
  errorMessage,
  onOpenSavedPlay,
  onDeleteSavedPlay,
  onOpenShakespeare,
  onOpenImport,
}) => {
  const intl = useIntl();
  const [activeTab, setActiveTab] = useState<LibraryTab>(
    savedPlays.length > 0 ? 'my' : 'shakespeare'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [cachedCount, setCachedCount] = useState<number>(0);
  const [downloadProgress, setDownloadProgress] = useState<{ done: number; total: number } | null>(
    null
  );
  const [offlineError, setOfflineError] = useState<string | null>(null);
  const supportsCaches = typeof window !== 'undefined' && 'caches' in window;
  const allSlugs = useMemo(() => SHAKESPEARE_CATALOG.map((e) => e.slug), []);

  useEffect(() => {
    if (!supportsCaches || activeTab !== 'shakespeare') return;
    let isCancelled = false;
    void getCachedShakespeareCount(allSlugs).then((count) => {
      if (!isCancelled) setCachedCount(count);
    });
    return () => {
      isCancelled = true;
    };
  }, [supportsCaches, activeTab, allSlugs]);

  const handleDownloadAllOffline = async () => {
    if (downloadProgress) return;
    setOfflineError(null);
    setDownloadProgress({ done: 0, total: allSlugs.length });
    try {
      const saved = await downloadAllShakespearePlays(allSlugs, (done, total) => {
        setDownloadProgress({ done, total });
      });
      setCachedCount(saved);
    } catch {
      setOfflineError(
        intl.formatMessage({
          id: 'learnlines.offline.error',
          defaultMessage: 'Could not save all plays offline. Check your connection and try again.',
        })
      );
    } finally {
      setDownloadProgress(null);
    }
  };

  const filteredShakespeare = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return SHAKESPEARE_CATALOG.filter((entry) => {
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) {
        return false;
      }
      if (!query) return true;
      return entry.title.toLowerCase().includes(query);
    });
  }, [categoryFilter, searchQuery]);

  const savedBySlug = useMemo(() => {
    const map = new Map<string, SavedPlay>();
    for (const play of savedPlays) {
      if (play.slug) map.set(play.slug, play);
    }
    return map;
  }, [savedPlays]);

  const renderCategoryLabel = (category: ShakespeareCategory) => {
    if (category === 'comedy') {
      return <FormattedMessage id="learnlines.category.comedy" defaultMessage="Comedy" />;
    }
    if (category === 'history') {
      return <FormattedMessage id="learnlines.category.history" defaultMessage="History" />;
    }
    return <FormattedMessage id="learnlines.category.tragedy" defaultMessage="Tragedy" />;
  };

  return (
    <section className="w-full h-full flex flex-col gap-4 min-h-0" aria-label="Play Library">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Theater size={22} />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-text tracking-tight leading-tight">
              <FormattedMessage id="learnlines.plays.title" defaultMessage="Pick a Play" />
            </h1>
            <p className="text-xs font-bold text-slate-400">
              <FormattedMessage
                id="learnlines.plays.subtitle"
                defaultMessage="Import your script or choose a Shakespeare play"
              />
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenImport}
          className="px-4 py-2.5 rounded-2xl bg-primary text-white font-black text-xs uppercase tracking-wider flex items-center gap-2 hover:bg-primary/90 active:scale-95 transition-all"
        >
          <ClipboardPaste size={16} />
          <FormattedMessage id="learnlines.import.button" defaultMessage="Import Play" />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('my')}
          className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider border-2 flex items-center gap-2 transition-all ${
            activeTab === 'my'
              ? 'bg-primary text-white border-primary'
              : 'bg-surface-muted text-slate-500 border-border hover:border-primary/30'
          }`}
        >
          <BookOpen size={14} />
          <FormattedMessage id="learnlines.tab.myplays" defaultMessage="My Plays" />
          <span className="px-1.5 py-0.5 rounded-md bg-white/20 text-[10px]">
            {savedPlays.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('shakespeare')}
          className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider border-2 flex items-center gap-2 transition-all ${
            activeTab === 'shakespeare'
              ? 'bg-primary text-white border-primary'
              : 'bg-surface-muted text-slate-500 border-border hover:border-primary/30'
          }`}
        >
          <Library size={14} />
          <FormattedMessage
            id="learnlines.tab.shakespeare"
            defaultMessage="Shakespeare Library"
          />
          <span className="px-1.5 py-0.5 rounded-md bg-white/20 text-[10px]">
            {SHAKESPEARE_CATALOG.length}
          </span>
        </button>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="px-4 py-3 rounded-2xl bg-caution-bg border-2 border-caution-border text-caution text-xs font-bold shrink-0"
        >
          {errorMessage}
        </div>
      )}

      {/* Content */}
      {activeTab === 'my' ? (
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1">
          {savedPlays.length === 0 ? (
            <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center gap-4 p-6 rounded-3xl bg-surface-muted border-2 border-dashed border-border">
              <Sparkles size={36} className="text-primary/60" />
              <div className="space-y-1 max-w-sm">
                <h2 className="text-base font-black text-text">
                  <FormattedMessage
                    id="learnlines.empty.title"
                    defaultMessage="No plays saved yet"
                  />
                </h2>
                <p className="text-xs font-bold text-slate-400">
                  <FormattedMessage
                    id="learnlines.empty.body"
                    defaultMessage="Paste or upload a script, or open a play from the Shakespeare Library."
                  />
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onOpenImport}
                  className="px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-black uppercase tracking-wider flex items-center gap-2 active:scale-95 transition-all"
                >
                  <ClipboardPaste size={15} />
                  <FormattedMessage id="learnlines.import.button" defaultMessage="Import Play" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('shakespeare')}
                  className="px-4 py-2.5 rounded-xl bg-surface text-text border-2 border-border text-xs font-black uppercase tracking-wider flex items-center gap-2 hover:border-primary/30 active:scale-95 transition-all"
                >
                  <Library size={15} />
                  <FormattedMessage
                    id="learnlines.tab.shakespeare"
                    defaultMessage="Shakespeare Library"
                  />
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pb-2">
              {savedPlays.map((play) => {
                const { bestScore, bestCharacter } = getPlayBestScore(
                  play.id,
                  play.characters,
                  progressMap
                );
                const isLoading = play.slug ? loadingSlug === play.slug : false;

                return (
                  <article
                    key={play.id}
                    className="rounded-2xl bg-surface-muted border-2 border-border p-4 flex flex-col justify-between gap-3 hover:border-primary/40 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenSavedPlay(play)}
                        disabled={isLoading}
                        className="text-left flex-1 min-w-0 group"
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-surface border border-border text-slate-500">
                            {play.source === 'shakespeare' ? (
                              <FormattedMessage
                                id="learnlines.source.shakespeare"
                                defaultMessage="Shakespeare"
                              />
                            ) : (
                              <FormattedMessage
                                id="learnlines.source.custom"
                                defaultMessage="My Script"
                              />
                            )}
                          </span>
                          {bestScore > 0 && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-success-bg text-success border border-success-border flex items-center gap-1">
                              <Trophy size={10} />
                              {bestScore}%
                            </span>
                          )}
                        </div>
                        <h2 className="text-base font-black text-text truncate group-hover:text-primary transition-colors">
                          {play.title}
                        </h2>
                        {play.author && (
                          <p className="text-xs font-bold text-slate-400 truncate">
                            {play.author}
                          </p>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteSavedPlay(play.id)}
                        className="p-2 rounded-xl text-slate-400 hover:text-caution hover:bg-caution-bg transition-colors shrink-0"
                        aria-label={intl.formatMessage({
                          id: 'learnlines.play.delete',
                          defaultMessage: 'Remove play',
                        })}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-border">
                      <div className="flex items-center gap-3 text-[11px] font-bold text-slate-500">
                        <span className="flex items-center gap-1">
                          <Users size={12} />
                          <FormattedMessage
                            id="learnlines.meta.characters"
                            defaultMessage="{count} roles"
                            values={{ count: play.characters.length }}
                          />
                        </span>
                        <span>
                          <FormattedMessage
                            id="learnlines.meta.lines"
                            defaultMessage="{count} lines"
                            values={{ count: play.speechCount }}
                          />
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenSavedPlay(play)}
                        disabled={isLoading}
                        className="px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-black uppercase tracking-wider hover:bg-primary/90 active:scale-95 transition-all disabled:opacity-60"
                      >
                        {isLoading ? (
                          <FormattedMessage id="learnlines.loading" defaultMessage="Loading..." />
                        ) : (
                          <FormattedMessage id="learnlines.play.open" defaultMessage="Open" />
                        )}
                      </button>
                    </div>

                    {bestCharacter && bestScore > 0 && (
                      <p className="text-[11px] font-bold text-slate-400 truncate">
                        <FormattedMessage
                          id="learnlines.play.bestrole"
                          defaultMessage="Top role: {name} ({score}%)"
                          values={{ name: bestCharacter, score: bestScore }}
                        />
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col gap-3">
          {/* Search & Category Filter */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="relative flex-1 min-w-[180px]">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={intl.formatMessage({
                  id: 'learnlines.search.plays',
                  defaultMessage: 'Search Shakespeare plays...',
                })}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-surface-muted border-2 border-border text-xs font-bold text-text outline-none focus:border-primary"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'comedy', 'history', 'tragedy'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider border-2 transition-all ${
                    categoryFilter === cat
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-slate-500 border-border hover:border-primary/30'
                  }`}
                >
                  {cat === 'all' ? (
                    <FormattedMessage id="learnlines.category.all" defaultMessage="All" />
                  ) : (
                    renderCategoryLabel(cat)
                  )}
                </button>
              ))}

              {supportsCaches &&
                (cachedCount >= SHAKESPEARE_CATALOG.length ? (
                  <span className="px-3 py-2 rounded-xl text-[11px] font-black bg-success-bg text-success border-2 border-success-border flex items-center gap-1.5">
                    <Check size={13} aria-hidden="true" />
                    <FormattedMessage
                      id="learnlines.offline.ready"
                      defaultMessage="All {count} saved offline"
                      values={{ count: SHAKESPEARE_CATALOG.length }}
                    />
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      void handleDownloadAllOffline();
                    }}
                    disabled={Boolean(downloadProgress)}
                    className="px-3 py-2 rounded-xl text-[11px] font-black border-2 border-border bg-surface text-text hover:border-primary/40 flex items-center gap-1.5 transition-colors disabled:opacity-60"
                  >
                    <Download size={13} aria-hidden="true" />
                    {downloadProgress ? (
                      <FormattedMessage
                        id="learnlines.offline.downloading"
                        defaultMessage="Saving {done}/{total}…"
                        values={downloadProgress}
                      />
                    ) : (
                      <FormattedMessage
                        id="learnlines.offline.download"
                        defaultMessage="Save all {count} offline"
                        values={{ count: SHAKESPEARE_CATALOG.length }}
                      />
                    )}
                  </button>
                ))}
            </div>
          </div>

          {offlineError && (
            <div
              role="alert"
              className="px-3.5 py-2 rounded-xl bg-caution-bg border border-caution-border text-caution text-xs font-bold shrink-0"
            >
              {offlineError}
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pb-2">
              {filteredShakespeare.map((entry) => {
                const playId = `shakespeare:${entry.slug}`;
                const savedMatch = savedBySlug.get(entry.slug);
                const { bestScore } = getPlayBestScore(
                  playId,
                  savedMatch?.characters ?? [],
                  progressMap
                );
                const isLoading = loadingSlug === entry.slug;

                return (
                  <button
                    key={entry.slug}
                    type="button"
                    onClick={() => onOpenShakespeare(entry)}
                    disabled={isLoading}
                    className="text-left rounded-2xl bg-surface-muted border-2 border-border p-4 flex flex-col justify-between gap-2.5 hover:border-primary/40 active:scale-[0.99] transition-all disabled:opacity-60"
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-surface border border-border text-slate-500">
                        {renderCategoryLabel(entry.category)}
                      </span>
                      {bestScore > 0 && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-success-bg text-success border border-success-border flex items-center gap-1">
                          <Trophy size={10} />
                          {bestScore}%
                        </span>
                      )}
                    </div>

                    <h2 className="text-sm sm:text-base font-black text-text leading-snug">
                      {entry.title}
                    </h2>

                    <div className="flex items-center justify-between w-full text-[11px] font-bold text-slate-500 pt-1.5 border-t border-border">
                      <span>
                        <FormattedMessage
                          id="learnlines.meta.characters"
                          defaultMessage="{count} roles"
                          values={{ count: entry.characterCount }}
                        />
                      </span>
                      <span>
                        {isLoading ? (
                          <FormattedMessage id="learnlines.loading" defaultMessage="Loading..." />
                        ) : (
                          <FormattedMessage
                            id="learnlines.meta.lines"
                            defaultMessage="{count} lines"
                            values={{ count: entry.speechCount }}
                          />
                        )}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

import React, { useMemo, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { ArrowLeft, Search, Trophy, User } from 'lucide-react';
import { getCharacterScore, getPlayBestScore } from './progress';
import type { CharacterSummary, ProgressMap, SavedPlay } from './types';

interface CharacterSelectorProps {
  play: SavedPlay;
  progressMap: ProgressMap;
  onSelectCharacter: (character: CharacterSummary) => void;
  onBack: () => void;
}

export const CharacterSelector: React.FC<CharacterSelectorProps> = ({
  play,
  progressMap,
  onSelectCharacter,
  onBack,
}) => {
  const intl = useIntl();
  const [searchQuery, setSearchQuery] = useState('');

  const { bestScore } = useMemo(
    () => getPlayBestScore(play.id, play.characters, progressMap),
    [play.id, play.characters, progressMap]
  );

  const filteredCharacters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return play.characters;
    return play.characters.filter((c) => c.name.toLowerCase().includes(q));
  }, [play.characters, searchQuery]);

  const playProgress = progressMap[play.id];

  return (
    <section
      className="w-full h-full flex flex-col gap-4 min-h-0"
      aria-label="Choose Character"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="p-2.5 rounded-xl bg-surface-muted border-2 border-border text-text hover:border-primary/40 active:scale-95 transition-all shrink-0"
            aria-label={intl.formatMessage({
              id: 'learnlines.back.plays',
              defaultMessage: 'Back to plays',
            })}
          >
            <ArrowLeft size={18} />
          </button>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-black text-text truncate">
              {play.title}
            </h1>
            <p className="text-xs font-bold text-slate-400">
              <FormattedMessage
                id="learnlines.characters.subtitle"
                defaultMessage="Choose who you are playing"
              />
            </p>
          </div>
        </div>

        {bestScore > 0 && (
          <div className="px-3.5 py-2 rounded-xl bg-success-bg border-2 border-success-border text-success text-xs font-black flex items-center gap-1.5 shrink-0">
            <Trophy size={14} />
            <FormattedMessage
              id="learnlines.characters.playscore"
              defaultMessage="Play Score: {score}%"
              values={{ score: bestScore }}
            />
          </div>
        )}
      </div>

      {/* Search when many roles */}
      {play.characters.length > 8 && (
        <div className="relative shrink-0">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={intl.formatMessage({
              id: 'learnlines.search.characters',
              defaultMessage: 'Find your character...',
            })}
            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-surface-muted border-2 border-border text-xs font-bold text-text outline-none focus:border-primary"
          />
        </div>
      )}

      {/* Character Grid */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pb-2">
          {filteredCharacters.map((char) => {
            const charProgress = playProgress?.[char.name];
            const scoreInfo = getCharacterScore(charProgress, char.lineCount);

            return (
              <button
                key={char.name}
                type="button"
                onClick={() => onSelectCharacter(char)}
                className="text-left rounded-2xl bg-surface-muted border-2 border-border p-4 flex flex-col gap-3 hover:border-primary/50 active:scale-[0.99] transition-all"
              >
                <div className="flex items-start justify-between gap-2 w-full">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <User size={18} />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-sm sm:text-base font-black text-text truncate">
                        {char.name}
                      </h2>
                      <p className="text-xs font-bold text-slate-400">
                        <FormattedMessage
                          id="learnlines.meta.lines"
                          defaultMessage="{count} lines"
                          values={{ count: char.lineCount }}
                        />
                      </p>
                    </div>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-lg text-xs font-black tabular-nums shrink-0 border ${
                      scoreInfo.totalPercent > 0
                        ? 'bg-success-bg text-success border-success-border'
                        : 'bg-surface text-slate-400 border-border'
                    }`}
                  >
                    {scoreInfo.totalPercent}%
                  </span>
                </div>

                {/* Mini Progress Bar */}
                <div className="w-full h-2 rounded-full bg-surface overflow-hidden border border-border">
                  <div
                    className="h-full bg-primary transition-all duration-300"
                    style={{
                      width: `${
                        scoreInfo.completedRounds > 0 && scoreInfo.roundPercent === 0
                          ? 100
                          : scoreInfo.roundPercent
                      }%`,
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};

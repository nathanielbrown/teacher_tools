import type {
  CharacterProgress,
  CharacterSummary,
  PracticeCard,
  ProgressMap,
  ScriptSpeech,
} from './types';

export interface CharacterScoreInfo {
  totalPercent: number;
  roundPercent: number;
  completedRounds: number;
  learnedCount: number;
  remainingCount: number;
}

export const getCharacterScore = (
  progress: CharacterProgress | undefined,
  totalSpeeches: number
): CharacterScoreInfo => {
  if (totalSpeeches <= 0) {
    return {
      totalPercent: 0,
      roundPercent: 0,
      completedRounds: 0,
      learnedCount: 0,
      remainingCount: 0,
    };
  }

  const completedRounds = progress?.completedRounds ?? 0;
  const learnedCount = Math.min(progress?.learnedSpeechIds.length ?? 0, totalSpeeches);
  const roundPercent = Math.round((learnedCount / totalSpeeches) * 100);
  const totalPercent = completedRounds * 100 + roundPercent;

  return {
    totalPercent,
    roundPercent,
    completedRounds,
    learnedCount,
    remainingCount: Math.max(0, totalSpeeches - learnedCount),
  };
};

export const getPlayBestScore = (
  playId: string,
  characters: CharacterSummary[],
  progressMap: ProgressMap
): { bestScore: number; bestCharacter: string | null } => {
  const playProgress = progressMap[playId];
  if (!playProgress) {
    return { bestScore: 0, bestCharacter: null };
  }

  let bestScore = 0;
  let bestCharacter: string | null = null;

  for (const char of characters) {
    const prog = playProgress[char.name];
    if (!prog) continue;
    const { totalPercent } = getCharacterScore(prog, char.lineCount);
    if (totalPercent > bestScore) {
      bestScore = totalPercent;
      bestCharacter = char.name;
    }
  }

  // Fallback in case progress has entries not listed in characters array
  if (!bestCharacter) {
    for (const [charName, prog] of Object.entries(playProgress)) {
      const score = prog.completedRounds * 100;
      if (score > bestScore) {
        bestScore = score;
        bestCharacter = charName;
      }
    }
  }

  return { bestScore, bestCharacter };
};

export const recordCardAnswer = (
  current: CharacterProgress | undefined,
  speechId: string,
  isCorrect: boolean,
  allCharacterSpeechIds: string[]
): { nextProgress: CharacterProgress; completedFullRound: boolean } => {
  const base: CharacterProgress = current ?? {
    completedRounds: 0,
    learnedSpeechIds: [],
    totalAttempts: 0,
    totalCorrect: 0,
    lastPracticedAt: 0,
  };

  const now = Date.now();
  const validIds = new Set(allCharacterSpeechIds);
  const learnedSet = new Set(base.learnedSpeechIds.filter((id) => validIds.has(id)));

  if (!isCorrect) {
    return {
      nextProgress: {
        ...base,
        learnedSpeechIds: Array.from(learnedSet),
        totalAttempts: base.totalAttempts + 1,
        lastPracticedAt: now,
      },
      completedFullRound: false,
    };
  }

  learnedSet.add(speechId);

  if (allCharacterSpeechIds.length > 0 && learnedSet.size >= allCharacterSpeechIds.length) {
    return {
      nextProgress: {
        completedRounds: base.completedRounds + 1,
        learnedSpeechIds: [],
        totalAttempts: base.totalAttempts + 1,
        totalCorrect: base.totalCorrect + 1,
        lastPracticedAt: now,
      },
      completedFullRound: true,
    };
  }

  return {
    nextProgress: {
      ...base,
      learnedSpeechIds: Array.from(learnedSet),
      totalAttempts: base.totalAttempts + 1,
      totalCorrect: base.totalCorrect + 1,
      lastPracticedAt: now,
    },
    completedFullRound: false,
  };
};

const formatCueExcerpt = (text: string, cueMode: 'full' | 'last2'): string => {
  if (cueMode === 'full') return text;
  const lines = text.split('\n').filter((l) => l.trim().length > 0);
  if (lines.length <= 2) return text;
  return `...${lines.slice(-2).join('\n')}`;
};

export const buildPracticeCards = (
  speeches: ScriptSpeech[],
  characterName: string,
  options: { act?: string; scene?: string; cueMode?: 'full' | 'last2' } = {}
): PracticeCard[] => {
  const { act, scene, cueMode = 'full' } = options;
  const cards: PracticeCard[] = [];

  for (let i = 0; i < speeches.length; i++) {
    const speech = speeches[i];
    if (speech.speaker !== characterName) continue;
    if (act && speech.act !== act) continue;
    if (scene && speech.scene !== scene) continue;

    const prev = i > 0 ? speeches[i - 1] : null;
    const sameContext =
      prev !== null && prev.act === speech.act && prev.scene === speech.scene;

    if (sameContext && prev) {
      cards.push({
        speech,
        speechIndex: i,
        cueSpeaker: prev.speaker,
        cueText: formatCueExcerpt(prev.text, cueMode),
        isSceneStart: false,
      });
    } else {
      const locationParts = [speech.act, speech.scene].filter(Boolean);
      const sceneLabel =
        locationParts.length > 0 ? `Start of ${locationParts.join(' · ')}` : 'Start of play';
      cards.push({
        speech,
        speechIndex: i,
        cueSpeaker: null,
        cueText: sceneLabel,
        isSceneStart: true,
      });
    }
  }

  return cards;
};

export const getActsAndScenes = (
  speeches: ScriptSpeech[],
  characterName: string
): { acts: string[]; scenesByAct: Record<string, string[]> } => {
  const actSet = new Set<string>();
  const scenesByActMap = new Map<string, Set<string>>();

  for (const speech of speeches) {
    if (speech.speaker !== characterName) continue;
    if (speech.act) actSet.add(speech.act);
    if (speech.scene) {
      const key = speech.act || '__default__';
      if (!scenesByActMap.has(key)) {
        scenesByActMap.set(key, new Set());
      }
      scenesByActMap.get(key)!.add(speech.scene);
    }
  }

  const scenesByAct: Record<string, string[]> = {};
  for (const [key, set] of scenesByActMap.entries()) {
    scenesByAct[key] = Array.from(set);
  }

  return {
    acts: Array.from(actSet),
    scenesByAct,
  };
};

import { BracketMatch } from './types';

/**
 * Returns the smallest power of two greater than or equal to n (minimum 2).
 */
export const getNextPowerOfTwo = (n: number): number => {
  let power = 2;
  while (power < n) power *= 2;
  return power;
};

/**
 * Returns true if a match contains a BYE slot.
 */
export const isByeMatch = (match: BracketMatch): boolean =>
  match.participants.some((p) => p.id === 'bye');

/**
 * Returns true if a match is undecided and has two real participants ready to play.
 */
export const isMatchReady = (match: BracketMatch): boolean =>
  match.state !== 'DONE' &&
  match.participants.every((p) => Boolean(p.id) && p.id !== 'bye' && p.id !== 'TBD');

/**
 * Returns the champion's name once the final match (`nextMatchId === null`) is decided.
 */
export const getTournamentChampion = (matches: BracketMatch[]): string | null => {
  const finalMatch = matches.find((m) => m.nextMatchId === null);
  if (!finalMatch || finalMatch.state !== 'DONE') return null;
  const winner = finalMatch.participants.find(
    (p) => p.isWinner && p.id && p.id !== 'bye'
  );
  return winner ? winner.name : null;
};

/**
 * Counts playable (non-BYE) match progress and returns all currently ready matches.
 */
export const getBracketProgress = (
  matches: BracketMatch[]
): { completed: number; total: number; readyMatches: BracketMatch[] } => {
  const playableMatches = matches.filter((m) => !isByeMatch(m));
  const completed = playableMatches.filter((m) => m.state === 'DONE').length;
  const readyMatches = matches.filter((m) => isMatchReady(m));
  return {
    completed,
    total: playableMatches.length,
    readyMatches,
  };
};

/**
 * Clears a match's decided outcome and recursively resets downstream slots/decisions.
 */
const clearMatchOutcome = (matches: BracketMatch[], matchId: string): BracketMatch[] => {
  const matchIndex = matches.findIndex((m) => m.id === matchId);
  if (matchIndex === -1) return matches;

  let nextMatches = [...matches];
  const match = nextMatches[matchIndex];
  const updatedMatch: BracketMatch = {
    ...match,
    state: 'SCHEDULED',
    participants: match.participants.map((p) => ({
      ...p,
      isWinner: false,
      resultText: '',
    })),
  };
  nextMatches[matchIndex] = updatedMatch;

  if (updatedMatch.nextMatchId) {
    nextMatches = setSlotParticipant(nextMatches, updatedMatch.nextMatchId, matchId, '');
  }
  if (updatedMatch.loserNextMatchId) {
    nextMatches = setSlotParticipant(
      nextMatches,
      updatedMatch.loserNextMatchId,
      `${matchId}-loser`,
      ''
    );
  }

  return nextMatches;
};

/**
 * Places or clears a participant in a target match slot identified by sourceTag,
 * invalidating downstream decisions when a slot changes and auto-advancing against BYEs.
 */
const setSlotParticipant = (
  matches: BracketMatch[],
  targetMatchId: string,
  sourceTag: string,
  participantId: string
): BracketMatch[] => {
  const nextMatchIndex = matches.findIndex((m) => m.id === targetMatchId);
  if (nextMatchIndex === -1) return matches;

  let updatedMatches = [...matches];
  const existingMatch = updatedMatches[nextMatchIndex];
  const participants = [...existingMatch.participants];

  let slotIndex = participants.findIndex((p) => p.sourceMatchId === sourceTag);
  if (slotIndex === -1) {
    if (!participantId) return updatedMatches;
    // Prefer an empty slot without a sourceLabel hint if possible, otherwise any empty slot.
    slotIndex = participants.findIndex((p) => !p.id && !p.sourceLabel);
    if (slotIndex === -1) {
      slotIndex = participants.findIndex((p) => !p.id);
    }
    if (slotIndex === -1) {
      slotIndex = participants.findIndex((p) => p.id === 'bye');
    }
  }

  if (slotIndex === -1) return updatedMatches;

  const previousId = participants[slotIndex].id;
  if (previousId === participantId && participants[slotIndex].sourceMatchId === sourceTag) {
    return updatedMatches;
  }

  participants[slotIndex] = {
    ...participants[slotIndex],
    id: participantId,
    name: participantId === 'bye' ? '-' : participantId || 'TBD',
    sourceMatchId: sourceTag,
    isWinner: false,
    resultText: '',
  };

  const hadDecision =
    existingMatch.state === 'DONE' || existingMatch.participants.some((p) => p.isWinner);

  updatedMatches[nextMatchIndex] = {
    ...existingMatch,
    participants,
    state: hadDecision && previousId !== participantId ? 'SCHEDULED' : existingMatch.state,
  };

  if (hadDecision && previousId !== participantId) {
    updatedMatches = clearMatchOutcome(updatedMatches, targetMatchId);
  }

  // Re-read the match after any recursive clear.
  const settledIndex = updatedMatches.findIndex((m) => m.id === targetMatchId);
  const settledMatch = updatedMatches[settledIndex];
  const p0 = settledMatch.participants[0];
  const p1 = settledMatch.participants[1];

  const isP0Bye = p0?.id === 'bye';
  const isP1Bye = p1?.id === 'bye';
  const hasRealP0 = Boolean(p0?.id) && p0.id !== 'bye' && p0.id !== 'TBD';
  const hasRealP1 = Boolean(p1?.id) && p1.id !== 'bye' && p1.id !== 'TBD';

  // Auto-resolve BYE vs BYE
  if (isP0Bye && isP1Bye) {
    updatedMatches[settledIndex] = {
      ...settledMatch,
      state: 'DONE',
      participants: settledMatch.participants.map((p) => ({
        ...p,
        isWinner: false,
        resultText: '',
      })),
    };
    if (settledMatch.nextMatchId) {
      updatedMatches = setSlotParticipant(
        updatedMatches,
        settledMatch.nextMatchId,
        settledMatch.id,
        'bye'
      );
    }
    return updatedMatches;
  }

  // Auto-advance a real participant paired against a BYE
  if ((hasRealP0 && isP1Bye) || (hasRealP1 && isP0Bye)) {
    const autoWinnerId = hasRealP0 ? p0.id : p1.id;
    updatedMatches[settledIndex] = {
      ...settledMatch,
      state: 'DONE',
      participants: settledMatch.participants.map((p) => ({
        ...p,
        isWinner: p.id === autoWinnerId,
        resultText: p.id === autoWinnerId ? 'ADVANCED' : '',
      })),
    };
    if (settledMatch.nextMatchId) {
      updatedMatches = setSlotParticipant(
        updatedMatches,
        settledMatch.nextMatchId,
        settledMatch.id,
        autoWinnerId
      );
    }
    if (settledMatch.loserNextMatchId) {
      updatedMatches = setSlotParticipant(
        updatedMatches,
        settledMatch.loserNextMatchId,
        `${settledMatch.id}-loser`,
        'bye'
      );
    }
  }

  return updatedMatches;
};

/**
 * Advances a participant into the appropriate slot of a target bracket match.
 */
export const advanceParticipant = (
  matches: BracketMatch[],
  targetMatchId: string,
  sourceTag: string,
  participantId: string
): BracketMatch[] => setSlotParticipant(matches, targetMatchId, sourceTag, participantId);

/**
 * Generates a single-elimination bracket with evenly distributed BYEs and auto-advanced Round 1 BYE winners.
 */
export const generateSingleElimination = (players: string[]): BracketMatch[] => {
  if (players.length < 2) return [];

  const size = getNextPowerOfTwo(players.length);
  const round1Count = size / 2;
  const numFullMatches = players.length - round1Count;
  let matches: BracketMatch[] = [];
  const matchIds: string[] = [];

  let playerIdx = 0;
  for (let i = 0; i < round1Count; i++) {
    const matchId = `r1-m${i}`;
    matchIds.push(matchId);

    const isFull =
      Math.ceil(((i + 1) * numFullMatches) / round1Count) >
      Math.ceil((i * numFullMatches) / round1Count);

    if (isFull) {
      const p1 = players[playerIdx++];
      const p2 = players[playerIdx++];
      matches.push({
        id: matchId,
        nextMatchId: null,
        tournamentRoundText: '1',
        state: 'SCHEDULED',
        participants: [
          { id: p1, name: p1, isWinner: false, resultText: '' },
          { id: p2, name: p2, isWinner: false, resultText: '' },
        ],
      });
    } else {
      const p1 = players[playerIdx++];
      matches.push({
        id: matchId,
        nextMatchId: null,
        tournamentRoundText: '1',
        state: 'DONE',
        participants: [
          { id: p1, name: p1, isWinner: true, resultText: 'ADVANCED' },
          { id: 'bye', name: '-', isWinner: false, resultText: '' },
        ],
      });
    }
  }

  let currentRoundMatchIds = matchIds;
  let round = 2;
  while (currentRoundMatchIds.length > 1) {
    const nextRoundMatchIds: string[] = [];
    for (let i = 0; i < currentRoundMatchIds.length; i += 2) {
      const matchId = `r${round}-m${i / 2}`;
      nextRoundMatchIds.push(matchId);
      const m1 = matches.find((m) => m.id === currentRoundMatchIds[i]);
      const m2 = matches.find((m) => m.id === currentRoundMatchIds[i + 1]);
      if (m1) m1.nextMatchId = matchId;
      if (m2) m2.nextMatchId = matchId;
      matches.push({
        id: matchId,
        nextMatchId: null,
        tournamentRoundText: round.toString(),
        state: 'SCHEDULED',
        participants: [
          { id: '', name: 'TBD', sourceMatchId: currentRoundMatchIds[i] },
          { id: '', name: 'TBD', sourceMatchId: currentRoundMatchIds[i + 1] },
        ],
      });
    }
    currentRoundMatchIds = nextRoundMatchIds;
    round++;
  }

  // Auto-advance all Round 1 BYE winners into Round 2 immediately.
  const round1ByeMatches = matches.filter(
    (m) => m.tournamentRoundText === '1' && m.state === 'DONE' && m.nextMatchId
  );
  round1ByeMatches.forEach((m) => {
    const winner = m.participants.find((p) => p.isWinner && p.id && p.id !== 'bye');
    if (winner && m.nextMatchId) {
      matches = advanceParticipant(matches, m.nextMatchId, m.id, winner.id);
    }
  });

  return matches;
};

/**
 * Generates a standard double-elimination bracket with winners rounds,
 * minor/major losers rounds, BYE propagation, and a grand final.
 */
export const generateDoubleElimination = (players: string[]): BracketMatch[] => {
  if (players.length < 2) return [];

  const size = getNextPowerOfTwo(players.length);
  if (size === 2) {
    return [
      {
        id: 'W-r1-m0',
        nextMatchId: null,
        tournamentRoundText: 'Final',
        state: 'SCHEDULED',
        participants: [
          { id: players[0], name: players[0], isWinner: false, resultText: '' },
          { id: players[1], name: players[1], isWinner: false, resultText: '' },
        ],
      },
    ];
  }

  const k = Math.log2(size);
  let matches: BracketMatch[] = [];

  const winnersMatches = generateSingleElimination(players);
  winnersMatches.forEach((m) => {
    const matchNumber = parseInt(m.id.split('-m')[1], 10);
    const roundIdx = parseInt(m.tournamentRoundText, 10) - 1;
    const isFirstRound = roundIdx === 0;

    m.id = `W-${m.id}`;
    m.nextMatchId = m.nextMatchId ? `W-${m.nextMatchId}` : 'GF-1';
    m.tournamentRoundText = `W${roundIdx + 1}`;
    m.loserNextMatchId = isFirstRound
      ? `L-R1-M${Math.floor(matchNumber / 2)}`
      : `L-R${2 * roundIdx}-M${matchNumber}`;
    m.participants = m.participants.map((p) =>
      p.sourceMatchId ? { ...p, sourceMatchId: `W-${p.sourceMatchId}` } : p
    );
  });
  matches.push(...winnersMatches);

  // Build 2 * (k - 1) losers rounds: alternating minor and major (drop-in) rounds.
  for (let j = 1; j <= k - 1; j++) {
    const matchCount = size / Math.pow(2, j + 1);
    const rMinor = 2 * j - 1;
    const rMajor = 2 * j;

    for (let i = 0; i < matchCount; i++) {
      matches.push({
        id: `L-R${rMinor}-M${i}`,
        nextMatchId: `L-R${rMajor}-M${i}`,
        tournamentRoundText: `L${rMinor}`,
        state: 'SCHEDULED',
        participants: [
          {
            id: '',
            name: 'TBD',
            sourceMatchId:
              j === 1 ? `W-r1-m${2 * i}-loser` : `L-R${rMinor - 1}-M${2 * i}`,
          },
          {
            id: '',
            name: 'TBD',
            sourceMatchId:
              j === 1 ? `W-r1-m${2 * i + 1}-loser` : `L-R${rMinor - 1}-M${2 * i + 1}`,
          },
        ],
      });
    }

    for (let i = 0; i < matchCount; i++) {
      const nextMatchId =
        j < k - 1 ? `L-R${rMajor + 1}-M${Math.floor(i / 2)}` : 'GF-1';
      matches.push({
        id: `L-R${rMajor}-M${i}`,
        nextMatchId,
        tournamentRoundText: `L${rMajor}`,
        state: 'SCHEDULED',
        participants: [
          { id: '', name: 'TBD', sourceMatchId: `L-R${rMinor}-M${i}` },
          {
            id: '',
            name: 'TBD',
            sourceMatchId: `W-r${j + 1}-m${i}-loser`,
            sourceLabel: `Loser of W${j + 1}`,
          },
        ],
      });
    }
  }

  matches.push({
    id: 'GF-1',
    nextMatchId: null,
    tournamentRoundText: 'Final',
    state: 'SCHEDULED',
    participants: [
      { id: '', name: 'TBD', sourceMatchId: `W-r${k}-m0`, sourceLabel: 'Winners Champ' },
      {
        id: '',
        name: 'TBD',
        sourceMatchId: `L-R${2 * (k - 1)}-M0`,
        sourceLabel: 'Losers Champ',
      },
    ],
  });

  // Propagate Round 1 BYEs into L1 as 'bye' losers.
  const round1ByeMatches = matches.filter(
    (m) => m.tournamentRoundText === 'W1' && m.state === 'DONE' && m.loserNextMatchId
  );
  round1ByeMatches.forEach((m) => {
    if (m.loserNextMatchId) {
      matches = advanceParticipant(matches, m.loserNextMatchId, `${m.id}-loser`, 'bye');
    }
  });

  return matches;
};

/**
 * Marks a match winner (or clears the match when winnerId is '') and safely propagates
 * or invalidates downstream winners and losers slots.
 */
export const applyMatchWinner = (
  matches: BracketMatch[],
  matchId: string,
  winnerId: string
): BracketMatch[] => {
  const matchIndex = matches.findIndex((m) => m.id === matchId);
  if (matchIndex === -1) return matches;

  if (!winnerId) {
    return clearMatchOutcome(matches, matchId);
  }

  let nextMatches = [...matches];
  const currentMatch = nextMatches[matchIndex];
  const match: BracketMatch = {
    ...currentMatch,
    participants: currentMatch.participants.map((p) => ({
      ...p,
      isWinner: p.id === winnerId,
      resultText: p.id === winnerId ? 'WON' : p.id && p.id !== 'bye' ? 'LOST' : '',
    })),
    state: 'DONE',
  };
  nextMatches[matchIndex] = match;

  if (match.nextMatchId) {
    nextMatches = setSlotParticipant(nextMatches, match.nextMatchId, matchId, winnerId);
  }

  if (match.loserNextMatchId) {
    const loser = match.participants.find((p) => p.id !== winnerId);
    const loserId = loser?.id && loser.id !== 'TBD' ? loser.id : '';
    if (loserId) {
      nextMatches = setSlotParticipant(
        nextMatches,
        match.loserNextMatchId,
        `${matchId}-loser`,
        loserId
      );
    }
  }

  return nextMatches;
};

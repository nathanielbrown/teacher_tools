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
 * Generates a single-elimination bracket with automatic BYEs for non-power-of-two rosters.
 */
export const generateSingleElimination = (players: string[]): BracketMatch[] => {
  const size = getNextPowerOfTwo(players.length);
  const matches: BracketMatch[] = [];
  const matchIds: string[] = [];

  const round1Count = size / 2;
  for (let i = 0; i < round1Count; i++) {
    const matchId = `r1-m${i}`;
    matchIds.push(matchId);
    const p1 = players[i * 2] || null;
    const p2 = players[i * 2 + 1] || null;
    matches.push({
      id: matchId,
      nextMatchId: null,
      tournamentRoundText: '1',
      state: p1 && p2 ? 'SCHEDULED' : 'DONE',
      participants: [
        {
          id: p1 || 'bye',
          name: p1 || '-',
          isWinner: Boolean(p1 && !p2),
          resultText: p1 && !p2 ? 'ADVANCED' : '',
        },
        {
          id: p2 || 'bye',
          name: p2 || '-',
          isWinner: Boolean(!p1 && p2),
          resultText: !p1 && p2 ? 'ADVANCED' : '',
        },
      ],
    });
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
          { id: '', name: 'TBD' },
          { id: '', name: 'TBD' },
        ],
      });
    }
    currentRoundMatchIds = nextRoundMatchIds;
    round++;
  }

  return matches;
};

/**
 * Generates a double-elimination bracket with winners rounds, losers rounds, and a grand final.
 */
export const generateDoubleElimination = (players: string[]): BracketMatch[] => {
  const size = getNextPowerOfTwo(players.length);
  const matches: BracketMatch[] = [];

  const winnersMatches = generateSingleElimination(players);
  winnersMatches.forEach((m) => {
    const matchNumber = parseInt(m.id.split('-m')[1], 10);
    const roundIdx = parseInt(m.tournamentRoundText, 10) - 1;
    m.id = `W-${m.id}`;
    m.nextMatchId = m.nextMatchId ? `W-${m.nextMatchId}` : 'GF-1';
    m.tournamentRoundText = `W${m.tournamentRoundText}`;
    m.loserNextMatchId = `L-R${roundIdx + 1}-M${Math.floor(matchNumber / 2)}`;
  });
  matches.push(...winnersMatches);

  const winnersRoundsCount = Math.log2(size);
  const losersMatchIds: Record<string, string[]> = {};

  for (let r = 1; r < winnersRoundsCount; r++) {
    const lRound = `L${r}`;
    losersMatchIds[lRound] = [];
    const matchCount = size / Math.pow(2, r + 1);

    for (let i = 0; i < matchCount; i++) {
      const id = `L-R${r}-M${i}`;
      losersMatchIds[lRound].push(id);
      matches.push({
        id,
        nextMatchId: null,
        tournamentRoundText: lRound,
        state: 'SCHEDULED',
        participants: [
          { id: '', name: 'TBD' },
          { id: '', name: 'TBD' },
        ],
      });
    }
  }

  Object.keys(losersMatchIds).forEach((lRound, idx) => {
    const currentIds = losersMatchIds[lRound];
    const nextIds = losersMatchIds[`L${idx + 2}`];
    currentIds.forEach((id, i) => {
      const match = matches.find((m) => m.id === id);
      if (match) {
        match.nextMatchId = nextIds ? nextIds[Math.floor(i / 2)] : 'GF-1';
      }
    });
  });

  matches.push({
    id: 'GF-1',
    nextMatchId: null,
    tournamentRoundText: 'Final',
    state: 'SCHEDULED',
    participants: [
      { id: '', name: 'TBD' },
      { id: '', name: 'TBD' },
    ],
  });

  return matches;
};

/**
 * Advances a participant into the appropriate slot of a target bracket match.
 */
export const advanceParticipant = (
  matches: BracketMatch[],
  targetMatchId: string,
  sourceTag: string,
  participantId: string
): BracketMatch[] => {
  const nextMatchIndex = matches.findIndex((m) => m.id === targetMatchId);
  if (nextMatchIndex === -1) return matches;

  const updatedMatches = [...matches];
  const targetMatch: BracketMatch = {
    ...updatedMatches[nextMatchIndex],
    participants: [...updatedMatches[nextMatchIndex].participants],
  };

  const existingIndex = targetMatch.participants.findIndex(
    (p) => p.sourceMatchId === sourceTag
  );

  if (existingIndex !== -1) {
    targetMatch.participants[existingIndex] = {
      ...targetMatch.participants[existingIndex],
      id: participantId,
      name: participantId || 'TBD',
    };
  } else {
    const emptySlotIndex = targetMatch.participants.findIndex(
      (p) => !p.id || p.id === 'bye'
    );
    if (emptySlotIndex !== -1) {
      targetMatch.participants[emptySlotIndex] = {
        ...targetMatch.participants[emptySlotIndex],
        id: participantId,
        name: participantId || 'TBD',
        sourceMatchId: sourceTag,
      };
    }
  }

  updatedMatches[nextMatchIndex] = targetMatch;
  return updatedMatches;
};

/**
 * Marks a match winner and propagates both winner and (for double elimination) loser forward.
 */
export const applyMatchWinner = (
  matches: BracketMatch[],
  matchId: string,
  winnerId: string
): BracketMatch[] => {
  const matchIndex = matches.findIndex((m) => m.id === matchId);
  if (matchIndex === -1) return matches;

  let nextMatches = [...matches];
  const match: BracketMatch = {
    ...nextMatches[matchIndex],
    participants: nextMatches[matchIndex].participants.map((p) => ({
      ...p,
      isWinner: p.id === winnerId,
      resultText: p.id === winnerId ? 'WON' : winnerId ? 'LOST' : '',
    })),
    state: winnerId ? 'DONE' : 'SCHEDULED',
  };
  nextMatches[matchIndex] = match;

  if (match.nextMatchId) {
    nextMatches = advanceParticipant(nextMatches, match.nextMatchId, matchId, winnerId);
  }

  if (match.loserNextMatchId) {
    const loserId = match.participants.find((p) => p.id !== winnerId)?.id;
    if (loserId && loserId !== 'bye') {
      nextMatches = advanceParticipant(
        nextMatches,
        match.loserNextMatchId,
        `${matchId}-loser`,
        loserId
      );
    }
  }

  return nextMatches;
};

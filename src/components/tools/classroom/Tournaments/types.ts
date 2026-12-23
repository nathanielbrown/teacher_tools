export type TournamentType = 'single' | 'double' | 'elo';
export type TournamentStep = 'setup' | 'active';

export interface Participant {
  id: string;
  name: string;
  isWinner?: boolean;
  resultText?: string;
  sourceMatchId?: string;
  sourceLabel?: string;
}

export interface BracketMatch {
  id: string;
  nextMatchId: string | null;
  loserNextMatchId?: string | null;
  tournamentRoundText: string;
  state: 'SCHEDULED' | 'DONE';
  participants: Participant[];
}

export interface EloMatch {
  id: number;
  winner: string | null;
  loser: string | null;
  winnerOld: number;
  winnerNew: number;
  loserOld: number;
  loserNew: number;
  date: string;
}

export interface Tournament {
  id: string;
  name: string;
  type: TournamentType;
  step: TournamentStep;
  participants: string[];
  classId: string;
  customRoster?: string[];
  matches?: BracketMatch[];
  eloRatings?: Record<string, number>;
  eloHistory?: EloMatch[];
}

import { TOOL_PALETTE } from '@data/palettes';
import type { PollOption, PollState } from './types';

export type PollPresetId = 'school_travel' | 'exit_check' | 'yes_no';

export const POLL_COLORS = [
  TOOL_PALETTE[0],
  TOOL_PALETTE[1],
  TOOL_PALETTE[2],
  TOOL_PALETTE[3],
  TOOL_PALETTE[6],
  TOOL_PALETTE[7],
  TOOL_PALETTE[4],
  TOOL_PALETTE[5],
] as const;

export const createPollPreset = (
  presetId: PollPresetId
): Pick<PollState, 'question' | 'options'> => {
  if (presetId === 'exit_check') {
    return {
      question: 'How do you feel about today’s lesson?',
      options: [
        { id: 'opt-1', label: 'Got it!', votes: 0, color: POLL_COLORS[1] },
        { id: 'opt-2', label: 'Nearly there', votes: 0, color: POLL_COLORS[2] },
        { id: 'opt-3', label: 'Need help', votes: 0, color: POLL_COLORS[7] },
      ],
    };
  }
  if (presetId === 'yes_no') {
    return {
      question: 'Class Vote',
      options: [
        { id: 'opt-1', label: 'Yes', votes: 0, color: POLL_COLORS[1] },
        { id: 'opt-2', label: 'No', votes: 0, color: POLL_COLORS[3] },
      ],
    };
  }
  return {
    question: 'How did you get to school?',
    options: [
      { id: 'opt-1', label: 'Walk', votes: 0, color: POLL_COLORS[0] },
      { id: 'opt-2', label: 'Car', votes: 0, color: POLL_COLORS[1] },
      { id: 'opt-3', label: 'Bus', votes: 0, color: POLL_COLORS[2] },
      { id: 'opt-4', label: 'Bike', votes: 0, color: POLL_COLORS[3] },
    ],
  };
};

export const createDefaultPollState = (): PollState => ({
  ...createPollPreset('school_travel'),
  viewMode: 'bar',
  hideResults: false,
  showPercent: true,
});

export const getTotalVotes = (options: PollOption[]): number =>
  options.reduce((sum, opt) => sum + Math.max(0, opt.votes), 0);

export const getOptionPercent = (votes: number, total: number): number => {
  if (total <= 0) return 0;
  return Math.round((Math.max(0, votes) / total) * 100);
};

export const getTallyGroups = (
  votes: number
): { fullGroups: number; remainder: number } => {
  const safe = Math.max(0, Math.floor(votes));
  return {
    fullGroups: Math.floor(safe / 5),
    remainder: safe % 5,
  };
};

export const buildPollExportRows = (
  question: string,
  options: PollOption[]
): Array<{ Question: string; Option: string; Votes: number; Percent: string }> => {
  const total = getTotalVotes(options);
  return options.map((opt) => ({
    Question: question,
    Option: opt.label,
    Votes: opt.votes,
    Percent: `${getOptionPercent(opt.votes, total)}%`,
  }));
};

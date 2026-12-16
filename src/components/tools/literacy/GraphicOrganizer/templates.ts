import { TOOL_PALETTE } from '@data/palettes';
import type {
  OrganizerBoardData,
  OrganizerState,
  OrganizerTemplateId,
  StickyNote,
  ZoneSummary,
} from './types';

export const NOTE_COLORS = [
  TOOL_PALETTE[0], // Indigo
  TOOL_PALETTE[1], // Emerald
  TOOL_PALETTE[2], // Amber
  TOOL_PALETTE[3], // Pink
  TOOL_PALETTE[6], // Cyan
  TOOL_PALETTE[7], // Orange
] as const;

export const TEMPLATE_ORDER: readonly OrganizerTemplateId[] = [
  'venn2',
  'venn3',
  'tchart',
  'kwl',
  'mindmap',
];

export const VENN_VIEWBOX = { width: 800, height: 600 } as const;

export const VENN2_CIRCLES = [
  { cx: 290, cy: 315, r: 185 },
  { cx: 510, cy: 315, r: 185 },
] as const;

export const VENN3_CIRCLES = [
  { cx: 300, cy: 235, r: 155 },
  { cx: 500, cy: 235, r: 155 },
  { cx: 400, cy: 390, r: 155 },
] as const;

export const DEFAULT_TITLES: Record<OrganizerTemplateId, string[]> = {
  venn2: ['Group A', 'Group B'],
  venn3: ['Group A', 'Group B', 'Group C'],
  tchart: ['Side A', 'Side B'],
  kwl: ['Know', 'Want to Know', 'Learned'],
  mindmap: ['Main Topic'],
};

export const createDefaultBoard = (template: OrganizerTemplateId): OrganizerBoardData => ({
  titles: [...DEFAULT_TITLES[template]],
  notes: [],
});

export const createDefaultState = (): OrganizerState => ({
  template: 'venn2',
  boards: {
    venn2: createDefaultBoard('venn2'),
    venn3: createDefaultBoard('venn3'),
    tchart: createDefaultBoard('tchart'),
    kwl: createDefaultBoard('kwl'),
    mindmap: createDefaultBoard('mindmap'),
  },
  showLabels: true,
  showCounts: true,
});

export const createPresetBoard = (
  preset: 'animals_venn' | 'space_kwl'
): { template: OrganizerTemplateId; board: OrganizerBoardData } => {
  if (preset === 'animals_venn') {
    return {
      template: 'venn2',
      board: {
        titles: ['Land Animals', 'Water Animals'],
        notes: [
          { id: 'preset-1', text: 'Lion', color: NOTE_COLORS[2], x: 24, y: 48, zIndex: 1 },
          { id: 'preset-2', text: 'Elephant', color: NOTE_COLORS[0], x: 26, y: 63, zIndex: 2 },
          { id: 'preset-3', text: 'Frog', color: NOTE_COLORS[1], x: 50, y: 50, zIndex: 3 },
          { id: 'preset-4', text: 'Turtle', color: NOTE_COLORS[4], x: 50, y: 64, zIndex: 4 },
          { id: 'preset-5', text: 'Shark', color: NOTE_COLORS[3], x: 75, y: 50, zIndex: 5 },
          { id: 'preset-6', text: 'Whale', color: NOTE_COLORS[5], x: 73, y: 64, zIndex: 6 },
        ],
      },
    };
  }

  return {
    template: 'kwl',
    board: {
      titles: ['Know', 'Want to Know', 'Learned'],
      notes: [
        { id: 'preset-kwl-1', text: 'Earth orbits the Sun', color: NOTE_COLORS[0], x: 17, y: 34, zIndex: 1 },
        { id: 'preset-kwl-2', text: 'The Moon has craters', color: NOTE_COLORS[1], x: 17, y: 52, zIndex: 2 },
        { id: 'preset-kwl-3', text: 'How hot is Venus?', color: NOTE_COLORS[2], x: 50, y: 38, zIndex: 3 },
        { id: 'preset-kwl-4', text: 'Can people live on Mars?', color: NOTE_COLORS[3], x: 50, y: 56, zIndex: 4 },
        { id: 'preset-kwl-5', text: 'Jupiter is a gas giant', color: NOTE_COLORS[4], x: 83, y: 42, zIndex: 5 },
      ],
    },
  };
};

export const clampNotePosition = (x: number, y: number): { x: number; y: number } => ({
  x: Math.max(8, Math.min(92, Math.round(x * 10) / 10)),
  y: Math.max(12, Math.min(90, Math.round(y * 10) / 10)),
});

export const getNextNotePosition = (
  existingNotes: StickyNote[],
  template: OrganizerTemplateId
): { x: number; y: number } => {
  const index = existingNotes.length;
  const offsets = [
    { dx: -16, dy: 0 },
    { dx: 16, dy: 0 },
    { dx: 0, dy: 12 },
    { dx: -24, dy: -10 },
    { dx: 24, dy: -10 },
    { dx: 0, dy: -14 },
  ];
  const offset = offsets[index % offsets.length];

  if (template === 'mindmap') {
    const angle = (index * 60 * Math.PI) / 180;
    return clampNotePosition(50 + Math.cos(angle) * 28, 50 + Math.sin(angle) * 26);
  }

  if (template === 'tchart') {
    const colCenter = index % 2 === 0 ? 25 : 75;
    const rowY = 30 + (Math.floor(index / 2) % 4) * 14;
    return clampNotePosition(colCenter, rowY);
  }

  if (template === 'kwl') {
    const colCenter = [17, 50, 83][index % 3];
    const rowY = 30 + (Math.floor(index / 3) % 4) * 14;
    return clampNotePosition(colCenter, rowY);
  }

  return clampNotePosition(50 + offset.dx, 80 + (offset.dy > 0 ? 4 : offset.dy / 2));
};

const isInsideCircle = (
  px: number,
  py: number,
  circle: { cx: number; cy: number; r: number }
): boolean => {
  const dx = px - circle.cx;
  const dy = py - circle.cy;
  return dx * dx + dy * dy <= circle.r * circle.r;
};

export const classifyNoteZone = (
  template: OrganizerTemplateId,
  note: Pick<StickyNote, 'x' | 'y'>,
  titles: string[]
): { id: string; label: string } => {
  const label0 = titles[0]?.trim() || DEFAULT_TITLES[template][0];
  const label1 = titles[1]?.trim() || DEFAULT_TITLES[template][1] || 'Group B';
  const label2 = titles[2]?.trim() || DEFAULT_TITLES[template][2] || 'Group C';

  if (template === 'tchart') {
    return note.x < 50 ? { id: 'zone-0', label: label0 } : { id: 'zone-1', label: label1 };
  }

  if (template === 'kwl') {
    if (note.x < 33.33) return { id: 'zone-0', label: label0 };
    if (note.x < 66.66) return { id: 'zone-1', label: label1 };
    return { id: 'zone-2', label: label2 };
  }

  if (template === 'mindmap') {
    return { id: 'zone-0', label: label0 };
  }

  const px = (note.x / 100) * VENN_VIEWBOX.width;
  const py = (note.y / 100) * VENN_VIEWBOX.height;

  if (template === 'venn2') {
    const inA = isInsideCircle(px, py, VENN2_CIRCLES[0]);
    const inB = isInsideCircle(px, py, VENN2_CIRCLES[1]);
    if (inA && inB) return { id: 'both', label: 'Both' };
    if (inA) return { id: 'zone-0', label: label0 };
    if (inB) return { id: 'zone-1', label: label1 };
    return { id: 'outside', label: 'Outside' };
  }

  const inA = isInsideCircle(px, py, VENN3_CIRCLES[0]);
  const inB = isInsideCircle(px, py, VENN3_CIRCLES[1]);
  const inC = isInsideCircle(px, py, VENN3_CIRCLES[2]);
  const active: string[] = [];
  const activeIds: string[] = [];
  if (inA) {
    active.push(label0);
    activeIds.push('0');
  }
  if (inB) {
    active.push(label1);
    activeIds.push('1');
  }
  if (inC) {
    active.push(label2);
    activeIds.push('2');
  }
  if (active.length === 0) return { id: 'outside', label: 'Outside' };
  if (active.length === 3) return { id: 'all', label: 'All 3' };
  return { id: `zone-${activeIds.join('-')}`, label: active.join(' + ') };
};

export const getZoneCounts = (
  template: OrganizerTemplateId,
  board: OrganizerBoardData
): ZoneSummary[] => {
  const counts = new Map<string, ZoneSummary>();

  if (template === 'tchart') {
    counts.set('zone-0', { id: 'zone-0', label: board.titles[0] || DEFAULT_TITLES.tchart[0], count: 0 });
    counts.set('zone-1', { id: 'zone-1', label: board.titles[1] || DEFAULT_TITLES.tchart[1], count: 0 });
  } else if (template === 'kwl') {
    counts.set('zone-0', { id: 'zone-0', label: board.titles[0] || DEFAULT_TITLES.kwl[0], count: 0 });
    counts.set('zone-1', { id: 'zone-1', label: board.titles[1] || DEFAULT_TITLES.kwl[1], count: 0 });
    counts.set('zone-2', { id: 'zone-2', label: board.titles[2] || DEFAULT_TITLES.kwl[2], count: 0 });
  } else if (template === 'venn2') {
    counts.set('zone-0', { id: 'zone-0', label: board.titles[0] || DEFAULT_TITLES.venn2[0], count: 0 });
    counts.set('both', { id: 'both', label: 'Both', count: 0 });
    counts.set('zone-1', { id: 'zone-1', label: board.titles[1] || DEFAULT_TITLES.venn2[1], count: 0 });
  } else if (template === 'mindmap') {
    counts.set('zone-0', { id: 'zone-0', label: board.titles[0] || DEFAULT_TITLES.mindmap[0], count: 0 });
  }

  for (const note of board.notes) {
    const zone = classifyNoteZone(template, note, board.titles);
    const existing = counts.get(zone.id);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(zone.id, { id: zone.id, label: zone.label, count: 1 });
    }
  }

  return Array.from(counts.values());
};

export const buildExportRows = (
  template: OrganizerTemplateId,
  board: OrganizerBoardData
): Array<{ Zone: string; Idea: string }> =>
  board.notes.map((note) => {
    const zone = classifyNoteZone(template, note, board.titles);
    return { Zone: zone.label, Idea: note.text };
  });

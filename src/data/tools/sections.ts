import {
  Clock,
  Users,
  BookOpen,
  Dices,
  Settings2,
  Gamepad2,
  PenTool,
  Calculator,
  Brain,
  Beaker,
  Music,
  Library,
  LucideIcon,
} from 'lucide-react';
import type { MainTabMeta, SectionMeta } from './types';

export const SECTION_LIST: SectionMeta[] = [
  { name: 'Time & Scheduling', key: 'section.time', emoji: '⏰', icon: Clock, mainSection: 'Teacher Tools' },
  { name: 'Classroom Management', key: 'section.management', emoji: '🏫', icon: Users, mainSection: 'Teacher Tools' },
  { name: 'Teaching Aids', key: 'section.aids', emoji: '📚', icon: BookOpen, mainSection: 'Teacher Tools' },
  { name: 'Randomizers', key: 'section.randomizers', emoji: '🎲', icon: Dices, mainSection: 'Teacher Tools' },
  { name: 'Utilities', key: 'section.utilities', emoji: '🛠️', icon: Settings2, mainSection: 'Teacher Tools' },
  { name: 'Interactive Games', key: 'section.games', emoji: '🎮', icon: Gamepad2, mainSection: 'Classroom Games' },
  { name: 'Literacy', key: 'section.literacy', emoji: '✍️', icon: PenTool, mainSection: 'Student Tools' },
  { name: 'Math', key: 'section.math', emoji: '🔢', icon: Calculator, mainSection: 'Student Tools' },
  { name: 'Memory & Games', key: 'section.memory', emoji: '🧠', icon: Brain, mainSection: 'Student Tools' },
  { name: 'Science', key: 'section.science', emoji: '🧪', icon: Beaker, mainSection: 'Student Tools' },
  { name: 'Arts & Music', key: 'section.arts', emoji: '🎵', icon: Music, mainSection: 'Student Tools' },
  { name: 'Word Management', key: 'section.words', emoji: '📖', icon: Library },
];

export const sectionIcons: Record<string, LucideIcon> = Object.fromEntries(
  SECTION_LIST.map((s) => [s.name, s.icon])
);

export const sectionKeyMap: Record<string, string> = Object.fromEntries(
  SECTION_LIST.map((s) => [s.name, s.key])
);

export const sectionEmojis: Record<string, string> = Object.fromEntries(
  SECTION_LIST.map((s) => [s.name, s.emoji])
);

export const MAIN_TABS: MainTabMeta[] = [
  { id: 'Teacher Tools', labelId: 'nav.teacher_tools', color: 'primary' },
  { id: 'Classroom Games', labelId: 'nav.classroom_games', color: 'secondary' },
  { id: 'Student Tools', labelId: 'nav.student_tools', color: 'accent' },
];

export const matchesYearFilter = (yearRange: [number, number], selectedYear: string): boolean => {
  if (selectedYear === 'All') return true;
  const yearNum = selectedYear === 'Prep' ? 0 : parseInt(selectedYear, 10);
  return yearNum >= yearRange[0] && yearNum <= yearRange[1];
};

export const mainSections = MAIN_TABS.map((tab) => ({
  title: tab.id,
  subSections: SECTION_LIST.filter((s) => s.mainSection === tab.id).map((s) => ({
    name: s.name,
    emoji: s.emoji,
    icon: s.icon,
  })),
}));

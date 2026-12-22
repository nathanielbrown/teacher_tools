import { Clock, Timer, Hourglass, Dices, Coins, Loader, Palette, Activity, Users, CalendarDays, Award, Trophy, Sparkles, PieChart, Grid3X3, Volume2, QrCode, History, MoveRight, TrendingUp, Smile, Layers, Hash, Layout, Settings2, LayoutGrid, Pentagon, SquareStack, Armchair, PenTool, ClipboardList, BarChart3, Grid2X2, Disc, Presentation, Cloud } from 'lucide-react';
import type { Tool } from './types';
import { AnalogueDigitalClock } from '../../components/tools/timers/AnalogueDigitalClock';
import { StopWatch } from '../../components/tools/timers/StopWatch';
import { CountDown } from '../../components/tools/timers/CountDown';
import { ExamClock } from '../../components/tools/timers/ExamClock';
import { DailySchedule } from '../../components/tools/timers/DailySchedule';
import { EventCalendar } from '../../components/tools/timers/EventCalendar';
import { GroupMaker } from '../../components/tools/classroom/GroupMaker';
import { GroupScoreBoard } from '../../components/tools/classroom/GroupScoreBoard';
import { MarbleJar } from '../../components/tools/classroom/MarbleJar';
import { EmotionPicker } from '../../components/tools/classroom/EmotionPicker';
import { SoundLevel } from '../../components/tools/classroom/SoundLevel';
import { Tournaments } from '../../components/tools/classroom/Tournaments';
import { FractionTool } from '../../components/tools/math/FractionTool';
import { HundredsChart } from '../../components/tools/math/HundredsChart';
import { MABBlocks } from '../../components/tools/math/MABBlocks';
import { StoryStarters } from '../../components/tools/literacy/StoryStarters';
import { NumberLine } from '../../components/tools/math/NumberLine';
import { Abacus } from '../../components/tools/math/Abacus';
import { FractionWall } from '../../components/tools/math/FractionWall';
import { DiceRoller } from '../../components/tools/games/DiceRoller';
import { FlipCoin } from '../../components/tools/games/FlipCoin';
import { NumberSpinner } from '../../components/tools/games/NumberSpinner';
import { RandomGroupNameGenerator } from '../../components/tools/classroom/RandomGroupNameGenerator';
import { ColourPicker } from '../../components/tools/creative/ColourPicker';
import { Metronome } from '../../components/tools/creative/Metronome';
import { QRCodeGenerator } from '../../components/tools/creative/QRCodeGenerator';
import { WordBuilder } from '../../components/tools/literacy/WordBuilder';
import { GraphicOrganizer } from '../../components/tools/literacy/GraphicOrganizer';
import { FlashcardPresenter } from '../../components/tools/literacy/FlashcardPresenter';
import { Graph } from '../../components/tools/math/Graph';
import { Geoboard } from '../../components/tools/math/Geoboard';
import { Config } from '../../components/tools/classroom/Config';
import { NamePicker } from '../../components/tools/classroom/NamePicker';
import { BehaviourDiamond } from '../../components/tools/classroom/BehaviourDiamond';
import { StarChart } from '../../components/tools/classroom/StarChart';
import { SeatingPlan } from '../../components/tools/classroom/SeatingPlan';
import { Whiteboard } from '../../components/tools/creative/Whiteboard';
import { ClassJobs } from '../../components/tools/classroom/ClassJobs';
import { ClassPoll } from '../../components/tools/classroom/ClassPoll';
import { TenFrame } from '../../components/tools/math/TenFrame';
import { CustomSpinner } from '../../components/tools/games/CustomSpinner';
import { LessonBoard } from '../../components/tools/classroom/LessonBoard';
import { WordCloud } from '../../components/tools/literacy/WordCloud';

export const teacherTools: Tool[] = [
// Teacher Tools - Time & Scheduling
  { 
    id: 'clock', 
    name: 'Analogue Digital Clock', 
    icon: Clock, 
    emoji: '🕒', 
    mainSection: 'Teacher Tools', 
    section: 'Time & Scheduling', 
    color: '#ff4757', 
    yearRange: [0, 6],
    description: "Dual-Display Time Teaching Tool",
    component: AnalogueDigitalClock
  },
  { 
    id: 'stopwatch', 
    name: 'Stopwatch', 
    icon: Timer, 
    emoji: '⏱️', 
    mainSection: 'Teacher Tools', 
    section: 'Time & Scheduling', 
    color: '#2ed573', 
    yearRange: [0, 12],
    description: "Precision Timing Suite",
    component: StopWatch
  },
  { 
    id: 'countdown', 
    name: 'Countdown', 
    icon: Hourglass, 
    emoji: '⏳', 
    mainSection: 'Teacher Tools', 
    section: 'Time & Scheduling', 
    color: '#1e90ff', 
    yearRange: [0, 12],
    description: "Visual Time Management for Lessons",
    component: CountDown
  },
  { 
    id: 'examclock', 
    name: 'Exam Clock', 
    icon: History, 
    emoji: '📝', 
    mainSection: 'Teacher Tools', 
    section: 'Time & Scheduling', 
    color: '#ffa502', 
    yearRange: [7, 12],
    description: "Structured Timing for Formal Assessments",
    component: ExamClock
  },
  { 
    id: 'dailyschedule', 
    name: 'Daily Schedule', 
    icon: Clock, 
    emoji: '📅', 
    mainSection: 'Teacher Tools', 
    section: 'Time & Scheduling', 
    color: '#ff6b81', 
    yearRange: [0, 6],
    description: "Visual Routine & Time Management",
    component: DailySchedule
  },
  { 
    id: 'eventcalendar', 
    name: 'Event Calendar', 
    icon: CalendarDays, 
    emoji: '🗓️', 
    mainSection: 'Teacher Tools', 
    section: 'Time & Scheduling', 
    color: '#0ea5e9', 
    yearRange: [0, 12],
    description: "Track Milestones & Plan Activities",
    component: EventCalendar
  },
  
  // Teacher Tools - Classroom Management
  { 
    id: 'groupmaker', 
    name: 'Random Group Maker', 
    icon: Users, 
    emoji: '👥', 
    mainSection: 'Teacher Tools', 
    section: 'Classroom Management', 
    color: '#20bf6b', 
    yearRange: [0, 12],
    description: "Randomized student grouping engine",
    component: GroupMaker
  },
  { 
    id: 'groupscoreboard', 
    name: 'Group Score Board', 
    icon: Award, 
    emoji: '🏆', 
    mainSection: 'Teacher Tools', 
    section: 'Classroom Management', 
    color: '#fa8231', 
    yearRange: [0, 12],
    description: "Friendly Classroom Competition & Points Tracking",
    component: GroupScoreBoard
  },
  { 
    id: 'marblejar', 
    name: 'Marble Jar Reward', 
    icon: Trophy, 
    emoji: '⭐', 
    mainSection: 'Teacher Tools', 
    section: 'Classroom Management', 
    color: '#ff4757', 
    yearRange: [0, 6],
    description: "Behavioral Reward Simulation",
    component: MarbleJar
  },
  { 
    id: 'emotionpicker', 
    name: 'Emotion Picker', 
    icon: Smile, 
    emoji: '😊', 
    mainSection: 'Teacher Tools', 
    section: 'Classroom Management', 
    color: '#2ed573', 
    yearRange: [0, 6],
    description: "Check-in and Emotional Intelligence",
    component: EmotionPicker
  },
  { 
    id: 'soundlevel', 
    name: 'Sound Level', 
    icon: Volume2, 
    emoji: '🔊', 
    mainSection: 'Teacher Tools', 
    section: 'Classroom Management', 
    color: '#1e90ff', 
    yearRange: [0, 12],
    description: "Monitor Classroom Noise Levels Visually",
    component: SoundLevel
  },
  { 
    id: 'tournaments', 
    name: 'Tournaments', 
    icon: Trophy, 
    emoji: '🏆', 
    mainSection: 'Teacher Tools', 
    section: 'Classroom Management', 
    color: '#6366f1', 
    yearRange: [3, 12],
    description: "Multi-format Bracket & Ranking Engine",
    component: Tournaments
  },
  { 
    id: 'behaviourdiamond', 
    name: 'Behaviour Diamond', 
    icon: Sparkles, 
    emoji: '💎', 
    mainSection: 'Teacher Tools', 
    section: 'Classroom Management', 
    color: '#a855f7', 
    yearRange: [0, 8],
    description: "Visual choices and behavior tracking chart",
    component: BehaviourDiamond
  },
  { 
    id: 'starchart', 
    name: 'Star Chart', 
    icon: Award, 
    emoji: '⭐', 
    mainSection: 'Teacher Tools', 
    section: 'Classroom Management', 
    color: '#fbbf24', 
    yearRange: [0, 8],
    description: "Star reward store and student card customization board",
    component: StarChart
  },
  {
    id: 'seatingplan',
    name: 'Seating Plan',
    icon: Armchair,
    emoji: '🪑',
    mainSection: 'Teacher Tools',
    section: 'Classroom Management',
    color: '#06b6d4',
    yearRange: [0, 12],
    description: 'Arrange classroom desks, shuffle seats, and set pairing rules',
    component: SeatingPlan
  },

  // Teacher Tools - Teaching Aids
  { 
    id: 'fractiontool', 
    name: 'Fraction Tool', 
    icon: PieChart, 
    emoji: '🍕', 
    mainSection: 'Teacher Tools', 
    section: 'Teaching Aids', 
    color: '#a29bfe', 
    yearRange: [2, 8],
    description: "Interactive Part-Whole Relationship Model",
    component: FractionTool
  },
  { 
    id: 'hundredschart', 
    name: 'Hundreds Chart', 
    icon: Grid3X3, 
    emoji: '🔢', 
    mainSection: 'Teacher Tools', 
    section: 'Teaching Aids', 
    color: '#fab1a0', 
    yearRange: [0, 6],
    description: "Interactive base-10 exploration and pattern finding",
    component: HundredsChart
  },
  { 
    id: 'mabblocks', 
    name: 'MAB Blocks', 
    icon: Layers, 
    emoji: '🧊', 
    mainSection: 'Teacher Tools', 
    section: 'Teaching Aids', 
    color: '#ffeaa7', 
    yearRange: [0, 6],
    description: "Interactive Base-10 Place Value Simulation",
    component: MABBlocks
  },

  { 
    id: 'storystarters', 
    name: 'Story Starters', 
    icon: Sparkles, 
    emoji: '✍️', 
    mainSection: 'Teacher Tools', 
    section: 'Teaching Aids', 
    color: '#ff7675', 
    yearRange: [0, 12],
    description: "Creative Prompts for Narrative Writing",
    component: StoryStarters
  },
  { 
    id: 'numberline', 
    name: 'Number Line', 
    icon: MoveRight, 
    emoji: '📏', 
    mainSection: 'Teacher Tools', 
    section: 'Teaching Aids', 
    color: '#00cec9', 
    yearRange: [0, 12],
    description: "Visualize sequences, addition, and subtraction jumps",
    component: NumberLine
  },
  { 
    id: 'abacus', 
    name: 'Abacus', 
    icon: Hash, 
    emoji: '🧮', 
    mainSection: 'Teacher Tools', 
    section: 'Teaching Aids', 
    color: '#f43f5e', 
    yearRange: [0, 6],
    description: "Interactive base-10 calculation tool",
    component: Abacus
  },
  { 
    id: 'fractionwall', 
    name: 'Fraction Wall', 
    icon: Layout, 
    emoji: '🧱', 
    mainSection: 'Teacher Tools', 
    section: 'Teaching Aids', 
    color: '#a855f7', 
    yearRange: [2, 10],
    description: "Visual equivalence and comparison engine",
    component: FractionWall
  },
  
  // Teacher Tools - Randomizers
  { 
    id: 'diceroller', 
    name: 'Dice Roller', 
    icon: Dices, 
    emoji: '🎲', 
    mainSection: 'Teacher Tools', 
    section: 'Randomizers', 
    color: '#fa8231', 
    yearRange: [0, 12],
    description: "Multi-sided 3D Dice Laboratory",
    component: DiceRoller
  },
  { 
    id: 'flipcoin', 
    name: 'Flip Coin', 
    icon: Coins, 
    emoji: '🪙', 
    mainSection: 'Teacher Tools', 
    section: 'Randomizers', 
    color: '#2ed573', 
    yearRange: [0, 12],
    description: "Probability & Chance Simulator",
    component: FlipCoin
  },
  { 
    id: 'numberspinner', 
    name: 'Number Spinner', 
    icon: Loader, 
    emoji: '🎡', 
    mainSection: 'Teacher Tools', 
    section: 'Randomizers', 
    color: '#1e90ff', 
    yearRange: [0, 12],
    description: "Interactive Probability and Random Selection Wheel",
    component: NumberSpinner
  },
  { 
    id: 'groupnamegenerator', 
    name: 'Group Name Generator', 
    icon: Sparkles, 
    emoji: '✨', 
    mainSection: 'Teacher Tools', 
    section: 'Randomizers', 
    color: '#ff7675', 
    yearRange: [0, 12],
    description: "Creative and Inspiring Identity for Student Teams",
    component: RandomGroupNameGenerator
  },
  { 
    id: 'namepicker', 
    name: 'Name Picker', 
    icon: Loader, 
    emoji: '🎡', 
    mainSection: 'Teacher Tools', 
    section: 'Randomizers', 
    color: '#ff4757', 
    yearRange: [0, 12],
    description: "Random Student Selector with Wheel & List animations",
    component: NamePicker
  },
  
  // Teacher Tools - Utilities
  { 
    id: 'colourpicker', 
    name: 'Colour Picker', 
    icon: Palette, 
    emoji: '🎨', 
    mainSection: 'Teacher Tools', 
    section: 'Utilities', 
    color: '#ff6b81', 
    yearRange: [0, 12],
    description: "Digital Palette & Color Theory Explorer",
    component: ColourPicker
  },
  { 
    id: 'metronome', 
    name: 'Metronome', 
    icon: Activity, 
    emoji: '🎵', 
    mainSection: 'Teacher Tools', 
    section: 'Utilities', 
    color: '#20bf6b', 
    yearRange: [0, 12],
    description: "Precision Rhythmic & Timing Standard",
    component: Metronome
  },
  { 
    id: 'qrcodegenerator', 
    name: 'QR Code Generator', 
    icon: QrCode, 
    emoji: '📱', 
    mainSection: 'Teacher Tools', 
    section: 'Utilities', 
    color: '#2ed573', 
    yearRange: [5, 12],
    description: "Instant Digital Gateway & URL Encoder",
    component: QRCodeGenerator
  },
  { 
    id: 'config', 
    name: 'Config', 
    icon: Settings2, 
    emoji: '⚙️', 
    mainSection: 'Teacher Tools', 
    section: 'Utilities', 
    color: '#64748b', 
    yearRange: [0, 12],
    description: "System Settings & Class Management",
    component: Config,
    hidden: true
  },

  // Teacher Tools - Teaching Aids (additional)
  { 
    id: 'graph', 
    name: 'Graph', 
    icon: TrendingUp, 
    emoji: '📉', 
    mainSection: 'Teacher Tools', 
    section: 'Teaching Aids', 
    color: '#0984e3', 
    yearRange: [3, 12],
    description: "Explore coordinates and equations",
    component: Graph
  },
  // Duplicated Tools for Teachers & Students
  { 
    id: 'wordbuilder', 
    name: 'Word Builder', 
    icon: Sparkles, 
    emoji: '🧩', 
    mainSection: 'Teacher Tools', 
    section: 'Teaching Aids', 
    color: '#6366f1', 
    yearRange: [0, 4],
    description: "Phonemic Awareness & Syllabic Assembly",
    component: WordBuilder
  },
  {
    id: 'graphicorganizer',
    name: 'Graphic Organizer',
    icon: LayoutGrid,
    emoji: '🗂️',
    mainSection: 'Teacher Tools',
    section: 'Teaching Aids',
    color: '#0ea5e9',
    yearRange: [0, 12],
    description: 'Sort ideas with Venn, T-Chart, KWL, and Mind Map',
    component: GraphicOrganizer
  },
  {
    id: 'geoboard',
    name: 'Geoboard',
    icon: Pentagon,
    emoji: '📐',
    mainSection: 'Teacher Tools',
    section: 'Teaching Aids',
    color: '#10b981',
    yearRange: [1, 8],
    description: 'Stretch bands on pegs to make shapes and measure area',
    component: Geoboard
  },
  {
    id: 'flashcards',
    name: 'Flashcard Presenter',
    icon: SquareStack,
    emoji: '📇',
    mainSection: 'Teacher Tools',
    section: 'Teaching Aids',
    color: '#f59e0b',
    yearRange: [0, 12],
    description: 'Big-screen tap-to-flip cards using your word lists',
    component: FlashcardPresenter
  },
  {
    id: 'whiteboard',
    name: 'Interactive Whiteboard',
    icon: PenTool,
    emoji: '🎨',
    mainSection: 'Teacher Tools',
    section: 'Teaching Aids',
    color: '#3b82f6',
    yearRange: [0, 12],
    description: 'Draw and annotate on blank, grid, lined, dot, or music boards',
    component: Whiteboard
  },
  {
    id: 'tenframe',
    name: 'Ten Frame & Rekenrek',
    icon: Grid2X2,
    emoji: '🔴',
    mainSection: 'Teacher Tools',
    section: 'Teaching Aids',
    color: '#ef4444',
    yearRange: [0, 3],
    description: 'Explore counting, subitizing, and number bonds to 10 and 20',
    component: TenFrame
  },
  {
    id: 'classjobs',
    name: 'Class Jobs',
    icon: ClipboardList,
    emoji: '🧹',
    mainSection: 'Teacher Tools',
    section: 'Classroom Management',
    color: '#14b8a6',
    yearRange: [0, 8],
    description: 'Assign and fairly rotate daily classroom helper jobs',
    component: ClassJobs
  },
  {
    id: 'classpoll',
    name: 'Live Class Poll',
    icon: BarChart3,
    emoji: '📊',
    mainSection: 'Teacher Tools',
    section: 'Classroom Management',
    color: '#8b5cf6',
    yearRange: [0, 12],
    description: 'Run live class votes with bar charts, tallies, and pictographs',
    component: ClassPoll
  },
  {
    id: 'customspinner',
    name: 'Custom Text Spinner',
    icon: Disc,
    emoji: '🎯',
    mainSection: 'Teacher Tools',
    section: 'Randomizers',
    color: '#ec4899',
    yearRange: [0, 12],
    description: 'Spin a custom wheel of topics, rewards, or activities',
    component: CustomSpinner
  },
  {
    id: 'lessonboard',
    name: 'Lesson Instructions Board',
    icon: Presentation,
    emoji: '📋',
    mainSection: 'Teacher Tools',
    section: 'Utilities',
    color: '#f97316',
    yearRange: [0, 12],
    description: 'Project lesson goals, checklists, Now & Next, or big messages',
    component: LessonBoard
  },
  {
    id: 'wordcloud',
    name: 'Word Cloud',
    icon: Cloud,
    emoji: '☁️',
    mainSection: 'Teacher Tools',
    section: 'Teaching Aids',
    color: '#0ea5e9',
    yearRange: [0, 12],
    description: 'Turn pasted text or a web page into a shaped word cloud',
    component: WordCloud
  },
];

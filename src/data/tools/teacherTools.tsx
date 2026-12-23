import { Clock, Timer, Hourglass, Dices, Coins, Users, CalendarDays, Trophy, PieChart, Grid3X3, Volume2, QrCode, Smile, Settings2, Armchair, SquareStack, Presentation, Cloud, ClipboardClock, CalendarClock, Medal, CirclePile, Gem, Star, BrushCleaning, Vote, Boxes, Feather, Ruler, SlidersHorizontal, BrickWall, ChartSpline, WholeWord, Network, VectorSquare, Brush, GripHorizontal, LoaderPinwheel, Tags, UserRoundSearch, FerrisWheel, Pipette, Metronome as MetronomeIcon } from 'lucide-react';
import type { Tool } from './types';
import { lazyTool } from './lazyTool';

const AnalogueDigitalClock = lazyTool(() => import('../../components/tools/timers/AnalogueDigitalClock'), 'AnalogueDigitalClock');
const StopWatch = lazyTool(() => import('../../components/tools/timers/StopWatch'), 'StopWatch');
const CountDown = lazyTool(() => import('../../components/tools/timers/CountDown'), 'CountDown');
const ExamClock = lazyTool(() => import('../../components/tools/timers/ExamClock'), 'ExamClock');
const DailySchedule = lazyTool(() => import('../../components/tools/timers/DailySchedule'), 'DailySchedule');
const EventCalendar = lazyTool(() => import('../../components/tools/timers/EventCalendar'), 'EventCalendar');
const GroupMaker = lazyTool(() => import('../../components/tools/classroom/GroupMaker'), 'GroupMaker');
const GroupScoreBoard = lazyTool(() => import('../../components/tools/classroom/GroupScoreBoard'), 'GroupScoreBoard');
const MarbleJar = lazyTool(() => import('../../components/tools/classroom/MarbleJar'), 'MarbleJar');
const EmotionPicker = lazyTool(() => import('../../components/tools/classroom/EmotionPicker'), 'EmotionPicker');
const SoundLevel = lazyTool(() => import('../../components/tools/classroom/SoundLevel'), 'SoundLevel');
const Tournaments = lazyTool(() => import('../../components/tools/classroom/Tournaments'), 'Tournaments');
const FractionTool = lazyTool(() => import('../../components/tools/math/FractionTool'), 'FractionTool');
const HundredsChart = lazyTool(() => import('../../components/tools/math/HundredsChart'), 'HundredsChart');
const MABBlocks = lazyTool(() => import('../../components/tools/math/MABBlocks'), 'MABBlocks');
const StoryStarters = lazyTool(() => import('../../components/tools/literacy/StoryStarters'), 'StoryStarters');
const NumberLine = lazyTool(() => import('../../components/tools/math/NumberLine'), 'NumberLine');
const Abacus = lazyTool(() => import('../../components/tools/math/Abacus'), 'Abacus');
const FractionWall = lazyTool(() => import('../../components/tools/math/FractionWall'), 'FractionWall');
const DiceRoller = lazyTool(() => import('../../components/tools/games/DiceRoller'), 'DiceRoller');
const FlipCoin = lazyTool(() => import('../../components/tools/games/FlipCoin'), 'FlipCoin');
const NumberSpinner = lazyTool(() => import('../../components/tools/games/NumberSpinner'), 'NumberSpinner');
const RandomGroupNameGenerator = lazyTool(() => import('../../components/tools/classroom/RandomGroupNameGenerator'), 'RandomGroupNameGenerator');
const ColourPicker = lazyTool(() => import('../../components/tools/creative/ColourPicker'), 'ColourPicker');
const Metronome = lazyTool(() => import('../../components/tools/creative/Metronome'), 'Metronome');
const QRCodeGenerator = lazyTool(() => import('../../components/tools/creative/QRCodeGenerator'), 'QRCodeGenerator');
const WordBuilder = lazyTool(() => import('../../components/tools/literacy/WordBuilder'), 'WordBuilder');
const GraphicOrganizer = lazyTool(() => import('../../components/tools/literacy/GraphicOrganizer'), 'GraphicOrganizer');
const FlashcardPresenter = lazyTool(() => import('../../components/tools/literacy/FlashcardPresenter'), 'FlashcardPresenter');
const Graph = lazyTool(() => import('../../components/tools/math/Graph'), 'Graph');
const Geoboard = lazyTool(() => import('../../components/tools/math/Geoboard'), 'Geoboard');
const Config = lazyTool(() => import('../../components/tools/classroom/Config'), 'Config');
const NamePicker = lazyTool(() => import('../../components/tools/classroom/NamePicker'), 'NamePicker');
const BehaviourDiamond = lazyTool(() => import('../../components/tools/classroom/BehaviourDiamond'), 'BehaviourDiamond');
const StarChart = lazyTool(() => import('../../components/tools/classroom/StarChart'), 'StarChart');
const SeatingPlan = lazyTool(() => import('../../components/tools/classroom/SeatingPlan'), 'SeatingPlan');
const Whiteboard = lazyTool(() => import('../../components/tools/creative/Whiteboard'), 'Whiteboard');
const ClassJobs = lazyTool(() => import('../../components/tools/classroom/ClassJobs'), 'ClassJobs');
const ClassPoll = lazyTool(() => import('../../components/tools/classroom/ClassPoll'), 'ClassPoll');
const TenFrame = lazyTool(() => import('../../components/tools/math/TenFrame'), 'TenFrame');
const CustomSpinner = lazyTool(() => import('../../components/tools/games/CustomSpinner'), 'CustomSpinner');
const LessonBoard = lazyTool(() => import('../../components/tools/classroom/LessonBoard'), 'LessonBoard');
const WordCloud = lazyTool(() => import('../../components/tools/literacy/WordCloud'), 'WordCloud');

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
    icon: ClipboardClock, 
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
    icon: CalendarClock, 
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
    icon: Medal, 
    emoji: '🏅', 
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
    icon: CirclePile, 
    emoji: '🫙', 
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
    icon: Gem, 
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
    icon: Star, 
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
    icon: Boxes, 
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
    icon: Feather, 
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
    icon: Ruler, 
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
    icon: SlidersHorizontal, 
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
    icon: BrickWall, 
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
    icon: LoaderPinwheel, 
    emoji: '🎰', 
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
    icon: Tags, 
    emoji: '🏷️', 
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
    icon: UserRoundSearch, 
    emoji: '🎟️', 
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
    icon: Pipette, 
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
    icon: MetronomeIcon, 
    emoji: '🥁', 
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
    icon: ChartSpline, 
    emoji: '📈', 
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
    icon: WholeWord, 
    emoji: '🔤', 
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
    icon: Network,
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
    icon: VectorSquare,
    emoji: '🔷',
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
    icon: Brush,
    emoji: '🖌️',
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
    icon: GripHorizontal,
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
    icon: BrushCleaning,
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
    icon: Vote,
    emoji: '🗳️',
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
    icon: FerrisWheel,
    emoji: '🎡',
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

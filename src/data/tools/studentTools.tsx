import { Gamepad2, Zap, Banknote, Minus, X, Divide, Search, Rocket, Music, ArrowDownUp, Droplets, Target, Scale, Theater, Footprints, Snowflake, Cog, Wind, Anchor, Table2, SpellCheck, PencilLine, TableCellsSplit, Keyboard, TextQuote, Sparkles, Waypoints, ThermometerSun, Trees, Weight, AudioWaveform, CircleDot, CircuitBoard, Lightbulb, Orbit, LensConvex, Table, Plus, Bubbles, Binary, ChartArea, Origami, Watch, SquareDashed, PackageOpen, ChartScatter, SmilePlus, Equal, ClockFading, DraftingCompass, Pyramid, Hash, PawPrint, GitCommitHorizontal } from 'lucide-react';
import type { Tool } from './types';
import { lazyTool } from './lazyTool';

const Spelling = lazyTool(() => import('../../components/tools/literacy/Spelling'), 'Spelling');
const LetterTracing = lazyTool(() => import('../../components/tools/literacy/LetterTracing'), 'LetterTracing');
const FindTheWord = lazyTool(() => import('../../components/tools/literacy/FindTheWord'), 'FindTheWord');
const Crossword = lazyTool(() => import('../../components/tools/literacy/Crossword'), 'Crossword');
const TypingGame = lazyTool(() => import('../../components/tools/literacy/TypingGame'), 'TypingGame');
const LearnLines = lazyTool(() => import('../../components/tools/literacy/LearnLines'), 'LearnLines');
const SentenceBuilder = lazyTool(() => import('../../components/tools/literacy/SentenceBuilder'), 'SentenceBuilder');
const ReactionTime = lazyTool(() => import('../../components/tools/games/ReactionTime'), 'ReactionTime');
const ChemicalFireworks = lazyTool(() => import('../../components/tools/science/ChemicalFireworks'), 'ChemicalFireworks');
const MolecularModels = lazyTool(() => import('../../components/tools/science/MolecularModels'), 'MolecularModels');
const ThermalConduction = lazyTool(() => import('../../components/tools/science/ThermalConduction'), 'ThermalConduction');
const RoomConvection = lazyTool(() => import('../../components/tools/science/RoomConvection'), 'RoomConvection');
const EcosystemSimulation = lazyTool(() => import('../../components/tools/science/EcosystemSimulation'), 'EcosystemSimulation');
const SpringScales = lazyTool(() => import('../../components/tools/science/SpringScales'), 'SpringScales');
const InkDiffusion = lazyTool(() => import('../../components/tools/science/InkDiffusion'), 'InkDiffusion');
const StandingWaveSynthesis = lazyTool(() => import('../../components/tools/science/StandingWaveSynthesis'), 'StandingWaveSynthesis');
const GearSimulator = lazyTool(() => import('../../components/tools/science/GearSimulator'), 'GearSimulator');
const PulleySimulator = lazyTool(() => import('../../components/tools/science/PulleySimulator'), 'PulleySimulator');
const LogicGateSimulator = lazyTool(() => import('../../components/tools/science/LogicGateSimulator'), 'LogicGateSimulator');
const SinkOrFloat = lazyTool(() => import('../../components/tools/science/SinkOrFloat'), 'SinkOrFloat');
const CircuitsBuilder = lazyTool(() => import('../../components/tools/science/CircuitsBuilder'), 'CircuitsBuilder');
const PeriodicTable = lazyTool(() => import('../../components/tools/science/PeriodicTable'), 'PeriodicTable');
const BohrAtom = lazyTool(() => import('../../components/tools/science/BohrAtom'), 'BohrAtom');
const KinematicsLab = lazyTool(() => import('../../components/tools/science/KinematicsLab'), 'KinematicsLab');
const RayOptics = lazyTool(() => import('../../components/tools/science/RayOptics'), 'RayOptics');
const PoolGame = lazyTool(() => import('../../components/tools/games/PoolGame'), 'PoolGame');
const TimesTable = lazyTool(() => import('../../components/tools/math/TimesTable'), 'TimesTable');
const MoneyTool = lazyTool(() => import('../../components/tools/math/MoneyTool'), 'MoneyTool');
const MissingAddition = lazyTool(() => import('../../components/tools/math/MissingAddition'), 'MissingAddition');
const MissingSubtraction = lazyTool(() => import('../../components/tools/math/MissingSubtraction'), 'MissingSubtraction');
const MissingMultiplication = lazyTool(() => import('../../components/tools/math/MissingMultiplication'), 'MissingMultiplication');
const MissingDivision = lazyTool(() => import('../../components/tools/math/MissingDivision'), 'MissingDivision');
const MarbleCounting = lazyTool(() => import('../../components/tools/math/MarbleCounting'), 'MarbleCounting');
const BinaryNumbers = lazyTool(() => import('../../components/tools/math/BinaryNumbers'), 'BinaryNumbers');
const BalanceEquations = lazyTool(() => import('../../components/tools/math/BalanceEquations'), 'BalanceEquations');
const GaltonBoard = lazyTool(() => import('../../components/tools/math/GaltonBoard'), 'GaltonBoard');
const TangramBuilder = lazyTool(() => import('../../components/tools/math/TangramBuilder'), 'TangramBuilder');
const TellingTime = lazyTool(() => import('../../components/tools/math/TellingTime'), 'TellingTime');
const AreaPerimeterGrid = lazyTool(() => import('../../components/tools/math/AreaPerimeterGrid'), 'AreaPerimeterGrid');
const FoldingNets = lazyTool(() => import('../../components/tools/math/FoldingNets'), 'FoldingNets');
const StatisticsExplorer = lazyTool(() => import('../../components/tools/math/StatisticsExplorer'), 'StatisticsExplorer');
const SimonGame = lazyTool(() => import('../../components/tools/games/SimonGame'), 'SimonGame');
const EmojiMatch = lazyTool(() => import('../../components/tools/games/EmojiMatch'), 'EmojiMatch');
const MathMatch = lazyTool(() => import('../../components/tools/games/MathMatch'), 'MathMatch');
const GuessTime = lazyTool(() => import('../../components/tools/games/GuessTime'), 'GuessTime');
const GuessAngle = lazyTool(() => import('../../components/tools/games/GuessAngle'), 'GuessAngle');
const TargetNumber = lazyTool(() => import('../../components/tools/games/TargetNumber'), 'TargetNumber');
const TowersOfHanoi = lazyTool(() => import('../../components/tools/games/TowersOfHanoi'), 'TowersOfHanoi');
const BridgeCrossing = lazyTool(() => import('../../components/tools/games/BridgeCrossing'), 'BridgeCrossing');
const Sudoku = lazyTool(() => import('../../components/tools/games/Sudoku'), 'Sudoku');
const ClassRex = lazyTool(() => import('../../components/tools/games/ClassRex'), 'ClassRex');
const SongMaker = lazyTool(() => import('../../components/tools/creative/SongMaker'), 'SongMaker');
const SnowflakeMaker = lazyTool(() => import('../../components/tools/creative/SnowflakeMaker'), 'SnowflakeMaker');
const TimelineBuilder = lazyTool(() => import('../../components/tools/creative/TimelineBuilder'), 'TimelineBuilder');

export const studentTools: Tool[] = [
// Student Tools - Literacy
  { 
    id: 'spelling', 
    name: 'Spelling', 
    icon: SpellCheck, 
    emoji: '🐝', 
    mainSection: 'Student Tools', 
    section: 'Literacy', 
    color: '#ff4757', 
    yearRange: [1, 8],
    description: "Interactive Spelling Practice & Testing",
    component: Spelling
  },
  { 
    id: 'lettertracing', 
    name: 'Letter Tracing', 
    icon: PencilLine, 
    emoji: '✏️', 
    mainSection: 'Student Tools', 
    section: 'Literacy', 
    color: '#1e90ff', 
    yearRange: [0, 2],
    description: "Fine Motor & Grapheme Formation Guide",
    component: LetterTracing
  },
  { 
    id: 'findtheword', 
    name: 'Find The Word', 
    icon: Search, 
    emoji: '🔍', 
    mainSection: 'Student Tools', 
    section: 'Literacy', 
    color: '#ffa502', 
    yearRange: [1, 6],
    description: "Dynamic Word Search & Pattern Recognition",
    component: FindTheWord
  },
  { 
    id: 'crossword', 
    name: 'Crossword', 
    icon: TableCellsSplit, 
    emoji: '🧩', 
    mainSection: 'Student Tools', 
    section: 'Literacy', 
    color: '#a29bfe', 
    yearRange: [2, 12],
    description: "Contextual Vocabulary & Semantic Solving",
    component: Crossword
  },
  { 
    id: 'typinggame', 
    name: 'Typing Game', 
    icon: Keyboard, 
    emoji: '⌨️', 
    mainSection: 'Student Tools', 
    section: 'Literacy', 
    color: '#ff6b81', 
    yearRange: [2, 12],
    description: "WPM Analytics & Character Precision Trainer",
    component: TypingGame
  },
  { 
    id: 'learnlines', 
    name: 'Learn Lines', 
    icon: Theater, 
    emoji: '🎭', 
    mainSection: 'Student Tools', 
    section: 'Literacy', 
    color: '#8b5cf6', 
    yearRange: [3, 12],
    description: 'Practice and learn play lines with voice cues',
    component: LearnLines
  },
  {
    id: 'sentencebuilder',
    name: 'Sentence Builder',
    icon: TextQuote,
    emoji: '💬',
    mainSection: 'Student Tools',
    section: 'Literacy',
    color: '#8b5cf6',
    yearRange: [1, 8],
    description: 'Build colour-coded sentences, unscramble puzzles, and identify parts of speech',
    component: SentenceBuilder,
  },
  
  // Student Tools - Science
  { 
    id: 'reactiontime', 
    name: 'Reaction Time', 
    icon: Zap, 
    emoji: '⚡', 
    mainSection: 'Student Tools', 
    section: 'Science', 
    color: '#20bf6b', 
    yearRange: [3, 12],
    description: "Measure and Analyze Response Speed",
    component: ReactionTime
  },
  { 
    id: 'chemicalfireworks', 
    name: 'Chemical Fireworks', 
    icon: Sparkles, 
    emoji: '🎆', 
    mainSection: 'Student Tools', 
    section: 'Science', 
    color: '#fa8231', 
    yearRange: [3, 12],
    description: "Atomic Emission & Spectrometry Lab",
    component: ChemicalFireworks
  },
  {
    id: 'molecularmodels',
    name: 'Molecular Models',
    icon: Waypoints,
    emoji: '🧬',
    mainSection: 'Student Tools',
    section: 'Science',
    color: '#8b5cf6',
    yearRange: [4, 12],
    description: 'Build molecules from atoms and explore them in different views',
    component: MolecularModels,
  },
  { 
    id: 'thermalconduction', 
    name: 'Thermal Conduction', 
    icon: ThermometerSun, 
    emoji: '🌡️', 
    mainSection: 'Student Tools', 
    section: 'Science', 
    color: '#ff4757', 
    yearRange: [5, 12],
    description: "Heat Transfer & Thermodynamics Simulation",
    component: ThermalConduction
  },
  {
    id: 'roomconvection',
    name: 'Room Convection',
    icon: Wind,
    emoji: '🌬️',
    mainSection: 'Student Tools',
    section: 'Science',
    color: '#0ea5e9',
    yearRange: [3, 12],
    description: 'Explore how air conditioners and stoves move warm and cool air',
    component: RoomConvection,
  },
  { 
    id: 'ecosystem', 
    name: 'Ecosystem', 
    icon: Trees, 
    emoji: '🌳', 
    mainSection: 'Student Tools', 
    section: 'Science', 
    color: '#2ed573', 
    yearRange: [5, 12],
    description: "Biological Interdependence & Population Dynamics",
    component: EcosystemSimulation
  },
  { 
    id: 'springscales', 
    name: 'Spring Scales', 
    icon: Weight, 
    emoji: '🪝', 
    mainSection: 'Student Tools', 
    section: 'Science', 
    color: '#6366f1', 
    yearRange: [3, 10],
    description: "Hooke's Law & Force Measurement Lab",
    component: SpringScales
  },
  { 
    id: 'inkdiffusion', 
    name: 'Ink Diffusion', 
    icon: Droplets, 
    emoji: '💧', 
    mainSection: 'Student Tools', 
    section: 'Science', 
    color: '#6366f1', 
    yearRange: [3, 10],
    description: "Molecular Motion & Concentration Gradients",
    component: InkDiffusion
  },
  { 
    id: 'standingwave', 
    name: 'Standing Wave', 
    icon: AudioWaveform, 
    emoji: '🌊', 
    mainSection: 'Student Tools', 
    section: 'Science', 
    color: '#3b82f6', 
    yearRange: [7, 12],
    description: "Wave Mechanics & Frequency Simulation",
    component: StandingWaveSynthesis
  },
  { 
    id: 'poolgame', 
    name: 'Pool Game', 
    icon: CircleDot, 
    emoji: '🎱', 
    mainSection: 'Student Tools', 
    section: 'Science', 
    color: '#27ae60', 
    yearRange: [3, 12],
    description: "Physics-Based Collision & Momentum Lab",
    component: PoolGame
  },
  {
    id: 'gearsimulator',
    name: 'Gear Simulator',
    icon: Cog,
    emoji: '⚙️',
    mainSection: 'Student Tools',
    section: 'Science',
    color: '#f59e0b',
    yearRange: [1, 10],
    description: 'Build gear trains and explore speed and direction',
    component: GearSimulator,
  },
  {
    id: 'pulleysimulator',
    name: 'Pulley Simulator',
    icon: ArrowDownUp,
    emoji: '🏗️',
    mainSection: 'Student Tools',
    section: 'Science',
    color: '#0ea5e9',
    yearRange: [2, 10],
    description: 'Lift loads with pulleys and compare force and distance',
    component: PulleySimulator,
  },
  {
    id: 'logicgates',
    name: 'Logic Gates',
    icon: CircuitBoard,
    emoji: '🔌',
    mainSection: 'Student Tools',
    section: 'Science',
    color: '#6366f1',
    yearRange: [4, 12],
    description: 'Build logic gate circuits, test inputs, and explore truth tables',
    component: LogicGateSimulator,
  },
  {
    id: 'sinkorfloat',
    name: 'Sink or Float',
    icon: Anchor,
    emoji: '⚓',
    mainSection: 'Student Tools',
    section: 'Science',
    color: '#0284c7',
    yearRange: [0, 6],
    description: 'Predict, drop everyday objects into different liquids, and explore buoyancy and density',
    component: SinkOrFloat,
  },
  {
    id: 'circuits',
    name: 'Circuits Builder',
    icon: Lightbulb,
    emoji: '💡',
    mainSection: 'Student Tools',
    section: 'Science',
    color: '#f59e0b',
    yearRange: [3, 12],
    description: 'Build simple or Ohm’s Law circuits with bulbs, switches, resistors, and meters',
    component: CircuitsBuilder,
  },
  {
    id: 'periodictable',
    name: 'Interactive Periodic Table',
    icon: Table2,
    emoji: '🧪',
    mainSection: 'Student Tools',
    section: 'Science',
    color: '#14b8a6',
    yearRange: [5, 12],
    description: 'Explore all 118 elements, periodic trends, states of matter, and element quizzes',
    component: PeriodicTable,
  },
  {
    id: 'bohratom',
    name: 'Bohr Atom Builder',
    icon: Orbit,
    emoji: '⚛️',
    mainSection: 'Student Tools',
    section: 'Science',
    color: '#6366f1',
    yearRange: [5, 12],
    description: 'Build atoms, isotopes, and ions with interactive electron shells and challenges',
    component: BohrAtom,
  },
  {
    id: 'kinematics',
    name: 'Kinematics Lab',
    icon: Rocket,
    emoji: '🚀',
    mainSection: 'Student Tools',
    section: 'Science',
    color: '#f97316',
    yearRange: [8, 12],
    description: 'Explore projectile trajectories, velocity vectors, and 1D SUVAT motion graphs',
    component: KinematicsLab,
  },
  {
    id: 'rayoptics',
    name: 'Ray Optics Bench',
    icon: LensConvex,
    emoji: '🔦',
    mainSection: 'Student Tools',
    section: 'Science',
    color: '#8b5cf6',
    yearRange: [7, 12],
    description: 'Trace principal rays through lenses and mirrors, and explore Snell’s Law refraction',
    component: RayOptics,
  },
  
  // Student Tools - Math
  { 
    id: 'timestable', 
    name: 'Times Table', 
    icon: Table, 
    emoji: '💯', 
    mainSection: 'Student Tools', 
    section: 'Math', 
    color: '#ffa502', 
    yearRange: [2, 6],
    description: "Multi-modal Rote & Recall Mastery",
    component: TimesTable
  },
  { 
    id: 'moneytool', 
    name: 'Money Tool', 
    icon: Banknote, 
    emoji: '💵', 
    mainSection: 'Student Tools', 
    section: 'Math', 
    color: '#a29bfe', 
    yearRange: [1, 6],
    description: "Financial Literacy & Change-making Simulation",
    component: MoneyTool
  },
  { 
    id: 'missingaddition', 
    name: 'Missing Addition', 
    icon: Plus, 
    emoji: '➕', 
    mainSection: 'Student Tools', 
    section: 'Math', 
    color: '#ff6b81', 
    yearRange: [0, 4],
    description: "Algebraic Thinking & Number Bond Recall",
    component: MissingAddition
  },
  { 
    id: 'missingsubtraction', 
    name: 'Missing Subtraction', 
    icon: Minus, 
    emoji: '➖', 
    mainSection: 'Student Tools', 
    section: 'Math', 
    color: '#20bf6b', 
    yearRange: [0, 4],
    description: "Algebraic Thinking & Number Bond Recall",
    component: MissingSubtraction
  },
  { 
    id: 'missingmultiplication', 
    name: 'Missing Multiplication', 
    icon: X, 
    emoji: '✖️', 
    mainSection: 'Student Tools', 
    section: 'Math', 
    color: '#fa8231', 
    yearRange: [2, 6],
    description: "Algebraic Thinking & Multiplication Fact Mastery",
    component: MissingMultiplication
  },
  { 
    id: 'missingdivision', 
    name: 'Missing Division', 
    icon: Divide, 
    emoji: '➗', 
    mainSection: 'Student Tools', 
    section: 'Math', 
    color: '#ff4757', 
    yearRange: [2, 6],
    description: "Algebraic Thinking & Division Fact Mastery",
    component: MissingDivision
  },
  { 
    id: 'marblecounting', 
    name: 'Marble Counting', 
    icon: Bubbles, 
    emoji: '🔮', 
    mainSection: 'Student Tools', 
    section: 'Math', 
    color: '#2ed573', 
    yearRange: [0, 2],
    description: "Subitizing & Early Counting Foundations",
    component: MarbleCounting
  },
  { 
    id: 'binarynumbers', 
    name: 'Binary Numbers', 
    icon: Binary, 
    emoji: '💻', 
    mainSection: 'Student Tools', 
    section: 'Math', 
    color: '#1e90ff', 
    yearRange: [5, 12],
    description: "Learn how binary numbers work",
    component: BinaryNumbers
  },
  { 
    id: 'balanceequations', 
    name: 'Balance Equations', 
    icon: Scale, 
    emoji: '⚖️', 
    mainSection: 'Student Tools', 
    section: 'Math', 
    color: '#6366f1', 
    yearRange: [4, 10],
    description: "Algebraic Reasoning & Mathematical Equality",
    component: BalanceEquations
  },
  {
    id: 'galtonboard',
    name: 'Galton Board',
    icon: ChartArea,
    emoji: '🔔',
    mainSection: 'Student Tools',
    section: 'Math',
    color: '#0ea5e9',
    yearRange: [4, 12],
    description: 'Drop beads through pegs to explore the binomial distribution',
    component: GaltonBoard
  },
  {
    id: 'tangram',
    name: 'Tangram Builder',
    icon: Origami,
    emoji: '🔶',
    mainSection: 'Student Tools',
    section: 'Math',
    color: '#f97316',
    yearRange: [0, 8],
    description: 'Arrange the 7 classic shapes to solve puzzles or build your own designs',
    component: TangramBuilder
  },
  {
    id: 'tellingtime',
    name: 'Telling Time Practice',
    icon: Watch,
    emoji: '⌚',
    mainSection: 'Student Tools',
    section: 'Math',
    color: '#0ea5e9',
    yearRange: [0, 5],
    description: 'Read clocks, drag hands to set times, and solve elapsed-time challenges',
    component: TellingTime
  },
  {
    id: 'areaperimeter',
    name: 'Area & Perimeter Grid',
    icon: SquareDashed,
    emoji: '🟦',
    mainSection: 'Student Tools',
    section: 'Math',
    color: '#10b981',
    yearRange: [2, 8],
    description: 'Paint shapes on a grid to explore area, perimeter, and multiplication arrays',
    component: AreaPerimeterGrid
  },
  {
    id: 'foldingnets',
    name: '3D Shapes & Folding Nets',
    icon: PackageOpen,
    emoji: '📦',
    mainSection: 'Student Tools',
    section: 'Math',
    color: '#6366f1',
    yearRange: [3, 10],
    description: 'Fold 2D nets into 3D shapes, explore Euler’s formula, and test cube nets',
    component: FoldingNets
  },
  {
    id: 'statsexplorer',
    name: 'Statistics Explorer',
    icon: ChartScatter,
    emoji: '📊',
    mainSection: 'Student Tools',
    section: 'Math',
    color: '#0ea5e9',
    yearRange: [6, 12],
    description: 'Explore mean, median, quartiles, outliers, and spread across synchronized plots',
    component: StatisticsExplorer,
  },
  
  // Student Tools - Memory & Games
  { 
    id: 'simongame', 
    name: 'Simon Game', 
    icon: Gamepad2, 
    emoji: '🧠', 
    mainSection: 'Student Tools', 
    section: 'Memory & Games', 
    color: '#ffa502', 
    yearRange: [0, 12],
    description: "Pattern Recall & Sequencial Memory Trainer",
    component: SimonGame
  },
  { 
    id: 'emojimatch', 
    name: 'Emoji Match', 
    icon: SmilePlus, 
    emoji: '🃏', 
    mainSection: 'Student Tools', 
    section: 'Memory & Games', 
    color: '#a29bfe', 
    yearRange: [0, 8],
    description: "Visual Memory & Pattern Recognition Lab",
    component: EmojiMatch
  },
  {
    id: 'mathmatch',
    name: 'Math Match',
    icon: Equal,
    emoji: '🟰',
    mainSection: 'Student Tools',
    section: 'Memory & Games',
    color: '#10b981',
    yearRange: [0, 8],
    description: 'Match each math calculation with its answer',
    component: MathMatch,
  },
  {
    id: 'guesstime',
    name: 'Guess Time',
    icon: ClockFading,
    emoji: '⌛',
    mainSection: 'Student Tools',
    section: 'Memory & Games',
    color: '#8b5cf6',
    yearRange: [0, 12],
    description: 'Count the hidden seconds and see whose guess is closest',
    component: GuessTime,
  },
  {
    id: 'guessangle',
    name: 'Guess Angle',
    icon: DraftingCompass,
    emoji: '📐',
    mainSection: 'Student Tools',
    section: 'Memory & Games',
    color: '#f59e0b',
    yearRange: [2, 12],
    description: 'Estimate the angle size in degrees and find the closest guess',
    component: GuessAngle,
  },
  {
    id: 'targetnumber',
    name: 'Target Number',
    icon: Target,
    emoji: '🎯',
    mainSection: 'Student Tools',
    section: 'Memory & Games',
    color: '#0fb9b1',
    yearRange: [2, 12],
    description: 'Reach the target using the number tiles',
    component: TargetNumber,
  },
  {
    id: 'towersofhanoi',
    name: 'Towers of Hanoi',
    icon: Pyramid,
    emoji: '🗼',
    mainSection: 'Student Tools',
    section: 'Memory & Games',
    color: '#8b5cf6',
    yearRange: [2, 12],
    description: 'Move the stack of rings to the last pole',
    component: TowersOfHanoi,
  },
  {
    id: 'bridgecrossing',
    name: 'Bridge Crossing',
    icon: Footprints,
    emoji: '🦊',
    mainSection: 'Student Tools',
    section: 'Memory & Games',
    color: '#f97316',
    yearRange: [1, 10],
    description: 'Carry the fox, chicken, and food safely across the bridge',
    component: BridgeCrossing,
  },
  { 
    id: 'sudoku', 
    name: 'Sudoku', 
    icon: Hash, 
    emoji: '#️⃣', 
    mainSection: 'Student Tools', 
    section: 'Memory & Games', 
    color: '#ff6b81', 
    yearRange: [2, 12],
    description: "Logical Deductions & Numerical Strategy",
    component: Sudoku
  },
  { 
    id: 'classrex', 
    name: 'ClassRex', 
    icon: PawPrint, 
    emoji: '🦖', 
    mainSection: 'Student Tools', 
    section: 'Memory & Games', 
    color: '#2ed573', 
    yearRange: [0, 12],
    description: "Endless Runner & Reaction Mastery",
    component: ClassRex
  },
  
  // Student Tools - Arts & Music
  { 
    id: 'songmaker', 
    name: 'Song Maker', 
    icon: Music, 
    emoji: '🎵', 
    mainSection: 'Student Tools', 
    section: 'Arts & Music', 
    color: '#fa8231', 
    yearRange: [0, 12],
    description: "Interactive Step Sequencer & Composition Suite",
    component: SongMaker
  },
  {
    id: 'snowflake',
    name: 'Make a Snowflake',
    icon: Snowflake,
    emoji: '❄️',
    mainSection: 'Student Tools',
    section: 'Arts & Music',
    color: '#38bdf8',
    yearRange: [0, 12],
    description: 'Fold and cut paper to create a symmetrical snowflake',
    component: SnowflakeMaker,
  },
  { 
    id: 'timeline', 
    name: 'Timeline Builder', 
    icon: GitCommitHorizontal, 
    emoji: '📜', 
    mainSection: 'Student Tools', 
    section: 'Memory & Games', 
    color: '#6366f1', 
    yearRange: [0, 12],
    description: "Build and explore custom timelines of historical events",
    component: TimelineBuilder
  },
];

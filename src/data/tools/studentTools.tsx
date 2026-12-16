import { Activity, Sparkles, Gamepad2, PenTool, Zap, Calculator, Banknote, Minus, X, Divide, Circle, Cpu, Search, Rocket, Brain, Grid3X3, Music, History, Beaker, Thermometer, Leaf, ArrowDownUp, Droplets, Target, Scale, Theater } from 'lucide-react';
import type { Tool } from './types';
import { Spelling } from '../../components/tools/literacy/Spelling';
import { LetterTracing } from '../../components/tools/literacy/LetterTracing';
import { FindTheWord } from '../../components/tools/literacy/FindTheWord';
import { Crossword } from '../../components/tools/literacy/Crossword';
import { TypingGame } from '../../components/tools/literacy/TypingGame';
import { LearnLines } from '../../components/tools/literacy/LearnLines';
import { ReactionTime } from '../../components/tools/games/ReactionTime';
import { ChemicalFireworks } from '../../components/tools/science/ChemicalFireworks';
import { ThermalConduction } from '../../components/tools/science/ThermalConduction';
import { EcosystemSimulation } from '../../components/tools/science/EcosystemSimulation';
import { SpringScales } from '../../components/tools/science/SpringScales';
import { InkDiffusion } from '../../components/tools/science/InkDiffusion';
import { StandingWaveSynthesis } from '../../components/tools/science/StandingWaveSynthesis';
import { SandSimulation } from '../../components/tools/science/SandSimulation';
import { PoolGame } from '../../components/tools/games/PoolGame';
import { TimesTable } from '../../components/tools/math/TimesTable';
import { MoneyTool } from '../../components/tools/math/MoneyTool';
import { MissingAddition } from '../../components/tools/math/MissingAddition';
import { MissingSubtraction } from '../../components/tools/math/MissingSubtraction';
import { MissingMultiplication } from '../../components/tools/math/MissingMultiplication';
import { MissingDivision } from '../../components/tools/math/MissingDivision';
import { MarbleCounting } from '../../components/tools/math/MarbleCounting';
import { BinaryNumbers } from '../../components/tools/math/BinaryNumbers';
import { BalanceEquations } from '../../components/tools/math/BalanceEquations';
import { SimonGame } from '../../components/tools/games/SimonGame';
import { EmojiMatch } from '../../components/tools/games/EmojiMatch';
import { Sudoku } from '../../components/tools/games/Sudoku';
import { ClassRex } from '../../components/tools/games/ClassRex';
import { SongMaker } from '../../components/tools/creative/SongMaker';
import { TimelineBuilder } from '../../components/tools/creative/TimelineBuilder';

export const studentTools: Tool[] = [
// Student Tools - Literacy
  { 
    id: 'spelling', 
    name: 'Spelling', 
    icon: PenTool, 
    emoji: '📝', 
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
    icon: PenTool, 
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
    icon: Grid3X3, 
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
    icon: Rocket, 
    emoji: '🚀', 
    mainSection: 'Student Tools', 
    section: 'Literacy', 
    color: '#ff6b81', 
    yearRange: [2, 12],
    description: "WPM Analytics & Character Precision Trainer",
    component: TypingGame,
    hidden: true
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
    icon: Beaker, 
    emoji: '🧪', 
    mainSection: 'Student Tools', 
    section: 'Science', 
    color: '#fa8231', 
    yearRange: [3, 12],
    description: "Atomic Emission & Spectrometry Lab",
    component: ChemicalFireworks,
    hidden: true
  },
  { 
    id: 'thermalconduction', 
    name: 'Thermal Conduction', 
    icon: Thermometer, 
    emoji: '🔥', 
    mainSection: 'Student Tools', 
    section: 'Science', 
    color: '#ff4757', 
    yearRange: [5, 12],
    description: "Heat Transfer & Thermodynamics Simulation",
    component: ThermalConduction,
    hidden: true
  },
  { 
    id: 'ecosystem', 
    name: 'Ecosystem', 
    icon: Leaf, 
    emoji: '🌳', 
    mainSection: 'Student Tools', 
    section: 'Science', 
    color: '#2ed573', 
    yearRange: [5, 12],
    description: "Biological Interdependence & Population Dynamics",
    component: EcosystemSimulation,
    hidden: true
  },
  { 
    id: 'springscales', 
    name: 'Spring Scales', 
    icon: ArrowDownUp, 
    emoji: '⚖️', 
    mainSection: 'Student Tools', 
    section: 'Science', 
    color: '#6366f1', 
    yearRange: [3, 10],
    description: "Hooke's Law & Force Measurement Lab",
    component: SpringScales,
    hidden: true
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
    icon: Activity, 
    emoji: '🌊', 
    mainSection: 'Student Tools', 
    section: 'Science', 
    color: '#3b82f6', 
    yearRange: [7, 12],
    description: "Wave Mechanics & Frequency Simulation",
    component: StandingWaveSynthesis,
    hidden: true
  },
  { 
    id: 'sandsim', 
    name: 'Sand Simulation', 
    icon: Sparkles, 
    emoji: '🏜️', 
    mainSection: 'Student Tools', 
    section: 'Science', 
    color: '#1e90ff', 
    yearRange: [0, 12],
    description: "Elemental Chemistry & Physics Sandbox",
    component: SandSimulation,
    hidden: true
  },
  { 
    id: 'poolgame', 
    name: 'Pool Game', 
    icon: Target, 
    emoji: '🎱', 
    mainSection: 'Student Tools', 
    section: 'Science', 
    color: '#27ae60', 
    yearRange: [3, 12],
    description: "Physics-Based Collision & Momentum Lab",
    component: PoolGame
  },
  
  // Student Tools - Math
  { 
    id: 'timestable', 
    name: 'Times Table', 
    icon: Calculator, 
    emoji: '✖️', 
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
    icon: Calculator, 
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
    icon: Circle, 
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
    icon: Cpu, 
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
    icon: Brain, 
    emoji: '🧩', 
    mainSection: 'Student Tools', 
    section: 'Memory & Games', 
    color: '#a29bfe', 
    yearRange: [0, 8],
    description: "Visual Memory & Pattern Recognition Lab",
    component: EmojiMatch
  },
  { 
    id: 'sudoku', 
    name: 'Sudoku', 
    icon: Brain, 
    emoji: '🔢', 
    mainSection: 'Student Tools', 
    section: 'Memory & Games', 
    color: '#ff6b81', 
    yearRange: [2, 12],
    description: "Logical Deductions & Numerical Strategy",
    component: Sudoku,
    hidden: true
  },
  { 
    id: 'classrex', 
    name: 'ClassRex', 
    icon: Rocket, 
    emoji: '🦖', 
    mainSection: 'Student Tools', 
    section: 'Memory & Games', 
    color: '#2ed573', 
    yearRange: [0, 12],
    description: "Endless Runner & Reaction Mastery",
    component: ClassRex,
    hidden: true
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
    id: 'timeline', 
    name: 'Timeline Builder', 
    icon: History, 
    emoji: '⏳', 
    mainSection: 'Student Tools', 
    section: 'Memory & Games', 
    color: '#6366f1', 
    yearRange: [0, 12],
    description: "Build and explore custom timelines of historical events",
    component: TimelineBuilder
  },
];

import { Eye, HelpCircle, Image as ImageIcon, Flame, EyeOff, ArrowLeftRight, ArrowUpDown, SwatchBook, Split, Megaphone, Target, ClockFading, DraftingCompass } from 'lucide-react';
import type { Tool } from './types';
import { lazyTool } from './lazyTool';

const HigherOrLower = lazyTool(() => import('../../components/tools/games/HigherOrLower'), 'HigherOrLower');
const RevealWord = lazyTool(() => import('../../components/tools/literacy/RevealWord'), 'RevealWord');
const ImageReveal = lazyTool(() => import('../../components/tools/games/ImageReveal'), 'ImageReveal');
const ColourHunt = lazyTool(() => import('../../components/tools/games/ColourHunt'), 'ColourHunt');
const WouldYouRather = lazyTool(() => import('../../components/tools/games/WouldYouRather'), 'WouldYouRather');
const SimonSays = lazyTool(() => import('../../components/tools/games/SimonSays'), 'SimonSays');
const GuessingGame = lazyTool(() => import('../../components/tools/games/GuessingGame'), 'GuessingGame');
const HotSeat = lazyTool(() => import('../../components/tools/games/HotSeat'), 'HotSeat');
const WhatsMissing = lazyTool(() => import('../../components/tools/games/WhatsMissing'), 'WhatsMissing');
const TargetNumber = lazyTool(() => import('../../components/tools/games/TargetNumber'), 'TargetNumber');
const MathTugOfWar = lazyTool(() => import('../../components/tools/games/MathTugOfWar'), 'MathTugOfWar');
const GuessTime = lazyTool(() => import('../../components/tools/games/GuessTime'), 'GuessTime');
const GuessAngle = lazyTool(() => import('../../components/tools/games/GuessAngle'), 'GuessAngle');

export const classroomGames: Tool[] = [
// Classroom Games
  { 
    id: 'higherorlower', 
    name: 'Higher Or Lower', 
    icon: ArrowUpDown, 
    emoji: '↕️', 
    mainSection: 'Classroom Games', 
    section: 'Interactive Games', 
    color: '#1e90ff', 
    yearRange: [0, 8],
    description: "Numerical Prediction & Probability Challenge",
    component: HigherOrLower
  },
  { 
    id: 'revealword', 
    name: 'Reveal Word', 
    icon: Eye, 
    emoji: '🕵️', 
    mainSection: 'Classroom Games', 
    section: 'Interactive Games', 
    color: '#ffa502', 
    yearRange: [0, 8],
    description: "Incremental Deciphering & Vocabulary Discovery",
    component: RevealWord
  },
  { 
    id: 'imagereveal', 
    name: 'Image Reveal', 
    icon: ImageIcon, 
    emoji: '🖼️', 
    mainSection: 'Classroom Games', 
    section: 'Interactive Games', 
    color: '#a29bfe', 
    yearRange: [0, 8],
    description: "Visual Deduction & Progressive Revelation",
    component: ImageReveal
  },
  { 
    id: 'colourhunt', 
    name: 'Colour Hunt', 
    icon: SwatchBook, 
    emoji: '🌈', 
    mainSection: 'Classroom Games', 
    section: 'Interactive Games', 
    color: '#ff6b81', 
    yearRange: [0, 4],
    description: "Chromatics & Environmental Search Challenge",
    component: ColourHunt
  },
  { 
    id: 'wouldyourather', 
    name: 'Would You Rather', 
    icon: Split, 
    emoji: '🤔', 
    mainSection: 'Classroom Games', 
    section: 'Interactive Games', 
    color: '#20bf6b', 
    yearRange: [0, 12],
    description: "A high-engagement debate and ice-breaker tool",
    component: WouldYouRather
  },
  { 
    id: 'simonsays', 
    name: 'Simon Says (Classroom)', 
    icon: Megaphone, 
    emoji: '🙋', 
    mainSection: 'Classroom Games', 
    section: 'Interactive Games', 
    color: '#fa8231', 
    yearRange: [0, 6],
    description: "A high-energy movement and attention game",
    component: SimonSays
  },
  { 
    id: 'guessinggame', 
    name: 'Guessing Game', 
    icon: HelpCircle, 
    emoji: '❓', 
    mainSection: 'Classroom Games', 
    section: 'Interactive Games', 
    color: '#1e90ff', 
    yearRange: [0, 8],
    description: "Multiple choice emoji and pattern quiz",
    component: GuessingGame
  },
  { 
    id: 'hotseat', 
    name: 'Hot Seat', 
    icon: Flame, 
    emoji: '🔥', 
    mainSection: 'Classroom Games', 
    section: 'Interactive Games', 
    color: '#ff4757', 
    yearRange: [1, 12],
    description: "Describe the word on screen without saying it",
    component: HotSeat
  },
  { 
    id: 'whatsmissing', 
    name: "What's Missing?", 
    icon: EyeOff, 
    emoji: '🎩', 
    mainSection: 'Classroom Games', 
    section: 'Interactive Games', 
    color: '#8e44ad', 
    yearRange: [0, 8],
    description: "Look closely, hide the tray, and spot what vanished",
    component: WhatsMissing
  },
  { 
    id: 'targetnumber', 
    name: 'Target Number', 
    icon: Target, 
    emoji: '🎯', 
    mainSection: 'Classroom Games', 
    section: 'Interactive Games', 
    color: '#0fb9b1', 
    yearRange: [2, 12],
    description: "Reach the target using the number tiles",
    component: TargetNumber
  },
  {
    id: 'mathtugofwar',
    name: 'Math Tug of War',
    icon: ArrowLeftRight,
    emoji: '🪢',
    mainSection: 'Classroom Games',
    section: 'Interactive Games',
    color: '#2563eb',
    yearRange: [0, 8],
    description: 'Two teams race to solve missing-number sums and pull the bar',
    component: MathTugOfWar,
  },
  {
    id: 'guesstime',
    name: 'Guess Time',
    icon: ClockFading,
    emoji: '⌛',
    mainSection: 'Classroom Games',
    section: 'Interactive Games',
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
    mainSection: 'Classroom Games',
    section: 'Interactive Games',
    color: '#f59e0b',
    yearRange: [2, 12],
    description: 'Estimate the angle size in degrees and find the closest guess',
    component: GuessAngle,
  },
];

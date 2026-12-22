import { Palette, Users, Eye, HelpCircle, Image as ImageIcon, TrendingUp, Flame, EyeOff, Calculator, ArrowLeftRight, Clock, Compass } from 'lucide-react';
import type { Tool } from './types';
import { HigherOrLower } from '../../components/tools/games/HigherOrLower';
import { RevealWord } from '../../components/tools/literacy/RevealWord';
import { ImageReveal } from '../../components/tools/games/ImageReveal';
import { ColourHunt } from '../../components/tools/games/ColourHunt';
import { WouldYouRather } from '../../components/tools/games/WouldYouRather';
import { SimonSays } from '../../components/tools/games/SimonSays';
import { GuessingGame } from '../../components/tools/games/GuessingGame';
import { HotSeat } from '../../components/tools/games/HotSeat';
import { WhatsMissing } from '../../components/tools/games/WhatsMissing';
import { TargetNumber } from '../../components/tools/games/TargetNumber';
import { MathTugOfWar } from '../../components/tools/games/MathTugOfWar';
import { GuessTime } from '../../components/tools/games/GuessTime';
import { GuessAngle } from '../../components/tools/games/GuessAngle';

export const classroomGames: Tool[] = [
// Classroom Games
  { 
    id: 'higherorlower', 
    name: 'Higher Or Lower', 
    icon: TrendingUp, 
    emoji: '⬆️', 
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
    icon: Palette, 
    emoji: '🔍', 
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
    icon: HelpCircle, 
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
    icon: Users, 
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
    icon: Calculator, 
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
    icon: Clock,
    emoji: '⏱️',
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
    icon: Compass,
    emoji: '📐',
    mainSection: 'Classroom Games',
    section: 'Interactive Games',
    color: '#f59e0b',
    yearRange: [2, 12],
    description: 'Estimate the angle size in degrees and find the closest guess',
    component: GuessAngle,
  },
];

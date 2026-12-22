import { describe, it, expect } from 'vitest';
import {
  QUIZ_POS_CHOICES,
  SCRAMBLE_PUZZLES,
  checkScrambleOrder,
  evaluateSentence,
  formatSentenceText,
  generatePosQuizQuestions,
  generateRandomSentence,
  makeTile,
} from '../components/tools/literacy/SentenceBuilder/sentenceData';

describe('SentenceBuilder logic', () => {
  it('formats sentences with auto-capitalization and attaches punctuation cleanly', () => {
    const tiles = [
      makeTile('the', 'determiner'),
      makeTile('fox', 'noun'),
      makeTile('jumped', 'verb'),
      makeTile('!', 'punctuation'),
    ];
    expect(formatSentenceText(tiles, true)).toBe('The fox jumped!');
    expect(formatSentenceText(tiles, false)).toBe('the fox jumped!');
  });

  it('evaluates complete, descriptive, and compound sentences accurately', () => {
    const simple = [
      makeTile('the', 'determiner'),
      makeTile('cat', 'noun'),
      makeTile('ran', 'verb'),
    ];
    const evalSimple = evaluateSentence(simple, true);
    expect(evalSimple.hasCapital).toBe(true);
    expect(evalSimple.hasNoun).toBe(true);
    expect(evalSimple.hasVerb).toBe(true);
    expect(evalSimple.hasEndPunctuation).toBe(false);
    expect(evalSimple.isComplete).toBe(false);

    const rich = [
      ...simple,
      makeTile('quickly', 'adverb'),
      makeTile('and', 'conjunction'),
      makeTile('laughed', 'verb'),
      makeTile('.', 'punctuation'),
    ];
    const evalRich = evaluateSentence(rich, true);
    expect(evalRich.isComplete).toBe(true);
    expect(evalRich.isDescriptive).toBe(true);
    expect(evalRich.isCompound).toBe(true);
    expect(evalRich.wordCount).toBe(6);
  });

  it('generates complete descriptive random sentences', () => {
    for (let i = 0; i < 10; i++) {
      const tiles = generateRandomSentence();
      const ev = evaluateSentence(tiles, true);
      expect(ev.isComplete).toBe(true);
      expect(ev.isDescriptive).toBe(true);
    }
  });

  it('checks scrambled sentence order accurately and builds 10 valid POS quiz questions', () => {
    const puzzle = SCRAMBLE_PUZZLES[0];
    const correct = puzzle.tokens.map((t) => makeTile(t.text, t.pos));
    expect(checkScrambleOrder(correct, puzzle)).toBe(true);

    const wrong = [...correct].reverse();
    expect(checkScrambleOrder(wrong, puzzle)).toBe(false);

    const quiz = generatePosQuizQuestions(10);
    expect(quiz).toHaveLength(10);
    for (const q of quiz) {
      expect(QUIZ_POS_CHOICES).toContain(q.answer);
      expect(q.tokens[q.targetIndex].pos).toBe(q.answer);
    }
  });
});

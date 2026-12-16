import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { parsePlayScript } from '../components/tools/literacy/LearnLines/parser';
import {
  detectVoiceGender,
  pickPreferredVoice,
  resolveVoiceURI,
  speakLine,
} from '../components/tools/literacy/LearnLines/tts';
import { guessSpeakerGender } from '../components/tools/literacy/LearnLines/gender';
import {
  buildPracticeCards,
  getCharacterScore,
  getPlayBestScore,
  recordCardAnswer,
} from '../components/tools/literacy/LearnLines/progress';
import { LearnLines } from '../components/tools/literacy/LearnLines';
import { storage } from '@utils';

// Ensure speechSynthesis exists for LearnLines UI test
Object.defineProperty(window, 'speechSynthesis', {
  value: {
    getVoices: vi.fn().mockReturnValue([]),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    speak: vi.fn(),
    cancel: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
  },
  writable: true,
});

if (typeof (globalThis as Record<string, unknown>).SpeechSynthesisUtterance === 'undefined') {
  (globalThis as Record<string, unknown>).SpeechSynthesisUtterance = function (text: string) {
    return { text, lang: '', rate: 1, pitch: 1, voice: null, onstart: null, onend: null, onerror: null };
  };
}

describe('LearnLines parser', () => {
  it('parses MIT Shakespeare HTML including Prologue and ignores stage directions', () => {
    const mitHtml = `
      <html>
        <head><title>Romeo and Juliet: Entire Play</title></head>
        <body>
          <table width="100%"><tr><td class="play">Romeo and Juliet</td></tr></table>
          <h3>ACT I</h3>
          <h3>PROLOGUE</h3>
          <blockquote>
            <a name=1.0.1>Two households, both alike in dignity,</a><br>
            <a name=1.0.2>In fair Verona, where we lay our scene,</a><br>
          </blockquote>
          <h3>SCENE I. Verona.</h3>
          <blockquote><i>Enter SAMPSON and GREGORY</i></blockquote>
          <a name=speech1><b>SAMPSON</b></a>
          <blockquote>
            <a name=1.1.1>Gregory, o' my word, we'll not carry coals.</a><br>
          </blockquote>
          <a name=speech2><b>GREGORY</b></a>
          <blockquote>
            <p><i>Aside to Sampson</i></p>
            <a name=1.1.2>No, for then we should be colliers.</a><br>
          </blockquote>
        </body>
      </html>
    `;

    const result = parsePlayScript(mitHtml, { fileName: 'romeo.html' });
    expect(result.formatDetected).toBe('mit-html');
    expect(result.title).toBe('Romeo and Juliet');
    expect(result.speeches).toHaveLength(3);
    expect(result.speeches[0]).toMatchObject({
      act: 'ACT I',
      scene: 'PROLOGUE',
      speaker: 'CHORUS',
      text: "Two households, both alike in dignity,\nIn fair Verona, where we lay our scene,",
    });
    expect(result.speeches[1]).toMatchObject({
      act: 'ACT I',
      scene: 'SCENE I. Verona.',
      speaker: 'SAMPSON',
    });
    expect(result.speeches[2]).toMatchObject({
      speaker: 'GREGORY',
      text: 'No, for then we should be colliers.',
    });
  });

  it('parses generic HTML and ignores nav/script noise', () => {
    const html = `
      <html>
        <head><title>Class Play</title><style>.x{color:red}</style></head>
        <body>
          <nav>Home | About</nav>
          <p>ALICE: Welcome to Wonderland!</p>
          <p>RABBIT: I am late!</p>
        </body>
      </html>
    `;
    const result = parsePlayScript(html);
    expect(result.formatDetected).toBe('html');
    expect(result.title).toBe('Class Play');
    expect(result.speeches.map((s) => s.speaker)).toEqual(['ALICE', 'RABBIT']);
  });

  it('parses Fountain scripts and strips comments and parentheticals', () => {
    const fountain = `Title: Space Mission
Author: Class 5

/* Old draft note */
INT. BRIDGE - DAY

CAPTAIN
(calmly)
Start the engines.

PILOT
Ready for launch!
`;
    const result = parsePlayScript(fountain, { fileName: 'mission.fountain' });
    expect(result.formatDetected).toBe('fountain');
    expect(result.title).toBe('Space Mission');
    expect(result.author).toBe('Class 5');
    expect(result.speeches).toHaveLength(2);
    expect(result.speeches[0]).toMatchObject({
      scene: 'INT. BRIDGE - DAY',
      speaker: 'CAPTAIN',
      text: 'Start the engines.',
    });
    expect(result.speeches[1]).toMatchObject({
      speaker: 'PILOT',
      text: 'Ready for launch!',
    });
  });

  it('parses plain text scripts and strips cast lists, page numbers, and stage directions', () => {
    const txt = `
Title: Forest Friends

DRAMATIS PERSONAE
FOX: A clever fox
OWL: A wise owl

ACT I
SCENE 1. The Woods
Page 1
[The lights come up]
Enter FOX and OWL

FOX: Good morning, Owl! [waves]
- 2 -
OWL. Good morning, Fox.
How are you today?

FOX
I am ready for an adventure!
THE END
`;
    const result = parsePlayScript(txt);
    expect(result.formatDetected).toBe('text');
    expect(result.title).toBe('Forest Friends');
    expect(result.speeches).toHaveLength(3);
    expect(result.speeches[0]).toMatchObject({
      act: 'ACT I',
      scene: 'SCENE 1. The Woods',
      speaker: 'FOX',
      text: 'Good morning, Owl!',
    });
    expect(result.speeches[1]).toMatchObject({
      speaker: 'OWL',
      text: 'Good morning, Fox.\nHow are you today?',
    });
    expect(result.speeches[2]).toMatchObject({
      speaker: 'FOX',
      text: 'I am ready for an adventure!',
    });
  });

  it('parses JSON play scripts', () => {
    const json = JSON.stringify({
      title: 'JSON Play',
      speeches: [
        { act: 'Act 1', scene: 'Scene 1', speaker: 'hero', text: 'We made it!' },
      ],
    });
    const result = parsePlayScript(json, { fileName: 'play.json' });
    expect(result.formatDetected).toBe('json');
    expect(result.title).toBe('JSON Play');
    expect(result.speeches[0].speaker).toBe('HERO');
  });
});

describe('LearnLines TTS voice priority', () => {
  const makeVoice = (name: string, lang: string): SpeechSynthesisVoice =>
    ({
      name,
      lang,
      voiceURI: `${name}-${lang}`,
      default: false,
      localService: true,
    }) as SpeechSynthesisVoice;

  it('prioritizes British English Google voice over other en-GB and other Google voices', () => {
    const voices = [
      makeVoice('Google US English', 'en-US'),
      makeVoice('Daniel', 'en-GB'),
      makeVoice('Google UK English Female', 'en-GB'),
      makeVoice('Google français', 'fr-FR'),
    ];
    const picked = pickPreferredVoice(voices, 'auto');
    expect(picked?.name).toBe('Google UK English Female');
  });

  it('falls back to any en-GB voice before non-GB Google voices', () => {
    const voices = [
      makeVoice('Google US English', 'en-US'),
      makeVoice('Daniel', 'en-GB'),
    ];
    expect(pickPreferredVoice(voices, 'auto')?.name).toBe('Daniel');
  });

  it('falls back to English Google voice when no en-GB exists', () => {
    const voices = [
      makeVoice('Samantha', 'en-US'),
      makeVoice('Google US English', 'en-US'),
    ];
    expect(pickPreferredVoice(voices, 'auto')?.name).toBe('Google US English');
  });

  it('honors explicit voiceURI selection', () => {
    const voices = [
      makeVoice('Google UK English Female', 'en-GB'),
      makeVoice('Samantha', 'en-US'),
    ];
    expect(pickPreferredVoice(voices, 'Samantha-en-US')?.name).toBe('Samantha');
  });

  it('detects voice gender and selects male or female British English Google voice when requested', () => {
    const voices = [
      makeVoice('Google UK English Female', 'en-GB'),
      makeVoice('Google UK English Male', 'en-GB'),
      makeVoice('Daniel', 'en-GB'),
      makeVoice('Microsoft Sonia Online (Natural) - English (United Kingdom)', 'en-GB'),
    ];
    expect(detectVoiceGender(voices[0])).toBe('female');
    expect(detectVoiceGender(voices[1])).toBe('male');
    expect(detectVoiceGender(voices[2])).toBe('male');
    expect(detectVoiceGender(voices[3])).toBe('female');

    expect(pickPreferredVoice(voices, 'auto', 'male')?.name).toBe('Google UK English Male');
    expect(pickPreferredVoice(voices, 'auto', 'female')?.name).toBe('Google UK English Female');
  });

  it('uses pitch 1 when matching voice exists and nudges pitch when only opposite-gender voice exists', () => {
    const speakMock = vi.mocked(window.speechSynthesis.speak);
    const getVoicesMock = vi.mocked(window.speechSynthesis.getVoices);

    getVoicesMock.mockReturnValue([
      makeVoice('Google UK English Female', 'en-GB'),
      makeVoice('Google UK English Male', 'en-GB'),
    ]);
    speakMock.mockClear();
    speakLine('Hello', { voiceURI: 'auto', gender: 'male' });
    expect(speakMock).toHaveBeenCalledTimes(1);
    expect(speakMock.mock.calls[0][0].pitch).toBe(1);

    getVoicesMock.mockReturnValue([makeVoice('Google UK English Female', 'en-GB')]);
    speakMock.mockClear();
    speakLine('Hello', { voiceURI: 'auto', gender: 'male' });
    expect(speakMock.mock.calls[0][0].pitch).toBe(0.88);

    getVoicesMock.mockReturnValue([makeVoice('Google UK English Male', 'en-GB')]);
    speakMock.mockClear();
    speakLine('Hello', { voiceURI: 'auto', gender: 'female' });
    expect(speakMock.mock.calls[0][0].pitch).toBe(1.12);

    getVoicesMock.mockReturnValue([]);
  });

  it('resolves and honors explicit maleVoiceURI and femaleVoiceURI per gender with pitch 1', () => {
    expect(
      resolveVoiceURI('male', {
        voiceURI: 'Neutral-URI',
        maleVoiceURI: 'Male-URI',
        femaleVoiceURI: 'Female-URI',
      })
    ).toBe('Male-URI');
    expect(
      resolveVoiceURI('female', {
        voiceURI: 'Neutral-URI',
        maleVoiceURI: 'Male-URI',
        femaleVoiceURI: 'Female-URI',
      })
    ).toBe('Female-URI');
    expect(
      resolveVoiceURI('male', {
        voiceURI: 'Neutral-URI',
        maleVoiceURI: 'auto',
        femaleVoiceURI: 'Female-URI',
      })
    ).toBe('auto');
    expect(
      resolveVoiceURI('neutral', {
        voiceURI: 'Neutral-URI',
        maleVoiceURI: 'Male-URI',
        femaleVoiceURI: 'Female-URI',
      })
    ).toBe('Neutral-URI');

    const speakMock = vi.mocked(window.speechSynthesis.speak);
    const getVoicesMock = vi.mocked(window.speechSynthesis.getVoices);
    const daniel = makeVoice('Daniel', 'en-GB');
    const sonia = makeVoice('Sonia', 'en-GB');
    getVoicesMock.mockReturnValue([daniel, sonia]);

    speakMock.mockClear();
    speakLine('Hello', {
      gender: 'male',
      maleVoiceURI: daniel.voiceURI,
      femaleVoiceURI: sonia.voiceURI,
    });
    expect(speakMock.mock.calls[0][0].voice).toBe(daniel);
    expect(speakMock.mock.calls[0][0].pitch).toBe(1);

    speakMock.mockClear();
    speakLine('Hello', {
      gender: 'female',
      maleVoiceURI: daniel.voiceURI,
      femaleVoiceURI: sonia.voiceURI,
    });
    expect(speakMock.mock.calls[0][0].voice).toBe(sonia);
    expect(speakMock.mock.calls[0][0].pitch).toBe(1);

    getVoicesMock.mockReturnValue([]);
  });
});

describe('LearnLines actor gender guessing', () => {
  it('detects gender from explicit titles and role keywords', () => {
    expect(guessSpeakerGender('LADY MACBETH')).toBe('female');
    expect(guessSpeakerGender('DUCHESS OF YORK')).toBe('female');
    expect(guessSpeakerGender('NURSE')).toBe('female');
    expect(guessSpeakerGender('KING LEAR')).toBe('male');
    expect(guessSpeakerGender('FIRST GENTLEMAN')).toBe('male');
  });

  it('detects gender from Shakespeare and common character names', () => {
    expect(guessSpeakerGender('JULIET')).toBe('female');
    expect(guessSpeakerGender('CLEOPATRA')).toBe('female');
    expect(guessSpeakerGender('ALICE')).toBe('female');
    expect(guessSpeakerGender('ROMEO')).toBe('male');
    expect(guessSpeakerGender('HAMLET')).toBe('male');
    expect(guessSpeakerGender('BOB')).toBe('male');
  });

  it('infers unknown character gender from script pronouns and defaults to neutral when ambiguous', () => {
    const speeches = [
      { id: '0', act: '', scene: '', speaker: 'NARRATOR', text: 'Look at ZELDA, she is brave and her sword shines.' },
      { id: '1', act: '', scene: '', speaker: 'ZELDA', text: 'I am ready!' },
      { id: '2', act: '', scene: '', speaker: 'NARRATOR', text: 'KAI ran fast because he wanted to win his race.' },
      { id: '3', act: '', scene: '', speaker: 'KAI', text: 'Here I go!' },
      { id: '4', act: '', scene: '', speaker: 'SHADOW', text: 'Who goes there?' },
    ];
    expect(guessSpeakerGender('ZELDA', speeches)).toBe('female');
    expect(guessSpeakerGender('KAI', speeches)).toBe('male');
    expect(guessSpeakerGender('SHADOW', speeches)).toBe('neutral');
  });
});

describe('LearnLines progress & card building', () => {
  it('tracks correct/incorrect answers and rolls over 100% -> 200% -> 300%', () => {
    const ids = ['0', '1'];

    const step1 = recordCardAnswer(undefined, '0', false, ids);
    expect(step1.completedFullRound).toBe(false);
    expect(getCharacterScore(step1.nextProgress, 2).totalPercent).toBe(0);

    const step2 = recordCardAnswer(step1.nextProgress, '0', true, ids);
    expect(step2.completedFullRound).toBe(false);
    expect(getCharacterScore(step2.nextProgress, 2)).toMatchObject({
      roundPercent: 50,
      totalPercent: 50,
      learnedCount: 1,
      remainingCount: 1,
    });

    const step3 = recordCardAnswer(step2.nextProgress, '1', true, ids);
    expect(step3.completedFullRound).toBe(true);
    expect(step3.nextProgress.completedRounds).toBe(1);
    expect(step3.nextProgress.learnedSpeechIds).toEqual([]);
    expect(getCharacterScore(step3.nextProgress, 2).totalPercent).toBe(100);

    const step4 = recordCardAnswer(step3.nextProgress, '0', true, ids);
    expect(getCharacterScore(step4.nextProgress, 2).totalPercent).toBe(150);
    const step5 = recordCardAnswer(step4.nextProgress, '1', true, ids);
    expect(getCharacterScore(step5.nextProgress, 2).totalPercent).toBe(200);
  });

  it('calculates play score from highest character score', () => {
    const characters = [
      { name: 'ALICE', lineCount: 2 },
      { name: 'BOB', lineCount: 2 },
    ];
    const progressMap = {
      play1: {
        ALICE: {
          completedRounds: 0,
          learnedSpeechIds: ['0'],
          totalAttempts: 1,
          totalCorrect: 1,
          lastPracticedAt: 1,
        },
        BOB: {
          completedRounds: 1,
          learnedSpeechIds: ['1'],
          totalAttempts: 3,
          totalCorrect: 3,
          lastPracticedAt: 2,
        },
      },
    };
    expect(getPlayBestScore('play1', characters, progressMap)).toEqual({
      bestScore: 150,
      bestCharacter: 'BOB',
    });
  });

  it('builds practice cards with previous-line cues, scene-start cues, and last2 truncation', () => {
    const speeches = [
      { id: '0', act: 'Act 1', scene: 'Scene 1', speaker: 'BOB', text: 'Opening line' },
      { id: '1', act: 'Act 1', scene: 'Scene 1', speaker: 'ALICE', text: 'Line 1\nLine 2\nLine 3' },
      { id: '2', act: 'Act 1', scene: 'Scene 1', speaker: 'BOB', text: 'Reply to Alice' },
      { id: '3', act: 'Act 1', scene: 'Scene 2', speaker: 'BOB', text: 'New scene line' },
    ];

    const bobCards = buildPracticeCards(speeches, 'BOB', { cueMode: 'last2' });
    expect(bobCards).toHaveLength(3);
    expect(bobCards[0].isSceneStart).toBe(true);
    expect(bobCards[0].cueSpeaker).toBeNull();
    expect(bobCards[1].isSceneStart).toBe(false);
    expect(bobCards[1].cueSpeaker).toBe('ALICE');
    expect(bobCards[1].cueText).toBe('...Line 2\nLine 3');
    expect(bobCards[2].isSceneStart).toBe(true);

    const scene2Only = buildPracticeCards(speeches, 'BOB', {
      act: 'Act 1',
      scene: 'Scene 2',
    });
    expect(scene2Only).toHaveLength(1);
    expect(scene2Only[0].speech.id).toBe('3');
  });
});

describe('LearnLines UI flow', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('imports a pasted script, selects a character, reveals a line, and updates percentage bar', () => {
    render(
      <SettingsProvider>
        <HeaderProvider>
          <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
            <LearnLines />
          </IntlProvider>
        </HeaderProvider>
      </SettingsProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Import Play/i }));

    const textarea = screen.getByLabelText(/Or paste your script here/i);
    fireEvent.change(textarea, {
      target: {
        value: `Title: Mini Play\n\nALICE: Hello Bob!\nBOB: Hi Alice!\nALICE: How are you?\nBOB: I am great!`,
      },
    });

    fireEvent.click(screen.getByRole('button', { name: /Save Play/i }));

    fireEvent.click(screen.getByRole('button', { name: /BOB/i }));

    const practiceSection = screen.getByLabelText('Practice Lines');
    expect(within(practiceSection).getByTestId('learnlines-round-percent')).toHaveTextContent('0%');

    expect(within(practiceSection).getByText('Hello Bob!')).toBeInTheDocument();

    fireEvent.click(within(practiceSection).getByRole('button', { name: /Show My Line/i }));
    expect(within(practiceSection).getByText('Hi Alice!')).toBeInTheDocument();

    fireEvent.click(within(practiceSection).getByRole('button', { name: /^Correct$/i }));
    expect(within(practiceSection).getByTestId('learnlines-round-percent')).toHaveTextContent('50%');
    expect(within(practiceSection).getByText(/1 learned · 1 left/i)).toBeInTheDocument();
  });
});

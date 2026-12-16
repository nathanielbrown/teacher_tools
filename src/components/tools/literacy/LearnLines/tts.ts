import type { VoiceGender } from './gender';

export interface SpeakLineOptions {
  rate?: number;
  voiceURI?: string;
  maleVoiceURI?: string;
  femaleVoiceURI?: string;
  gender?: VoiceGender;
  onStart?: () => void;
  onEnd?: () => void;
}

const FEMALE_VOICE_NAMES = new Set([
  'sonia',
  'libby',
  'maisie',
  'hazel',
  'susan',
  'martha',
  'serena',
  'kate',
  'stephanie',
  'samantha',
  'zira',
  'aria',
  'jenny',
  'michelle',
  'ava',
  'emma',
  'catherine',
  'karen',
  'moira',
  'tessa',
  'fiona',
  'victoria',
  'allison',
  'vicki',
  'kathy',
  'claire',
  'natasha',
  'clara',
  'molly',
  'emily',
  'heather',
  'amy',
  'joanna',
  'salli',
  'kimberly',
  'kendra',
  'ivy',
]);

const MALE_VOICE_NAMES = new Set([
  'ryan',
  'george',
  'daniel',
  'arthur',
  'oliver',
  'thomas',
  'alfie',
  'elliot',
  'david',
  'mark',
  'guy',
  'andrew',
  'brian',
  'christopher',
  'eric',
  'roger',
  'steffan',
  'alex',
  'fred',
  'aaron',
  'gordon',
  'lee',
  'james',
  'william',
  'liam',
  'connor',
  'mitchell',
  'rishi',
  'matthew',
  'joey',
  'justin',
  'stephen',
  'malcolm',
]);

const isSpeechSupported = (): boolean =>
  typeof window !== 'undefined' && 'speechSynthesis' in window;

export const getAvailableVoices = (): SpeechSynthesisVoice[] => {
  if (!isSpeechSupported()) return [];
  return window.speechSynthesis.getVoices();
};

const isBritishEnglish = (voice: SpeechSynthesisVoice): boolean =>
  voice.lang.toLowerCase().replace('_', '-') === 'en-gb';

const isEnglish = (voice: SpeechSynthesisVoice): boolean =>
  voice.lang.toLowerCase().replace('_', '-').startsWith('en');

const isGoogleVoice = (voice: SpeechSynthesisVoice): boolean =>
  voice.name.toLowerCase().includes('google');

/**
 * Infers whether a SpeechSynthesisVoice is male, female, or unknown from its name.
 */
export const detectVoiceGender = (
  voice: SpeechSynthesisVoice
): 'male' | 'female' | 'unknown' => {
  const lower = voice.name.toLowerCase();

  if (/\b(?:female|woman|girl)\b/.test(lower)) return 'female';
  if (/\b(?:male|man|boy)\b/.test(lower)) return 'male';

  const tokens = lower.replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);
  for (const token of tokens) {
    if (FEMALE_VOICE_NAMES.has(token)) return 'female';
  }
  for (const token of tokens) {
    if (MALE_VOICE_NAMES.has(token)) return 'male';
  }

  return 'unknown';
};

/**
 * Picks the preferred speech synthesis voice.
 * When `gender` is `'male'` or `'female'` and `voiceURI` is `'auto'`,
 * matches that gender with British English + Google priority before falling back.
 */
export const pickPreferredVoice = (
  voices: SpeechSynthesisVoice[],
  voiceURI?: string,
  gender?: VoiceGender
): SpeechSynthesisVoice | null => {
  if (voices.length === 0) return null;

  if (voiceURI && voiceURI !== 'auto') {
    const matched = voices.find((v) => v.voiceURI === voiceURI);
    if (matched) return matched;
  }

  if (gender === 'male' || gender === 'female') {
    const matchesGender = (v: SpeechSynthesisVoice) =>
      detectVoiceGender(v) === gender;

    const genderMatch =
      voices.find(
        (v) => isBritishEnglish(v) && isGoogleVoice(v) && matchesGender(v)
      ) ??
      voices.find((v) => isBritishEnglish(v) && matchesGender(v)) ??
      voices.find((v) => isEnglish(v) && isGoogleVoice(v) && matchesGender(v)) ??
      voices.find((v) => isEnglish(v) && matchesGender(v));

    if (genderMatch) return genderMatch;
  }

  return (
    voices.find((v) => isBritishEnglish(v) && isGoogleVoice(v)) ??
    voices.find((v) => isBritishEnglish(v)) ??
    voices.find((v) => isEnglish(v) && isGoogleVoice(v)) ??
    voices.find((v) => isEnglish(v)) ??
    voices[0]
  );
};

export const stopSpeaking = (): void => {
  if (!isSpeechSupported()) return;
  window.speechSynthesis.cancel();
};

export const resolveVoiceURI = (
  gender: VoiceGender,
  options: {
    voiceURI?: string;
    maleVoiceURI?: string;
    femaleVoiceURI?: string;
  }
): string => {
  if (gender === 'male') {
    return options.maleVoiceURI && options.maleVoiceURI !== 'auto'
      ? options.maleVoiceURI
      : 'auto';
  }
  if (gender === 'female') {
    return options.femaleVoiceURI && options.femaleVoiceURI !== 'auto'
      ? options.femaleVoiceURI
      : 'auto';
  }
  return options.voiceURI || 'auto';
};

export const speakLine = (text: string, options: SpeakLineOptions = {}): void => {
  const {
    rate = 1,
    voiceURI = 'auto',
    maleVoiceURI,
    femaleVoiceURI,
    gender = 'neutral',
    onStart,
    onEnd,
  } = options;
  if (!isSpeechSupported() || !text.trim()) {
    onEnd?.();
    return;
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  const voices = getAvailableVoices();
  const effectiveVoiceURI = resolveVoiceURI(gender, {
    voiceURI,
    maleVoiceURI,
    femaleVoiceURI,
  });
  const voice = pickPreferredVoice(voices, effectiveVoiceURI, gender);

  utterance.rate = rate;
  utterance.lang = voice?.lang || 'en-GB';
  if (voice) {
    utterance.voice = voice;
  }

  if (
    effectiveVoiceURI === 'auto' &&
    (gender === 'male' || gender === 'female') &&
    (!voice || detectVoiceGender(voice) !== gender)
  ) {
    utterance.pitch = gender === 'male' ? 0.88 : 1.12;
  } else {
    utterance.pitch = 1;
  }

  if (onStart) {
    utterance.onstart = () => onStart();
  }
  if (onEnd) {
    utterance.onend = () => onEnd();
    utterance.onerror = () => onEnd();
  }

  window.speechSynthesis.speak(utterance);
};

export const subscribeVoicesChanged = (callback: () => void): (() => void) => {
  if (!isSpeechSupported()) return () => {};

  const handler = () => callback();
  window.speechSynthesis.addEventListener('voiceschanged', handler);
  window.speechSynthesis.getVoices();

  return () => {
    window.speechSynthesis.removeEventListener('voiceschanged', handler);
  };
};

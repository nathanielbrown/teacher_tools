import type { CharacterSummary, ParsedPlayResult, ScriptSpeech } from './types';

export interface ParsePlayOptions {
  fileName?: string;
  format?: 'auto' | 'html' | 'fountain' | 'json' | 'text';
}

const ENTITY_MAP: Record<string, string> = {
  amp: '&',
  quot: '"',
  apos: "'",
  lt: '<',
  gt: '>',
  nbsp: ' ',
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
  mdash: '-',
  ndash: '-',
  hellip: '...',
};

const NON_SPEAKER_HEADINGS = new Set([
  'THE END',
  'END',
  'FINIS',
  'CURTAIN',
  'BLACKOUT',
  'INTERMISSION',
  'PROLOGUE',
  'EPILOGUE',
  'INDUCTION',
  'DRAMATIS PERSONAE',
  'CHARACTERS',
  'CAST',
  'CAST OF CHARACTERS',
  'SCENE',
  'ACT',
  'FADE IN',
  'FADE OUT',
  'CUT TO',
  'DISSOLVE TO',
  'SMASH CUT TO',
  'CONTINUED',
  'MORE',
]);

const decodeEntities = (str: string): string =>
  str
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) =>
      String.fromCodePoint(parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_, dec: string) =>
      String.fromCodePoint(parseInt(dec, 10))
    )
    .replace(/&([a-z]+);/gi, (full, name: string) => ENTITY_MAP[name.toLowerCase()] ?? full);

const stripHtmlTags = (html: string): string =>
  decodeEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/[ \t]+/g, ' ')
    .trim();

export const normalizeSpeaker = (raw: string): string =>
  raw
    .replace(/^@/, '')
    .replace(/\s*\((CONT'D|CONTD|V\.O\.|O\.S\.|O\.C\.|VOICE OVER|OFF STAGE)\)\s*/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/[:.]+$/, '')
    .trim()
    .toUpperCase();

export const cleanDialogueLine = (line: string): string =>
  line
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\*\*|__|[*_`]/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim();

export const cleanTextForSpeech = (text: string): string =>
  text
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s*\n+\s*/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();

export const extractCharacters = (speeches: ScriptSpeech[]): CharacterSummary[] => {
  const counts = new Map<string, number>();
  for (const speech of speeches) {
    counts.set(speech.speaker, (counts.get(speech.speaker) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([name, lineCount]) => ({ name, lineCount }))
    .sort((a, b) => b.lineCount - a.lineCount || a.name.localeCompare(b.name));
};

const titleFromFileName = (fileName?: string): string => {
  if (!fileName) return 'Imported Play';
  const base = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return base || 'Imported Play';
};

const isActHeading = (line: string): boolean =>
  /^(?:#+\s*)?(ACT\s+(?:[IVXLCDM]+|\d+|ONE|TWO|THREE|FOUR|FIVE|SIX)|INDUCTION)\b/i.test(
    line.trim()
  );

const isSceneHeading = (line: string): boolean =>
  /^(?:#+\s*)?(SCENE\s+(?:[IVXLCDM]+|\d+|ONE|TWO|THREE|FOUR|FIVE|SIX|SEVEN|EIGHT|NINE|TEN)\b.*|PROLOGUE\b.*|EPILOGUE\b.*|(?:INT|EXT|EST|INT\.\/EXT|I\/E)\.\s+.*)$/i.test(
    line.trim()
  );

const isPageNumberOrMarker = (line: string): boolean => {
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (/^(?:page\s*\d+|\d+\s*$|[-–—_=*]{2,}|[-–—]\s*\d+\s*[-–—])$/i.test(trimmed)) {
    return true;
  }
  if (/^(?:THE END|FINIS|CURTAIN|BLACKOUT|INTERMISSION|CONTINUED|\(CONTINUED\)|\(MORE\))\.?$/i.test(trimmed)) {
    return true;
  }
  return false;
};

const isStageDirectionOnly = (line: string): boolean => {
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (/^\[[^\]]+\]$/.test(trimmed) || /^\([^)]+\)$/.test(trimmed)) {
    return true;
  }
  if (
    /^(?:Enter|Re-enter|Exit|Exeunt|Alarum|Flourish|Sennet|Retreat|Thunder|Lightning|Music|Song|Aside|Stage Direction\s*:)/i.test(
      trimmed
    )
  ) {
    return true;
  }
  if (/^(?:CUT TO:|FADE IN:|FADE OUT\.?|DISSOLVE TO:|SMASH CUT TO:)$/i.test(trimmed)) {
    return true;
  }
  return false;
};

const isCastHeader = (line: string): boolean =>
  /^(?:#+\s*)?(?:DRAMATIS PERSONAE|CHARACTERS(?:\s+IN\s+THE\s+PLAY)?|CAST(?:\s+OF\s+CHARACTERS)?|PERSONS\s+REPRESENTED)\s*:?$/i.test(
    line.trim()
  );

const isStandaloneSpeaker = (line: string): boolean => {
  const trimmed = line.trim().replace(/^@/, '');
  if (!trimmed || trimmed.length > 42) return false;
  if (/[!?;]$/.test(trimmed)) return false;
  const cleaned = trimmed.replace(/\s*\((?:CONT'D|CONTD|V\.O\.|O\.S\.|O\.C\.)\)\s*$/i, '').trim();
  if (!cleaned || cleaned.length < 2) return false;
  if (NON_SPEAKER_HEADINGS.has(cleaned.toUpperCase())) return false;
  if (isActHeading(cleaned) || isSceneHeading(cleaned)) return false;
  // Must contain at least one uppercase letter and no lowercase letters
  return /[A-Z]/.test(cleaned) && !/[a-z]/.test(cleaned) && /^[A-Z0-9\s.'-]+$/.test(cleaned);
};

const parseMitHtml = (html: string, fallbackTitle: string): ParsedPlayResult => {
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const tableTitleMatch = html.match(/<td[^>]*class=["']?play["']?[^>]*>([\s\S]*?)<\/td>/i);
  const rawTitle = tableTitleMatch
    ? stripHtmlTags(tableTitleMatch[1])
    : titleMatch
      ? stripHtmlTags(titleMatch[1]).replace(/:\s*Entire Play$/i, '').trim()
      : fallbackTitle;

  const body = html
    .replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<table\b[^>]*>[\s\S]*?<\/table>/gi, '');

  const tokenRegex =
    /<h3\b[^>]*>([\s\S]*?)<\/h3>|<a\b[^>]*name\s*=\s*["']?speech[^"'>\s]*["']?[^>]*>[\s\S]*?<b>([\s\S]*?)<\/b>[\s\S]*?<\/a>|<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi;

  let currentAct = '';
  let currentScene = '';
  let pendingSpeaker = '';
  const speeches: ScriptSpeech[] = [];

  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(body)) !== null) {
    if (match[1] !== undefined) {
      const heading = stripHtmlTags(match[1]);
      if (/^(ACT\b|INDUCTION\b)/i.test(heading)) {
        currentAct = heading;
        currentScene = '';
        pendingSpeaker = '';
      } else if (heading) {
        currentScene = heading;
        pendingSpeaker = '';
      }
    } else if (match[2] !== undefined) {
      const speaker = normalizeSpeaker(stripHtmlTags(match[2]));
      if (speaker) pendingSpeaker = speaker;
    } else if (match[3] !== undefined) {
      const cleanedBlock = match[3]
        .replace(/<i\b[^>]*>[\s\S]*?<\/i>/gi, '')
        .replace(/<p\b[^>]*>/gi, '\n');

      const lineRegex = /<a\b[^>]*name\s*=\s*["']?(?!speech)[^"'>\s]*["']?[^>]*>([\s\S]*?)<\/a>/gi;
      const lines: string[] = [];
      let lineMatch: RegExpExecArray | null;
      while ((lineMatch = lineRegex.exec(cleanedBlock)) !== null) {
        const cleaned = cleanDialogueLine(stripHtmlTags(lineMatch[1]));
        if (cleaned) lines.push(cleaned);
      }

      if (lines.length === 0) continue;

      const speaker =
        pendingSpeaker || (/epilogue/i.test(currentScene) ? 'EPILOGUE' : 'CHORUS');

      speeches.push({
        id: String(speeches.length),
        act: currentAct,
        scene: currentScene,
        speaker,
        text: lines.join('\n'),
      });
    }
  }

  return {
    title: rawTitle || fallbackTitle,
    author: 'William Shakespeare',
    speeches,
    characters: extractCharacters(speeches),
    formatDetected: 'mit-html',
  };
};

const htmlToPlainText = (html: string): { title: string; text: string } => {
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripHtmlTags(titleMatch[1]) : '';
  const stripped = html
    .replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, '')
    .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|h[1-6]|blockquote|li|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  return { title, text: decodeEntities(stripped) };
};

const parseFountain = (raw: string, fallbackTitle: string): ParsedPlayResult => {
  let title = fallbackTitle;
  let author: string | undefined;

  // Remove Fountain boneyard comments /* ... */ and [[notes]]
  const cleanedRaw = raw
    .replace(/\r\n?/g, '\n')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\[\[[\s\S]*?\]\]/g, '');

  const lines = cleanedRaw.split('\n');
  let index = 0;

  // Parse optional Fountain title page metadata at top of document
  while (index < lines.length) {
    const line = lines[index];
    const metaMatch = line.match(/^(Title|Credit|Author|Authors|Source|Draft date|Contact|Copyright|Notes)\s*:\s*(.*)$/i);
    if (metaMatch) {
      const key = metaMatch[1].toLowerCase();
      const val = metaMatch[2].trim();
      if (key === 'title' && val) title = val;
      if ((key === 'author' || key === 'authors') && val) author = val;
      index += 1;
      continue;
    }
    if (index > 0 && line.trim() === '') {
      index += 1;
      break;
    }
    if (index > 0 && /^\s+/.test(line)) {
      index += 1;
      continue;
    }
    break;
  }

  let currentAct = '';
  let currentScene = '';
  let activeSpeaker = '';
  let currentLines: string[] = [];
  const speeches: ScriptSpeech[] = [];

  const flushSpeech = () => {
    if (activeSpeaker && currentLines.length > 0) {
      speeches.push({
        id: String(speeches.length),
        act: currentAct,
        scene: currentScene,
        speaker: activeSpeaker,
        text: currentLines.join('\n'),
      });
    }
    activeSpeaker = '';
    currentLines = [];
  };

  for (let i = index; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      flushSpeech();
      continue;
    }

    if (trimmed === '===' || /^>.*<$/.test(trimmed)) {
      flushSpeech();
      continue;
    }

    if (/^#\s+/.test(trimmed) || isActHeading(trimmed)) {
      flushSpeech();
      currentAct = trimmed.replace(/^#+\s*/, '').trim();
      currentScene = '';
      continue;
    }

    if (/^#{2,}\s+/.test(trimmed) || isSceneHeading(trimmed) || /^\.[A-Za-z0-9]/.test(trimmed)) {
      flushSpeech();
      currentScene = trimmed.replace(/^#+\s*|^\./, '').trim();
      continue;
    }

    if (isPageNumberOrMarker(trimmed)) {
      flushSpeech();
      continue;
    }

    if (activeSpeaker) {
      // Ignore parentheticals like (whispers)
      if (/^\([^)]*\)$/.test(trimmed)) {
        continue;
      }
      const cleaned = cleanDialogueLine(trimmed);
      if (cleaned) currentLines.push(cleaned);
      continue;
    }

    // Check Fountain character cue: ALL CAPS (or @Name) preceded by blank line or start
    const prevBlank = i === index || lines[i - 1].trim() === '';
    if (prevBlank && isStandaloneSpeaker(trimmed)) {
      const nextLine = lines[i + 1]?.trim() ?? '';
      if (nextLine && !isPageNumberOrMarker(nextLine)) {
        activeSpeaker = normalizeSpeaker(trimmed);
        currentLines = [];
        continue;
      }
    }
  }

  flushSpeech();

  return {
    title,
    author,
    speeches,
    characters: extractCharacters(speeches),
    formatDetected: 'fountain',
  };
};

const parsePlainText = (
  raw: string,
  fallbackTitle: string,
  formatDetected: 'text' | 'html' = 'text',
  presetTitle?: string
): ParsedPlayResult => {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  let title = presetTitle || fallbackTitle;
  let author: string | undefined;

  let currentAct = '';
  let currentScene = '';
  let activeSpeaker = '';
  let currentLines: string[] = [];
  let inCastSection = false;
  const speeches: ScriptSpeech[] = [];

  const flushSpeech = () => {
    if (activeSpeaker && currentLines.length > 0) {
      speeches.push({
        id: String(speeches.length),
        act: currentAct,
        scene: currentScene,
        speaker: activeSpeaker,
        text: currentLines.join('\n'),
      });
    }
    activeSpeaker = '';
    currentLines = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = rawLine.replace(/^>\s?/, '').trim();

    if (!line) {
      flushSpeech();
      continue;
    }

    // Strip markdown bold/italic wrappers for structural checks
    const unstyled = line.replace(/\*\*|__/g, '').trim();

    // Metadata at top before speeches begin
    if (speeches.length === 0 && !activeSpeaker) {
      const titleMeta = unstyled.match(/^Title\s*:\s*(.+)$/i);
      if (titleMeta) {
        title = titleMeta[1].trim();
        continue;
      }
      const authorMeta = unstyled.match(/^(?:Author|By)\s*:\s*(.+)$/i);
      if (authorMeta) {
        author = authorMeta[1].trim();
        continue;
      }
      if (/^#\s+/.test(line) && !isActHeading(unstyled) && !isSceneHeading(unstyled) && !presetTitle) {
        title = unstyled.replace(/^#+\s*/, '').trim();
        continue;
      }
    }

    if (isCastHeader(unstyled)) {
      flushSpeech();
      inCastSection = true;
      continue;
    }

    if (isActHeading(unstyled)) {
      flushSpeech();
      inCastSection = false;
      currentAct = unstyled.replace(/^#+\s*/, '').trim();
      currentScene = '';
      continue;
    }

    if (isSceneHeading(unstyled)) {
      flushSpeech();
      inCastSection = false;
      currentScene = unstyled.replace(/^#+\s*/, '').trim();
      continue;
    }

    if (isPageNumberOrMarker(unstyled) || isStageDirectionOnly(unstyled)) {
      flushSpeech();
      continue;
    }

    // Pattern 1: "SPEAKER: dialogue" or "Speaker Name: dialogue"
    const colonMatch = unstyled.match(
      /^([A-Za-z0-9][A-Za-z0-9\s.'-]{0,36}?)(?:\s*\([^)]*\))?\s*:\s*(.*)$/
    );
    if (colonMatch) {
      const candidate = colonMatch[1].trim();
      const rest = colonMatch[2].trim();
      const candidateUpper = candidate.toUpperCase();
      const wordCount = candidate.split(/\s+/).length;
      if (
        wordCount <= 4 &&
        !NON_SPEAKER_HEADINGS.has(candidateUpper) &&
        !/^(?:http|https|note|setting|time|place|act|scene|stage direction)$/i.test(candidate)
      ) {
        // If we were in a cast list and see a colon with substantial dialogue or no cast-only list, exit cast mode only if followed by dialogue or multiple speakers
        if (inCastSection && rest.length < 25 && !/[.!?"']$/.test(rest)) {
          // Likely a character description in Dramatis Personae ("ROMEO: son to Montague")
          continue;
        }
        inCastSection = false;
        flushSpeech();
        activeSpeaker = normalizeSpeaker(candidate);
        if (rest) {
          const cleaned = cleanDialogueLine(rest);
          if (cleaned) currentLines.push(cleaned);
        }
        continue;
      }
    }

    // Pattern 2: "ALLCAPS. dialogue" (e.g. "ROMEO. But soft!")
    const periodMatch = unstyled.match(/^([A-Z0-9][A-Z0-9\s'-]{1,28})\.\s+(.+)$/);
    if (periodMatch && !NON_SPEAKER_HEADINGS.has(periodMatch[1].trim())) {
      inCastSection = false;
      flushSpeech();
      activeSpeaker = normalizeSpeaker(periodMatch[1]);
      const cleaned = cleanDialogueLine(periodMatch[2]);
      if (cleaned) currentLines.push(cleaned);
      continue;
    }

    // Pattern 3: Standalone ALL-CAPS speaker line
    if (isStandaloneSpeaker(unstyled)) {
      const nextLine = lines[i + 1]?.trim() ?? '';
      if (!inCastSection || (nextLine && !isStandaloneSpeaker(nextLine))) {
        inCastSection = false;
        flushSpeech();
        activeSpeaker = normalizeSpeaker(unstyled);
        continue;
      }
    }

    if (inCastSection) {
      continue;
    }

    if (activeSpeaker) {
      const cleaned = cleanDialogueLine(unstyled);
      if (cleaned) currentLines.push(cleaned);
    }
  }

  flushSpeech();

  return {
    title: title || fallbackTitle,
    author,
    speeches,
    characters: extractCharacters(speeches),
    formatDetected,
  };
};

const parseJsonPlay = (raw: string, fallbackTitle: string): ParsedPlayResult => {
  const parsed: unknown = JSON.parse(raw);

  let title = fallbackTitle;
  let author: string | undefined;
  let rawList: unknown[] = [];

  if (Array.isArray(parsed)) {
    rawList = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (typeof obj.title === 'string' && obj.title.trim()) title = obj.title.trim();
    if (typeof obj.author === 'string' && obj.author.trim()) author = obj.author.trim();
    if (Array.isArray(obj.speeches)) rawList = obj.speeches;
    else if (Array.isArray(obj.lines)) rawList = obj.lines;
  }

  const speeches: ScriptSpeech[] = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const speakerRaw = rec.speaker ?? rec.character ?? rec.role;
    const textRaw = rec.text ?? rec.line ?? rec.dialogue;
    if (typeof speakerRaw !== 'string' || typeof textRaw !== 'string') continue;

    const speaker = normalizeSpeaker(speakerRaw);
    const cleanedLines = textRaw
      .split('\n')
      .map((l) => cleanDialogueLine(l))
      .filter(Boolean);

    if (!speaker || cleanedLines.length === 0) continue;

    speeches.push({
      id: String(speeches.length),
      act: typeof rec.act === 'string' ? rec.act.trim() : '',
      scene: typeof rec.scene === 'string' ? rec.scene.trim() : '',
      speaker,
      text: cleanedLines.join('\n'),
    });
  }

  return {
    title,
    author,
    speeches,
    characters: extractCharacters(speeches),
    formatDetected: 'json',
  };
};

export const parsePlayScript = (
  raw: string,
  options: ParsePlayOptions = {}
): ParsedPlayResult => {
  const fallbackTitle = titleFromFileName(options.fileName);
  const trimmed = raw.trim();

  if (!trimmed) {
    return {
      title: fallbackTitle,
      speeches: [],
      characters: [],
      formatDetected: 'text',
    };
  }

  const ext = options.fileName?.split('.').pop()?.toLowerCase();
  const explicitFormat = options.format ?? 'auto';

  // JSON
  if (
    explicitFormat === 'json' ||
    ext === 'json' ||
    (explicitFormat === 'auto' && (trimmed.startsWith('{') || trimmed.startsWith('[')))
  ) {
    try {
      return parseJsonPlay(trimmed, fallbackTitle);
    } catch {
      if (explicitFormat === 'json') {
        return { title: fallbackTitle, speeches: [], characters: [], formatDetected: 'json' };
      }
    }
  }

  // HTML
  const looksLikeHtml =
    /<(?:html|!doctype|blockquote|h3|body|div|p)\b/i.test(trimmed) &&
    /<\/[a-z0-9]+>/i.test(trimmed);

  if (explicitFormat === 'html' || ext === 'html' || ext === 'htm' || (explicitFormat === 'auto' && looksLikeHtml)) {
    const isMitHtml =
      /name\s*=\s*["']?speech/i.test(trimmed) ||
      (/<blockquote\b/i.test(trimmed) && /<a\b[^>]*name\s*=/i.test(trimmed));
    if (isMitHtml) {
      return parseMitHtml(trimmed, fallbackTitle);
    }
    const { title, text } = htmlToPlainText(trimmed);
    return parsePlainText(text, fallbackTitle, 'html', title || undefined);
  }

  // Fountain
  const looksLikeFountain =
    /^(?:INT|EXT|EST|INT\.\/EXT|I\/E)\.\s+/m.test(trimmed) ||
    /\/\*[\s\S]*?\*\//.test(trimmed) ||
    /^\s*(?:Credit|Draft date|Source|Contact)\s*:/im.test(trimmed) ||
    /^(?:FADE IN:|CUT TO:|===)$/m.test(trimmed);

  if (explicitFormat === 'fountain' || ext === 'fountain' || (explicitFormat === 'auto' && looksLikeFountain)) {
    return parseFountain(trimmed, fallbackTitle);
  }

  // Plain text / Markdown
  return parsePlainText(trimmed, fallbackTitle, 'text');
};

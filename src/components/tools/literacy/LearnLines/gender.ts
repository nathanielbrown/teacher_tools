import type { ScriptSpeech } from './types';

export type VoiceGender = 'male' | 'female' | 'neutral';

const FEMALE_TITLES = new Set([
  'LADY',
  'DUCHESS',
  'GENTLEWOMAN',
  'PRINCESS',
  'MISTRESS',
  'COUNTESS',
  'HOSTESS',
  'GODDESS',
  'ACTRESS',
  'WAITRESS',
  'EMPRESS',
  'GRANDMOTHER',
  'MOTHER',
  'QUEEN',
  'DAME',
  'NURSE',
  'WITCH',
  'MAID',
  'SISTER',
  'DAUGHTER',
  'WIFE',
  'WIDOW',
  'AUNT',
  'MRS',
  'MISS',
  'MS',
  'MADAM',
  'GIRL',
  'WOMAN',
  'FAIRY',
  'ABBESS',
  'NUN',
  'BRIDE',
  'SHEPHERDESS',
]);

const MALE_TITLES = new Set([
  'KING',
  'LORD',
  'PRINCE',
  'DUKE',
  'EARL',
  'SIR',
  'MR',
  'MISTER',
  'MASTER',
  'GENTLEMAN',
  'BOY',
  'MAN',
  'FATHER',
  'DAD',
  'GRANDFATHER',
  'GRANDPA',
  'UNCLE',
  'BROTHER',
  'SON',
  'HUSBAND',
  'FRIAR',
  'CARDINAL',
  'BISHOP',
  'ARCHBISHOP',
  'PRIEST',
  'ABBOT',
  'MONK',
  'CAPTAIN',
  'GENERAL',
  'COLONEL',
  'MAJOR',
  'SERGEANT',
  'SOLDIER',
  'KNIGHT',
  'SQUIRE',
  'BARON',
  'EMPEROR',
  'COUNT',
  'SHERIFF',
  'WATCHMAN',
  'POLICEMAN',
  'FISHERMAN',
  'SHEPHERD',
  'BOATSWAIN',
  'PROVOST',
  'BASTARD',
  'DON',
  'HOST',
  'GROOM',
]);

const FEMALE_NAMES = new Set([
  // Shakespeare female roles
  'JULIET',
  'CLEOPATRA',
  'ROSALIND',
  'DESDEMONA',
  'CRESSIDA',
  'HELENA',
  'PORTIA',
  'ISABELLA',
  'VIOLA',
  'IMOGEN',
  'OLIVIA',
  'CELIA',
  'EMILIA',
  'JULIA',
  'BEATRICE',
  'MARIA',
  'KATHARINA',
  'KATHARINE',
  'ADRIANA',
  'ROSALINE',
  'REGAN',
  'GONERIL',
  'CORDELIA',
  'OPHELIA',
  'GERTRUDE',
  'MIRANDA',
  'TITANIA',
  'HERMIA',
  'HERMIONE',
  'PERDITA',
  'PAULINA',
  'CHARMIAN',
  'MARINA',
  'BIANCA',
  'NERISSA',
  'JESSICA',
  'HERO',
  'MARGARET',
  'ELIZABETH',
  'ANNE',
  'CONSTANCE',
  'ELEANOR',
  'TAMORA',
  'LAVINIA',
  'VOLUMNIA',
  'VIRGILIA',
  'CALPURNIA',
  'OCTAVIA',
  'SILVIA',
  'LUCIANA',
  'MARIANA',
  'AUDREY',
  'PHEBE',
  'DIANA',
  'HIPPOLYTA',
  'URSULA',
  // Common school / everyday female names
  'ALICE',
  'ANNA',
  'AMY',
  'EMILY',
  'EMMA',
  'SARAH',
  'LUCY',
  'SOPHIE',
  'CHLOE',
  'HANNAH',
  'GRACE',
  'LILY',
  'MIA',
  'OLIVE',
  'RACHEL',
  'CLAIRE',
  'ZOE',
  'CINDERELLA',
  'GRETEL',
  'DOROTHY',
  'WENDY',
  'BELLE',
  'ARIEL',
  'JANE',
  'MARY',
  'LAURA',
  'KATE',
  'MAYA',
  'CHLOE',
  'ELLA',
  'CHARLOTTE',
  'AMELIA',
  'ISLA',
  'AVA',
  'RUBY',
  'MOLLY',
  'DAISY',
  'POPPY',
]);

const MALE_NAMES = new Set([
  // Shakespeare male roles
  'HAMLET',
  'OTHELLO',
  'IAGO',
  'FALSTAFF',
  'MACBETH',
  'ROMEO',
  'BRUTUS',
  'CASSIUS',
  'CAESAR',
  'ANTONY',
  'OCTAVIUS',
  'LEAR',
  'GLOUCESTER',
  'EDGAR',
  'EDMUND',
  'KENT',
  'PROSPERO',
  'CALIBAN',
  'FERDINAND',
  'ANTONIO',
  'SEBASTIAN',
  'ALONSO',
  'GONZALO',
  'STEPHANO',
  'TRINCULO',
  'SHYLOCK',
  'BASSANIO',
  'GRATIANO',
  'LORENZO',
  'PETRUCHIO',
  'LUCENTIO',
  'HORTENSIO',
  'TRANIO',
  'BAPTISTA',
  'GRUMIO',
  'BENEDICK',
  'CLAUDIO',
  'LEONATO',
  'PEDRO',
  'ORLANDO',
  'OLIVER',
  'TOUCHSTONE',
  'JAQUES',
  'MALVOLIO',
  'ORSINO',
  'FESTE',
  'ANDREW',
  'TOBY',
  'LYSANDER',
  'DEMETRIUS',
  'THESEUS',
  'OBERON',
  'BOTTOM',
  'PUCK',
  'MERCUTIO',
  'BENVOLIO',
  'TYBALT',
  'CAPULET',
  'MONTAGUE',
  'PARIS',
  'LAURENCE',
  'SAMPSON',
  'GREGORY',
  'HORATIO',
  'LAERTES',
  'POLONIUS',
  'CLAUDIUS',
  'MACDUFF',
  'BANQUO',
  'MALCOLM',
  'DUNCAN',
  'CASSIO',
  'RODERIGO',
  'HENRY',
  'RICHARD',
  'EDWARD',
  'JOHN',
  'HOTSPUR',
  'BOLINGBROKE',
  'WARWICK',
  'BUCKINGHAM',
  'SUFFOLK',
  'YORK',
  'CLARENCE',
  'HASTINGS',
  'NORFOLK',
  'NORTHUMBERLAND',
  'SALISBURY',
  'TALBOT',
  'WOLSEY',
  'TIMON',
  'APEMANTUS',
  'TITUS',
  'AARON',
  'LUCIUS',
  'MARCUS',
  'CORIOLANUS',
  'MENENIUS',
  'TROILUS',
  'PANDARUS',
  'HECTOR',
  'ACHILLES',
  'ULYSSES',
  'DIOMEDES',
  'PERICLES',
  'LEONTES',
  'CAMILLO',
  'AUTOLYCUS',
  'CYMBELINE',
  'POSTHUMUS',
  'IACHIMO',
  'CLOTEN',
  'BELARIUS',
  'PISANIO',
  'BERTRAM',
  'PAROLLES',
  'LAFEU',
  'VINCENTIO',
  'ANGELO',
  'ESCALUS',
  'LUCIO',
  'POMPEY',
  'VALENTINE',
  'PROTEUS',
  'LAUNCE',
  'BIRON',
  'ARMADO',
  'COSTARD',
  'BOYET',
  'DROMIO',
  'PISTOL',
  'BARDOLPH',
  'POINS',
  'SHALLOW',
  'FORD',
  'EVANS',
  'FLUELLEN',
  'CADE',
  'ENOBARBUS',
  'GUIDERIUS',
  // Common school / everyday male names
  'ADAM',
  'ALEXANDER',
  'ARTHUR',
  'BEN',
  'BOB',
  'CHARLIE',
  'DANIEL',
  'DAVID',
  'ETHAN',
  'FRANK',
  'FRED',
  'GEORGE',
  'HARRY',
  'JACK',
  'JAMES',
  'JOE',
  'LIAM',
  'LUCAS',
  'LUKE',
  'MARK',
  'MAX',
  'MICHAEL',
  'NOAH',
  'OSCAR',
  'PAUL',
  'PETER',
  'ROBERT',
  'RYAN',
  'SAM',
  'SIMON',
  'THOMAS',
  'TOM',
  'WILLIAM',
  'WOLF',
  'WIZARD',
  'PIRATE',
  'HANSEL',
  'ALADDIN',
  'ROBIN',
]);

const FEMALE_CONTEXT_CUES = /\b(?:she|her|hers|herself|girl|woman|lady|madam|mistress)\b/gi;
const MALE_CONTEXT_CUES = /\b(?:he|him|his|himself|boy|man|gentleman|sir|lord)\b/gi;

const escapeRegExp = (str: string): string =>
  str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const tokenizeSpeaker = (speakerName: string): string[] =>
  speakerName
    .toUpperCase()
    .replace(/[^A-Z0-9\s'-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

const inferFromScriptContext = (
  speakerName: string,
  speeches: ScriptSpeech[]
): VoiceGender => {
  const cleanName = speakerName.trim();
  if (cleanName.length < 2) return 'neutral';

  const nameRegex = new RegExp(`\\b${escapeRegExp(cleanName)}\\b`, 'i');
  let femaleScore = 0;
  let maleScore = 0;

  for (const speech of speeches) {
    if (speech.speaker === speakerName) continue;
    if (!nameRegex.test(speech.text)) continue;

    const femaleMatches = speech.text.match(FEMALE_CONTEXT_CUES);
    const maleMatches = speech.text.match(MALE_CONTEXT_CUES);
    femaleScore += femaleMatches ? femaleMatches.length : 0;
    maleScore += maleMatches ? maleMatches.length : 0;
  }

  if (femaleScore > maleScore) return 'female';
  if (maleScore > femaleScore) return 'male';
  return 'neutral';
};

/**
 * Guesses whether an actor/character role is male, female, or neutral
 * using explicit title/role keywords, curated name sets, and optional script context.
 */
export const guessSpeakerGender = (
  speakerName: string | null | undefined,
  speeches?: ScriptSpeech[]
): VoiceGender => {
  if (!speakerName) return 'neutral';
  const tokens = tokenizeSpeaker(speakerName);
  if (tokens.length === 0) return 'neutral';

  // Stage 1: Explicit titles (check female first so compound titles like LADY MACBETH or DUCHESS OF YORK win)
  for (const token of tokens) {
    if (FEMALE_TITLES.has(token)) return 'female';
  }
  for (const token of tokens) {
    if (MALE_TITLES.has(token)) return 'male';
  }

  // Stage 2: Curated character & first-name dictionaries
  for (const token of tokens) {
    if (FEMALE_NAMES.has(token)) return 'female';
  }
  for (const token of tokens) {
    if (MALE_NAMES.has(token)) return 'male';
  }

  // Stage 3: Script pronoun inference when full speeches are available
  if (speeches && speeches.length > 0) {
    return inferFromScriptContext(speakerName, speeches);
  }

  return 'neutral';
};

export const buildSpeakerGenderMap = (
  speeches: ScriptSpeech[]
): Map<string, VoiceGender> => {
  const map = new Map<string, VoiceGender>();
  for (const speech of speeches) {
    if (!map.has(speech.speaker)) {
      map.set(speech.speaker, guessSpeakerGender(speech.speaker, speeches));
    }
  }
  return map;
};

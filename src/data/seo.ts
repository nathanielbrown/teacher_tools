import { SUPPORTED_LOCALES, type Locale } from '../i18n';

export const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://classrex.com').replace(
  /\/$/,
  ''
);

export const LOCALE_OG_MAP: Record<Locale, string> = {
  en: 'en_AU',
  fr: 'fr_FR',
  ja: 'ja_JP',
  th: 'th_TH',
  vi: 'vi_VN',
  zh: 'zh_CN',
};

export const TAB_OG_IMAGE_MAP: Record<string, string> = {
  'Teacher Tools': '/og/teacher-tools.png',
  'Classroom Games': '/og/classroom-games.png',
  'Student Tools': '/og/student-tools.png',
};

export const getOgImagePath = (mainSection?: string): string =>
  (mainSection && TAB_OG_IMAGE_MAP[mainSection]) || '/og/default.png';

export interface YearRangeLabels {
  yearsLabel: string;
  gradesLabel: string;
  agesLabel: string;
  shortBadge: string;
}

export const formatYearRangeLabels = (yearRange: [number, number]): YearRangeLabels => {
  const [rawStart, rawEnd] = yearRange;
  const start = Math.max(0, Math.min(12, rawStart));
  const end = Math.max(start, Math.min(12, rawEnd));

  const yearStart = start === 0 ? 'Prep' : `Year ${start}`;
  const gradeStart = start === 0 ? 'K' : `${start}`;
  const ageStart = start + 5;
  const ageEnd = end + 6;

  if (start === end) {
    return {
      yearsLabel: yearStart,
      gradesLabel: start === 0 ? 'Kindergarten' : `Grade ${end}`,
      agesLabel: `Ages ${ageStart}–${ageEnd}`,
      shortBadge: start === 0 ? 'K' : `Y${end}`,
    };
  }

  return {
    yearsLabel: `${yearStart}–Year ${end}`,
    gradesLabel: `Grades ${gradeStart}–${end}`,
    agesLabel: `Ages ${ageStart}–${ageEnd}`,
    shortBadge: start === 0 ? `K–${end}` : `Y${start}–${end}`,
  };
};

export const formatTypicalAgeRange = (yearRange: [number, number]): string => {
  const [rawStart, rawEnd] = yearRange;
  const start = Math.max(0, Math.min(12, rawStart));
  const end = Math.max(start, Math.min(12, rawEnd));
  return `${start + 5}-${end + 6}`;
};

export const TOOL_HELP_PREFIX_MAP: Record<string, string> = {
  emotionpicker: 'emotion',
  fractiontool: 'fractionTool',
  numberspinner: 'numberSpinner',
  colourhunt: 'colourHunt',
  wouldyourather: 'wyr',
  guessinggame: 'guessingGame',
  reactiontime: 'reactionTime',
  missingaddition: 'quiz.missing',
  missingsubtraction: 'quiz.missing',
  missingmultiplication: 'quiz.missing',
  missingdivision: 'quiz.missing',
};

export const stripRichTags = (text: string): string =>
  text
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();

export const getToolHelpStepsFromMessages = (
  toolId: string,
  messages: Record<string, string>,
  fallbackMessages?: Record<string, string>
): string[] => {
  const prefix = TOOL_HELP_PREFIX_MAP[toolId] || toolId;
  const steps: string[] = [];
  for (let i = 1; i <= 10; i++) {
    const key = `${prefix}.help.step${i}`;
    const raw = messages[key] || fallbackMessages?.[key];
    if (!raw) break;
    const cleaned = stripRichTags(raw);
    if (cleaned) steps.push(cleaned);
  }
  return steps;
};

export const TOOL_SYNONYMS: Record<string, string[]> = {
  namepicker: ['wheel of names', 'random student picker', 'lucky dip', 'popsicle sticks', 'name wheel'],
  soundlevel: ['noise meter', 'classroom volume', 'decibel meter', 'bouncy balls', 'quiet monitor'],
  mabblocks: ['base 10 blocks', 'place value blocks', 'dienes blocks', 'tens and ones', 'hundreds'],
  lessonboard: ['classroomscreen', 'classroom screen', 'morning board', 'lesson widgets', 'daily board'],
  countdown: ['classroom timer', 'sand timer', 'visual timer', 'hourglass', 'egg timer'],
  stopwatch: ['lap timer', 'chronometer', 'elapsed time'],
  examclock: ['test timer', 'assessment clock', 'exam countdown'],
  dailyschedule: ['visual timetable', 'day plan', 'agenda', 'routine'],
  eventcalendar: ['school calendar', 'milestone tracker', 'term countdown', 'class calendar'],
  diceroller: ['virtual dice', '3d dice', 'online dice', 'dice simulator', 'roll dice'],
  flipcoin: ['coin toss', 'heads or tails', 'random coin'],
  fractionwall: ['fraction strips', 'fraction tiles', 'equivalent fractions', 'fraction bars'],
  fractiontool: ['pie fractions', 'fraction circle', 'parts of a whole'],
  clock: ['teaching clock', 'analog clock', 'telling time', 'analogue clock'],
  tellingtime: ['read the clock', 'time quiz', 'clock practice'],
  whiteboard: ['digital whiteboard', 'interactive whiteboard', 'drawing board', 'sketch pad'],
  seatingplan: ['seating chart', 'desk arrangement', 'classroom layout', 'table plan'],
  groupmaker: ['random group generator', 'team maker', 'pair students', 'group generator'],
  groupnamegenerator: ['team name generator', 'random team names', 'house name generator'],
  groupscoreboard: ['team points', 'house points', 'class scoreboard', 'tally board'],
  marblejar: ['reward jar', 'class rewards', 'behaviour jar', 'behavior jar', 'token jar'],
  starchart: ['sticker chart', 'reward chart', 'class points', 'behaviour chart'],
  behaviourdiamond: ['behavior chart', 'positive behaviour tracker', 'choices chart', 'clip chart'],
  tenframe: ['ten frame', 'subitizing', 'number bonds', 'dot cards', 'rekenrek'],
  geoboard: ['pegboard', 'rubber bands', 'shapes geometry', 'area perimeter'],
  numberline: ['jump strategy', 'number line', 'skip counting', 'addition subtraction'],
  hundredschart: ['100 chart', 'hundred square', 'skip counting', 'prime numbers'],
  abacus: ['bead frame', 'rekenrek', 'place value', 'soroban'],
  graph: ['cartesian plane', 'coordinate grid', 'graphing calculator', 'plot equations'],
  graphicorganizer: ['venn diagram', 't-chart', 'kwl chart', 'mind map', 'thinking map'],
  qrcodegenerator: ['qr code maker', 'classroom qr', 'link qr'],
  wordbuilder: ['phonics tiles', 'letter tiles', 'spelling builder', 'cvc words'],
  storystarters: ['writing prompts', 'creative writing ideas', 'narrative prompts'],
  flashcards: ['flashcard presenter', 'sight words', 'spaced repetition', 'vocab cards'],
  wordcloud: ['word art', 'brainstorm cloud', 'tag cloud', 'word frequency'],
  classpoll: ['live poll', 'quick vote', 'classroom voting', 'survey'],
  customspinner: ['prize wheel', 'spin the wheel', 'spinner', 'decision wheel'],
  numberspinner: ['random number wheel', 'math spinner', 'number wheel'],
  wouldyourather: ['icebreaker', 'morning meeting', 'brain break', 'discussion prompt'],
  hotseat: ['back to the board', 'taboo', 'vocabulary game', 'guessing game'],
  higherorlower: ['card probability game', 'number guessing', 'hi-lo game'],
  guessinggame: ['emoji quiz', 'emoji guessing game', 'vocabulary quiz'],
  colourhunt: ['color scavenger hunt', 'find the color', 'early years brain break'],
  imagereveal: ['mystery picture', 'picture reveal game', 'slow reveal'],
  revealword: ['hangman alternative', 'mystery word game', 'letter reveal'],
  simonsays: ['listening game', 'movement brain break', 'follow instructions'],
  whatsmissing: ['memory tray game', 'kims game', 'observation game'],
  targetnumber: ['countdown numbers game', 'number target challenge', 'mental math puzzle'],
  mathtugofwar: ['math race', 'two player math game', 'arithmetic tug of war'],
  guesstime: ['time estimation game', 'internal clock challenge', 'seconds game'],
  guessangle: ['angle estimation', 'protractor practice', 'estimate angles'],
  learnlines: ['script memorizer', 'drama lines', 'shakespeare practice'],
  sentencebuilder: ['syntax practice', 'parts of speech', 'grammar builder'],
  circuits: ['electric circuits', 'circuit simulator', 'ohms law', 'series parallel'],
  periodictable: ['elements table', 'chemistry elements', 'atomic number'],
  bohratom: ['atom builder', 'electron shells', 'protons neutrons'],
  rayoptics: ['lenses and mirrors', 'light refraction', 'ray diagram', 'optics'],
  molecularmodels: ['3d molecules', 'chemistry models', 'atoms bonds', 'vsepr'],
  chemicalfireworks: ['flame test', 'emission spectra', 'element colors'],
  thermalconduction: ['heat transfer', 'conductors insulators', 'particle simulation'],
  roomconvection: ['convection currents', 'heat circulation', 'thermal airflow'],
  inkdiffusion: ['brownian motion', 'particle diffusion', 'temperature simulation'],
  springscales: ['hookes law', 'force meter', 'newton scale', 'weight measurement'],
  standingwave: ['wave interference', 'harmonics', 'fourier synthesis', 'sound waves'],
  ecosystem: ['predator prey', 'food web simulation', 'population dynamics'],
  poolgame: ['billiards physics', 'elastic collisions', 'momentum simulation'],
  pulleysimulator: ['simple machines', 'mechanical advantage', 'forces'],
  gearsimulator: ['gear ratio', 'simple machines', 'torque', 'cogs'],
  songmaker: ['music sequencer', 'chrome music lab', 'beat maker', 'melody'],
  snowflake: ['rotational symmetry', 'paper snowflake', 'mirror symmetry art'],
  timeline: ['history timeline', 'chronological order', 'event sequencing'],
  metronome: ['bpm', 'tempo', 'rhythm', 'beat'],
  colourpicker: ['color wheel', 'hex picker', 'rgb palette'],
  classjobs: ['classroom helpers', 'student jobs', 'roster jobs'],
  tournaments: ['bracket generator', 'knockout bracket', 'round robin'],
  emotionpicker: ['check in', 'feelings wheel', 'mood meter'],
  spelling: ['spelling test', 'dictation', 'phonics practice'],
  findtheword: ['word search', 'word find', 'word puzzle'],
  crossword: ['crossword maker', 'vocabulary puzzle'],
  lettertracing: ['handwriting', 'alphabet tracing', 'formation'],
  typinggame: ['touch typing', 'keyboard practice', 'wpm'],
  timestable: ['multiplication facts', 'times tables', 'math drill'],
  moneytool: ['counting money', 'coins and notes', 'making change'],
  missingaddition: ['missing addend', 'addition quiz', 'number bonds'],
  missingsubtraction: ['missing subtrahend', 'subtraction quiz', 'fact families'],
  missingmultiplication: ['missing factor', 'multiplication quiz', 'division link'],
  missingdivision: ['missing divisor', 'division quiz', 'inverse operations'],
  marblecounting: ['subitizing game', 'early counting', 'number recognition'],
  binarynumbers: ['base 2', 'bits and bytes', 'computer science'],
  balanceequations: ['algebra balance', 'equivalent equations', 'scale'],
  galtonboard: ['bean machine', 'binomial distribution', 'pascal triangle', 'bell curve'],
  tangram: ['geometry puzzle', 'spatial reasoning', 'shape composition'],
  areaperimeter: ['area perimeter grid', 'counting squares', 'distributive law'],
  foldingnets: ['3d nets', 'polyhedra', 'euler formula', 'cube net'],
  statsexplorer: ['mean median mode', 'box plot', 'histogram', 'data'],
  kinematics: ['projectile motion', 'physics lab', 'velocity acceleration'],
  sinkorfloat: ['buoyancy', 'density', 'water experiment'],
  logicgates: ['boolean logic', 'and or not', 'truth table'],
  reactiontime: ['reflex test', 'response speed', 'millisecond timer'],
  simongame: ['memory sequence', 'pattern game', 'brain training'],
  emojimatch: ['concentration game', 'card matching', 'memory pairs'],
  mathmatch: ['mental math memory', 'equation matching', 'arithmetic pairs'],
  towersofhanoi: ['recursive puzzle', 'logic disks', 'algorithm game'],
  bridgecrossing: ['fox chicken grain', 'river crossing puzzle', 'logic riddle'],
  sudoku: ['number puzzle', 'logic grid', '4x4 6x6 9x9 sudoku'],
  classrex: ['dinosaur runner', 'dino jump game', 'brain break game'],
};

const SECTION_TITLE_SUFFIX: Record<string, string> = {
  'Teacher Tools': 'Free Interactive Classroom Tool',
  'Classroom Games': 'Free Educational Classroom Game',
  'Student Tools': 'Free Interactive Learning Tool',
};

export const buildToolSeoTitle = (toolName: string, mainSection: string): string => {
  const suffix = SECTION_TITLE_SUFFIX[mainSection] || 'Free Interactive Classroom Tool';
  return `${toolName} — ${suffix} | ClassRex`;
};

const truncateOnWordBoundary = (text: string, maxLength: number): string => {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLength) return normalized;
  const sliced = normalized.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const base = lastSpace > 60 ? sliced.slice(0, lastSpace) : sliced;
  return `${base.replace(/[,;:.–-]+$/, '')}…`;
};

export const buildToolMetaDescription = (
  toolName: string,
  shortDesc: string,
  infoText: string,
  yearRange: [number, number]
): string => {
  const { gradesLabel } = formatYearRangeLabels(yearRange);
  const core = (infoText || shortDesc || toolName).replace(/\s+/g, ' ').trim();
  const ending = `For ${gradesLabel}. Free, no login, works offline.`;
  const candidate = core.endsWith('.') ? `${core} ${ending}` : `${core}. ${ending}`;
  if (candidate.length <= 160) return candidate;
  const shortCore = (shortDesc || core).replace(/\s+/g, ' ').trim();
  const compact = `${toolName}: ${shortCore}. ${ending}`;
  if (compact.length <= 160) return compact;
  return truncateOnWordBoundary(`${core} Free, no login, works offline.`, 160);
};

export interface ToolFaqItem {
  question: string;
  answer: string;
}

export interface BuildToolFaqsParams {
  toolName: string;
  shortDesc: string;
  infoText: string;
  yearRange: [number, number];
  sectionName: string;
  mainSection: string;
  helpSteps?: string[];
  synonyms?: string[];
}

export const buildToolFaqs = ({
  toolName,
  shortDesc,
  infoText,
  yearRange,
  sectionName,
  mainSection,
  helpSteps,
  synonyms,
}: BuildToolFaqsParams): ToolFaqItem[] => {
  const { yearsLabel, gradesLabel, agesLabel } = formatYearRangeLabels(yearRange);
  const descriptionBody = (infoText || shortDesc).replace(/\s+/g, ' ').trim();
  const summarySentence = descriptionBody.endsWith('.') ? descriptionBody : `${descriptionBody}.`;
  const synonymClause =
    synonyms && synonyms.length > 0
      ? ` Teachers also search for it as ${synonyms.slice(0, 2).join(' or ')}.`
      : '';

  const faqs: ToolFaqItem[] = [
    {
      question: `What is ${toolName} and how do teachers use it in the classroom?`,
      answer: `${summarySentence} It is part of the ClassRex ${mainSection} collection under ${sectionName} and is built for quick, distraction-free use on interactive whiteboards, laptops, and student tablets.${synonymClause}`,
    },
  ];

  if (helpSteps && helpSteps.length > 0) {
    const numbered = helpSteps
      .map((step, i) => `${i + 1}) ${step.replace(/\.$/, '')}`)
      .join(' ');
    faqs.push({
      question: `How do you use ${toolName}?`,
      answer: `${numbered}.`,
    });
  }

  faqs.push(
    {
      question: `Which year or grade levels is ${toolName} best suited for?`,
      answer: `${toolName} is designed for ${yearsLabel} (${gradesLabel}, ${agesLabel}). It works seamlessly on desktop browsers, classroom smartboards, Chromebooks, iPads, and phones.`,
    },
    {
      question: `Is ${toolName} free, offline-ready, and safe for student privacy?`,
      answer: `Yes. ${toolName} is 100% free and ad-free, requires no student or teacher login, uses zero cookies or cloud tracking, and works offline once loaded as a Progressive Web App (PWA). Any lists or settings stay exclusively in your device's local storage, aligned with COPPA, GDPR, FERPA, and the Australian Privacy Principles.`,
    }
  );

  return faqs;
};

export interface BreadcrumbItem {
  name: string;
  url: string;
}

export interface JsonLdToolInput {
  kind: 'tool';
  url: string;
  toolName: string;
  description: string;
  shortDesc?: string;
  mainSection: string;
  sectionName: string;
  yearRange: [number, number];
  imageUrl: string;
  breadcrumbs: BreadcrumbItem[];
  faqs: ToolFaqItem[];
  helpSteps?: string[];
  keywords?: string[];
}

export interface JsonLdHubInput {
  kind: 'hub';
  url: string;
  title: string;
  description: string;
  imageUrl: string;
  breadcrumbs: BreadcrumbItem[];
  items: Array<{ name: string; url: string; description: string }>;
}

export interface JsonLdPageInput {
  kind: 'about' | 'privacy';
  url: string;
  title: string;
  description: string;
  imageUrl: string;
  breadcrumbs: BreadcrumbItem[];
}

export type JsonLdInput = JsonLdToolInput | JsonLdHubInput | JsonLdPageInput;

const buildOrganizationNode = () => ({
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: 'ClassRex',
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/favicon.png`,
  description:
    'Free, privacy-first, offline-capable interactive classroom tools, math manipulatives, science simulations, and educational games for teachers and students.',
  sameAs: ['https://www.patreon.com/cw/ClassRex/'],
});

const buildBreadcrumbNode = (breadcrumbs: BreadcrumbItem[]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: breadcrumbs.map((crumb, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: crumb.name,
    item: crumb.url,
  })),
});

export const buildJsonLdGraph = (input: JsonLdInput): Record<string, unknown> => {
  if (input.kind === 'tool') {
    const { yearsLabel, gradesLabel } = formatYearRangeLabels(input.yearRange);
    const typicalAgeRange = formatTypicalAgeRange(input.yearRange);
    const keywordList = Array.from(
      new Set(
        [input.toolName, input.sectionName, input.mainSection, ...(input.keywords ?? [])]
          .map((k) => k.trim())
          .filter(Boolean)
      )
    );

    const graph: Array<Record<string, unknown>> = [
      buildOrganizationNode(),
      {
        '@type': ['WebApplication', 'LearningResource'],
        '@id': `${input.url}#app`,
        name: input.toolName,
        url: input.url,
        description: input.description,
        image: input.imageUrl,
        applicationCategory: 'EducationalApplication',
        learningResourceType: 'Interactive Resource',
        operatingSystem: 'Any (Web Browser, Offline PWA)',
        browserRequirements: 'Requires a modern browser with JavaScript enabled.',
        isAccessibleForFree: true,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        educationalLevel: [yearsLabel, gradesLabel],
        typicalAgeRange,
        educationalUse: [input.mainSection, input.sectionName],
        audience: [
          { '@type': 'EducationalAudience', educationalRole: 'teacher' },
          { '@type': 'EducationalAudience', educationalRole: 'student' },
        ],
        keywords: keywordList.join(', '),
        inLanguage: [...SUPPORTED_LOCALES],
        featureList: [
          '100% Free & Ad-Free',
          'No Login Required',
          'Works Offline (PWA)',
          'Zero Cookies & Zero Cloud Tracking (Local Storage Only)',
        ],
        publisher: { '@id': `${SITE_URL}/#organization` },
      },
      buildBreadcrumbNode(input.breadcrumbs),
      {
        '@type': 'FAQPage',
        mainEntity: input.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer,
          },
        })),
      },
    ];

    if (input.helpSteps && input.helpSteps.length > 0) {
      graph.push({
        '@type': 'HowTo',
        '@id': `${input.url}#howto`,
        name: `How to Use ${input.toolName}`,
        description: input.shortDesc || input.description,
        step: input.helpSteps.map((text, index) => ({
          '@type': 'HowToStep',
          position: index + 1,
          text,
        })),
      });
    }

    return {
      '@context': 'https://schema.org',
      '@graph': graph,
    };
  }

  if (input.kind === 'hub') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        buildOrganizationNode(),
        {
          '@type': 'WebSite',
          '@id': `${SITE_URL}/#website`,
          name: 'ClassRex',
          url: `${SITE_URL}/`,
          inLanguage: [...SUPPORTED_LOCALES],
          publisher: { '@id': `${SITE_URL}/#organization` },
          potentialAction: {
            '@type': 'SearchAction',
            target: {
              '@type': 'EntryPoint',
              urlTemplate: `${SITE_URL}/?q={search_term_string}`,
            },
            'query-input': 'required name=search_term_string',
          },
        },
        {
          '@type': 'CollectionPage',
          '@id': `${input.url}#collection`,
          name: input.title,
          url: input.url,
          description: input.description,
          image: input.imageUrl,
          isPartOf: { '@id': `${SITE_URL}/#website` },
          inLanguage: [...SUPPORTED_LOCALES],
          mainEntity: {
            '@type': 'ItemList',
            numberOfItems: input.items.length,
            itemListElement: input.items.map((item, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: item.name,
              url: item.url,
              description: item.description,
            })),
          },
        },
        buildBreadcrumbNode(input.breadcrumbs),
      ],
    };
  }

  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationNode(),
      {
        '@type': input.kind === 'about' ? 'AboutPage' : 'WebPage',
        '@id': `${input.url}#webpage`,
        name: input.title,
        url: input.url,
        description: input.description,
        image: input.imageUrl,
        inLanguage: [...SUPPORTED_LOCALES],
        about: { '@id': `${SITE_URL}/#organization` },
      },
      buildBreadcrumbNode(input.breadcrumbs),
    ],
  };
};

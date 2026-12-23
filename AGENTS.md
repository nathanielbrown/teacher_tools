# ClassRex (`teacher_tools`) — Agent Guide

React 19 + TypeScript (`strict: true`) + Vite + Tailwind CSS + Framer Motion + `react-intl` classroom tools suite.
Everything runs locally in the browser with no backend; static loading is preferred and external network resources must be avoided.

## Commands
- `npm run check` — **Run after any code change** (runs `type-check`, `lint`, and `vitest` in one command).
- `npm run build` — Generates `public/sitemap.xml` via `gen_sitemap.js`, type-checks, and builds production PWA bundle (`ANALYZE=true npm run build` emits `stats.html`).
- `npm run i18n -- <cmd>` — Query/edit `src/i18n/*.json` without reading full locale files (`get`, `set`, `set-all`, `delete`, `missing`, `unused`).
- `npm run tools:list -- [filter]` — Print a compact table of every tool (`id | tab | file | lines | features | storage keys`) without opening files.

## Task → Where to Look First (Avoid Scanning the Whole Repo)
| Task | Files / Commands to Use First |
| --- | --- |
| Find a tool's file, hooks, or storage keys | Run `npm run tools:list -- <keyword>` |
| Add a new classroom tool | Read `.agents/skills/add-new-tool/SKILL.md`, then add under `src/components/tools/<category>/`, register in `src/data/tools/*.tsx`, add i18n keys via `npm run i18n` |
| Edit translations / tool names / tool info | `npm run i18n -- get <prefix>` and `set-all` (all 6 locales: `en`, `fr`, `ja`, `th`, `vi`, `zh`); do NOT open full locale JSONs |
| Fix URL routing, tab state, or SEO metadata | `src/hooks/useAppRoute.ts`, `src/App.tsx`, `src/tests/routing.test.ts` |
| Change sidebar, top bar, or Help & Info modal | `src/components/Layout.tsx`, `src/components/layout/{Sidebar,TopBar,HelpOverlay}.tsx` |
| Change sound effects, instruments, or WAV export | `src/utils/audio/{types,sfx,synth,wavExport,index}.ts` |
| Change themes, dark mode, or shared CSS tokens | `src/index.css`, `src/styles/tools.css`, `src/contexts/SettingsContext.tsx` |
| Change curriculum word banks | `src/data/wordLists.json` (compact JSON) and `src/data/wordLists.ts` |
| Shared cross-tool storage keys | `src/data/storageKeys.ts` (`STORAGE_KEYS`) and `src/utils/storage.ts` |
| Browser/test mocks & global types | `src/tests/setup.ts` and `src/vite-env.d.ts` |

## Path Aliases (Always Prefer Over Deep `../../../` Imports)
Configured in `tsconfig.json` and `vite.config.ts`:
- `@shared` → `src/components/shared/index.ts` (and `@shared/*`)
- `@hooks` → `src/hooks/index.ts` (and `@hooks/*`)
- `@utils` → `src/utils/index.ts` (and `@utils/*`)
- `@contexts/*` → `src/contexts/*`
- `@data/*` → `src/data/*`

## Directory Map
- `src/App.tsx` — App shell, `IntlWrapper`, `MetadataManager`, `ToolErrorBoundary` wrapping active tools.
- `src/hooks/useAppRoute.ts` — URL routing (`/TeacherTools/<id>`, `/StudentTools/<id>`, `/ClassroomGames/<id>`, `/config/*`), history sync, PWA install events, head tag helpers.
- `src/components/Layout.tsx` + `src/components/layout/{Sidebar,TopBar,HelpOverlay}.tsx` — Responsive shell, navigation tabs, and Help/Info overlay.
- `src/components/{Dashboard,AboutModal,ThemeBackground,GDPRConsent,PrivacyPolicy}.tsx` — Landing dashboard and chrome.
- `src/components/tools/<category>/` — All interactive classroom tools grouped by domain:
  - `timers/` — AnalogueDigitalClock, Stopwatch, Countdown, ExamClock, DailySchedule (+ `DailySchedule/`), EventCalendar
  - `classroom/` — BehaviourDiamond, Config, EmotionPicker, GroupMaker, GroupScoreBoard, MarbleJar, NamePicker, RandomGroupNameGenerator, SoundLevel, StarChart (+ `StarChart/`), Tournaments (+ `Tournaments/`)
  - `math/` — Abacus, BalanceEquations, BinaryNumbers, FractionTool, FractionWall, HundredsChart, MABBlocks, MarbleCounting, Missing{Addition,Subtraction,Multiplication,Division}, MoneyTool (+ `MoneyTool/`), NumberLine, TeacherMath, TimesTable
  - `literacy/` — Crossword, FindTheWord, LetterTracing, RevealWord, Spelling (+ `Spelling/`), StoryStarters, TypingGame, WordBuilder, WordManager
  - `games/` — ClassRex, ColourHunt, DiceRoller (+ `DiceRoller/`), EmojiMatch, FlipCoin, GuessingGame, HigherOrLower, ImageReveal, NumberSpinner, PoolGame (+ `PoolGame/physics.ts`), ReactionTime, SimonGame, SimonSays, Sudoku, WouldYouRather
  - `science/` — ChemicalFireworks (+ `ChemicalFireworks/`), EcosystemSimulation (+ `EcosystemSimulation/simulation.ts`), InkDiffusion, SpringScales, StandingWaveSynthesis, ThermalConduction
  - `creative/` — ColourPicker, Metronome, QRCodeGenerator, SongMaker (+ `SongMaker/`), TimelineBuilder (+ `TimelineBuilder/`)
- `src/data/tools/` — Tool registry split by main tab: `types.ts`, `sections.ts`, `teacherTools.tsx`, `classroomGames.tsx`, `studentTools.tsx`, `index.ts`. Educational info lives in `src/i18n/*.json` under `tool.<id>.info` (single source of truth; do not duplicate `infoContent` JSX in the registry).
- `src/data/palettes.ts`, `src/data/storageKeys.ts`, `src/data/wordLists.ts` (+ `wordLists.json`), `src/data/wouldYouRather.ts` — Shared palettes, storage key constants, and static datasets.
- `src/contexts/HeaderContext.tsx` — Header actions, config drawer state, reset handler, help/info overlay, fullscreen toggle (`useHeader`, `useToolHeader`).
- `src/contexts/SettingsContext.tsx` — Theme (`primary`, `secondary`, `dark`), `soundTheme`, `selectedYear`, `classes`, `language` (`useSettings`).
- `src/i18n/` — Locale JSONs (`en`, `fr`, `ja`, `th`, `vi`, `zh`) with 100% key parity; dynamic key patterns tracked in `find_unused_keys.cjs`.
- `src/index.css` & `src/styles/tools.css` — Theme CSS variables (`--color-*`, `--radius-*`) and minimal utility classes.
- `src/tests/` — Vitest + Testing Library unit & smoke tests (`setup.ts` mocks `ResizeObserver`, `AudioContext`, `Matter`, `canvas-confetti`, `matchMedia`; `ToolsSmokeTest.test.tsx` renders/resets every non-hidden tool and checks `tool.<id>.info` + help).

## Shared Building Blocks (Import via Path Aliases — Do Not Re-implement!)

### Hooks (`@hooks`)
- `useLocalStorage(key, initialValue)` — GDPR-aware persistent state via `storage` (ESLint bans raw `localStorage`).
- `useIsMobile(breakpoint = 1024)` — Viewport breakpoint hook (never add manual `window.innerWidth` resize listeners).
- `useWordLists(options?)` — Manages `STORAGE_KEYS.WORD_LISTS`, selected list, and `handleManageLists`.
- `useAnimationFrame(callback, isActive)` / `useCanvasResize(canvasRef, containerRef, onResize?)` / `getCanvasPoint(clientX, clientY, canvas, w?, h?)` — Safe canvas/RAF lifecycle helpers.
- `useQuizSession(options?)` — Standard `menu | playing | result` multi-question quiz state + confetti.
- `useAppRoute()` / `usePwaAndSpeech()` (from `@hooks/useAppRoute`, not `@hooks`, to avoid circular imports with `@data/tools`) — Client-side route state, history sync, and startup listeners.
- `useToolHeader({ help, info, onReset, hasConfig, onConfigToggle, actions })` (from `@contexts/HeaderContext`) — Declarative header registration with automatic cleanup.

### Shared UI (`@shared`)
- `ToolPanel` — Locked canonical main stage container (`glass-card rounded-main border-card border-white text-text`; fluid by default; inner `div.z-10` is always `flex-col`). Accepts no visual `className` override — use `wrapperClassName` strictly for outer flex positioning (e.g. `order-1 lg:order-2`, `min-h-[360px] lg:min-h-0`), `scalable={false}` for full-bleed canvas/sim tools, and `alignTop` + `baseWidth={isMobile ? 540 : 1200}` with `gap-*`, `p-*`, `overflow-y-auto` on a single inner `flex-1 flex flex-col w-full h-full min-h-0` wrapper (or `contentClassName`). Enforced by TypeScript, ESLint, and `ToolsSmokeTest`.
- `ToolCard` — Theme-aligned inner card primitive (`rounded-card border-card border-border text-text`, variants `surface | muted | background`). Prefer `rounded-main`, `rounded-card`, `rounded-inner`, and `border-card` over hardcoded `rounded-[2.5rem]`–`rounded-[6rem]` (banned by ESLint).
- `SettingsPanel` — Slide-in config sidebar (already includes `AnimatePresence` + mobile fullscreen overlay — render directly as a flex sibling to `ToolPanel`, NEVER double-wrap it).
- `ToolErrorBoundary` — React error boundary isolating tool crashes (sole intentional `class` component in `src/`).
- `HelpSteps` — Standardized numbered help instructions (`titleId`/`titleDefault`, `steps`).
- `HistoryPanel` — Paginated history sidebar with download/clear buttons.
- `ClassPanel`, `WordPanel`, `ListManagerPanel`, `ClassHeaderSelect` — Class roster & word list sidebars and header switcher.
- `PaginationBar`, `RangeSlider`, `SettingsToggle`, `SoundThemePicker`, `PlayPauseHeaderButton`, `ModalDialog`, `ThemeIcon` (`Controls.tsx`).
- `QuizProgressHeader`, `QuizResultCard`, `MathNumpad`, `MissingOperationGame`, `SpinWheel`, `ToolHeader`, `FlagIcon`.

### Utilities (`@utils`)
- `audioEngine`, `SOUND_THEMES`, `SOUND_OPTIONS` (`src/utils/audio/`) — Modular Web Audio SFX, instrument synth, and WAV export.
- `storage` (`storage.ts`) — GDPR-aware storage wrapper.
- `downloadCSV`, `downloadJSON`, `downloadBlob`, `downloadDataUrl` (`export.ts`).
- `shuffle` (`random.ts`) — Fisher-Yates shuffle (never use `.sort(() => Math.random() - 0.5)`).
- `speak`, `speakAsync`, `initSpeech`, `isLanguageSupported` (`speech.ts`).
- `navigateTo(path)` (`navigation.ts`) — Updates history + dispatches `popstate`.
- `getSvgPoint(svg, clientX, clientY)` (`svg.ts`), `formatTime`, `formatStopwatchTime`, `formatCurrency`, `formatFormula` (`format.tsx`), `exportMidi` (`midiExport.ts`).

## Key Invariants & Conventions (Many Enforced by ESLint + TypeScript `strict: true`)
- **Functional TypeScript & no `any`**: ESLint errors on `ClassDeclaration` (except `ToolErrorBoundary.tsx` & `*.d.ts`) and `@typescript-eslint/no-explicit-any` in production code.
- **GDPR-aware storage only**: ESLint errors on `localStorage`, `window.localStorage`, and `globalThis.localStorage` outside `src/utils/storage.ts` and `src/tests/`.
- **Semantic theme tokens (dark-mode safe)**: Prefer `bg-surface`, `bg-surface-muted`, `bg-background`, `text-text`, `border-border` over hardcoded `bg-white` / `bg-slate-*` / `text-slate-800` / `border-slate-200`.
- **No shadows**: Never add `shadow-*`, `drop-shadow-*`, `boxShadow`, or `ctx.shadowBlur`.
- **Simple language for children**: Minimalistic UI tailored for younger or EAL students; `Help` explains *how to use* the tool (`<HelpSteps>`), `Info` explains *educational use* (`tool.<id>.info` in all 6 locales).
- **Naming**: Use descriptive variable names with auxiliary verbs (e.g., `isLoading`, `hasError`, `canSubmit`).
- **File structure**: Order React component files as: exported component, subcomponents, helpers, static content, types.
- **Responsive**: Desktop-first (`1440x900`) while fully supporting iPads and phones (`640x1136`); use Pointer Events (`onPointerDown/Move/Up` + `touch-none`) for drag/canvas interactions.
- **Memoize `useToolHeader` `actions`**: Always memoize JSX passed to `useToolHeader({ actions })` (and hoist static `HELP_CONTENT` outside the component) to avoid render loops.
- **Strict unused checks**: Unused variables/imports fail lint unless prefixed with `_`.

## Workspace Skills (Load on demand)
- `.agents/skills/add-new-tool/SKILL.md` — Template & checklist for creating a new tool.
- `.agents/skills/i18n-updates/SKILL.md` — Managing translations via `tooling/i18n.cjs`.
- `.agents/skills/physics-canvas-tool/SKILL.md` — Canvas, animation, pointer, and audio cleanup patterns.

import React, { useCallback, useMemo, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  Atom,
  CheckCircle2,
  Columns2,
  Play,
  Search,
  Thermometer,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import {
  HelpSteps,
  QuizProgressHeader,
  QuizResultCard,
  RangeSlider,
  SettingsPanel,
  SettingsToggle,
  ToolPanel,
} from '@shared';
import { useIsMobile, useLocalStorage, useQuizSession } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, navigateTo, shuffle, speak, storage } from '@utils';
import {
  CATEGORY_COLORS,
  ELEMENTS,
  ELEMENT_CATEGORIES,
  filterElements,
  formatTemperature,
  getElectronConfiguration,
  getElementByNumber,
  getMatterState,
  getTrendNormalized,
  type ElementCategory,
  type ElementInfo,
  type MatterState,
  type TempUnit,
  type TrendMode,
} from '@data/elements';
import { ElementShellMini } from './PeriodicTable/ElementShellMini';
import type {
  ElementQuizHistory,
  ElementQuizQuestion,
  PeriodicMode,
  PeriodicTableSettings,
  QuizQuestionKind,
  QuizScope,
} from './PeriodicTable/types';

const DEFAULT_SETTINGS: PeriodicTableSettings = {
  mode: 'explore',
  trendMode: 'category',
  tempUnit: 'C',
  showMass: false,
  showNames: false,
  quizScope: 'first20',
};

const TREND_MODES: TrendMode[] = [
  'category',
  'state',
  'electronegativity',
  'radius',
  'ionization',
];

const TEMP_PRESETS = [
  { id: 'room', tempK: 293, label: '20 °C' },
  { id: 'boil', tempK: 373, label: '100 °C' },
  { id: 'lava', tempK: 1473, label: '1200 °C' },
  { id: 'sun', tempK: 5773, label: '5500 °C' },
];

const STATE_BADGE: Record<MatterState, { bg: string; text: string }> = {
  solid: { bg: 'bg-slate-500/20 border-slate-500/50', text: 'text-slate-800 dark:text-slate-200' },
  liquid: { bg: 'bg-sky-500/25 border-sky-500/60', text: 'text-sky-800 dark:text-sky-200' },
  gas: { bg: 'bg-rose-500/20 border-rose-500/50', text: 'text-rose-800 dark:text-rose-200' },
  unknown: { bg: 'bg-surface-muted border-border', text: 'text-text-muted' },
};

const HELP_CONTENT = (
  <HelpSteps prefix="periodictable" stepCount={4} />
);

const buildQuizQuestions = (
  scope: QuizScope,
  intl: ReturnType<typeof useIntl>
): ElementQuizQuestion[] => {
  const maxZ = scope === 'first20' ? 20 : scope === 'common36' ? 36 : 118;
  const pool = ELEMENTS.filter((e) => e.number <= maxZ);
  const picked = shuffle(pool).slice(0, 10);
  const kinds: QuizQuestionKind[] = ['symbolToName', 'nameToSymbol', 'family'];

  return picked.map((el, idx) => {
    const kind = kinds[idx % kinds.length];
    if (kind === 'symbolToName') {
      const distractors = shuffle(pool.filter((e) => e.number !== el.number))
        .slice(0, 3)
        .map((e) => e.name);
      return {
        id: idx + 1,
        kind,
        element: el,
        answer: el.name,
        choices: shuffle([el.name, ...distractors]),
      };
    }
    if (kind === 'nameToSymbol') {
      const distractors = shuffle(pool.filter((e) => e.number !== el.number))
        .slice(0, 3)
        .map((e) => e.symbol);
      return {
        id: idx + 1,
        kind,
        element: el,
        answer: el.symbol,
        choices: shuffle([el.symbol, ...distractors]),
      };
    }
    const labelFor = (cat: ElementCategory) =>
      intl.formatMessage({ id: `periodictable.category.${cat}`, defaultMessage: cat });
    const ansLabel = labelFor(el.category);
    const otherCats = shuffle(ELEMENT_CATEGORIES.filter((c) => c !== el.category))
      .slice(0, 3)
      .map(labelFor);
    return {
      id: idx + 1,
      kind,
      element: el,
      answer: ansLabel,
      choices: shuffle([ansLabel, ...otherCats]),
    };
  });
};

const MAIN_GROUP_VALENCE: Record<number, number> = {
  1: 1,
  2: 2,
  13: 3,
  14: 4,
  15: 5,
  16: 6,
  17: 7,
  18: 8,
};

const FAMOUS_COMPOUNDS: Record<string, string> = {
  '1-8': 'H₂O (Water)',
  '1-7': 'NH₃ (Ammonia)',
  '1-6': 'CH₄ (Methane)',
  '1-17': 'HCl (Hydrochloric Acid)',
  '1-9': 'HF (Hydrogen Fluoride)',
  '1-16': 'H₂S (Hydrogen Sulfide)',
  '3-9': 'LiF (Lithium Fluoride)',
  '3-17': 'LiCl (Lithium Chloride)',
  '6-8': 'CO₂ (Carbon Dioxide)',
  '6-26': 'Steel (Fe–C Alloy)',
  '8-12': 'MgO (Magnesium Oxide)',
  '8-13': 'Al₂O₃ (Corundum / Sapphire)',
  '8-14': 'SiO₂ (Quartz / Sand)',
  '8-20': 'CaO (Quicklime)',
  '8-26': 'Fe₂O₃ (Rust / Iron Oxide)',
  '8-29': 'CuO (Copper Oxide)',
  '11-9': 'NaF (Toothpaste Fluoride)',
  '11-17': 'NaCl (Table Salt)',
  '12-17': 'MgCl₂ (Bath Salts)',
  '19-17': 'KCl (Potassium Chloride)',
  '19-35': 'KBr (Potassium Bromide)',
  '20-17': 'CaCl₂ (Road De-icer)',
  '29-30': 'Brass (Cu–Zn Alloy)',
  '29-50': 'Bronze (Cu–Sn Alloy)',
};

const getPairKey = (a: number, b: number) =>
  a < b ? `${a}-${b}` : `${b}-${a}`;

const getBondSummary = (a: ElementInfo, b: ElementInfo) => {
  const compound = FAMOUS_COMPOUNDS[getPairKey(a.number, b.number)] ?? null;
  if (a.category === 'nobleGas' || b.category === 'nobleGas') {
    return { bondType: 'Unreactive (Noble Gas)', deltaEn: null, compound };
  }
  const enA = a.electronegativity;
  const enB = b.electronegativity;
  if (enA === null || enB === null) {
    return { bondType: 'Metallic / Unknown', deltaEn: null, compound };
  }
  const deltaEn = Math.abs(enA - enB);
  const metalCats = new Set<ElementCategory>([
    'alkaliMetal',
    'alkalineEarth',
    'transitionMetal',
    'postTransition',
    'lanthanide',
    'actinide',
  ]);
  const bothMetal = metalCats.has(a.category) && metalCats.has(b.category);
  const bondType = bothMetal
    ? 'Metallic / Alloy'
    : deltaEn >= 1.7
    ? 'Ionic Bond'
    : deltaEn >= 0.4
    ? 'Polar Covalent'
    : 'Nonpolar Covalent';
  return { bondType, deltaEn, compound };
};

export const PeriodicTable: React.FC = () => {
  const intl = useIntl();
  const isMobile = useIsMobile();
  const { settings } = useSettings();

  const [prefs, setPrefs] = useLocalStorage<PeriodicTableSettings>(
    'periodic_table_settings',
    DEFAULT_SETTINGS
  );
  const [selectedZ, setSelectedZ] = useState<number>(6); // Carbon default
  const [compareZ, setCompareZ] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<ElementCategory | null>(null);
  const [activeGroup, setActiveGroup] = useState<number | null>(null);
  const [activePeriod, setActivePeriod] = useState<number | null>(null);
  const [tempK, setTempK] = useState<number>(293); // Room temp 20 °C
  const [tableZoom, setTableZoom] = useState<number>(1);
  const tableTouchesRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const tablePinchRef = useRef<{ dist: number; zoom: number } | null>(null);

  const handleTablePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch') return;
    tableTouchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (tableTouchesRef.current.size === 2) {
      const pts = Array.from(tableTouchesRef.current.values());
      tablePinchRef.current = {
        dist: Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)),
        zoom: tableZoom,
      };
    }
  };

  const handleTablePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch' || !tableTouchesRef.current.has(e.pointerId)) return;
    tableTouchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (tablePinchRef.current && tableTouchesRef.current.size >= 2) {
      const pts = Array.from(tableTouchesRef.current.values());
      const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const next = Math.max(
        0.75,
        Math.min(1.8, tablePinchRef.current.zoom * (dist / tablePinchRef.current.dist))
      );
      setTableZoom(Number(next.toFixed(2)));
    }
  };

  const handleTablePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    tableTouchesRef.current.delete(e.pointerId);
    if (tableTouchesRef.current.size < 2) {
      tablePinchRef.current = null;
    }
  };

  const handleSound = useCallback(
    (isCorrect?: boolean) => {
      if (isCorrect === true) audioEngine.playSuccess(settings.soundTheme);
      else if (isCorrect === false) audioEngine.playError(settings.soundTheme);
      else audioEngine.playTick(settings.soundTheme);
    },
    [settings.soundTheme]
  );

  const quiz = useQuizSession<ElementQuizQuestion, string, ElementQuizHistory>({
    totalQuestions: 10,
    confettiThreshold: 8,
    onSound: handleSound,
  });

  const matchingSet = useMemo(() => {
    const base = filterElements(searchQuery, prefs.trendMode === 'category' ? activeCategory : null);
    if (activeGroup === null && activePeriod === null) return base;
    const filtered = new Set<number>();
    ELEMENTS.forEach((el) => {
      if (!base.has(el.number)) return;
      if (activeGroup !== null && el.group !== activeGroup) return;
      if (activePeriod !== null && el.period !== activePeriod) return;
      filtered.add(el.number);
    });
    return filtered;
  }, [searchQuery, activeCategory, activeGroup, activePeriod, prefs.trendMode]);

  const selectedEl = getElementByNumber(selectedZ) ?? ELEMENTS[5];
  const compareEl = compareZ !== null ? getElementByNumber(compareZ) ?? null : null;

  const getTileStyle = useCallback(
    (el: ElementInfo): React.CSSProperties | undefined => {
      if (
        prefs.trendMode === 'electronegativity' ||
        prefs.trendMode === 'radius' ||
        prefs.trendMode === 'ionization'
      ) {
        const norm = getTrendNormalized(el, prefs.trendMode);
        if (norm === null) return undefined;
        const hue =
          prefs.trendMode === 'electronegativity'
            ? 200 - norm * 190
            : prefs.trendMode === 'radius'
            ? 165 - norm * 135
            : 255 - norm * 120;
        return {
          backgroundColor: `hsla(${hue}, 82%, 52%, ${0.18 + norm * 0.42})`,
          borderColor: `hsla(${hue}, 78%, 44%, 0.7)`,
        };
      }
      return undefined;
    },
    [prefs.trendMode]
  );

  const getTileClasses = useCallback(
    (el: ElementInfo, isSelected: boolean, isDimmed: boolean) => {
      let cls =
        'relative rounded-md lg:rounded-lg border text-left p-0.5 lg:p-1 transition-opacity flex flex-col justify-between min-h-[26px] sm:min-h-[34px] lg:min-h-[46px] ';
      if (isSelected) cls += 'ring-2 ring-primary ring-offset-1 ring-offset-surface z-10 ';
      if (isDimmed) cls += 'opacity-25 ';

      if (prefs.trendMode === 'category') {
        const cat = CATEGORY_COLORS[el.category];
        cls += `${cat.bg} ${cat.border} ${cat.text}`;
      } else if (prefs.trendMode === 'state') {
        const st = getMatterState(el, tempK);
        cls += `${STATE_BADGE[st].bg} ${STATE_BADGE[st].text}`;
      } else {
        cls += 'border-border bg-surface-muted text-text';
      }
      return cls;
    },
    [prefs.trendMode, tempK]
  );

  const handleStartQuiz = useCallback(() => {
    quiz.startSession(buildQuizQuestions(prefs.quizScope, intl));
  }, [quiz, prefs.quizScope, intl]);

  const handleAnswerQuiz = useCallback(
    (choice: string) => {
      if (quiz.feedback || !quiz.currentQuestion) return;
      const isCorrect = choice === quiz.currentQuestion.answer;
      quiz.recordAnswer(isCorrect, quiz.currentQuestion.answer, {
        question: quiz.currentQuestion,
        picked: choice,
        isCorrect,
      });
    },
    [quiz]
  );

  const handleReset = useCallback(() => {
    setSearchQuery('');
    setActiveCategory(null);
    setActiveGroup(null);
    setActivePeriod(null);
    setCompareZ(null);
    setTempK(293);
    setTableZoom(1);
    setSelectedZ(6);
    quiz.resetSession();
    audioEngine.playTick(settings.soundTheme);
  }, [quiz, settings.soundTheme]);

  const handleSwitchMode = useCallback(
    (mode: PeriodicMode) => {
      setPrefs((prev) => ({ ...prev, mode }));
      if (mode !== 'quiz') quiz.resetSession();
      audioEngine.playTick(settings.soundTheme);
    },
    [setPrefs, quiz, settings.soundTheme]
  );

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-2">
        <div className="flex items-center bg-surface-muted border border-border rounded-xl p-0.5">
          {(['explore', 'quiz'] as PeriodicMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => handleSwitchMode(m)}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                prefs.mode === m
                  ? 'bg-primary text-white'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              <FormattedMessage id={`periodictable.mode.${m}`} defaultMessage={m} />
            </button>
          ))}
        </div>
        {prefs.mode === 'quiz' && quiz.gameState === 'playing' && (
          <QuizProgressHeader
            isPlaying
            showBack={false}
            currentIndex={quiz.currentIndex}
            totalQuestions={quiz.totalQuestions}
            score={quiz.score}
            history={quiz.history}
            onBack={quiz.resetSession}
          />
        )}
      </div>
    ),
    [
      prefs.mode,
      quiz.gameState,
      quiz.currentIndex,
      quiz.totalQuestions,
      quiz.score,
      quiz.history,
      quiz.resetSession,
      handleSwitchMode,
    ]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  const renderElementDetails = (el: ElementInfo, compact = false) => {
    const catColor = CATEGORY_COLORS[el.category];
    const matterState = getMatterState(el, tempK);
    return (
      <div className="flex items-center gap-2 sm:gap-3 lg:gap-4">
        <div className="flex items-center gap-1.5 sm:gap-2.5 lg:gap-3 shrink-0">
          <div
            className={`w-11 h-11 sm:w-14 sm:h-14 lg:w-16 lg:h-16 rounded-xl lg:rounded-2xl border-2 flex flex-col items-center justify-center ${catColor.bg} ${catColor.border} ${catColor.text}`}
          >
            <span className="text-[9px] lg:text-[10px] font-black leading-none">{el.number}</span>
            <span className="text-base sm:text-xl lg:text-2xl font-black leading-tight">{el.symbol}</span>
            <span className="text-[8px] lg:text-[9px] font-bold opacity-80 leading-none">
              {el.mass}
            </span>
          </div>
          {!compact && (
            <ElementShellMini
              symbol={el.symbol}
              shells={el.shells}
              color={catColor.hex}
              className="w-11 h-11 sm:w-16 sm:h-16 lg:w-24 lg:h-24"
            />
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-0.5 lg:space-y-1.5">
          <div className="flex flex-wrap items-center gap-1 lg:gap-2">
            <h3 className="text-sm sm:text-base lg:text-xl font-black text-text leading-tight">{el.name}</h3>
            <button
              type="button"
              aria-label={`Pronounce ${el.name}`}
              onClick={() => speak(el.name, 0.9, undefined, settings.language)}
              className="w-7 h-7 lg:min-w-[36px] lg:min-h-[36px] p-1 lg:p-2 rounded-lg bg-surface border border-border text-text-muted hover:text-primary hover:border-primary flex items-center justify-center transition-colors"
            >
              <Volume2 className="w-3.5 h-3.5 lg:w-4 lg:h-4" />
            </button>
            <span
              className={`px-1.5 py-0.5 lg:px-2 rounded-lg border text-[10px] lg:text-[11px] font-bold leading-tight ${catColor.bg} ${catColor.border} ${catColor.text}`}
            >
              <FormattedMessage
                id={`periodictable.category.${el.category}`}
                defaultMessage={el.category}
              />
            </span>
            <span
              className={`px-1.5 py-0.5 lg:px-2 rounded-lg border text-[10px] lg:text-[11px] font-bold leading-tight ${STATE_BADGE[matterState].bg} ${STATE_BADGE[matterState].text}`}
            >
              <FormattedMessage
                id={`periodictable.state.${matterState}`}
                defaultMessage={matterState}
              />
            </span>
            {!compact && el.number <= 36 && (
              <button
                type="button"
                onClick={() => {
                  storage.setItem('bohratom-jump-z', String(el.number));
                  navigateTo('/StudentTools/bohratom');
                }}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 lg:px-2 rounded-lg border border-primary/40 bg-primary/10 text-primary text-[10px] lg:text-[11px] font-bold hover:bg-primary hover:text-white transition-colors"
              >
                <Atom className="w-3 h-3" />
                <FormattedMessage
                  id="periodictable.action.buildAtom"
                  defaultMessage="Build Atom"
                />
              </button>
            )}
          </div>

          <p className="text-[11px] lg:text-xs font-semibold text-text-muted leading-tight line-clamp-1 lg:line-clamp-none">{el.uses}</p>

          <div className="flex flex-wrap items-center gap-x-2.5 lg:gap-x-4 gap-y-0.5 text-[10px] lg:text-xs font-bold tabular-nums leading-tight">
            <span>
              <span className="text-text-muted">Melt: </span>
              {formatTemperature(el.meltK, prefs.tempUnit)}
            </span>
            <span>
              <span className="text-text-muted">Boil: </span>
              {formatTemperature(el.boilK, prefs.tempUnit)}
            </span>
            <span>
              <span className="text-text-muted">EN: </span>
              {el.electronegativity ?? '—'}
            </span>
            <span>
              <span className="text-text-muted">r: </span>
              {el.atomicRadiusPm ? `${el.atomicRadiusPm} pm` : '—'}
            </span>
            <span>
              <span className="text-text-muted">IE₁: </span>
              {el.ionizationEv ? `${el.ionizationEv} eV` : '—'}
            </span>
          </div>
          <div className="text-[10px] lg:text-[11px] font-mono font-bold text-primary leading-tight truncate">
            {getElectronConfiguration(el.number)} ({el.shells.join(', ')})
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'periodictable.config.title',
          defaultMessage: 'Table Settings',
        })}
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="text-xs font-black uppercase tracking-wider text-text-muted">
              <FormattedMessage
                id="periodictable.setting.tempUnit"
                defaultMessage="Temperature Unit"
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(['C', 'K'] as TempUnit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setPrefs((prev) => ({ ...prev, tempUnit: u }))}
                  className={`py-2 rounded-xl border text-xs font-bold transition-colors ${
                    prefs.tempUnit === u
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface-muted text-text border-border'
                  }`}
                >
                  {u === 'C' ? '°C (Celsius)' : 'K (Kelvin)'}
                </button>
              ))}
            </div>
          </div>

          <SettingsToggle
            label={intl.formatMessage({
              id: 'periodictable.setting.showMass',
              defaultMessage: 'Show Atomic Mass',
            })}
            isOn={prefs.showMass}
            onToggle={() =>
              setPrefs((prev) => ({ ...prev, showMass: !prev.showMass }))
            }
          />
          <SettingsToggle
            label={intl.formatMessage({
              id: 'periodictable.setting.showNames',
              defaultMessage: 'Show Element Names',
            })}
            isOn={prefs.showNames}
            onToggle={() =>
              setPrefs((prev) => ({ ...prev, showNames: !prev.showNames }))
            }
          />
        </div>
      </SettingsPanel>

      <ToolPanel scalable={false}>
        <div
          data-testid="periodictable-stage"
          className={`flex-1 flex flex-col w-full h-full min-h-0 gap-1.5 sm:gap-2 lg:gap-3 p-2 sm:p-3 lg:p-4 ${
            prefs.mode === 'explore' ? 'overflow-hidden' : 'overflow-y-auto'
          }`}
        >
        {prefs.mode === 'explore' ? (
          <>
            {/* Search & Trend View Bar */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-1.5 lg:gap-2 shrink-0">
              <div className="flex items-center gap-1.5 lg:gap-2 flex-1 min-w-0">
                <div className="relative flex-1 min-w-[140px] lg:max-w-xs">
                  <Search className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-text-muted absolute left-2.5 lg:left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={intl.formatMessage({
                      id: 'periodictable.placeholder.search',
                      defaultMessage: 'Search name, symbol, or #...',
                    })}
                    className="w-full pl-8 lg:pl-9 pr-7 lg:pr-8 py-1.5 lg:py-2 rounded-xl border border-border bg-background text-xs sm:text-sm font-semibold focus:outline-none focus:border-primary"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2 lg:right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Inline Mobile/Tablet Zoom Controls */}
                <div className="flex lg:hidden items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setTableZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
                    aria-label="Zoom out table"
                    className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg border border-border bg-surface-muted text-sm font-black touch-manipulation"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    onClick={() => setTableZoom(1)}
                    aria-label="Reset table zoom"
                    className="min-h-[32px] px-2 flex items-center justify-center rounded-lg border border-border bg-surface-muted text-[11px] font-black tabular-nums touch-manipulation"
                  >
                    {Math.round(tableZoom * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={() => setTableZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
                    aria-label="Zoom in table"
                    className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg border border-border bg-surface-muted text-sm font-black touch-manipulation"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
                {TREND_MODES.map((tm) => (
                  <button
                    key={tm}
                    type="button"
                    data-testid={`trend-btn-${tm}`}
                    onClick={() =>
                      setPrefs((prev) => ({ ...prev, trendMode: tm }))
                    }
                    className={`shrink-0 px-2 py-1 lg:px-2.5 lg:py-1.5 rounded-xl border text-[11px] lg:text-xs font-bold transition-colors ${
                      prefs.trendMode === tm
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface-muted text-text border-border hover:bg-background'
                    }`}
                  >
                    <FormattedMessage
                      id={`periodictable.trend.${tm}`}
                      defaultMessage={tm}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Temperature Bar (State mode) OR Family Filter Chips (Category mode) */}
            {prefs.trendMode === 'state' && (
              <div className="flex flex-wrap items-center gap-2 lg:gap-3 p-2 lg:p-3 rounded-xl lg:rounded-2xl border border-border bg-surface-muted/60 shrink-0">
                <div className="flex items-center gap-1.5 text-xs font-black text-primary shrink-0">
                  <Thermometer className="w-4 h-4" />
                  <span className="tabular-nums">
                    {formatTemperature(tempK, prefs.tempUnit)}
                  </span>
                </div>
                <div className="flex-1 min-w-[140px]">
                  <RangeSlider
                    label={intl.formatMessage({
                      id: 'periodictable.label.temperature',
                      defaultMessage: 'Temperature',
                    })}
                    value={tempK}
                    min={0}
                    max={6000}
                    step={10}
                    displayValue={formatTemperature(tempK, prefs.tempUnit)}
                    onChange={setTempK}
                  />
                </div>
                <div className="flex flex-wrap gap-1">
                  {TEMP_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setTempK(p.tempK)}
                      className="px-2 py-0.5 lg:py-1 rounded-lg border border-border bg-surface text-[10px] lg:text-[11px] font-bold hover:border-primary"
                    >
                      {prefs.tempUnit === 'K' ? `${p.tempK} K` : p.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {prefs.trendMode === 'category' && (
              <div
                data-testid="periodictable-categories"
                className="flex flex-nowrap overflow-x-auto no-scrollbar lg:flex-wrap gap-1 shrink-0"
              >
                {ELEMENT_CATEGORIES.map((cat) => {
                  const style = CATEGORY_COLORS[cat];
                  const isActive = activeCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      data-testid={`cat-chip-${cat}`}
                      onClick={() =>
                        setActiveCategory(isActive ? null : cat)
                      }
                      className={`shrink-0 px-2 py-0.5 lg:py-1 rounded-lg border text-[10px] lg:text-[11px] font-bold transition-colors ${style.bg} ${style.border} ${style.text} ${
                        isActive ? 'ring-2 ring-primary' : activeCategory ? 'opacity-45' : ''
                      }`}
                    >
                      <FormattedMessage
                        id={`periodictable.category.${cat}`}
                        defaultMessage={cat}
                      />
                    </button>
                  );
                })}
              </div>
            )}

            {/* Selected Element Inspector (+ Compare Side-by-Side) */}
            <div
              data-testid="element-inspector"
              className="p-2 sm:p-2.5 lg:p-3.5 rounded-xl lg:rounded-2xl border border-border bg-surface-muted/60 space-y-1.5 lg:space-y-3 shrink-0"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  {compareEl ? (
                    <div className="space-y-1.5 lg:space-y-2.5">
                      <div className="grid grid-cols-2 gap-1.5 md:gap-4">
                        <div className="p-1.5 lg:p-2.5 rounded-xl bg-surface border border-border">
                          {renderElementDetails(compareEl, true)}
                        </div>
                        <div className="p-1.5 lg:p-2.5 rounded-xl bg-surface border border-border">
                          {renderElementDetails(selectedEl, true)}
                        </div>
                      </div>
                      {(() => {
                        const bond = getBondSummary(compareEl, selectedEl);
                        return (
                          <div className="flex flex-wrap items-center gap-1.5 lg:gap-2 px-2 py-1 lg:px-3 lg:py-2 rounded-xl bg-surface border border-border text-[10px] lg:text-xs font-bold">
                            <span className="text-text-muted">
                              {`${compareEl.symbol} + ${selectedEl.symbol}:`}
                            </span>
                            <span className="px-1.5 py-0.5 lg:px-2 rounded-lg bg-primary/15 text-primary">
                              {bond.bondType}
                            </span>
                            {bond.deltaEn !== null && (
                              <span className="font-mono text-text-muted">
                                {`ΔEN = ${bond.deltaEn.toFixed(2)}`}
                              </span>
                            )}
                            {bond.compound && (
                              <span className="px-1.5 py-0.5 lg:px-2 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                                {bond.compound}
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  ) : (
                    renderElementDetails(selectedEl)
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setCompareZ((prev) =>
                      prev === null ? selectedEl.number : null
                    )
                  }
                  className={`shrink-0 flex items-center gap-1 px-2 py-1 lg:px-2.5 lg:py-1.5 rounded-lg lg:rounded-xl border text-[11px] lg:text-xs font-bold transition-colors ${
                    compareZ !== null
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text border-border hover:border-primary'
                  }`}
                >
                  <Columns2 className="w-3 h-3 lg:w-3.5 lg:h-3.5" />
                  <FormattedMessage
                    id={
                      compareZ !== null
                        ? 'periodictable.action.clearCompare'
                        : 'periodictable.action.compare'
                    }
                    defaultMessage={compareZ !== null ? 'End Compare' : 'Compare'}
                  />
                </button>
              </div>
            </div>

            {/* Active Group / Period fact banner */}
            {(activeGroup !== null || activePeriod !== null) && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1 lg:px-3 lg:py-1.5 rounded-xl bg-primary/10 border border-primary/30 text-[11px] lg:text-xs font-bold text-text shrink-0">
                <span>
                  {activeGroup !== null
                    ? `Group ${activeGroup}${
                        MAIN_GROUP_VALENCE[activeGroup] !== undefined
                          ? ` — ${MAIN_GROUP_VALENCE[activeGroup]} valence electron${
                              MAIN_GROUP_VALENCE[activeGroup] === 1 ? '' : 's'
                            }`
                          : ' — Transition metal column'
                      }`
                    : `Period ${activePeriod} — ${activePeriod} electron shell${
                        activePeriod === 1 ? '' : 's'
                      }`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveGroup(null);
                    setActivePeriod(null);
                  }}
                  className="text-primary hover:underline"
                >
                  Clear
                </button>
              </div>
            )}

            {/* Full 18-Column Periodic Table */}
            <div
              onPointerDown={handleTablePointerDown}
              onPointerMove={handleTablePointerMove}
              onPointerUp={handleTablePointerUp}
              onPointerCancel={handleTablePointerUp}
              className="overflow-auto p-1 pb-2 lg:p-1.5 lg:pb-3 flex-1 min-h-0"
            >
              <div
                className="grid gap-0.5 lg:gap-1"
                style={{
                  minWidth: `${Math.round((isMobile ? 520 : 810) * tableZoom)}px`,
                  gridTemplateColumns: `${isMobile ? 16 : 24}px repeat(18, minmax(${Math.round((isMobile ? 26 : 40) * tableZoom)}px, 1fr))`,
                  gridTemplateRows: isMobile
                    ? '16px repeat(7, auto) 6px repeat(2, auto)'
                    : '22px repeat(7, auto) 12px repeat(2, auto)',
                  fontSize: `${Math.round(tableZoom * 100)}%`,
                }}
              >
                {/* Interactive Group column headers (1..18) */}
                {Array.from({ length: 18 }).map((_, i) => {
                  const g = i + 1;
                  const isActive = activeGroup === g;
                  return (
                    <button
                      key={`g-${g}`}
                      type="button"
                      onClick={() => {
                        setActivePeriod(null);
                        setActiveGroup(isActive ? null : g);
                      }}
                      style={{ gridRow: 1, gridColumn: g + 1 }}
                      className={`text-[10px] font-black rounded-md transition-colors ${
                        isActive
                          ? 'bg-primary text-white'
                          : 'text-text-muted hover:bg-surface-muted hover:text-text'
                      }`}
                    >
                      {g}
                    </button>
                  );
                })}

                {/* Interactive Period row headers (1..7) */}
                {Array.from({ length: 7 }).map((_, i) => {
                  const p = i + 1;
                  const isActive = activePeriod === p;
                  return (
                    <button
                      key={`p-${p}`}
                      type="button"
                      onClick={() => {
                        setActiveGroup(null);
                        setActivePeriod(isActive ? null : p);
                      }}
                      style={{ gridRow: p + 1, gridColumn: 1 }}
                      className={`text-[10px] font-black rounded-md transition-colors ${
                        isActive
                          ? 'bg-primary text-white'
                          : 'text-text-muted hover:bg-surface-muted hover:text-text'
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}

                {/* Placeholder markers for Lanthanides / Actinides */}
                <div
                  style={{ gridRow: 7, gridColumn: 4 }}
                  className="rounded-md lg:rounded-lg border border-dashed border-pink-500/50 bg-pink-500/10 flex items-center justify-center text-[8px] lg:text-[10px] font-black text-pink-700 dark:text-pink-300 min-h-[26px] sm:min-h-[34px] lg:min-h-[46px]"
                >
                  57–71
                </div>
                <div
                  style={{ gridRow: 8, gridColumn: 4 }}
                  className="rounded-md lg:rounded-lg border border-dashed border-fuchsia-500/50 bg-fuchsia-500/10 flex items-center justify-center text-[8px] lg:text-[10px] font-black text-fuchsia-700 dark:text-fuchsia-300 min-h-[26px] sm:min-h-[34px] lg:min-h-[46px]"
                >
                  89–103
                </div>

                {ELEMENTS.map((el) => {
                  const isSelected = el.number === selectedZ || el.number === compareZ;
                  const isDimmed = !matchingSet.has(el.number);
                  const state = getMatterState(el, tempK);
                  return (
                    <button
                      key={el.number}
                      type="button"
                      data-testid={`el-${el.number}`}
                      data-symbol={el.symbol}
                      data-state={state}
                      onClick={() => {
                        setSelectedZ(el.number);
                        audioEngine.playTick(settings.soundTheme);
                      }}
                      style={{
                        gridRow: el.gridRow + 1,
                        gridColumn: el.gridCol + 1,
                        ...getTileStyle(el),
                      }}
                      className={getTileClasses(el, isSelected, isDimmed)}
                    >
                      <span className="text-[7px] lg:text-[9px] font-bold opacity-75 leading-none tabular-nums">
                        {el.number}
                      </span>
                      <span className="text-[11px] sm:text-xs lg:text-sm font-black leading-tight text-center">
                        {el.symbol}
                      </span>
                      {prefs.showNames && (
                        <span className="text-[7px] font-bold truncate leading-none text-center opacity-80">
                          {el.name}
                        </span>
                      )}
                      {prefs.showMass && (
                        <span className="text-[7px] font-semibold leading-none text-center opacity-70 tabular-nums">
                          {el.mass}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          /* Element Quiz Mode */
          <div className="flex-1 flex flex-col items-center justify-center max-w-3xl mx-auto w-full gap-5">
            {quiz.gameState === 'menu' && (
              <div className="w-full p-6 rounded-3xl border-2 border-border bg-surface-muted/40 text-center space-y-5">
                <h2 className="text-2xl sm:text-3xl font-black">
                  <FormattedMessage
                    id="periodictable.quiz.heading"
                    defaultMessage="Periodic Table Quiz"
                  />
                </h2>
                <div className="flex flex-wrap justify-center gap-2">
                  {(['first20', 'common36', 'all118'] as QuizScope[]).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() =>
                        setPrefs((prev) => ({ ...prev, quizScope: sc }))
                      }
                      className={`px-4 py-2 rounded-xl border text-xs font-bold transition-colors ${
                        prefs.quizScope === sc
                          ? 'bg-primary text-white border-primary'
                          : 'bg-surface border-border text-text'
                      }`}
                    >
                      <FormattedMessage
                        id={`periodictable.scope.${sc}`}
                        defaultMessage={sc}
                      />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleStartQuiz}
                  className="inline-flex items-center gap-2 px-8 py-3.5 rounded-2xl bg-primary text-white font-black text-base hover:opacity-90"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <FormattedMessage
                    id="periodictable.quiz.start"
                    defaultMessage="Start Quiz"
                  />
                </button>
              </div>
            )}

            {quiz.gameState === 'playing' && quiz.currentQuestion && (
              <div className="w-full space-y-5">
                <div className="p-6 rounded-3xl border-2 border-border bg-background text-center space-y-2">
                  <div className="text-xs font-black uppercase tracking-wider text-text-muted">
                    {quiz.currentQuestion.kind === 'symbolToName' ? (
                      <FormattedMessage
                        id="periodictable.quiz.promptName"
                        defaultMessage="Which element has this symbol?"
                      />
                    ) : quiz.currentQuestion.kind === 'nameToSymbol' ? (
                      <FormattedMessage
                        id="periodictable.quiz.promptSymbol"
                        defaultMessage="What is the chemical symbol?"
                      />
                    ) : (
                      <FormattedMessage
                        id="periodictable.quiz.promptFamily"
                        defaultMessage="Which family does this element belong to?"
                      />
                    )}
                  </div>
                  <div className="text-5xl font-black text-primary">
                    {quiz.currentQuestion.kind === 'symbolToName'
                      ? quiz.currentQuestion.element.symbol
                      : quiz.currentQuestion.element.name}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {quiz.currentQuestion.choices.map((choice, idx) => {
                    const isAnswer = choice === quiz.currentQuestion!.answer;
                    const last = quiz.history[quiz.history.length - 1];
                    const isPicked = Boolean(quiz.feedback && last?.picked === choice);
                    let cls =
                      'p-4 rounded-2xl border-2 text-sm sm:text-base font-black transition-colors ';
                    if (quiz.feedback) {
                      if (isAnswer) {
                        cls += 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300';
                      } else if (isPicked) {
                        cls += 'bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-300';
                      } else {
                        cls += 'bg-surface-muted border-border text-text-muted opacity-55';
                      }
                    } else {
                      cls += 'bg-surface-muted border-border text-text hover:border-primary';
                    }
                    return (
                      <button
                        key={choice}
                        type="button"
                        disabled={Boolean(quiz.feedback)}
                        data-testid={`pt-choice-${idx}`}
                        onClick={() => handleAnswerQuiz(choice)}
                        className={cls}
                      >
                        {choice}
                      </button>
                    );
                  })}
                </div>

                {quiz.feedback && (
                  <div className="flex items-center justify-between gap-3 px-5 py-3 rounded-2xl border-2 border-border bg-surface-muted">
                    <div className="flex items-center gap-2 text-sm font-black">
                      {quiz.feedback.isCorrect ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                      ) : (
                        <XCircle className="w-5 h-5 text-rose-500" />
                      )}
                      <span>{quiz.currentQuestion.answer}</span>
                    </div>
                    <button
                      type="button"
                      onClick={quiz.nextQuestion}
                      className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-black"
                    >
                      <FormattedMessage
                        id="periodictable.action.next"
                        defaultMessage="Next"
                      />
                    </button>
                  </div>
                )}
              </div>
            )}

            {quiz.gameState === 'result' && (
              <QuizResultCard
                score={quiz.score}
                totalQuestions={quiz.totalQuestions}
                onMenu={quiz.resetSession}
                onReplay={handleStartQuiz}
              />
            )}
          </div>
        )}
        </div>
      </ToolPanel>
    </div>
  );
};

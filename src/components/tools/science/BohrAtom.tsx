import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  Atom,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  HelpSteps,
  SettingsPanel,
  SettingsToggle,
  ToolPanel,
} from '@shared';
import { useIsMobile, useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, storage } from '@utils';
import {
  CATEGORY_COLORS,
  ELEMENTS,
  getElectronConfiguration,
} from '@data/elements';
import {
  ATOM_CHALLENGES,
  COMMON_ION_PRESETS,
  MAX_ELECTRONS,
  MAX_NEUTRONS,
  MAX_PROTONS,
  SHELL_CAPACITIES,
  SHELL_NAMES,
  addElectronAuto,
  addElectronToShell,
  distributeElectrons,
  formatCharge,
  getCharge,
  getChargeKind,
  getElementIdentity,
  getIsotopeHalfLife,
  getPresetAtom,
  getShellElectronNotation,
  getStabilityStatus,
  getTotalElectrons,
  getValenceSummary,
  isChallengeSolved,
  removeElectronAuto,
  removeElectronFromShell,
} from './BohrAtom/atomLogic';
import { BohrCanvas } from './BohrAtom/BohrCanvas';
import type {
  AtomMode,
  AtomState,
  BohrAtomSettings,
  BohrProgress,
} from './BohrAtom/types';

const FIRST_36 = ELEMENTS.slice(0, MAX_PROTONS);

const CHARGE_DEFAULTS: Record<string, string> = {
  neutral: 'Neutral',
  cation: 'Cation (+Ion)',
  anion: 'Anion (−Ion)',
};

const STABILITY_DEFAULTS: Record<string, string> = {
  empty: 'Empty',
  stable: 'Stable',
  unstable: 'Unstable',
};

const DEFAULT_SETTINGS: BohrAtomSettings = {
  mode: 'build',
  animateOrbits: true,
  showShellLabels: true,
  showElectronCloud: true,
  showStableHint: true,
};

const DEFAULT_PROGRESS: BohrProgress = {
  solvedIds: [],
  streak: 0,
};

const INITIAL_ATOM: AtomState = getPresetAtom(6); // Carbon-12

const HELP_CONTENT = (
  <HelpSteps
    titleId="bohratom.help.title"
    titleDefault="How to Use Bohr Atom Builder"
    steps={[
      {
        id: 'bohratom.help.step1',
        defaultMessage:
          'Use the + and − buttons to add or remove protons, neutrons, and electrons.',
      },
      {
        id: 'bohratom.help.step2',
        defaultMessage:
          'Click any shell ring (K, L, M, N) to place an electron there, or click an electron to remove it.',
      },
      {
        id: 'bohratom.help.step3',
        defaultMessage:
          'Watch the element symbol, mass number, net charge (ion), isotope stability, and electron configuration update live.',
      },
      {
        id: 'bohratom.help.step4',
        defaultMessage:
          'Switch to Challenge mode to build target neutral atoms, isotopes, and ions.',
      },
    ]}
  />
);

export const BohrAtom: React.FC = () => {
  const intl = useIntl();
  const isMobile = useIsMobile();
  const { settings: appSettings } = useSettings();
  const soundTheme = appSettings.soundTheme;
  const [settings, setSettings] = useLocalStorage<BohrAtomSettings>(
    'bohratom-settings',
    DEFAULT_SETTINGS
  );
  const [progress, setProgress] = useLocalStorage<BohrProgress>(
    'bohratom-progress',
    DEFAULT_PROGRESS
  );
  const [atom, setAtom] = useState<AtomState>(INITIAL_ATOM);
  const [challengeIdx, setChallengeIdx] = useState(0);
  const [isConfigOpen, setIsConfigOpen] = useState(false);

  // Support jumping directly from Interactive Periodic Table ("Build in Bohr Atom")
  useEffect(() => {
    const raw = storage.getItem('bohratom-jump-z');
    if (!raw) return;
    storage.removeItem('bohratom-jump-z');
    const z = Number(raw);
    if (Number.isInteger(z) && z >= 1 && z <= MAX_PROTONS) {
      setAtom(getPresetAtom(z));
    }
  }, []);

  const totalElectrons = useMemo(
    () => getTotalElectrons(atom.shells),
    [atom.shells]
  );
  const element = useMemo(
    () => getElementIdentity(atom.protons),
    [atom.protons]
  );
  const massNumber = atom.protons + atom.neutrons;
  const charge = getCharge(atom.protons, totalElectrons);
  const chargeKind = getChargeKind(charge);
  const stability = getStabilityStatus(atom.protons, atom.neutrons);
  const halfLife = useMemo(
    () => getIsotopeHalfLife(atom.protons, atom.neutrons),
    [atom.protons, atom.neutrons]
  );
  const valence = useMemo(
    () => getValenceSummary(atom.shells, atom.protons),
    [atom.shells, atom.protons]
  );
  const electronConfig = useMemo(
    () => getElectronConfiguration(totalElectrons),
    [totalElectrons]
  );
  const accentColor = element
    ? CATEGORY_COLORS[element.category].hex
    : '#6366f1';

  const currentChallenge = ATOM_CHALLENGES[challengeIdx] ?? ATOM_CHALLENGES[0];
  const isCurrentSolved = useMemo(
    () =>
      settings.mode === 'challenge' && isChallengeSolved(atom, currentChallenge),
    [atom, currentChallenge, settings.mode]
  );

  const playStep = useCallback(
    (isAdd: boolean) => {
      audioEngine.playTone(isAdd ? 560 : 340, 0.06, 'sine', 0.08);
    },
    []
  );

  const recordIfSolved = useCallback(
    (nextAtom: AtomState) => {
      if (settings.mode !== 'challenge') return;
      if (!isChallengeSolved(nextAtom, currentChallenge)) return;
      audioEngine.playSuccess(soundTheme);
      setProgress((prev) => {
        if (prev.solvedIds.includes(currentChallenge.id)) return prev;
        return {
          solvedIds: [...prev.solvedIds, currentChallenge.id],
          streak: prev.streak + 1,
        };
      });
    },
    [currentChallenge, setProgress, settings.mode, soundTheme]
  );

  const updateAtom = useCallback(
    (updater: (prev: AtomState) => AtomState, sound?: 'add' | 'remove') => {
      setAtom((prev) => {
        const next = updater(prev);
        if (
          next.protons !== prev.protons ||
          next.neutrons !== prev.neutrons ||
          next.shells.some((v, idx) => v !== prev.shells[idx])
        ) {
          if (sound) playStep(sound === 'add');
          recordIfSolved(next);
        }
        return next;
      });
    },
    [playStep, recordIfSolved]
  );

  const handleSetProtons = useCallback(
    (delta: number) => {
      updateAtom(
        (prev) => ({
          ...prev,
          protons: Math.max(0, Math.min(MAX_PROTONS, prev.protons + delta)),
        }),
        delta > 0 ? 'add' : 'remove'
      );
    },
    [updateAtom]
  );

  const handleSetNeutrons = useCallback(
    (delta: number) => {
      updateAtom(
        (prev) => ({
          ...prev,
          neutrons: Math.max(0, Math.min(MAX_NEUTRONS, prev.neutrons + delta)),
        }),
        delta > 0 ? 'add' : 'remove'
      );
    },
    [updateAtom]
  );

  const handleSetElectrons = useCallback(
    (delta: number) => {
      updateAtom(
        (prev) => ({
          ...prev,
          shells:
            delta > 0
              ? addElectronAuto(prev.shells)
              : removeElectronAuto(prev.shells),
        }),
        delta > 0 ? 'add' : 'remove'
      );
    },
    [updateAtom]
  );

  const handleAddToShell = useCallback(
    (shellIdx: number) => {
      updateAtom(
        (prev) => ({
          ...prev,
          shells: addElectronToShell(prev.shells, shellIdx),
        }),
        'add'
      );
    },
    [updateAtom]
  );

  const handleRemoveFromShell = useCallback(
    (shellIdx: number) => {
      updateAtom(
        (prev) => ({
          ...prev,
          shells: removeElectronFromShell(prev.shells, shellIdx),
        }),
        'remove'
      );
    },
    [updateAtom]
  );

  const handleNeutralize = useCallback(() => {
    updateAtom(
      (prev) => ({
        ...prev,
        shells: distributeElectrons(prev.protons, prev.protons),
      }),
      'add'
    );
  }, [updateAtom]);

  const handleAutoFill = useCallback(() => {
    updateAtom(
      (prev) => {
        const el = getElementIdentity(prev.protons);
        const n = el ? el.commonMassNumber - prev.protons : prev.neutrons;
        return {
          protons: prev.protons,
          neutrons: Math.max(0, Math.min(MAX_NEUTRONS, n)),
          shells: distributeElectrons(prev.protons, prev.protons),
        };
      },
      'add'
    );
  }, [updateAtom]);

  const handleClear = useCallback(() => {
    setAtom({ protons: 0, neutrons: 0, shells: [0, 0, 0, 0] });
    audioEngine.playTone(300, 0.06, 'sine', 0.07);
  }, []);

  const handleReset = useCallback(() => {
    setAtom(settings.mode === 'challenge' ? { protons: 0, neutrons: 0, shells: [0, 0, 0, 0] } : INITIAL_ATOM);
    audioEngine.playTone(300, 0.06, 'sine', 0.07);
  }, [settings.mode]);

  const handleSelectMode = useCallback(
    (mode: AtomMode) => {
      setSettings((prev) => ({ ...prev, mode }));
      if (mode === 'challenge') {
        setAtom({ protons: 0, neutrons: 0, shells: [0, 0, 0, 0] });
      }
    },
    [setSettings]
  );

  const handleLoadElement = useCallback(
    (z: number) => {
      setAtom(getPresetAtom(z));
      audioEngine.playTick(soundTheme);
    },
    [soundTheme]
  );

  const handleLoadIon = useCallback(
    (p: number, n: number, e: number) => {
      setAtom(getPresetAtom(p, n, e));
      audioEngine.playTick(soundTheme);
    },
    [soundTheme]
  );

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-1 bg-surface-muted p-1 rounded-xl border border-border">
        {(['build', 'challenge'] as AtomMode[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => handleSelectMode(m)}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
              settings.mode === m
                ? 'bg-primary text-white'
                : 'text-text-muted hover:text-text'
            }`}
          >
            <FormattedMessage
              id={`bohratom.mode.${m}`}
              defaultMessage={m === 'build' ? 'Build' : 'Challenge'}
            />
          </button>
        ))}
      </div>
    ),
    [handleSelectMode, settings.mode]
  );

  useToolHeader({
    help: HELP_CONTENT,
    info: intl.formatMessage({
      id: 'tool.bohratom.info',
      defaultMessage:
        'Build atoms, isotopes, and ions using the Bohr model while exploring valence electrons and electron configurations.',
    }),
    onReset: handleReset,
    hasConfig: true,
    onConfigToggle: () => setIsConfigOpen((prev) => !prev),
    actions: headerActions,
  });

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <ToolPanel
        alignTop
        fluid
        baseWidth={isMobile ? 540 : 1200}
        padding={16}
        className="bg-surface text-text border-border"
      >
        <div className="flex-1 flex flex-col w-full h-full min-h-0 overflow-y-auto p-3 sm:p-5">
        <div className="w-full max-w-6xl mx-auto flex flex-col gap-4">
          {settings.mode === 'challenge' && (
            <ChallengeBanner
              challenge={currentChallenge}
              index={challengeIdx}
              total={ATOM_CHALLENGES.length}
              isSolved={isCurrentSolved}
              isPreviouslySolved={progress.solvedIds.includes(currentChallenge.id)}
              solvedCount={progress.solvedIds.length}
              onPrev={() => {
                setChallengeIdx(
                  (i) => (i - 1 + ATOM_CHALLENGES.length) % ATOM_CHALLENGES.length
                );
                setAtom({ protons: 0, neutrons: 0, shells: [0, 0, 0, 0] });
              }}
              onNext={() => {
                setChallengeIdx((i) => (i + 1) % ATOM_CHALLENGES.length);
                setAtom({ protons: 0, neutrons: 0, shells: [0, 0, 0, 0] });
              }}
            />
          )}

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-4 items-start">
            {/* Left stage: Bohr model canvas + subatomic counters */}
            <div className="bg-surface border border-border rounded-2xl p-4 flex flex-col items-center gap-4">
              <div className="w-full flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-red-500 border border-red-800 inline-block" />
                    <FormattedMessage id="bohratom.protons" defaultMessage="Protons" />
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-slate-500 border border-slate-700 inline-block" />
                    <FormattedMessage id="bohratom.neutrons" defaultMessage="Neutrons" />
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-sky-600 border border-sky-900 inline-block" />
                    <FormattedMessage id="bohratom.electrons" defaultMessage="Electrons" />
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-amber-500 border border-amber-800 inline-block" />
                    <FormattedMessage id="bohratom.valence" defaultMessage="Valence" />
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleAutoFill}
                    disabled={atom.protons === 0}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-surface-muted border border-border text-text hover:bg-background disabled:opacity-40"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <FormattedMessage
                      id="bohratom.autoFill"
                      defaultMessage="Stable Neutral"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={handleClear}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-surface-muted border border-border text-text hover:bg-background"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <FormattedMessage id="bohratom.clear" defaultMessage="Clear" />
                  </button>
                </div>
              </div>

              <BohrCanvas
                atom={atom}
                accentColor={accentColor}
                animateOrbits={settings.animateOrbits}
                showShellLabels={settings.showShellLabels}
                showElectronCloud={settings.showElectronCloud}
                onAddElectronToShell={handleAddToShell}
                onRemoveElectronFromShell={handleRemoveFromShell}
              />

              {/* Subatomic particle steppers */}
              <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <ParticleStepper
                  label={intl.formatMessage({
                    id: 'bohratom.protons',
                    defaultMessage: 'Protons',
                  })}
                  badge="p⁺"
                  count={atom.protons}
                  max={MAX_PROTONS}
                  colorClass="bg-red-500/15 border-red-500/40 text-red-700 dark:text-red-300"
                  onDecrement={() => handleSetProtons(-1)}
                  onIncrement={() => handleSetProtons(1)}
                />
                <ParticleStepper
                  label={intl.formatMessage({
                    id: 'bohratom.neutrons',
                    defaultMessage: 'Neutrons',
                  })}
                  badge="n⁰"
                  count={atom.neutrons}
                  max={MAX_NEUTRONS}
                  colorClass="bg-slate-500/15 border-slate-500/40 text-slate-700 dark:text-slate-300"
                  onDecrement={() => handleSetNeutrons(-1)}
                  onIncrement={() => handleSetNeutrons(1)}
                />
                <ParticleStepper
                  label={intl.formatMessage({
                    id: 'bohratom.electrons',
                    defaultMessage: 'Electrons',
                  })}
                  badge="e⁻"
                  count={totalElectrons}
                  max={MAX_ELECTRONS}
                  colorClass="bg-sky-500/15 border-sky-500/40 text-sky-700 dark:text-sky-300"
                  onDecrement={() => handleSetElectrons(-1)}
                  onIncrement={() => handleSetElectrons(1)}
                />
              </div>

              {/* Shell quick controls */}
              <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-2">
                {SHELL_NAMES.map((name, idx) => (
                  <div
                    key={name}
                    className="flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-xl bg-surface-muted border border-border"
                  >
                    <span className="text-xs font-extrabold text-text">
                      {name}{' '}
                      <span className="text-text-muted font-semibold">
                        {atom.shells[idx]}/{SHELL_CAPACITIES[idx]}
                      </span>
                    </span>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        aria-label={`Remove electron from ${name} shell`}
                        disabled={atom.shells[idx] <= 0}
                        onClick={() => handleRemoveFromShell(idx)}
                        className="w-6 h-6 rounded-md bg-surface border border-border flex items-center justify-center text-text hover:bg-background disabled:opacity-35"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Add electron to ${name} shell`}
                        disabled={
                          atom.shells[idx] >= SHELL_CAPACITIES[idx] ||
                          totalElectrons >= MAX_ELECTRONS
                        }
                        onClick={() => handleAddToShell(idx)}
                        className="w-6 h-6 rounded-md bg-surface border border-border flex items-center justify-center text-text hover:bg-background disabled:opacity-35"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right inspector: Isotope notation, charge, stability, shells, presets */}
            <div className="flex flex-col gap-3">
              {/* Identity card */}
              <div className="bg-surface border border-border rounded-2xl p-4 flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-20 h-20 shrink-0 rounded-2xl border-2 flex items-center justify-center relative ${
                      element
                        ? `${CATEGORY_COLORS[element.category].bg} ${CATEGORY_COLORS[element.category].border}`
                        : 'bg-surface-muted border-border'
                    }`}
                  >
                    <span className="absolute top-1.5 left-2 text-[10px] font-black text-text-muted">
                      {massNumber}
                    </span>
                    <span className="absolute bottom-1.5 left-2 text-[10px] font-black text-text-muted">
                      {atom.protons}
                    </span>
                    <span
                      className={`text-2xl font-black ${
                        element
                          ? CATEGORY_COLORS[element.category].text
                          : 'text-text-muted'
                      }`}
                    >
                      {element ? element.symbol : '?'}
                    </span>
                    {charge !== 0 && (
                      <span className="absolute top-1.5 right-2 text-[11px] font-black text-text">
                        {formatCharge(charge)}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="text-lg font-black text-text truncate">
                      {element ? (
                        `${element.name}-${massNumber}`
                      ) : (
                        <FormattedMessage
                          id="bohratom.noElement"
                          defaultMessage="No Element"
                        />
                      )}
                    </div>
                    <div className="text-xs font-bold text-text-muted">
                      {element ? (
                        <FormattedMessage
                          id={`periodictable.category.${element.category}`}
                          defaultMessage={element.category}
                        />
                      ) : (
                        <FormattedMessage
                          id="bohratom.addProtons"
                          defaultMessage="Add at least 1 proton"
                        />
                      )}
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold border ${
                          chargeKind === 'neutral'
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                            : chargeKind === 'cation'
                              ? 'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300'
                              : 'bg-sky-500/15 border-sky-500/40 text-sky-700 dark:text-sky-300'
                        }`}
                      >
                        <FormattedMessage
                          id={`bohratom.charge.${chargeKind}`}
                          defaultMessage={CHARGE_DEFAULTS[chargeKind] ?? chargeKind}
                        />
                        {charge !== 0 ? ` (${formatCharge(charge)})` : ' (0)'}
                      </span>

                      {settings.showStableHint && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold border ${
                            stability === 'stable'
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                              : stability === 'unstable'
                                ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
                                : 'bg-surface-muted border-border text-text-muted'
                          }`}
                        >
                          {stability === 'stable' ? (
                            <ShieldCheck className="w-3 h-3" />
                          ) : stability === 'unstable' ? (
                            <ShieldAlert className="w-3 h-3" />
                          ) : (
                            <Atom className="w-3 h-3" />
                          )}
                          <FormattedMessage
                            id={`bohratom.stability.${stability}`}
                            defaultMessage={STABILITY_DEFAULTS[stability] ?? stability}
                          />
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Key numerical metrics */}
                <div className="grid grid-cols-3 gap-2 text-center">
                  <StatBox
                    label={intl.formatMessage({
                      id: 'bohratom.atomicNumber',
                      defaultMessage: 'Atomic # (Z)',
                    })}
                    value={String(atom.protons)}
                  />
                  <StatBox
                    label={intl.formatMessage({
                      id: 'bohratom.massNumber',
                      defaultMessage: 'Mass # (A)',
                    })}
                    value={String(massNumber)}
                  />
                  <StatBox
                    label={intl.formatMessage({
                      id: 'bohratom.netCharge',
                      defaultMessage: 'Net Charge',
                    })}
                    value={charge === 0 ? '0' : `${charge > 0 ? '+' : ''}${charge}`}
                  />
                </div>

                {/* Half-life readout for unstable isotopes */}
                {stability === 'unstable' && (
                  <div
                    data-testid="bohr-half-life"
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-xs"
                  >
                    <span className="font-bold text-amber-800 dark:text-amber-200">
                      <FormattedMessage
                        id="bohratom.halfLife"
                        defaultMessage="Half-life (t½)"
                      />
                    </span>
                    <span className="font-black font-mono text-amber-900 dark:text-amber-100">
                      {halfLife ?? (
                        <FormattedMessage
                          id="bohratom.halfLifeUnknown"
                          defaultMessage="Very short / unknown"
                        />
                      )}
                    </span>
                  </div>
                )}

                {/* Electron configuration & valence */}
                <div className="bg-surface-muted border border-border rounded-xl p-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-text-muted">
                      <FormattedMessage
                        id="bohratom.shellPattern"
                        defaultMessage="Shell Pattern"
                      />
                    </span>
                    <span className="font-black text-text font-mono">
                      {getShellElectronNotation(atom.shells)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-text-muted">
                      <FormattedMessage
                        id="bohratom.electronConfig"
                        defaultMessage="Configuration"
                      />
                    </span>
                    <span className="font-black text-text font-mono text-[11px] text-right">
                      {electronConfig}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-text-muted">
                      <FormattedMessage
                        id="bohratom.valenceElectrons"
                        defaultMessage="Valence Electrons"
                      />
                    </span>
                    <span className="font-black text-text inline-flex items-center gap-1.5">
                      {valence.valenceElectrons}
                      {valence.outerShellIndex >= 0 && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                            valence.isFullShell
                              ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          <FormattedMessage
                            id={
                              valence.isFullShell
                                ? 'bohratom.fullShell'
                                : 'bohratom.reactiveShell'
                            }
                            defaultMessage={
                              valence.isFullShell ? 'Full Shell' : 'Reactive'
                            }
                          />
                        </span>
                      )}
                    </span>
                  </div>
                </div>

                {charge !== 0 && atom.protons > 0 && (
                  <button
                    type="button"
                    onClick={handleNeutralize}
                    className="w-full py-1.5 rounded-xl bg-surface-muted border border-border text-xs font-bold text-text hover:bg-background inline-flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <FormattedMessage
                      id="bohratom.neutralize"
                      defaultMessage="Balance Charge (Neutral)"
                    />
                  </button>
                )}
              </div>

              {/* Quick element & ion loader (Build mode) */}
              {settings.mode === 'build' && (
                <div className="bg-surface border border-border rounded-2xl p-4 flex flex-col gap-3">
                  <div>
                    <label
                      htmlFor="bohratom-element-select"
                      className="block text-xs font-bold text-text-muted mb-1"
                    >
                      <FormattedMessage
                        id="bohratom.loadElement"
                        defaultMessage="Load Element (1–36)"
                      />
                    </label>
                    <select
                      id="bohratom-element-select"
                      value={element ? element.number : ''}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (val >= 1) handleLoadElement(val);
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-surface-muted border border-border text-sm font-bold text-text"
                    >
                      <option value="">—</option>
                      {FIRST_36.map((el) => (
                        <option key={el.number} value={el.number}>
                          {`${el.number}. ${el.symbol} — ${el.name}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="text-xs font-bold text-text-muted mb-1.5">
                      <FormattedMessage
                        id="bohratom.commonIons"
                        defaultMessage="Common Ions"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {COMMON_ION_PRESETS.map((ion) => (
                        <button
                          key={ion.id}
                          type="button"
                          onClick={() =>
                            handleLoadIon(ion.protons, ion.neutrons, ion.electrons)
                          }
                          className="px-2.5 py-1 rounded-lg bg-surface-muted border border-border text-xs font-extrabold text-text hover:bg-primary hover:text-white hover:border-primary transition-colors"
                        >
                          {ion.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
        </div>
      </ToolPanel>

      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
      >
        <div className="flex flex-col gap-4">
          <SettingsToggle
            label={intl.formatMessage({
              id: 'bohratom.settings.animateOrbits',
              defaultMessage: 'Animate Electron Orbits',
            })}
            isOn={settings.animateOrbits}
            onToggle={() =>
              setSettings((prev) => ({
                ...prev,
                animateOrbits: !prev.animateOrbits,
              }))
            }
          />
          <SettingsToggle
            label={intl.formatMessage({
              id: 'bohratom.settings.showShellLabels',
              defaultMessage: 'Show Shell Labels (K, L, M, N)',
            })}
            isOn={settings.showShellLabels}
            onToggle={() =>
              setSettings((prev) => ({
                ...prev,
                showShellLabels: !prev.showShellLabels,
              }))
            }
          />
          <SettingsToggle
            label={intl.formatMessage({
              id: 'bohratom.settings.showElectronCloud',
              defaultMessage: 'Show Electron Cloud Tint',
            })}
            isOn={settings.showElectronCloud}
            onToggle={() =>
              setSettings((prev) => ({
                ...prev,
                showElectronCloud: !prev.showElectronCloud,
              }))
            }
          />
          <SettingsToggle
            label={intl.formatMessage({
              id: 'bohratom.settings.showStableHint',
              defaultMessage: 'Show Stability Badge',
            })}
            isOn={settings.showStableHint}
            onToggle={() =>
              setSettings((prev) => ({
                ...prev,
                showStableHint: !prev.showStableHint,
              }))
            }
          />
          {progress.solvedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setProgress(DEFAULT_PROGRESS)}
              className="w-full py-2 rounded-xl bg-surface-muted border border-border text-xs font-bold text-text hover:bg-background"
            >
              <FormattedMessage
                id="bohratom.resetProgress"
                defaultMessage="Reset Challenge Progress"
              />
            </button>
          )}
        </div>
      </SettingsPanel>
    </div>
  );
};

interface ParticleStepperProps {
  label: string;
  badge: string;
  count: number;
  max: number;
  colorClass: string;
  onDecrement: () => void;
  onIncrement: () => void;
}

const ParticleStepper: React.FC<ParticleStepperProps> = ({
  label,
  badge,
  count,
  max,
  colorClass,
  onDecrement,
  onIncrement,
}) => (
  <div
    className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${colorClass}`}
  >
    <div className="min-w-0">
      <div className="text-[11px] font-extrabold uppercase tracking-wide">
        {label}
      </div>
      <div className="text-lg font-black leading-tight tabular-nums">
        {count} <span className="text-xs font-bold opacity-75">{badge}</span>
      </div>
    </div>
    <div className="flex items-center gap-1">
      <button
        type="button"
        aria-label={`Remove ${label}`}
        disabled={count <= 0}
        onClick={onDecrement}
        className="w-8 h-8 rounded-lg bg-surface border border-border flex items-center justify-center text-text hover:bg-background disabled:opacity-35"
      >
        <Minus className="w-4 h-4" />
      </button>
      <button
        type="button"
        aria-label={`Add ${label}`}
        disabled={count >= max}
        onClick={onIncrement}
        className="w-8 h-8 rounded-lg bg-surface border border-border flex items-center justify-center text-text hover:bg-background disabled:opacity-35"
      >
        <Plus className="w-4 h-4" />
      </button>
    </div>
  </div>
);

interface StatBoxProps {
  label: string;
  value: string;
}

const StatBox: React.FC<StatBoxProps> = ({ label, value }) => (
  <div className="bg-surface-muted border border-border rounded-xl py-2 px-1">
    <div className="text-[10px] font-bold text-text-muted leading-tight">
      {label}
    </div>
    <div className="text-lg font-black text-text tabular-nums">{value}</div>
  </div>
);

interface ChallengeBannerProps {
  challenge: (typeof ATOM_CHALLENGES)[number];
  index: number;
  total: number;
  isSolved: boolean;
  isPreviouslySolved: boolean;
  solvedCount: number;
  onPrev: () => void;
  onNext: () => void;
}

const ChallengeBanner: React.FC<ChallengeBannerProps> = ({
  challenge,
  index,
  total,
  isSolved,
  isPreviouslySolved,
  solvedCount,
  onPrev,
  onNext,
}) => (
  <div
    className={`rounded-2xl border p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3 ${
      isSolved
        ? 'bg-emerald-500/15 border-emerald-500/50'
        : 'bg-surface border-border'
    }`}
  >
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-black uppercase tracking-wide text-text-muted">
          <FormattedMessage
            id="bohratom.challengeCounter"
            defaultMessage="Challenge {current}/{total}"
            values={{ current: index + 1, total }}
          />
        </span>
        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-surface-muted border border-border text-text uppercase">
          <FormattedMessage
            id={`bohratom.difficulty.${challenge.difficulty}`}
            defaultMessage={challenge.difficulty}
          />
        </span>
        <span className="text-xs font-bold text-text-muted">
          <FormattedMessage
            id="bohratom.solvedCount"
            defaultMessage="Solved: {count}/{total}"
            values={{ count: solvedCount, total }}
          />
        </span>
        {(isSolved || isPreviouslySolved) && (
          <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <FormattedMessage
              id="bohratom.solved"
              defaultMessage="Matched!"
            />
          </span>
        )}
      </div>
      <div className="text-lg font-black text-text mt-0.5">
        <FormattedMessage
          id="bohratom.buildTarget"
          defaultMessage="Build: {target}"
          values={{ target: challenge.label }}
        />
      </div>
      <div className="text-xs text-text-muted font-medium">
        <FormattedMessage
          id={challenge.hintKey}
          defaultMessage={challenge.hintDefault}
        />
      </div>
    </div>
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label="Previous challenge"
        onClick={onPrev}
        className="w-9 h-9 rounded-xl bg-surface-muted border border-border flex items-center justify-center text-text hover:bg-background"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <button
        type="button"
        aria-label="Next challenge"
        onClick={onNext}
        className="w-9 h-9 rounded-xl bg-primary text-white flex items-center justify-center hover:opacity-90"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  </div>
);

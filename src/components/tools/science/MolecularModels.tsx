import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Atom,
  Box,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Eraser,
  GitBranch,
  Maximize2,
  Minus,
  MousePointer2,
  Move,
  Plus,
  RotateCw,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  Undo2,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import { HelpSteps, SettingsPanel, SettingsToggle, ToolPanel } from '@shared';
import {
  getCanvasPoint,
  useAnimationFrame,
  useCanvasResize,
  useChallengeProgress,
  useLocalStorage,
} from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, downloadCanvasPng, formatFormula } from '@utils';
import { MOLECULE_CHALLENGES } from './MolecularModels/challenges';
import {
  ELEMENT_ORDER,
  ELEMENTS,
  MAX_ATOMS,
  addAtomToMolecule,
  analyzeMolecule,
  computeCanonicalSignature,
  connectOrUpgradeBond,
  cycleBondOrder,
  fillOpenBondsWithHydrogen,
  getAtomBondOrderSum,
  getAtomOpenValence,
  removeAtom,
  removeBond,
} from './MolecularModels/chemistry';
import {
  CAMERA_PRESETS,
  hitTestAtom,
  hitTestBond,
  relaxMoleculeStep,
} from './MolecularModels/geometry3d';
import {
  computePlanar2DLayout,
  screenToWorld2D,
} from './MolecularModels/layout2d';
import { PRESET_MOLECULES, cloneMoleculeState } from './MolecularModels/presets';
import { GLOW_COLORS, drawMoleculeCanvas } from './MolecularModels/renderer';
import type {
  CameraPresetId,
  CameraState,
  DimensionMode,
  ElementSymbol,
  InteractionMode,
  MoleculeCategory,
  MoleculeState,
  MoleculeViewMode,
  Point2D,
  ProjectedAtom,
  ToolMode,
} from './MolecularModels/types';

export const MolecularModels: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isDark = settings.theme === 'dark';

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasSizeRef = useRef<{ width: number; height: number }>({
    width: 800,
    height: 460,
  });

  const [toolMode, setToolMode] = useState<ToolMode>('sandbox');

  const [molecule, setMolecule] = useState<MoleculeState>(() =>
    cloneMoleculeState(DEFAULT_PRESET.state)
  );
  const [undoStack, setUndoStack] = useState<MoleculeState[]>([]);
  const [selectedAtomId, setSelectedAtomId] = useState<string | null>(
    DEFAULT_PRESET.state.atoms[0]?.id ?? null
  );
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('build');
  const [activeCameraPreset, setActiveCameraPreset] = useState<CameraPresetId | null>('iso');
  const [activePresetId, setActivePresetId] = useState<string | null>(DEFAULT_PRESET.id);

  const [dimension, setDimension] = useLocalStorage<DimensionMode>(
    'molecularmodels_dimension',
    '3d'
  );
  const [viewMode, setViewMode] = useLocalStorage<MoleculeViewMode>(
    'molecularmodels_view_mode',
    'ball_stick'
  );
  const [showLabels, setShowLabels] = useLocalStorage<boolean>(
    'molecularmodels_show_labels',
    true
  );
  const [showOpenBonds, setShowOpenBonds] = useLocalStorage<boolean>(
    'molecularmodels_show_open_bonds',
    true
  );
  const [showLonePairs, setShowLonePairs] = useLocalStorage<boolean>(
    'molecularmodels_show_lone_pairs',
    false
  );
  const [showAngles, setShowAngles] = useLocalStorage<boolean>(
    'molecularmodels_show_angles',
    false
  );
  const [autoSpin, setAutoSpin] = useLocalStorage<boolean>(
    'molecularmodels_auto_spin',
    false
  );

  // Refs for smooth 60fps animation, physics relaxation, 2D layout & pointer interaction
  const moleculeRef = useRef<MoleculeState>(molecule);
  const positions2dRef = useRef<Record<string, Point2D>>(
    computePlanar2DLayout(DEFAULT_PRESET.state)
  );
  const relaxFramesRef = useRef<number>(0);
  const pulsePhaseRef = useRef<number>(0);
  const cameraRef = useRef<CameraState>({
    yaw: CAMERA_PRESETS.iso.yaw,
    pitch: CAMERA_PRESETS.iso.pitch,
    zoom: 1,
  });
  const cameraTargetRef = useRef<{ yaw: number; pitch: number } | null>(null);
  const projectedRef = useRef<ProjectedAtom[]>([]);
  const nextIdRef = useRef<number>(1);
  const lastCelebratedSigRef = useRef<string | null>(
    computeCanonicalSignature(DEFAULT_PRESET.state)
  );
  const fromPresetLoadRef = useRef<boolean>(true);
  const pointerStateRef = useRef<PointerDragState | null>(null);
  const hoverAtomIdRef = useRef<string | null>(null);
  const hoverBondIdRef = useRef<string | null>(null);
  const dragBondFromAtomIdRef = useRef<string | null>(null);
  const dragPointerRef = useRef<{ x: number; y: number } | null>(null);
  const activeTouchesRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchDistanceRef = useRef<number | null>(null);

  const analysis = useMemo(
    () => analyzeMolecule(molecule, selectedAtomId),
    [molecule, selectedAtomId]
  );

  const unstableSet = useMemo(
    () => new Set(analysis.unstableAtomIds),
    [analysis.unstableAtomIds]
  );

  const renderConfigRef = useRef({
    dimension,
    viewMode,
    isDark,
    showLabels,
    showOpenBonds,
    showLonePairs,
    showAngles,
    autoSpin,
    selectedAtomId,
    unstableSet,
    moleculeCategory: analysis.category,
    isCompleteMolecule: analysis.isComplete,
    isReactiveMolecule: analysis.isReactiveMolecule,
  });

  useEffect(() => {
    moleculeRef.current = molecule;
  }, [molecule]);

  useEffect(() => {
    renderConfigRef.current = {
      dimension,
      viewMode,
      isDark,
      showLabels,
      showOpenBonds,
      showLonePairs,
      showAngles,
      autoSpin,
      selectedAtomId,
      unstableSet,
      moleculeCategory: analysis.category,
      isCompleteMolecule: analysis.isComplete,
      isReactiveMolecule: analysis.isReactiveMolecule,
    };
  }, [
    dimension,
    viewMode,
    isDark,
    showLabels,
    showOpenBonds,
    showLonePairs,
    showAngles,
    autoSpin,
    selectedAtomId,
    unstableSet,
    analysis.category,
    analysis.isComplete,
    analysis.isReactiveMolecule,
  ]);

  // If user switches to 3D while in 2D-only 'move' mode, return to 'build'
  useEffect(() => {
    if (dimension === '3d' && interactionMode === 'move') {
      setInteractionMode('build');
    }
  }, [dimension, interactionMode]);

  const nextId = useCallback((prefix: string): string => {
    const id = `${prefix}_${nextIdRef.current}`;
    nextIdRef.current += 1;
    return id;
  }, []);

  const {
    activeIndex: activeChallengeIdx,
    setActiveIndex: setActiveChallengeIdx,
    activeChallenge,
    completedIds: completedChallenges,
    allCompleted: allChallengesDone,
  } = useChallengeProgress({
    challenges: MOLECULE_CHALLENGES,
    storageKey: 'molecularmodels_completed_challenges',
    isActive: toolMode === 'challenges',
    isSolved: (challenge) =>
      analysis.isComplete && analysis.recognized?.id === challenge.targetMoleculeId,
    soundTheme: settings.soundTheme,
    confettiOriginY: 0.55,
    celebrateOnlyFirstTime: true,
  });

  const isChallengeSolved =
    toolMode === 'challenges' &&
    analysis.isComplete &&
    analysis.recognized?.id === activeChallenge.targetMoleculeId;

  // Celebrate when student builds a recognized complete molecule in sandbox
  useEffect(() => {
    if (toolMode !== 'sandbox') return;
    if (!analysis.isComplete || !analysis.recognized) return;
    const sig = computeCanonicalSignature(molecule);
    if (fromPresetLoadRef.current) {
      lastCelebratedSigRef.current = sig;
      fromPresetLoadRef.current = false;
      return;
    }
    if (lastCelebratedSigRef.current === sig) return;
    lastCelebratedSigRef.current = sig;
    audioEngine.playSuccess(settings.soundTheme);
    confetti({ particleCount: 40, spread: 55, origin: { y: 0.6 } });
  }, [
    analysis.isComplete,
    analysis.recognized,
    molecule,
    settings.soundTheme,
    toolMode,
  ]);

  const commitMolecule = useCallback(
    (
      nextState: MoleculeState,
      options?: {
        pushUndo?: boolean;
        relaxSteps?: number;
        fromPreset?: boolean;
      }
    ) => {
      const pushUndo = options?.pushUndo ?? true;
      const relaxSteps = options?.relaxSteps ?? 90;
      const fromPreset = options?.fromPreset ?? false;

      if (pushUndo) {
        const snapshot = cloneMoleculeState(moleculeRef.current);
        setUndoStack((prev) => [...prev.slice(-24), snapshot]);
      }

      fromPresetLoadRef.current = fromPreset;
      moleculeRef.current = nextState;
      positions2dRef.current = computePlanar2DLayout(nextState);
      relaxFramesRef.current = relaxSteps;
      setMolecule(nextState);
      if (!fromPreset) {
        setActivePresetId(null);
      }
    },
    []
  );

  const renderFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = canvasSizeRef.current;
    if (width <= 0 || height <= 0) return;

    const cfg = renderConfigRef.current;
    projectedRef.current = drawMoleculeCanvas(ctx, {
      state: moleculeRef.current,
      dimension: cfg.dimension,
      positions2d: positions2dRef.current,
      camera: cameraRef.current,
      width,
      height,
      viewMode: cfg.viewMode,
      isDark: cfg.isDark,
      showLabels: cfg.showLabels,
      showOpenBonds: cfg.showOpenBonds,
      showLonePairs: cfg.showLonePairs,
      showAngles: cfg.showAngles,
      unstableAtomIds: cfg.unstableSet,
      moleculeCategory: cfg.moleculeCategory,
      isCompleteMolecule: cfg.isCompleteMolecule,
      isReactiveMolecule: cfg.isReactiveMolecule,
      pulsePhase: pulsePhaseRef.current,
      selectedAtomId: cfg.selectedAtomId,
      hoverAtomId: hoverAtomIdRef.current,
      hoverBondId: hoverBondIdRef.current,
      dragBondFromAtomId: dragBondFromAtomIdRef.current,
      dragPointer: dragPointerRef.current,
    });
  }, []);

  const syncCanvasSize = useCallback(
    (width: number, height: number) => {
      canvasSizeRef.current = { width, height };
      renderFrame();
    },
    [renderFrame]
  );

  useCanvasResize(canvasRef, stageRef, syncCanvasSize);

  useAnimationFrame((deltaMs) => {
    const dtSec = Math.min(deltaMs, 50) / 1000;
    pulsePhaseRef.current += dtSec * 3.8;

    // Smoothly relax atom positions into VSEPR 3D geometry after edits
    if (relaxFramesRef.current > 0) {
      let current = moleculeRef.current;
      const steps = Math.min(3, relaxFramesRef.current);
      for (let i = 0; i < steps; i++) {
        current = relaxMoleculeStep(current, 0.09);
      }
      moleculeRef.current = current;
      relaxFramesRef.current -= steps;
    }

    // 3D-only camera preset lerp and auto-spin
    if (renderConfigRef.current.dimension === '3d') {
      const target = cameraTargetRef.current;
      if (target) {
        const lerp = 1 - Math.exp(-dtSec * 10);
        const dyaw = wrapAngleDelta(target.yaw - cameraRef.current.yaw);
        const dpitch = target.pitch - cameraRef.current.pitch;
        cameraRef.current.yaw += dyaw * lerp;
        cameraRef.current.pitch += dpitch * lerp;
        if (Math.abs(dyaw) < 0.004 && Math.abs(dpitch) < 0.004) {
          cameraRef.current.yaw = target.yaw;
          cameraRef.current.pitch = target.pitch;
          cameraTargetRef.current = null;
        }
      } else if (renderConfigRef.current.autoSpin && !pointerStateRef.current) {
        cameraRef.current.yaw += dtSec * 0.55;
      }
    }

    renderFrame();
  }, true);

  const handleLoadPreset = useCallback(
    (presetId: string) => {
      const preset = PRESET_MOLECULES.find((p) => p.id === presetId);
      if (!preset) return;
      const cloned = cloneMoleculeState(preset.state);
      commitMolecule(cloned, { pushUndo: true, relaxSteps: 0, fromPreset: true });
      setActivePresetId(preset.id);
      setSelectedAtomId(cloned.atoms[0]?.id ?? null);
      setInteractionMode('build');
      cameraRef.current.zoom = 1;
      audioEngine.playTick(settings.soundTheme);
    },
    [commitMolecule, settings.soundTheme]
  );

  const handleAddElement = useCallback(
    (element: ElementSymbol) => {
      if (moleculeRef.current.atoms.length >= MAX_ATOMS) {
        audioEngine.playError(settings.soundTheme);
        return;
      }
      const result = addAtomToMolecule(
        moleculeRef.current,
        element,
        selectedAtomId,
        nextId
      );
      if (!result.newAtomId) {
        audioEngine.playError(settings.soundTheme);
        return;
      }

      commitMolecule(result.nextState, { pushUndo: true, relaxSteps: 110 });
      setInteractionMode('build');

      if (
        result.attached &&
        selectedAtomId &&
        getAtomOpenValence(result.nextState, selectedAtomId) > 0
      ) {
        setSelectedAtomId(selectedAtomId);
      } else if (getAtomOpenValence(result.nextState, result.newAtomId) > 0) {
        setSelectedAtomId(result.newAtomId);
      } else {
        setSelectedAtomId(selectedAtomId ?? result.newAtomId);
      }

      audioEngine.playTick(settings.soundTheme);
    },
    [commitMolecule, nextId, selectedAtomId, settings.soundTheme]
  );

  const handleFillHydrogen = useCallback(() => {
    const filled = fillOpenBondsWithHydrogen(moleculeRef.current, nextId);
    if (filled.atoms.length === moleculeRef.current.atoms.length) return;
    commitMolecule(filled, { pushUndo: true, relaxSteps: 140 });
    audioEngine.playReady(settings.soundTheme);
  }, [commitMolecule, nextId, settings.soundTheme]);

  const handleDeleteSelected = useCallback(() => {
    if (!selectedAtomId) return;
    const next = removeAtom(moleculeRef.current, selectedAtomId);
    commitMolecule(next, { pushUndo: true, relaxSteps: 90 });
    setSelectedAtomId(next.atoms[0]?.id ?? null);
    audioEngine.playTick(settings.soundTheme);
  }, [commitMolecule, selectedAtomId, settings.soundTheme]);

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      const next = cloneMoleculeState(previous);
      fromPresetLoadRef.current = true;
      moleculeRef.current = next;
      positions2dRef.current = computePlanar2DLayout(next);
      relaxFramesRef.current = 0;
      setMolecule(next);
      setActivePresetId(null);
      setSelectedAtomId((cur) =>
        next.atoms.some((a) => a.id === cur) ? cur : (next.atoms[0]?.id ?? null)
      );
      audioEngine.playTick(settings.soundTheme);
      return prev.slice(0, -1);
    });
  }, [settings.soundTheme]);

  const handleClear = useCallback(() => {
    if (moleculeRef.current.atoms.length === 0) return;
    commitMolecule({ atoms: [], bonds: [] }, { pushUndo: true, relaxSteps: 0 });
    setSelectedAtomId(null);
    lastCelebratedSigRef.current = null;
    audioEngine.playTick(settings.soundTheme);
  }, [commitMolecule, settings.soundTheme]);

  const handleArrange2D = useCallback(() => {
    positions2dRef.current = computePlanar2DLayout(moleculeRef.current);
    cameraRef.current.zoom = 1;
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const handleSnapshot = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof canvas.toDataURL !== 'function') return;
    renderFrame();
    const formula = (analysis.recognized?.formula ?? analysis.formula) || 'molecule';
    downloadCanvasPng(canvas, `${formula.toLowerCase()}-${dimension}.png`);
    audioEngine.playReady(settings.soundTheme);
  }, [analysis.formula, analysis.recognized?.formula, dimension, renderFrame, settings.soundTheme]);

  const handleSwitchToolMode = useCallback(
    (nextMode: ToolMode) => {
      setToolMode(nextMode);
      if (nextMode === 'challenges') {
        commitMolecule({ atoms: [], bonds: [] }, { pushUndo: false, relaxSteps: 0 });
        setSelectedAtomId(null);
        setInteractionMode('build');
        lastCelebratedSigRef.current = null;
      }
      audioEngine.playTick(settings.soundTheme);
    },
    [commitMolecule, settings.soundTheme]
  );

  const handleSelectChallenge = useCallback(
    (index: number) => {
      const clamped =
        ((index % MOLECULE_CHALLENGES.length) + MOLECULE_CHALLENGES.length) %
        MOLECULE_CHALLENGES.length;
      setActiveChallengeIdx(clamped);
      commitMolecule({ atoms: [], bonds: [] }, { pushUndo: false, relaxSteps: 0 });
      setSelectedAtomId(null);
      setInteractionMode('build');
      lastCelebratedSigRef.current = null;
      audioEngine.playTick(settings.soundTheme);
    },
    [commitMolecule, setActiveChallengeIdx, settings.soundTheme]
  );

  const handleReset = useCallback(() => {
    const cloned = cloneMoleculeState(DEFAULT_PRESET.state);
    moleculeRef.current = cloned;
    positions2dRef.current = computePlanar2DLayout(cloned);
    relaxFramesRef.current = 0;
    fromPresetLoadRef.current = true;
    lastCelebratedSigRef.current = computeCanonicalSignature(cloned);
    setToolMode('sandbox');
    setMolecule(cloned);
    setUndoStack([]);
    setSelectedAtomId(cloned.atoms[0]?.id ?? null);
    setActivePresetId(DEFAULT_PRESET.id);
    setInteractionMode('build');
    setViewMode('ball_stick');
    setDimension('3d');
    setActiveCameraPreset('iso');
    cameraTargetRef.current = {
      yaw: CAMERA_PRESETS.iso.yaw,
      pitch: CAMERA_PRESETS.iso.pitch,
    };
    cameraRef.current.zoom = 1;
    audioEngine.playTick(settings.soundTheme);
  }, [setDimension, setViewMode, settings.soundTheme]);

  const handleSelectCameraPreset = useCallback(
    (presetId: CameraPresetId) => {
      setActiveCameraPreset(presetId);
      setAutoSpin(false);
      cameraTargetRef.current = {
        yaw: CAMERA_PRESETS[presetId].yaw,
        pitch: CAMERA_PRESETS[presetId].pitch,
      };
      audioEngine.playTick(settings.soundTheme);
    },
    [setAutoSpin, settings.soundTheme]
  );

  const handleZoom = useCallback((delta: number) => {
    cameraRef.current.zoom = clamp(cameraRef.current.zoom + delta, 0.55, 2.0);
  }, []);

  // Keyboard shortcuts (Delete / Undo)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        handleUndo();
      } else if (
        (event.key === 'Delete' || event.key === 'Backspace') &&
        selectedAtomId
      ) {
        event.preventDefault();
        handleDeleteSelected();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDeleteSelected, handleUndo, selectedAtomId]);

  // Pointer interactions on canvas (2D non-rotatable vs 3D orbit)
  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const { width, height } = canvasSizeRef.current;
      const point = getCanvasPoint(event.clientX, event.clientY, canvas, width, height);
      if (typeof canvas.setPointerCapture === 'function') {
        canvas.setPointerCapture(event.pointerId);
      }

      if (event.pointerType === 'touch') {
        activeTouchesRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (activeTouchesRef.current.size === 2) {
          const pts = Array.from(activeTouchesRef.current.values());
          pinchDistanceRef.current = Math.max(1, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
          pointerStateRef.current = null;
          dragBondFromAtomIdRef.current = null;
          dragPointerRef.current = null;
          return;
        }
      }

      const hitAtom = hitTestAtom(projectedRef.current, point.x, point.y);
      const hitBond = hitAtom
        ? null
        : hitTestBond(projectedRef.current, moleculeRef.current.bonds, point.x, point.y, 18);

      if (interactionMode === 'erase') {
        if (hitAtom) {
          const next = removeAtom(moleculeRef.current, hitAtom.id);
          commitMolecule(next, { pushUndo: true, relaxSteps: 90 });
          setSelectedAtomId((cur) => (cur === hitAtom.id ? null : cur));
          audioEngine.playTick(settings.soundTheme);
        } else if (hitBond) {
          const next = removeBond(moleculeRef.current, hitBond.id);
          commitMolecule(next, { pushUndo: true, relaxSteps: 80 });
          audioEngine.playTick(settings.soundTheme);
        } else if (dimension === '3d') {
          cameraTargetRef.current = null;
          pointerStateRef.current = {
            kind: 'orbit',
            pointerId: event.pointerId,
            startX: point.x,
            startY: point.y,
            lastX: point.x,
            lastY: point.y,
            moved: false,
            atomId: null,
            bondId: null,
          };
        }
        return;
      }

      if (interactionMode === 'move' && dimension === '2d' && hitAtom) {
        pointerStateRef.current = {
          kind: 'move2d',
          pointerId: event.pointerId,
          startX: point.x,
          startY: point.y,
          lastX: point.x,
          lastY: point.y,
          moved: false,
          atomId: hitAtom.id,
          bondId: null,
        };
        return;
      }

      if (hitAtom) {
        pointerStateRef.current = {
          kind: 'atom',
          pointerId: event.pointerId,
          startX: point.x,
          startY: point.y,
          lastX: point.x,
          lastY: point.y,
          moved: false,
          atomId: hitAtom.id,
          bondId: null,
        };
        return;
      }

      if (hitBond) {
        pointerStateRef.current = {
          kind: 'bond',
          pointerId: event.pointerId,
          startX: point.x,
          startY: point.y,
          lastX: point.x,
          lastY: point.y,
          moved: false,
          atomId: null,
          bondId: hitBond.id,
        };
        return;
      }

      if (dimension === '3d') {
        cameraTargetRef.current = null;
        pointerStateRef.current = {
          kind: 'orbit',
          pointerId: event.pointerId,
          startX: point.x,
          startY: point.y,
          lastX: point.x,
          lastY: point.y,
          moved: false,
          atomId: null,
          bondId: null,
        };
      } else {
        pointerStateRef.current = {
          kind: 'background2d',
          pointerId: event.pointerId,
          startX: point.x,
          startY: point.y,
          lastX: point.x,
          lastY: point.y,
          moved: false,
          atomId: null,
          bondId: null,
        };
      }
    },
    [commitMolecule, dimension, interactionMode, settings.soundTheme]
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const { width, height } = canvasSizeRef.current;
      const point = getCanvasPoint(event.clientX, event.clientY, canvas, width, height);

      if (event.pointerType === 'touch' && activeTouchesRef.current.has(event.pointerId)) {
        activeTouchesRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (activeTouchesRef.current.size === 2 && pinchDistanceRef.current !== null) {
          const pts = Array.from(activeTouchesRef.current.values());
          const dist = Math.max(1, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
          cameraRef.current.zoom = clamp(
            cameraRef.current.zoom * (dist / pinchDistanceRef.current),
            0.55,
            2.0
          );
          pinchDistanceRef.current = dist;
          return;
        }
      }

      const hitAtom = hitTestAtom(projectedRef.current, point.x, point.y);
      hoverAtomIdRef.current = hitAtom?.id ?? null;
      hoverBondIdRef.current = hitAtom
        ? null
        : (hitTestBond(projectedRef.current, moleculeRef.current.bonds, point.x, point.y, 18)?.id ?? null);

      if (event.pointerType === 'touch') {
        activeTouchesRef.current.delete(event.pointerId);
        if (activeTouchesRef.current.size < 2) {
          pinchDistanceRef.current = null;
        }
      }

      const active = pointerStateRef.current;
      if (!active || active.pointerId !== event.pointerId) return;

      const totalDist = Math.hypot(point.x - active.startX, point.y - active.startY);
      if (totalDist > 10) {
        active.moved = true;
      }

      if (active.kind === 'move2d' && active.atomId) {
        const world = screenToWorld2D(
          point.x,
          point.y,
          moleculeRef.current.atoms,
          positions2dRef.current,
          width,
          height,
          cameraRef.current.zoom
        );
        positions2dRef.current = {
          ...positions2dRef.current,
          [active.atomId]: world,
        };
      } else if (active.kind === 'atom' && active.moved && active.atomId) {
        dragBondFromAtomIdRef.current = active.atomId;
        dragPointerRef.current = { x: point.x, y: point.y };
      } else if (active.kind === 'orbit' && dimension === '3d') {
        const dx = point.x - active.lastX;
        const dy = point.y - active.lastY;
        cameraRef.current.yaw += dx * 0.01;
        cameraRef.current.pitch = clamp(
          cameraRef.current.pitch + dy * 0.01,
          -Math.PI / 2 + 0.02,
          Math.PI / 2 - 0.02
        );
        if (active.moved) {
          setActiveCameraPreset(null);
        }
      }

      active.lastX = point.x;
      active.lastY = point.y;
    },
    [dimension]
  );

  const handlePointerEnd = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (canvas && typeof canvas.releasePointerCapture === 'function') {
        try {
          if (canvas.hasPointerCapture(event.pointerId)) {
            canvas.releasePointerCapture(event.pointerId);
          }
        } catch {
          // Ignore if capture was already released
        }
      }

      if (event.pointerType === 'touch') {
        activeTouchesRef.current.delete(event.pointerId);
        if (activeTouchesRef.current.size < 2) {
          pinchDistanceRef.current = null;
        }
      }

      const active = pointerStateRef.current;
      pointerStateRef.current = null;
      dragBondFromAtomIdRef.current = null;
      dragPointerRef.current = null;

      if (!active || active.pointerId !== event.pointerId || !canvas) return;
      const { width, height } = canvasSizeRef.current;
      const point = getCanvasPoint(event.clientX, event.clientY, canvas, width, height);

      if (active.kind === 'atom' && active.atomId) {
        if (!active.moved) {
          setSelectedAtomId((cur) => (cur === active.atomId ? null : active.atomId));
          audioEngine.playTick(settings.soundTheme);
        } else {
          const targetAtom = hitTestAtom(projectedRef.current, point.x, point.y);
          if (targetAtom && targetAtom.id !== active.atomId) {
            const res = connectOrUpgradeBond(
              moleculeRef.current,
              active.atomId,
              targetAtom.id,
              nextId
            );
            if (res.action === 'blocked') {
              audioEngine.playError(settings.soundTheme);
            } else {
              commitMolecule(res.nextState, { pushUndo: true, relaxSteps: 110 });
              audioEngine.playReady(settings.soundTheme);
            }
          }
        }
      } else if (active.kind === 'move2d' && active.atomId && !active.moved) {
        setSelectedAtomId((cur) => (cur === active.atomId ? null : active.atomId));
        audioEngine.playTick(settings.soundTheme);
      } else if (active.kind === 'bond' && active.bondId && !active.moved) {
        const res = cycleBondOrder(moleculeRef.current, active.bondId);
        if (res.action !== 'blocked') {
          commitMolecule(res.nextState, { pushUndo: true, relaxSteps: 100 });
          audioEngine.playTick(settings.soundTheme);
        }
      } else if (
        (active.kind === 'orbit' || active.kind === 'background2d') &&
        !active.moved &&
        interactionMode === 'build'
      ) {
        setSelectedAtomId(null);
      }
    },
    [commitMolecule, interactionMode, nextId, settings.soundTheme]
  );

  const handleWheel = useCallback((event: React.WheelEvent<HTMLCanvasElement>) => {
    const delta = event.deltaY > 0 ? -0.1 : 0.1;
    cameraRef.current.zoom = clamp(cameraRef.current.zoom + delta, 0.55, 2.0);
  }, []);

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleUndo}
          disabled={undoStack.length === 0}
          className="h-9 px-2.5 sm:px-3 rounded-xl border-2 border-border bg-surface text-text font-black text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all hover:border-indigo-400 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
          aria-label={intl.formatMessage({
            id: 'molecularmodels.action.undo',
            defaultMessage: 'Undo',
          })}
        >
          <Undo2 size={14} aria-hidden="true" />
          <span className="hidden sm:inline">
            <FormattedMessage id="molecularmodels.action.undo" defaultMessage="Undo" />
          </span>
        </button>
        <button
          type="button"
          onClick={handleSnapshot}
          disabled={molecule.atoms.length === 0}
          className="h-9 px-2.5 sm:px-3 rounded-xl border-2 border-border bg-surface text-text font-black text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all hover:border-sky-400 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
          aria-label={intl.formatMessage({
            id: 'molecularmodels.action.snapshot',
            defaultMessage: 'Save PNG',
          })}
        >
          <Camera size={14} aria-hidden="true" />
          <span className="hidden md:inline">
            <FormattedMessage
              id="molecularmodels.action.snapshot"
              defaultMessage="Save PNG"
            />
          </span>
        </button>
        <button
          type="button"
          onClick={handleClear}
          disabled={molecule.atoms.length === 0}
          className="h-9 px-2.5 sm:px-3 rounded-xl border-2 border-border bg-surface text-text font-black text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all hover:border-rose-400 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
          aria-label={intl.formatMessage({
            id: 'molecularmodels.action.clear',
            defaultMessage: 'Clear',
          })}
        >
          <Trash2 size={14} aria-hidden="true" />
          <span className="hidden sm:inline">
            <FormattedMessage id="molecularmodels.action.clear" defaultMessage="Clear" />
          </span>
        </button>
      </div>
    ),
    [handleClear, handleSnapshot, handleUndo, intl, molecule.atoms.length, undoStack.length]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  const isAtMaxAtoms = molecule.atoms.length >= MAX_ATOMS;
  const canFillHydrogen =
    analysis.openValenceCount > 0 && molecule.atoms.length < MAX_ATOMS;
  const selectedAtom = selectedAtomId
    ? molecule.atoms.find((a) => a.id === selectedAtomId) ?? null
    : null;
  const selectedAtomUsed = selectedAtom
    ? getAtomBondOrderSum(molecule, selectedAtom.id)
    : 0;
  const selectedAtomOpen = selectedAtom
    ? getAtomOpenValence(molecule, selectedAtom.id)
    : 0;
  const selectedAtomMax = selectedAtom ? ELEMENTS[selectedAtom.element].maxValence : 0;

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel isOpen={isConfigOpen} onClose={() => setIsConfigOpen(false)}>
        <div className="space-y-4">
          {/* Preset Molecules */}
          <div className="p-4 rounded-2xl bg-surface border-2 border-border space-y-3">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
              <FormattedMessage
                id="molecularmodels.config.presets"
                defaultMessage="Preset Molecules"
              />
            </span>
            <div className="grid grid-cols-2 gap-2">
              {PRESET_MOLECULES.map((preset) => {
                const isActive = activePresetId === preset.id;
                const dotColor = CATEGORY_DOT_COLORS[preset.category];
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleLoadPreset(preset.id)}
                    className={`px-2.5 py-2 rounded-xl border-2 text-left transition-all active:scale-95 ${
                      isActive
                        ? 'bg-indigo-500/15 border-indigo-500 text-text'
                        : 'bg-surface-muted border-border text-text hover:border-indigo-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-sm font-black leading-tight">
                        {formatFormula(preset.formula)}
                      </span>
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: dotColor }}
                        aria-hidden="true"
                      />
                    </div>
                    <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate">
                      <FormattedMessage
                        id={`molecularmodels.molecule.${preset.id}`}
                        defaultMessage={preset.id}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Display Options */}
          <div className="p-4 rounded-2xl bg-surface border-2 border-border space-y-2.5">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
              <FormattedMessage
                id="molecularmodels.config.display"
                defaultMessage="Display Options"
              />
            </span>
            <SettingsToggle
              label={
                <FormattedMessage
                  id="molecularmodels.config.labels"
                  defaultMessage="Atom Labels"
                />
              }
              isOn={showLabels}
              onToggle={() => setShowLabels((prev) => !prev)}
            />
            <SettingsToggle
              label={
                <FormattedMessage
                  id="molecularmodels.config.open_bonds"
                  defaultMessage="Open Bonds"
                />
              }
              isOn={showOpenBonds}
              onToggle={() => setShowOpenBonds((prev) => !prev)}
            />
            <SettingsToggle
              label={
                <FormattedMessage
                  id="molecularmodels.config.lone_pairs"
                  defaultMessage="Lone Pairs"
                />
              }
              isOn={showLonePairs}
              onToggle={() => setShowLonePairs((prev) => !prev)}
            />
            <SettingsToggle
              label={
                <FormattedMessage
                  id="molecularmodels.config.angles"
                  defaultMessage="Bond Angles"
                />
              }
              isOn={showAngles}
              onToggle={() => setShowAngles((prev) => !prev)}
            />
            <SettingsToggle
              label={
                <FormattedMessage
                  id="molecularmodels.config.auto_spin"
                  defaultMessage="Auto-Spin 3D"
                />
              }
              isOn={autoSpin}
              onToggle={() => setAutoSpin((prev) => !prev)}
            />
          </div>

          {/* Quick Actions */}
          <div className="p-4 rounded-2xl bg-surface border-2 border-border space-y-2">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
              <FormattedMessage
                id="molecularmodels.config.actions"
                defaultMessage="Quick Actions"
              />
            </span>
            <button
              type="button"
              onClick={handleFillHydrogen}
              disabled={!canFillHydrogen}
              className="w-full min-h-[40px] px-3 py-2 rounded-xl border-2 border-border bg-surface-muted text-text font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all hover:border-emerald-400 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Sparkles size={14} aria-hidden="true" />
              <FormattedMessage
                id="molecularmodels.action.fill_h"
                defaultMessage="Fill with H"
              />
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={molecule.atoms.length === 0}
              className="w-full min-h-[40px] px-3 py-2 rounded-xl border-2 border-border bg-surface-muted text-text font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all hover:border-rose-400 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Trash2 size={14} aria-hidden="true" />
              <FormattedMessage
                id="molecularmodels.action.clear"
                defaultMessage="Clear"
              />
            </button>
          </div>
        </div>
      </SettingsPanel>

      {/* Main Stage */}
      <ToolPanel scalable={false} contentClassName="p-3 sm:p-4 gap-2 overflow-y-auto lg:overflow-hidden">
        {/* Top HUD: Molecule Identity + Sandbox/Challenges + 2D/3D + Style Views */}
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {/* Formula & Status Card */}
            <div className="px-3 py-1 rounded-2xl bg-surface-muted border-2 border-border flex flex-wrap items-center gap-1.5">
              <span className="text-lg font-black tracking-tight tabular-nums text-text">
                {analysis.recognized
                  ? formatFormula(analysis.recognized.formula)
                  : analysis.formula
                    ? formatFormula(analysis.formula)
                    : '—'}
              </span>

              {analysis.recognized && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-xs font-black flex items-center gap-1">
                  <CheckCircle2 size={12} aria-hidden="true" />
                  <FormattedMessage
                    id={`molecularmodels.molecule.${analysis.recognized.id}`}
                    defaultMessage={analysis.recognized.id}
                  />
                </span>
              )}

              {analysis.isComplete && analysis.category && (
                <CategoryBadge category={analysis.category} />
              )}

              {!analysis.recognized && analysis.isComplete && !analysis.category && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-xs font-black">
                  <FormattedMessage
                    id="molecularmodels.status.complete"
                    defaultMessage="Complete"
                  />
                </span>
              )}

              {analysis.hasUnstableAtoms && (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/50 text-amber-700 dark:text-amber-300 text-xs font-black">
                  <FormattedMessage
                    id="molecularmodels.status.unstable"
                    defaultMessage="Unstable ({count} open)"
                    values={{ count: analysis.openValenceCount }}
                  />
                </span>
              )}

              {analysis.componentCount > 1 && (
                <span className="px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/40 text-sky-700 dark:text-sky-300 text-xs font-black">
                  <FormattedMessage
                    id="molecularmodels.status.groups"
                    defaultMessage="{count} groups"
                    values={{ count: analysis.componentCount }}
                  />
                </span>
              )}
            </div>

            {analysis.geometryShape && (
              <div className="hidden lg:flex px-2.5 py-1 rounded-2xl bg-indigo-500/10 border-2 border-indigo-500/30 text-indigo-700 dark:text-indigo-300 text-xs font-black items-center gap-1.5">
                <Box size={13} aria-hidden="true" />
                <FormattedMessage
                  id={`molecularmodels.geometry.${analysis.geometryShape}`}
                  defaultMessage={analysis.geometryShape}
                />
              </div>
            )}

            {/* Sandbox / Challenges Switch */}
            <div className="flex items-center gap-0.5 p-0.5 rounded-2xl bg-surface-muted border-2 border-border">
              <button
                type="button"
                onClick={() => handleSwitchToolMode('sandbox')}
                className={`min-h-[30px] px-2.5 py-0.5 rounded-xl text-[11px] font-black transition-all ${
                  toolMode === 'sandbox'
                    ? 'bg-indigo-500 text-white'
                    : 'text-text/75 hover:text-text'
                }`}
              >
                <FormattedMessage
                  id="molecularmodels.toolmode.sandbox"
                  defaultMessage="Sandbox"
                />
              </button>
              <button
                type="button"
                onClick={() => handleSwitchToolMode('challenges')}
                className={`min-h-[30px] px-2.5 py-0.5 rounded-xl text-[11px] font-black flex items-center gap-1 transition-all ${
                  toolMode === 'challenges'
                    ? 'bg-amber-500 text-white'
                    : 'text-text/75 hover:text-text'
                }`}
              >
                <Trophy size={12} aria-hidden="true" />
                <FormattedMessage
                  id="molecularmodels.toolmode.challenges"
                  defaultMessage="Challenges"
                />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Prominent 2D / 3D Switch */}
            <div className="flex items-center gap-0.5 p-1 rounded-2xl bg-surface-muted border-2 border-border">
              {(['3d', '2d'] as const).map((dim) => {
                const isActive = dimension === dim;
                return (
                  <button
                    key={dim}
                    type="button"
                    onClick={() => {
                      setDimension(dim);
                      cameraRef.current.zoom = 1;
                      if (dim === '2d') {
                        positions2dRef.current = computePlanar2DLayout(moleculeRef.current);
                      }
                      audioEngine.playTick(settings.soundTheme);
                    }}
                    className={`min-h-[32px] px-3 py-1 rounded-xl text-xs font-black uppercase transition-all active:scale-95 ${
                      isActive
                        ? 'bg-sky-500 text-white'
                        : 'text-text/75 hover:bg-surface hover:text-text'
                    }`}
                  >
                    <FormattedMessage
                      id={`molecularmodels.dimension.${dim}`}
                      defaultMessage={dim.toUpperCase()}
                    />
                  </button>
                );
              })}
            </div>

            {/* 5-Button View Style Switcher */}
            <div className="flex flex-wrap items-center gap-0.5 p-1 rounded-2xl bg-surface-muted border-2 border-border">
              {VIEW_MODE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const isActive = viewMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setViewMode(opt.id);
                      audioEngine.playTick(settings.soundTheme);
                    }}
                    className={`min-h-[32px] px-2 py-1 rounded-xl text-[11px] font-black flex items-center gap-1 transition-all active:scale-95 ${
                      isActive
                        ? 'bg-indigo-500 text-white'
                        : 'text-text/75 hover:bg-surface hover:text-text'
                    }`}
                  >
                    <Icon size={13} aria-hidden="true" />
                    <span className="hidden sm:inline">
                      <FormattedMessage
                        id={`molecularmodels.view.${opt.id}`}
                        defaultMessage={opt.defaultLabel}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Challenge Banner */}
        {toolMode === 'challenges' && (
          <div className="px-3 py-2 rounded-2xl border-2 border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => handleSelectChallenge(activeChallengeIdx - 1)}
                className="w-8 h-8 rounded-xl border-2 border-border bg-surface text-text flex items-center justify-center hover:border-amber-400 active:scale-95"
                aria-label={intl.formatMessage({
                  id: 'molecularmodels.challenge.prev',
                  defaultMessage: 'Previous challenge',
                })}
              >
                <ChevronLeft size={15} aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs sm:text-sm font-black text-text">
                    <FormattedMessage
                      id={`molecularmodels.challenge.${activeChallenge.id}`}
                      defaultMessage={`Build ${activeChallenge.targetFormula}`}
                    />
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-surface border border-border text-xs font-black text-text">
                    {formatFormula(activeChallenge.targetFormula)}
                  </span>
                  <CategoryBadge category={activeChallenge.category} />
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleSelectChallenge(activeChallengeIdx + 1)}
                className="w-8 h-8 rounded-xl border-2 border-border bg-surface text-text flex items-center justify-center hover:border-amber-400 active:scale-95"
                aria-label={intl.formatMessage({
                  id: 'molecularmodels.challenge.next',
                  defaultMessage: 'Next challenge',
                })}
              >
                <ChevronRight size={15} aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              {isChallengeSolved && (
                <button
                  type="button"
                  onClick={() => handleSelectChallenge(activeChallengeIdx + 1)}
                  className="min-h-[32px] px-3 py-1 rounded-xl bg-emerald-500 text-white text-xs font-black flex items-center gap-1 active:scale-95"
                >
                  <Check size={14} aria-hidden="true" />
                  <FormattedMessage
                    id={
                      allChallengesDone
                        ? 'molecularmodels.challenge.all_done'
                        : 'molecularmodels.challenge.solved'
                    }
                    defaultMessage={allChallengesDone ? 'All Complete!' : 'Solved! Next'}
                  />
                </button>
              )}
              <span className="px-2.5 py-1 rounded-xl bg-surface border-2 border-border text-xs font-black text-amber-600 dark:text-amber-400 flex items-center gap-1 tabular-nums">
                <Star size={13} aria-hidden="true" />
                {completedChallenges.length} / {MOLECULE_CHALLENGES.length}
              </span>
            </div>
          </div>
        )}

        {/* Interactive 2D/3D Canvas Stage */}
        <div
          ref={stageRef}
          className="flex-1 min-h-[240px] rounded-3xl border-2 border-border bg-background relative overflow-hidden"
        >
          <canvas
            ref={canvasRef}
            className={`block w-full h-full touch-none ${
              interactionMode === 'erase'
                ? 'cursor-crosshair'
                : interactionMode === 'move'
                  ? 'cursor-move'
                  : dimension === '3d'
                    ? 'cursor-grab active:cursor-grabbing'
                    : 'cursor-pointer'
            }`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onWheel={handleWheel}
          />

          {/* Floating Top-Left: Interaction Mode & Atom Actions */}
          <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 pointer-events-none">
            <div className="flex items-center gap-1 p-1 rounded-2xl border-2 border-border bg-surface/90 pointer-events-auto">
              <button
                type="button"
                onClick={() => setInteractionMode('build')}
                className={`min-h-[30px] px-2.5 py-1 rounded-xl text-xs font-black flex items-center gap-1 transition-all ${
                  interactionMode === 'build'
                    ? 'bg-indigo-500 text-white'
                    : 'text-text/75 hover:text-text'
                }`}
              >
                <MousePointer2 size={13} aria-hidden="true" />
                <FormattedMessage
                  id="molecularmodels.mode.build"
                  defaultMessage="Build"
                />
              </button>
              {dimension === '2d' && (
                <button
                  type="button"
                  onClick={() => setInteractionMode('move')}
                  className={`min-h-[30px] px-2.5 py-1 rounded-xl text-xs font-black flex items-center gap-1 transition-all ${
                    interactionMode === 'move'
                      ? 'bg-sky-500 text-white'
                      : 'text-text/75 hover:text-text'
                  }`}
                >
                  <Move size={13} aria-hidden="true" />
                  <FormattedMessage
                    id="molecularmodels.mode.move"
                    defaultMessage="Move"
                  />
                </button>
              )}
              <button
                type="button"
                onClick={() => setInteractionMode('erase')}
                className={`min-h-[30px] px-2.5 py-1 rounded-xl text-xs font-black flex items-center gap-1 transition-all ${
                  interactionMode === 'erase'
                    ? 'bg-rose-500 text-white'
                    : 'text-text/75 hover:text-text'
                }`}
              >
                <Eraser size={13} aria-hidden="true" />
                <FormattedMessage
                  id="molecularmodels.mode.erase"
                  defaultMessage="Erase"
                />
              </button>
            </div>

            {selectedAtomId && (
              <button
                type="button"
                onClick={handleDeleteSelected}
                className="min-h-[36px] px-2.5 py-1 rounded-2xl border-2 border-border bg-surface/90 text-rose-600 dark:text-rose-400 text-xs font-black flex items-center gap-1 hover:border-rose-400 active:scale-95 pointer-events-auto"
                aria-label={intl.formatMessage({
                  id: 'molecularmodels.action.delete_atom',
                  defaultMessage: 'Delete Atom',
                })}
              >
                <Trash2 size={13} aria-hidden="true" />
                <span className="hidden sm:inline">
                  <FormattedMessage
                    id="molecularmodels.action.delete_atom"
                    defaultMessage="Delete"
                  />
                </span>
              </button>
            )}

            {canFillHydrogen && (
              <button
                type="button"
                onClick={handleFillHydrogen}
                className="min-h-[36px] px-2.5 py-1 rounded-2xl border-2 border-emerald-500/40 bg-surface/90 text-emerald-700 dark:text-emerald-300 text-xs font-black flex items-center gap-1 hover:border-emerald-500 active:scale-95 pointer-events-auto"
              >
                <Sparkles size={13} aria-hidden="true" />
                <FormattedMessage
                  id="molecularmodels.action.fill_h"
                  defaultMessage="Fill with H"
                />
              </button>
            )}
          </div>

          {/* Floating Top-Right: 3D Camera Controls OR 2D Auto-Fit Controls */}
          <div className="absolute top-3 right-3 flex flex-wrap items-center justify-end gap-1 p-1 rounded-2xl border-2 border-border bg-surface/90">
            {dimension === '3d' ? (
              <div className="hidden sm:flex items-center gap-1">
                {CAMERA_OPTIONS.map((cam) => {
                  const isActive = activeCameraPreset === cam.id && !autoSpin;
                  return (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => handleSelectCameraPreset(cam.id)}
                      className={`min-h-[30px] px-2.5 py-1 rounded-xl text-[11px] font-black transition-all active:scale-95 ${
                        isActive
                          ? 'bg-sky-500 text-white'
                          : 'text-text/75 hover:bg-surface-muted hover:text-text'
                      }`}
                    >
                      <FormattedMessage
                        id={`molecularmodels.camera.${cam.id}`}
                        defaultMessage={cam.defaultLabel}
                      />
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setAutoSpin((prev) => !prev)}
                  className={`min-h-[30px] px-2 py-1 rounded-xl text-[11px] font-black flex items-center gap-1 transition-all active:scale-95 ${
                    autoSpin
                      ? 'bg-violet-500 text-white'
                      : 'text-text/75 hover:bg-surface-muted hover:text-text'
                  }`}
                  title={intl.formatMessage({
                    id: 'molecularmodels.camera.spin',
                    defaultMessage: 'Spin',
                  })}
                >
                  <RotateCw size={13} aria-hidden="true" />
                  <span className="hidden sm:inline">
                    <FormattedMessage
                      id="molecularmodels.camera.spin"
                      defaultMessage="Spin"
                    />
                  </span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleArrange2D}
                className="min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-black text-text/80 hover:bg-surface-muted hover:text-text flex items-center gap-1 transition-all active:scale-95"
              >
                <Maximize2 size={13} aria-hidden="true" />
                <FormattedMessage
                  id="molecularmodels.action.arrange_2d"
                  defaultMessage="Auto-Fit"
                />
              </button>
            )}
            <button
              type="button"
              onClick={() => handleZoom(0.18)}
              className="min-h-[36px] w-9 rounded-xl text-text/75 hover:bg-surface-muted hover:text-text flex items-center justify-center transition-all active:scale-95"
              aria-label={intl.formatMessage({
                id: 'molecularmodels.camera.zoom_in',
                defaultMessage: 'Zoom In',
              })}
            >
              <ZoomIn size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => handleZoom(-0.18)}
              className="min-h-[36px] w-9 rounded-xl text-text/75 hover:bg-surface-muted hover:text-text flex items-center justify-center transition-all active:scale-95"
              aria-label={intl.formatMessage({
                id: 'molecularmodels.camera.zoom_out',
                defaultMessage: 'Zoom Out',
              })}
            >
              <ZoomOut size={15} aria-hidden="true" />
            </button>
          </div>

          {/* Floating Bottom-Center: Compact Glow Legend */}
          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 hidden sm:flex items-center gap-2 px-3 py-1 rounded-full border border-border bg-surface/85 pointer-events-none">
            {GLOW_LEGEND_ITEMS.map((item) => (
              <span
                key={item.key}
                className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-text/75 whitespace-nowrap"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true"
                />
                <FormattedMessage
                  id={item.labelId}
                  defaultMessage={item.defaultLabel}
                />
              </span>
            ))}
          </div>

          {/* Empty State Hint */}
          {molecule.atoms.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none px-4">
              <div className="px-5 py-3 rounded-2xl border-2 border-border bg-surface/90 text-center">
                <p className="text-sm font-black text-text">
                  <FormattedMessage
                    id="molecularmodels.status.empty"
                    defaultMessage="Tap an atom below to start building a molecule!"
                  />
                </p>
              </div>
            </div>
          )}

          {/* Max Atoms Badge */}
          {isAtMaxAtoms && (
            <div className="absolute bottom-3 right-3 px-3 py-1.5 rounded-2xl border-2 border-amber-500/40 bg-surface/90 text-amber-700 dark:text-amber-300 text-xs font-black">
              <FormattedMessage
                id="molecularmodels.status.max_atoms"
                defaultMessage="Max {count} atoms"
                values={{ count: MAX_ATOMS }}
              />
            </div>
          )}
        </div>

        {/* Kid-Friendly Fact & Selected Atom Inspector Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-2xl bg-surface-muted border border-border text-xs font-bold shrink-0">
          <div className="text-text/85 truncate min-w-0">
            {analysis.recognized ? (
              <FormattedMessage
                id={`molecularmodels.fact.${analysis.recognized.id}`}
                defaultMessage={analysis.recognized.id}
              />
            ) : (
              <span className="text-slate-500 dark:text-slate-400">
                <FormattedMessage
                  id={
                    dimension === '2d'
                      ? 'molecularmodels.status.hint_2d'
                      : 'molecularmodels.status.hint'
                  }
                  defaultMessage={
                    dimension === '2d'
                      ? '2D view shows every atom flat • Use Move to arrange • Drag between atoms to bond'
                      : 'Tap an atom to add it • Drag between atoms to bond • Tap a bond for single/double/triple • Drag background to rotate 3D'
                  }
                />
              </span>
            )}
          </div>
          {selectedAtom && (
            <span
              className={`px-2 py-0.5 rounded-lg text-[11px] font-black shrink-0 tabular-nums ${
                selectedAtomOpen > 0
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {selectedAtomOpen > 0 ? (
                <FormattedMessage
                  id="molecularmodels.status.selected_unstable"
                  defaultMessage="{symbol}: {used}/{max} bonds — needs {open}"
                  values={{
                    symbol: selectedAtom.element,
                    used: selectedAtomUsed,
                    max: selectedAtomMax,
                    open: selectedAtomOpen,
                  }}
                />
              ) : (
                <FormattedMessage
                  id="molecularmodels.status.selected_stable"
                  defaultMessage="{symbol}: {used}/{max} bonds — stable"
                  values={{
                    symbol: selectedAtom.element,
                    used: selectedAtomUsed,
                    max: selectedAtomMax,
                  }}
                />
              )}
            </span>
          )}
        </div>

        {/* Bottom 10-Element Palette Bar */}
        <div className="flex sm:flex-wrap items-center justify-start sm:justify-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 shrink-0 no-scrollbar">
          {ELEMENT_ORDER.map((symbol) => (
            <ElementButton
              key={symbol}
              symbol={symbol}
              disabled={isAtMaxAtoms}
              onAdd={handleAddElement}
            />
          ))}
        </div>
      </ToolPanel>
    </div>
  );
};

// Subcomponents
interface CategoryBadgeProps {
  category: MoleculeCategory;
}

const CategoryBadge: React.FC<CategoryBadgeProps> = ({ category }) => (
  <span
    className={`px-2 py-0.5 rounded-full border text-xs font-black ${CATEGORY_BADGE_CLASSES[category]}`}
  >
    <FormattedMessage
      id={`molecularmodels.category.${category}`}
      defaultMessage={category}
    />
  </span>
);

interface ElementButtonProps {
  symbol: ElementSymbol;
  disabled: boolean;
  onAdd: (symbol: ElementSymbol) => void;
}

const ElementButton: React.FC<ElementButtonProps> = ({
  symbol,
  disabled,
  onAdd,
}) => {
  const def = ELEMENTS[symbol];
  return (
    <button
      type="button"
      onClick={() => onAdd(symbol)}
      disabled={disabled}
      className="min-w-[48px] sm:min-w-[68px] px-2 sm:px-2.5 py-1.5 rounded-2xl border-2 border-border bg-surface-muted hover:border-indigo-400 flex flex-col items-center gap-0.5 transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
    >
      <div className="flex items-center gap-1">
        <span
          className="w-6 h-6 rounded-full border-2 flex items-center justify-center text-[11px] font-black shrink-0"
          style={{
            backgroundColor: def.color,
            borderColor: def.strokeColor,
            color: def.textColor,
          }}
        >
          {def.symbol}
        </span>
        <span className="hidden lg:inline text-[11px] font-black text-text">
          <FormattedMessage
            id={`molecularmodels.element.${symbol}`}
            defaultMessage={symbol}
          />
        </span>
      </div>
      <div className="flex items-center gap-0.5" aria-hidden="true">
        {Array.from({ length: def.maxValence }).map((_, i) => (
          <span
            key={i}
            className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500"
          />
        ))}
      </div>
    </button>
  );
};

// Helpers
const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

const wrapAngleDelta = (delta: number): number => {
  let d = delta;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};

// Static Content
const DEFAULT_PRESET = PRESET_MOLECULES[0];

const CATEGORY_DOT_COLORS: Record<MoleculeCategory, string> = {
  acid: GLOW_COLORS.acid.hex,
  base: GLOW_COLORS.base.hex,
  salt: GLOW_COLORS.salt.hex,
  neutral: GLOW_COLORS.neutral.hex,
  reactive: GLOW_COLORS.reactive.hex,
  fuel: '#64748b',
  gas: '#94a3b8',
};

const CATEGORY_BADGE_CLASSES: Record<MoleculeCategory, string> = {
  acid: 'bg-red-500/15 border-red-500/40 text-red-700 dark:text-red-300',
  base: 'bg-blue-500/15 border-blue-500/40 text-blue-700 dark:text-blue-300',
  salt: 'bg-cyan-500/15 border-cyan-500/40 text-cyan-700 dark:text-cyan-300',
  neutral: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300',
  reactive: 'bg-orange-500/15 border-orange-500/40 text-orange-700 dark:text-orange-300',
  fuel: 'bg-slate-500/15 border-slate-500/40 text-slate-700 dark:text-slate-300',
  gas: 'bg-sky-500/15 border-sky-500/40 text-sky-700 dark:text-sky-300',
};

const GLOW_LEGEND_ITEMS: readonly {
  key: string;
  color: string;
  labelId: string;
  defaultLabel: string;
}[] = [
  {
    key: 'unstable',
    color: GLOW_COLORS.unstable.hex,
    labelId: 'molecularmodels.category.unstable',
    defaultLabel: 'Unstable',
  },
  {
    key: 'acid',
    color: GLOW_COLORS.acid.hex,
    labelId: 'molecularmodels.category.acid',
    defaultLabel: 'Acid',
  },
  {
    key: 'base',
    color: GLOW_COLORS.base.hex,
    labelId: 'molecularmodels.category.base',
    defaultLabel: 'Base',
  },
  {
    key: 'salt',
    color: GLOW_COLORS.salt.hex,
    labelId: 'molecularmodels.category.salt',
    defaultLabel: 'Salt',
  },
  {
    key: 'neutral',
    color: GLOW_COLORS.neutral.hex,
    labelId: 'molecularmodels.category.neutral',
    defaultLabel: 'Neutral',
  },
];

const VIEW_MODE_OPTIONS: readonly {
  id: MoleculeViewMode;
  defaultLabel: string;
  icon: LucideIcon;
}[] = [
  { id: 'ball_stick', defaultLabel: 'Ball & Stick', icon: Atom },
  { id: 'space_filling', defaultLabel: 'Space-Filling', icon: Circle },
  { id: 'stick', defaultLabel: 'Stick', icon: Minus },
  { id: 'structural', defaultLabel: 'Structural', icon: GitBranch },
  { id: 'lewis', defaultLabel: 'Lewis Dot', icon: Plus },
];

const CAMERA_OPTIONS: readonly { id: CameraPresetId; defaultLabel: string }[] = [
  { id: 'iso', defaultLabel: '3D' },
  { id: 'front', defaultLabel: 'Front' },
  { id: 'top', defaultLabel: 'Top' },
  { id: 'side', defaultLabel: 'Side' },
];

const HELP_CONTENT = (
  <HelpSteps prefix="molecularmodels" stepCount={4} />
);

// Types
interface PointerDragState {
  kind: 'atom' | 'bond' | 'orbit' | 'move2d' | 'background2d';
  pointerId: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  moved: boolean;
  atomId: string | null;
  bondId: string | null;
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronRight,
  Lightbulb,
  Maximize2,
  Table2,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { FormattedMessage, useIntl } from 'react-intl';
import { HelpSteps, SettingsPanel, SettingsToggle, ToolPanel } from '@shared';
import { useIsMobile, useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, getSvgPoint } from '@utils';
import { GateSymbol, PaletteGateIcon, type ActivePinRef } from './LogicGateSimulator/GateSymbol';
import { LOGIC_CHALLENGES, SANDBOX_PRESETS } from './LogicGateSimulator/presets';
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  LOGIC_GATE_KINDS,
  MAX_NODES,
  WORLD_MAX_X,
  WORLD_MAX_Y,
  WORLD_MIN_X,
  WORLD_MIN_Y,
  buildTruthTable,
  buildWirePath,
  checkChallengeSolved,
  clampZoom,
  computeFitCamera,
  connectWire,
  evaluateCircuit,
  findFreeSpawnPosition,
  getInputPinCount,
  getInputPinPosition,
  getNextInputLabel,
  getNextOutputLabel,
  getNodeSize,
  getOutputPinPosition,
  hasOutputPin,
  snapToGrid,
  sortIONodes,
} from './LogicGateSimulator/simulation';
import { TruthTablePanel } from './LogicGateSimulator/TruthTablePanel';
import type {
  CircuitNode,
  CircuitWire,
  GateKind,
  GateStyle,
  LogicMode,
  ViewportCamera,
} from './LogicGateSimulator/types';

interface NodeDragState {
  nodeId: string;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  offsetX: number;
  offsetY: number;
  hasMoved: boolean;
}

interface WireDragState {
  origin: ActivePinRef;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  currentX: number;
  currentY: number;
  hasMoved: boolean;
}

interface PanState {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startCenterX: number;
  startCenterY: number;
  hasMoved: boolean;
}

interface PinchState {
  distance: number;
  midX: number;
  midY: number;
}

const HELP_CONTENT = (
  <HelpSteps
    titleId="logicgates.help.title"
    titleDefault="How to Use Logic Gates"
    steps={[
      {
        id: 'logicgates.help.step1',
        defaultMessage: 'Add switches, logic gates, and lights from the tray at the bottom.',
      },
      {
        id: 'logicgates.help.step2',
        defaultMessage:
          'Drag or click from an output dot to an input dot to connect a wire.',
      },
      {
        id: 'logicgates.help.step3',
        defaultMessage: 'Click an input switch (or a row in the truth table) to flip 0 and 1.',
      },
      {
        id: 'logicgates.help.step4',
        defaultMessage:
          'Click a wire or gate and press Delete to remove it, or try the Challenges!',
      },
    ]}
  />
);

const GATE_BUTTON_ACCENTS: Record<GateKind, string> = {
  INPUT: 'border-emerald-500/40 text-emerald-700 dark:text-emerald-300',
  OUTPUT: 'border-amber-500/40 text-amber-700 dark:text-amber-300',
  AND: 'border-blue-500/40 text-blue-700 dark:text-blue-300',
  OR: 'border-violet-500/40 text-violet-700 dark:text-violet-300',
  NOT: 'border-rose-500/40 text-rose-700 dark:text-rose-300',
  NAND: 'border-sky-500/40 text-sky-700 dark:text-sky-300',
  NOR: 'border-purple-500/40 text-purple-700 dark:text-purple-300',
  XOR: 'border-orange-500/40 text-orange-700 dark:text-orange-300',
  XNOR: 'border-pink-500/40 text-pink-700 dark:text-pink-300',
};

const DRAG_THRESHOLD_PX = 6;
const PIN_HIT_RADIUS = 24;

const cloneNodes = (nodes: CircuitNode[]): CircuitNode[] => nodes.map((n) => ({ ...n }));
const cloneWires = (wires: CircuitWire[]): CircuitWire[] => wires.map((w) => ({ ...w }));

const getPinCoordinates = (node: CircuitNode, pin: ActivePinRef): { x: number; y: number } =>
  pin.kind === 'output' ? getOutputPinPosition(node) : getInputPinPosition(node, pin.pinIndex);

const findNearestCompatiblePin = (
  nodes: CircuitNode[],
  origin: ActivePinRef,
  x: number,
  y: number,
  hitRadius = PIN_HIT_RADIUS
): ActivePinRef | null => {
  const targetKind: 'input' | 'output' = origin.kind === 'output' ? 'input' : 'output';
  let best: ActivePinRef | null = null;
  let bestDist = hitRadius;

  for (const node of nodes) {
    if (node.id === origin.nodeId) continue;

    if (targetKind === 'output') {
      if (!hasOutputPin(node.kind)) continue;
      const pos = getOutputPinPosition(node);
      const dist = Math.hypot(pos.x - x, pos.y - y);
      if (dist <= bestDist) {
        bestDist = dist;
        best = { nodeId: node.id, kind: 'output', pinIndex: 0 };
      }
    } else {
      const count = getInputPinCount(node.kind);
      for (let i = 0; i < count; i++) {
        const pos = getInputPinPosition(node, i);
        const dist = Math.hypot(pos.x - x, pos.y - y);
        if (dist <= bestDist) {
          bestDist = dist;
          best = { nodeId: node.id, kind: 'input', pinIndex: i };
        }
      }
    }
  }

  return best;
};

export const LogicGateSimulator: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [mode, setMode] = useState<LogicMode>('sandbox');
  const [activePresetId, setActivePresetId] = useState<string>(SANDBOX_PRESETS[0].id);
  const [activeChallengeIndex, setActiveChallengeIndex] = useState<number>(0);
  const [showHint, setShowHint] = useState<boolean>(false);

  const [gateStyle, setGateStyle] = useLocalStorage<GateStyle>('logic_gates_style', 'symbols');
  const resolvedGateStyle: GateStyle =
    gateStyle === 'words' || String(gateStyle) === 'block' ? 'words' : 'symbols';
  const [showPinValues, setShowPinValues] = useLocalStorage<boolean>(
    'logic_gates_pin_values',
    true
  );
  const [showTruthTable, setShowTruthTable] = useLocalStorage<boolean>(
    'logic_gates_truth_table',
    true
  );
  const [completedChallenges, setCompletedChallenges] = useLocalStorage<string[]>(
    'logic_gates_completed',
    []
  );

  const [nodes, setNodes] = useState<CircuitNode[]>(() => cloneNodes(SANDBOX_PRESETS[0].nodes));
  const [wires, setWires] = useState<CircuitWire[]>(() => cloneWires(SANDBOX_PRESETS[0].wires));
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedWireId, setSelectedWireId] = useState<string | null>(null);
  const [pendingPin, setPendingPin] = useState<ActivePinRef | null>(null);
  const [nodeDrag, setNodeDrag] = useState<NodeDragState | null>(null);
  const [wireDrag, setWireDrag] = useState<WireDragState | null>(null);
  const [panState, setPanState] = useState<PanState | null>(null);
  const [cursorSvgPos, setCursorSvgPos] = useState<{ x: number; y: number } | null>(null);
  const [boardSize, setBoardSize] = useState<{ width: number; height: number }>({
    width: BOARD_WIDTH,
    height: BOARD_HEIGHT,
  });
  const [camera, setCamera] = useState<ViewportCamera>(() =>
    computeFitCamera(SANDBOX_PRESETS[0].nodes, BOARD_WIDTH, BOARD_HEIGHT)
  );

  const boardContainerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const nextIdRef = useRef<number>(1);
  const soundThemeRef = useRef(settings.soundTheme);
  const celebratedChallengeRef = useRef<string | null>(null);
  const skipNextPinClickRef = useRef<boolean>(false);
  const skipNextBoardClickRef = useRef<boolean>(false);
  const cameraRef = useRef<ViewportCamera>(camera);
  const boardSizeRef = useRef<{ width: number; height: number }>(boardSize);
  const activeTouchesRef = useRef<Map<number, { clientX: number; clientY: number }>>(new Map());
  const pinchRef = useRef<PinchState | null>(null);

  useEffect(() => {
    soundThemeRef.current = settings.soundTheme;
  }, [settings.soundTheme]);

  useEffect(() => {
    cameraRef.current = camera;
  }, [camera]);

  useEffect(() => {
    boardSizeRef.current = boardSize;
  }, [boardSize]);

  useEffect(() => {
    const container = boardContainerRef.current;
    if (!container) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setBoardSize({ width: rect.width, height: rect.height });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const viewWidth = boardSize.width / camera.zoom;
  const viewHeight = boardSize.height / camera.zoom;
  const viewX = camera.centerX - viewWidth / 2;
  const viewY = camera.centerY - viewHeight / 2;

  const activeChallenge = LOGIC_CHALLENGES[activeChallengeIndex] ?? LOGIC_CHALLENGES[0];

  const evaluation = useMemo(() => evaluateCircuit(nodes, wires), [nodes, wires]);
  const truthTable = useMemo(() => buildTruthTable(nodes, wires), [nodes, wires]);

  const challengeInputs = useMemo(() => {
    const lockedIds = new Set(
      activeChallenge.nodes.filter((n) => n.kind === 'INPUT').map((n) => n.id)
    );
    return sortIONodes(nodes.filter((n) => n.kind === 'INPUT' && lockedIds.has(n.id)));
  }, [activeChallenge.nodes, nodes]);

  const challengeOutputs = useMemo(() => {
    const lockedIds = new Set(
      activeChallenge.nodes.filter((n) => n.kind === 'OUTPUT').map((n) => n.id)
    );
    return sortIONodes(nodes.filter((n) => n.kind === 'OUTPUT' && lockedIds.has(n.id)));
  }, [activeChallenge.nodes, nodes]);

  const challengeResult = useMemo(() => {
    if (mode !== 'challenges') return null;
    return checkChallengeSolved(activeChallenge, nodes, wires);
  }, [mode, activeChallenge, nodes, wires]);

  const isChallengeSolved = Boolean(challengeResult?.solved);

  useEffect(() => {
    if (mode !== 'challenges' || !isChallengeSolved) return;
    if (celebratedChallengeRef.current === activeChallenge.id) return;

    celebratedChallengeRef.current = activeChallenge.id;
    audioEngine.playSuccess(soundThemeRef.current);
    confetti({ particleCount: 55, spread: 60, origin: { y: 0.6 } });
    setCompletedChallenges((prev) =>
      prev.includes(activeChallenge.id) ? prev : [...prev, activeChallenge.id]
    );
  }, [mode, isChallengeSolved, activeChallenge.id, setCompletedChallenges]);

  const handleZoomBy = useCallback((factor: number) => {
    setCamera((prev) => ({
      ...prev,
      zoom: clampZoom(prev.zoom * factor),
    }));
  }, []);

  const handleFitView = useCallback(() => {
    const { width, height } = boardSizeRef.current;
    setCamera(computeFitCamera(nodes, width, height));
  }, [nodes]);

  // Smooth wheel zoom toward pointer cursor
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const clampedDelta = Math.max(-250, Math.min(250, e.deltaY));
      const factor = Math.exp(-clampedDelta * 0.0015);
      const anchor = getSvgPoint(svg, e.clientX, e.clientY);

      setCamera((prev) => {
        const nextZoom = clampZoom(prev.zoom * factor);
        if (nextZoom === prev.zoom) return prev;
        if (!anchor) return { ...prev, zoom: nextZoom };

        const ratio = prev.zoom / nextZoom;
        return {
          centerX: anchor.x + (prev.centerX - anchor.x) * ratio,
          centerY: anchor.y + (prev.centerY - anchor.y) * ratio,
          zoom: nextZoom,
        };
      });
    };

    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, []);

  const loadBoard = useCallback((nextNodes: CircuitNode[], nextWires: CircuitWire[]) => {
    setNodes(cloneNodes(nextNodes));
    setWires(cloneWires(nextWires));
    setSelectedNodeId(null);
    setSelectedWireId(null);
    setPendingPin(null);
    setNodeDrag(null);
    setWireDrag(null);
    setPanState(null);
    setCursorSvgPos(null);
    const { width, height } = boardSizeRef.current;
    setCamera(computeFitCamera(nextNodes, width, height));
  }, []);

  const handleSelectPreset = useCallback(
    (presetId: string) => {
      const preset = SANDBOX_PRESETS.find((p) => p.id === presetId) ?? SANDBOX_PRESETS[0];
      setMode('sandbox');
      setActivePresetId(preset.id);
      setShowHint(false);
      loadBoard(preset.nodes, preset.wires);
      audioEngine.playTick(soundThemeRef.current);
    },
    [loadBoard]
  );

  const handleSelectChallenge = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(LOGIC_CHALLENGES.length - 1, index));
      const challenge = LOGIC_CHALLENGES[clamped];
      celebratedChallengeRef.current = null;
      setMode('challenges');
      setActiveChallengeIndex(clamped);
      setShowHint(false);
      loadBoard(challenge.nodes, challenge.wires);
      audioEngine.playTick(soundThemeRef.current);
    },
    [loadBoard]
  );

  const handleModeChange = useCallback(
    (nextMode: LogicMode) => {
      if (nextMode === mode) return;
      if (nextMode === 'sandbox') {
        handleSelectPreset(activePresetId);
      } else {
        handleSelectChallenge(activeChallengeIndex);
      }
    },
    [mode, activePresetId, activeChallengeIndex, handleSelectPreset, handleSelectChallenge]
  );

  const handleReset = useCallback(() => {
    if (mode === 'sandbox') {
      const preset = SANDBOX_PRESETS.find((p) => p.id === activePresetId) ?? SANDBOX_PRESETS[0];
      loadBoard(preset.nodes, preset.wires);
    } else {
      celebratedChallengeRef.current = null;
      setShowHint(false);
      loadBoard(activeChallenge.nodes, activeChallenge.wires);
    }
    audioEngine.playTick(soundThemeRef.current);
  }, [mode, activePresetId, activeChallenge, loadBoard]);

  const handleAddNode = useCallback(
    (kind: GateKind) => {
      if (nodes.length >= MAX_NODES) {
        audioEngine.playError(soundThemeRef.current);
        return;
      }

      const id = `node-${Date.now()}-${nextIdRef.current++}`;
      const cam = cameraRef.current;
      const sz = boardSizeRef.current;
      const vw = sz.width / cam.zoom;
      const vh = sz.height / cam.zoom;
      const pos = findFreeSpawnPosition(kind, nodes, {
        x: cam.centerX - vw / 2,
        y: cam.centerY - vh / 2,
        width: vw,
        height: vh,
      });
      const label =
        kind === 'INPUT'
          ? getNextInputLabel(nodes)
          : kind === 'OUTPUT'
            ? getNextOutputLabel(nodes)
            : kind;

      const newNode: CircuitNode = {
        id,
        kind,
        x: pos.x,
        y: pos.y,
        label,
        ...(kind === 'INPUT' ? { value: false } : {}),
      };

      setNodes((prev) => [...prev, newNode]);
      setSelectedNodeId(id);
      setSelectedWireId(null);
      setPendingPin(null);
      audioEngine.playTick(soundThemeRef.current, undefined, true);
    },
    [nodes]
  );

  const handleDeleteSelected = useCallback(() => {
    if (selectedWireId) {
      setWires((prev) => prev.filter((w) => w.id !== selectedWireId));
      setSelectedWireId(null);
      audioEngine.playTick(soundThemeRef.current);
      return;
    }

    if (selectedNodeId) {
      const target = nodes.find((n) => n.id === selectedNodeId);
      if (!target || target.locked) return;
      setNodes((prev) => prev.filter((n) => n.id !== selectedNodeId));
      setWires((prev) =>
        prev.filter((w) => w.fromNodeId !== selectedNodeId && w.toNodeId !== selectedNodeId)
      );
      setSelectedNodeId(null);
      setPendingPin(null);
      audioEngine.playTick(soundThemeRef.current);
    }
  }, [selectedWireId, selectedNodeId, nodes]);

  const handleClear = useCallback(() => {
    if (mode === 'sandbox') {
      loadBoard([], []);
    } else {
      const lockedIds = new Set(nodes.filter((n) => n.locked).map((n) => n.id));
      setNodes((prev) => prev.filter((n) => n.locked));
      setWires((prev) =>
        prev.filter((w) => lockedIds.has(w.fromNodeId) && lockedIds.has(w.toNodeId))
      );
      setSelectedNodeId(null);
      setSelectedWireId(null);
      setPendingPin(null);
    }
    audioEngine.playTick(soundThemeRef.current);
  }, [mode, nodes, loadBoard]);

  const handleToggleInput = useCallback((nodeId: string) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === nodeId && n.kind === 'INPUT' ? { ...n, value: !n.value } : n))
    );
    audioEngine.playTick(soundThemeRef.current);
  }, []);

  const handleApplyInputs = useCallback((targetInputs: CircuitNode[], values: boolean[]) => {
    const map = new Map<string, boolean>();
    targetInputs.forEach((node, idx) => {
      map.set(node.id, Boolean(values[idx]));
    });
    setNodes((prev) =>
      prev.map((n) => (map.has(n.id) ? { ...n, value: map.get(n.id) } : n))
    );
    audioEngine.playTick(soundThemeRef.current);
  }, []);

  const tryConnectPins = useCallback(
    (pinA: ActivePinRef, pinB: ActivePinRef) => {
      if (pinA.kind === pinB.kind) {
        setPendingPin(pinB);
        return;
      }

      const outputPin = pinA.kind === 'output' ? pinA : pinB;
      const inputPin = pinA.kind === 'input' ? pinA : pinB;
      const wireId = `wire-${Date.now()}-${nextIdRef.current++}`;

      setWires((prev) => {
        const next = connectWire(
          nodes,
          prev,
          outputPin.nodeId,
          inputPin.nodeId,
          inputPin.pinIndex,
          wireId
        );
        if (next !== prev) {
          audioEngine.playTick(soundThemeRef.current, undefined, true);
        } else {
          audioEngine.playError(soundThemeRef.current);
        }
        return next;
      });
      setPendingPin(null);
      setSelectedWireId(null);
      setSelectedNodeId(null);
    },
    [nodes]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'Escape') {
        setPendingPin(null);
        setSelectedNodeId(null);
        setSelectedWireId(null);
        setWireDrag(null);
        setPanState(null);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedWireId || selectedNodeId) {
          e.preventDefault();
          handleDeleteSelected();
        }
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        handleZoomBy(1.2);
      } else if (e.key === '-') {
        e.preventDefault();
        handleZoomBy(1 / 1.2);
      } else if (e.key === '0') {
        e.preventDefault();
        handleFitView();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedWireId, selectedNodeId, handleDeleteSelected, handleZoomBy, handleFitView]);

  const handleNodePointerDown = useCallback(
    (e: React.PointerEvent<SVGGElement>, node: CircuitNode) => {
      e.stopPropagation();
      setSelectedNodeId(node.id);
      setSelectedWireId(null);
      setPendingPin(null);

      if (node.locked) {
        if (node.kind === 'INPUT') {
          handleToggleInput(node.id);
        }
        return;
      }

      const svg = svgRef.current;
      const pt = svg ? getSvgPoint(svg, e.clientX, e.clientY) : null;
      if (!pt) {
        if (node.kind === 'INPUT') {
          handleToggleInput(node.id);
        }
        return;
      }

      svg?.setPointerCapture?.(e.pointerId);
      setNodeDrag({
        nodeId: node.id,
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        offsetX: pt.x - node.x,
        offsetY: pt.y - node.y,
        hasMoved: false,
      });
    },
    [handleToggleInput]
  );

  const handleInputToggleKeyDown = useCallback(
    (e: React.KeyboardEvent<SVGGElement>, node: CircuitNode) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleToggleInput(node.id);
      }
    },
    [handleToggleInput]
  );

  const handlePinPointerDown = useCallback(
    (
      e: React.PointerEvent<SVGGElement>,
      nodeId: string,
      kind: 'input' | 'output',
      pinIndex: number
    ) => {
      e.stopPropagation();
      const svg = svgRef.current;
      const pt = svg ? getSvgPoint(svg, e.clientX, e.clientY) : null;
      if (!pt) return;

      svg?.setPointerCapture?.(e.pointerId);
      setWireDrag({
        origin: { nodeId, kind, pinIndex },
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        currentX: pt.x,
        currentY: pt.y,
        hasMoved: false,
      });
    },
    []
  );

  const handlePinClick = useCallback(
    (
      e: React.MouseEvent<SVGGElement>,
      nodeId: string,
      kind: 'input' | 'output',
      pinIndex: number
    ) => {
      e.stopPropagation();
      if (skipNextPinClickRef.current) {
        skipNextPinClickRef.current = false;
        return;
      }

      const clicked: ActivePinRef = { nodeId, kind, pinIndex };
      if (!pendingPin) {
        setPendingPin(clicked);
        setSelectedNodeId(null);
        setSelectedWireId(null);
        return;
      }

      if (
        pendingPin.nodeId === clicked.nodeId &&
        pendingPin.kind === clicked.kind &&
        pendingPin.pinIndex === clicked.pinIndex
      ) {
        setPendingPin(null);
        return;
      }

      tryConnectPins(pendingPin, clicked);
    },
    [pendingPin, tryConnectPins]
  );

  const startPan = useCallback((e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    svg?.setPointerCapture?.(e.pointerId);
    const cam = cameraRef.current;
    setPanState({
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startCenterX: cam.centerX,
      startCenterY: cam.centerY,
      hasMoved: false,
    });
  }, []);

  const handleBoardPointerDownCapture = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (e.pointerType === 'touch') {
        activeTouchesRef.current.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
        if (activeTouchesRef.current.size === 2) {
          const pts = Array.from(activeTouchesRef.current.values());
          pinchRef.current = {
            distance: Math.max(1, Math.hypot(pts[1].clientX - pts[0].clientX, pts[1].clientY - pts[0].clientY)),
            midX: (pts[0].clientX + pts[1].clientX) / 2,
            midY: (pts[0].clientY + pts[1].clientY) / 2,
          };
          setNodeDrag(null);
          setWireDrag(null);
          setPanState(null);
          e.stopPropagation();
          return;
        }
      }

      if (e.button === 1) {
        e.preventDefault();
        e.stopPropagation();
        startPan(e);
      }
    },
    [startPan]
  );

  const handleBoardPointerDown = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (e.button !== 0 && e.pointerType !== 'touch') return;
      startPan(e);
    },
    [startPan]
  );

  const handleBoardPointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const svg = svgRef.current;
      if (!svg) return;

      if (e.pointerType === 'touch' && activeTouchesRef.current.has(e.pointerId)) {
        activeTouchesRef.current.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
        if (activeTouchesRef.current.size === 2 && pinchRef.current) {
          const pts = Array.from(activeTouchesRef.current.values());
          const distance = Math.max(
            1,
            Math.hypot(pts[1].clientX - pts[0].clientX, pts[1].clientY - pts[0].clientY)
          );
          const midX = (pts[0].clientX + pts[1].clientX) / 2;
          const midY = (pts[0].clientY + pts[1].clientY) / 2;
          const prevPinch = pinchRef.current;
          const rect = svg.getBoundingClientRect();

          setCamera((prev) => {
            const nextZoom = clampZoom(prev.zoom * (distance / prevPinch.distance));
            const sz = boardSizeRef.current;
            const prevVw = sz.width / prev.zoom;
            const prevVh = sz.height / prev.zoom;
            const dx = rect.width > 0 ? ((midX - prevPinch.midX) / rect.width) * prevVw : 0;
            const dy = rect.height > 0 ? ((midY - prevPinch.midY) / rect.height) * prevVh : 0;
            return {
              centerX: prev.centerX - dx,
              centerY: prev.centerY - dy,
              zoom: nextZoom,
            };
          });

          pinchRef.current = { distance, midX, midY };
          return;
        }
      }

      if (panState && panState.pointerId === e.pointerId) {
        const dx = e.clientX - panState.startClientX;
        const dy = e.clientY - panState.startClientY;
        const moved = panState.hasMoved || Math.hypot(dx, dy) > DRAG_THRESHOLD_PX;
        if (moved) {
          if (!panState.hasMoved) {
            setPanState((prev) => (prev ? { ...prev, hasMoved: true } : null));
          }
          const rect = svg.getBoundingClientRect();
          const cam = cameraRef.current;
          const sz = boardSizeRef.current;
          const vw = sz.width / cam.zoom;
          const vh = sz.height / cam.zoom;
          if (rect.width > 0 && rect.height > 0) {
            const worldDx = (dx / rect.width) * vw;
            const worldDy = (dy / rect.height) * vh;
            setCamera((prev) => ({
              ...prev,
              centerX: panState.startCenterX - worldDx,
              centerY: panState.startCenterY - worldDy,
            }));
          }
        }
        return;
      }

      const pt = getSvgPoint(svg, e.clientX, e.clientY);
      if (!pt) return;

      if (pendingPin && !wireDrag) {
        setCursorSvgPos(pt);
      }

      if (nodeDrag && nodeDrag.pointerId === e.pointerId) {
        const dist = Math.hypot(
          e.clientX - nodeDrag.startClientX,
          e.clientY - nodeDrag.startClientY
        );
        const moved = nodeDrag.hasMoved || dist > DRAG_THRESHOLD_PX;
        if (moved) {
          setNodeDrag((prev) => (prev ? { ...prev, hasMoved: true } : null));
          setNodes((prev) =>
            prev.map((n) => {
              if (n.id !== nodeDrag.nodeId) return n;
              const { width, height } = getNodeSize(n.kind);
              const nextX = snapToGrid(
                pt.x - nodeDrag.offsetX,
                WORLD_MIN_X + width / 2 + 16,
                WORLD_MAX_X - width / 2 - 16
              );
              const nextY = snapToGrid(
                pt.y - nodeDrag.offsetY,
                WORLD_MIN_Y + height / 2 + 16,
                WORLD_MAX_Y - height / 2 - 16
              );
              return { ...n, x: nextX, y: nextY };
            })
          );
        }
        return;
      }

      if (wireDrag && wireDrag.pointerId === e.pointerId) {
        const dist = Math.hypot(
          e.clientX - wireDrag.startClientX,
          e.clientY - wireDrag.startClientY
        );
        setWireDrag((prev) =>
          prev
            ? {
                ...prev,
                currentX: pt.x,
                currentY: pt.y,
                hasMoved: prev.hasMoved || dist > DRAG_THRESHOLD_PX,
              }
            : null
        );
      }
    },
    [panState, pendingPin, wireDrag, nodeDrag]
  );

  const handleBoardPointerUp = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (e.pointerType === 'touch') {
        activeTouchesRef.current.delete(e.pointerId);
        if (activeTouchesRef.current.size < 2) {
          pinchRef.current = null;
        }
      }

      if (panState && panState.pointerId === e.pointerId) {
        if (panState.hasMoved) {
          skipNextBoardClickRef.current = true;
        }
        setPanState(null);
      }

      if (nodeDrag && nodeDrag.pointerId === e.pointerId) {
        const node = nodes.find((n) => n.id === nodeDrag.nodeId);
        if (!nodeDrag.hasMoved && node?.kind === 'INPUT') {
          handleToggleInput(node.id);
        }
        setNodeDrag(null);
      }

      if (wireDrag && wireDrag.pointerId === e.pointerId) {
        if (wireDrag.hasMoved) {
          skipNextPinClickRef.current = true;
          const svg = svgRef.current;
          const pt = svg
            ? getSvgPoint(svg, e.clientX, e.clientY)
            : { x: wireDrag.currentX, y: wireDrag.currentY };
          if (pt) {
            const hitRadius = Math.max(22, 24 / cameraRef.current.zoom);
            const targetPin = findNearestCompatiblePin(
              nodes,
              wireDrag.origin,
              pt.x,
              pt.y,
              hitRadius
            );
            if (targetPin) {
              tryConnectPins(wireDrag.origin, targetPin);
            }
          }
        }
        setWireDrag(null);
      }
    },
    [panState, nodeDrag, wireDrag, nodes, handleToggleInput, tryConnectPins]
  );

  const handleBoardClick = useCallback(() => {
    if (skipNextBoardClickRef.current) {
      skipNextBoardClickRef.current = false;
      return;
    }
    setSelectedNodeId(null);
    setSelectedWireId(null);
    setPendingPin(null);
    setCursorSvgPos(null);
  }, []);

  const nodeMap = useMemo(() => {
    const map = new Map<string, CircuitNode>();
    for (const node of nodes) {
      map.set(node.id, node);
    }
    return map;
  }, [nodes]);

  const previewWire = useMemo(() => {
    const active = wireDrag?.origin ?? pendingPin;
    if (!active) return null;
    const node = nodeMap.get(active.nodeId);
    if (!node) return null;
    const start = getPinCoordinates(node, active);
    const end = wireDrag ? { x: wireDrag.currentX, y: wireDrag.currentY } : cursorSvgPos;
    if (!end) return null;
    return active.kind === 'output'
      ? buildWirePath(start.x, start.y, end.x, end.y)
      : buildWirePath(end.x, end.y, start.x, start.y);
  }, [wireDrag, pendingPin, nodeMap, cursorSvgPos]);

  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) ?? null : null;
  const canDeleteSelected = Boolean(selectedWireId || (selectedNode && !selectedNode.locked));
  const hasClearableItems =
    mode === 'sandbox'
      ? nodes.length > 0 || wires.length > 0
      : nodes.some((n) => !n.locked) || wires.length > 0;

  const paletteKinds: GateKind[] = useMemo(
    () =>
      mode === 'sandbox'
        ? ['INPUT', ...LOGIC_GATE_KINDS, 'OUTPUT']
        : activeChallenge.allowedGates,
    [mode, activeChallenge.allowedGates]
  );

  const headerActions = useMemo(
    () => (
      <button
        type="button"
        onClick={() => setShowTruthTable((prev) => !prev)}
        className={`flex items-center gap-1.5 px-3 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest border-2 transition-all active:scale-95 ${
          showTruthTable
            ? 'bg-primary text-white border-primary'
            : 'bg-surface border-border text-text hover:border-primary/40'
        }`}
        aria-pressed={showTruthTable}
      >
        <Table2 size={14} />
        <span className="hidden sm:inline">
          <FormattedMessage id="logicgates.action.table" defaultMessage="Table" />
        </span>
      </button>
    ),
    [showTruthTable, setShowTruthTable]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  const activePinRef = wireDrag?.origin ?? pendingPin;

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel isOpen={isConfigOpen} onClose={() => setIsConfigOpen(false)}>
        <div className="space-y-5">
          <div className="space-y-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-text/55 block">
              <FormattedMessage id="logicgates.settings.style" defaultMessage="Gate Style" />
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setGateStyle('symbols')}
                className={`py-2.5 px-3 rounded-xl text-xs font-black border-2 transition-all active:scale-95 ${
                  resolvedGateStyle === 'symbols'
                    ? 'bg-primary text-white border-primary'
                    : 'bg-surface text-text border-border hover:border-primary/30'
                }`}
              >
                <FormattedMessage id="logicgates.settings.style_ansi" defaultMessage="Symbols" />
              </button>
              <button
                type="button"
                onClick={() => setGateStyle('words')}
                className={`py-2.5 px-3 rounded-xl text-xs font-black border-2 transition-all active:scale-95 ${
                  resolvedGateStyle === 'words'
                    ? 'bg-primary text-white border-primary'
                    : 'bg-surface text-text border-border hover:border-primary/30'
                }`}
              >
                <FormattedMessage id="logicgates.settings.style_words" defaultMessage="Words" />
              </button>
            </div>
          </div>

          <SettingsToggle
            label={
              <FormattedMessage
                id="logicgates.settings.pin_values"
                defaultMessage="Show 0/1 Values"
              />
            }
            isOn={showPinValues}
            onToggle={() => setShowPinValues((prev) => !prev)}
          />

          <SettingsToggle
            label={
              <FormattedMessage
                id="logicgates.settings.truth_table"
                defaultMessage="Show Truth Table"
              />
            }
            isOn={showTruthTable}
            onToggle={() => setShowTruthTable((prev) => !prev)}
          />

          {mode === 'sandbox' && (
            <div className="space-y-2 pt-2 border-t border-border">
              <span className="text-[10px] font-black uppercase tracking-widest text-text/55 block">
                <FormattedMessage
                  id="logicgates.settings.presets"
                  defaultMessage="Starter Circuits"
                />
              </span>
              <div className="grid grid-cols-1 gap-2">
                {SANDBOX_PRESETS.map((preset) => {
                  const isActive = preset.id === activePresetId;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset.id)}
                      className={`w-full text-left px-4 py-2.5 rounded-xl text-xs font-black border-2 transition-all active:scale-95 ${
                        isActive
                          ? 'bg-primary/10 border-primary text-primary'
                          : 'bg-surface border-border text-text hover:border-primary/30'
                      }`}
                    >
                      <FormattedMessage id={preset.labelId} defaultMessage={preset.defaultLabel} />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </SettingsPanel>

      <ToolPanel
        alignTop
        fluid
        baseWidth={isMobile ? 540 : 1200}
        padding={8}
        className="bg-surface text-text border-border"
      >
        <div className="flex-1 flex flex-col w-full h-full min-h-0 gap-2 p-1.5 sm:p-2">
          {/* Top bar */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex p-1 rounded-xl bg-surface-muted border border-border">
              <button
                type="button"
                onClick={() => handleModeChange('sandbox')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                  mode === 'sandbox' ? 'bg-primary text-white' : 'text-text/70 hover:text-text'
                }`}
              >
                <FormattedMessage id="logicgates.mode.sandbox" defaultMessage="Sandbox" />
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('challenges')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                  mode === 'challenges' ? 'bg-primary text-white' : 'text-text/70 hover:text-text'
                }`}
              >
                <FormattedMessage id="logicgates.mode.challenges" defaultMessage="Challenges" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {evaluation.hasFeedbackLoop && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-caution-bg border border-caution-border text-caution text-xs font-black">
                  <AlertTriangle size={14} />
                  <FormattedMessage
                    id="logicgates.status.feedback_loop"
                    defaultMessage="Loop detected!"
                  />
                </span>
              )}

              {pendingPin && (
                <button
                  type="button"
                  onClick={() => {
                    setPendingPin(null);
                    setCursorSvgPos(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary/10 border border-primary/30 text-primary text-xs font-black active:scale-95"
                >
                  <FormattedMessage
                    id="logicgates.status.wiring"
                    defaultMessage="Click a matching pin"
                  />
                  <X size={13} />
                </button>
              )}

              {mode === 'challenges' && (
                <div className="flex items-center gap-1">
                  {LOGIC_CHALLENGES.map((challenge, idx) => {
                    const isCurrent = idx === activeChallengeIndex;
                    const isDone = completedChallenges.includes(challenge.id);
                    return (
                      <button
                        key={challenge.id}
                        type="button"
                        onClick={() => handleSelectChallenge(idx)}
                        aria-label={intl.formatMessage({
                          id: challenge.titleId,
                          defaultMessage: challenge.defaultTitle,
                        })}
                        className={`w-7 h-7 rounded-lg text-xs font-black flex items-center justify-center border-2 transition-all active:scale-95 ${
                          isCurrent
                            ? 'bg-primary text-white border-primary'
                            : isDone
                              ? 'bg-success-bg text-success border-success-border'
                              : 'bg-surface border-border text-text/70 hover:border-primary/40'
                        }`}
                      >
                        {isDone && !isCurrent ? <Check size={13} strokeWidth={3} /> : idx + 1}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Challenge banner */}
          {mode === 'challenges' && (
            <div
              className={`shrink-0 px-3.5 py-2 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-2 ${
                isChallengeSolved
                  ? 'bg-success-bg border-success-border text-success'
                  : evaluation.hasFeedbackLoop
                    ? 'bg-caution-bg border-caution-border text-caution'
                    : 'bg-surface-muted border-border text-text'
              }`}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-black">
                    <FormattedMessage
                      id={activeChallenge.titleId}
                      defaultMessage={activeChallenge.defaultTitle}
                    />
                  </span>
                  <span className="text-xs font-bold opacity-85">
                    <FormattedMessage
                      id={activeChallenge.goalId}
                      defaultMessage={activeChallenge.defaultGoal}
                    />
                  </span>
                </div>
                {showHint && !isChallengeSolved && (
                  <p className="text-xs font-bold text-primary mt-0.5">
                    <FormattedMessage
                      id={activeChallenge.hintId}
                      defaultMessage={activeChallenge.defaultHint}
                    />
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                {!isChallengeSolved && (
                  <button
                    type="button"
                    onClick={() => setShowHint((prev) => !prev)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-surface border border-border text-text text-xs font-black hover:border-primary/40 active:scale-95"
                  >
                    <Lightbulb size={13} />
                    <FormattedMessage id="logicgates.action.hint" defaultMessage="Hint" />
                  </button>
                )}

                {isChallengeSolved && (
                  <>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-surface/80 text-success text-xs font-black">
                      <Check size={14} strokeWidth={3} />
                      <FormattedMessage id="logicgates.status.solved" defaultMessage="Solved!" />
                    </span>
                    {activeChallengeIndex < LOGIC_CHALLENGES.length - 1 && (
                      <button
                        type="button"
                        onClick={() => handleSelectChallenge(activeChallengeIndex + 1)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-primary text-white text-xs font-black active:scale-95"
                      >
                        <FormattedMessage id="logicgates.action.next" defaultMessage="Next" />
                        <ChevronRight size={14} />
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* Workspace + Truth table */}
          <div className="flex-1 flex flex-col lg:flex-row gap-2.5 min-h-0">
            <div
              ref={boardContainerRef}
              className="flex-1 relative min-h-[260px] rounded-2xl bg-background border-2 border-border overflow-hidden"
            >
              <svg
                ref={svgRef}
                viewBox={`${viewX} ${viewY} ${viewWidth} ${viewHeight}`}
                preserveAspectRatio="xMidYMid meet"
                className={`w-full h-full touch-none select-none block ${
                  panState ? 'cursor-grabbing' : 'cursor-grab'
                }`}
                onPointerDownCapture={handleBoardPointerDownCapture}
                onPointerDown={handleBoardPointerDown}
                onPointerMove={handleBoardPointerMove}
                onPointerUp={handleBoardPointerUp}
                onPointerCancel={handleBoardPointerUp}
                onClick={handleBoardClick}
              >
                <defs>
                  <pattern
                    id="logic-grid-dots"
                    width="20"
                    height="20"
                    patternUnits="userSpaceOnUse"
                  >
                    <circle cx="10" cy="10" r="1.2" fill="var(--color-neutral-300)" opacity="0.6" />
                  </pattern>
                </defs>
                <rect
                  x={viewX}
                  y={viewY}
                  width={viewWidth}
                  height={viewHeight}
                  fill="url(#logic-grid-dots)"
                />

                {/* Wires */}
                <g>
                  {wires.map((wire) => {
                    const fromNode = nodeMap.get(wire.fromNodeId);
                    const toNode = nodeMap.get(wire.toNodeId);
                    if (!fromNode || !toNode) return null;

                    const start = getOutputPinPosition(fromNode);
                    const end = getInputPinPosition(toNode, wire.toPinIndex);
                    const d = buildWirePath(start.x, start.y, end.x, end.y);
                    const isOn = Boolean(evaluation.wireValues[wire.id]);
                    const isSelected = selectedWireId === wire.id;

                    return (
                      <g
                        key={wire.id}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedWireId(wire.id);
                          setSelectedNodeId(null);
                          setPendingPin(null);
                        }}
                      >
                        <path
                          d={d}
                          fill="none"
                          stroke="transparent"
                          strokeWidth={16}
                          strokeLinecap="round"
                        />
                        {isSelected && (
                          <path
                            d={d}
                            fill="none"
                            stroke="var(--color-primary)"
                            strokeWidth={7}
                            strokeLinecap="round"
                            opacity={0.4}
                          />
                        )}
                        <path
                          d={d}
                          fill="none"
                          stroke={isOn ? '#10b981' : 'var(--color-neutral-400)'}
                          strokeWidth={isOn ? 4 : 3}
                          strokeLinecap="round"
                        />
                      </g>
                    );
                  })}

                  {previewWire && (
                    <path
                      d={previewWire}
                      fill="none"
                      stroke="var(--color-primary)"
                      strokeWidth={3}
                      strokeDasharray="6 5"
                      strokeLinecap="round"
                      pointerEvents="none"
                    />
                  )}
                </g>

                {/* Nodes */}
                <g>
                  {nodes.map((node) => (
                    <GateSymbol
                      key={node.id}
                      node={node}
                      value={Boolean(evaluation.nodeValues[node.id])}
                      inputValues={evaluation.inputPinValues[node.id] ?? []}
                      gateStyle={resolvedGateStyle}
                      isSelected={selectedNodeId === node.id}
                      showPinValues={showPinValues}
                      activePin={activePinRef}
                      onNodePointerDown={handleNodePointerDown}
                      onInputToggleKeyDown={handleInputToggleKeyDown}
                      onPinPointerDown={handlePinPointerDown}
                      onPinClick={handlePinClick}
                    />
                  ))}
                </g>
              </svg>

              {/* Floating zoom & fit controls */}
              <div className="absolute bottom-3 right-3 z-10 inline-flex items-center gap-1 p-1 rounded-xl bg-surface/95 border-2 border-border">
                <button
                  type="button"
                  onClick={() => handleZoomBy(1 / 1.2)}
                  aria-label={intl.formatMessage({
                    id: 'logicgates.action.zoom_out',
                    defaultMessage: 'Zoom Out',
                  })}
                  title={intl.formatMessage({
                    id: 'logicgates.action.zoom_out',
                    defaultMessage: 'Zoom Out',
                  })}
                  className="p-1.5 rounded-lg text-text hover:bg-surface-muted transition-colors active:scale-95"
                >
                  <ZoomOut size={15} />
                </button>
                <button
                  type="button"
                  onClick={handleFitView}
                  aria-label={intl.formatMessage({
                    id: 'logicgates.action.fit_view',
                    defaultMessage: 'Fit View',
                  })}
                  title={intl.formatMessage({
                    id: 'logicgates.action.fit_view',
                    defaultMessage: 'Fit View',
                  })}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-black text-text hover:bg-surface-muted transition-colors active:scale-95 tabular-nums"
                >
                  <Maximize2 size={13} />
                  <span>{Math.round(camera.zoom * 100)}%</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleZoomBy(1.2)}
                  aria-label={intl.formatMessage({
                    id: 'logicgates.action.zoom_in',
                    defaultMessage: 'Zoom In',
                  })}
                  title={intl.formatMessage({
                    id: 'logicgates.action.zoom_in',
                    defaultMessage: 'Zoom In',
                  })}
                  className="p-1.5 rounded-lg text-text hover:bg-surface-muted transition-colors active:scale-95"
                >
                  <ZoomIn size={15} />
                </button>
              </div>
            </div>

            {showTruthTable && (
              <TruthTablePanel
                mode={mode}
                truthTable={truthTable}
                challengeResult={challengeResult}
                challengeInputs={challengeInputs}
                challengeOutputs={challengeOutputs}
                onApplyInputs={handleApplyInputs}
              />
            )}
          </div>

          {/* Bottom component palette */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 p-2 rounded-2xl bg-surface-muted border-2 border-border">
            <div className="flex flex-wrap items-center gap-1.5">
              {paletteKinds.map((kind) => {
                const label =
                  kind === 'INPUT'
                    ? intl.formatMessage({
                        id: 'logicgates.palette.input',
                        defaultMessage: 'Input',
                      })
                    : kind === 'OUTPUT'
                      ? intl.formatMessage({
                          id: 'logicgates.palette.output',
                          defaultMessage: 'Output',
                        })
                      : kind;
                return (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => handleAddNode(kind)}
                    aria-label={label}
                    title={label}
                    className={`rounded-xl bg-surface border-2 text-xs font-black transition-all active:scale-95 hover:bg-background flex items-center justify-center ${
                      resolvedGateStyle === 'symbols' ? 'px-2.5 py-1' : 'px-3 py-1.5'
                    } ${GATE_BUTTON_ACCENTS[kind]}`}
                  >
                    {resolvedGateStyle === 'symbols' ? (
                      <PaletteGateIcon kind={kind} />
                    ) : (
                      label
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleDeleteSelected}
                disabled={!canDeleteSelected}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-surface border-2 border-border text-xs font-black text-text transition-all active:scale-95 hover:border-caution-border hover:text-caution disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Trash2 size={13} />
                <FormattedMessage id="logicgates.action.delete" defaultMessage="Delete" />
              </button>
              <button
                type="button"
                onClick={handleClear}
                disabled={!hasClearableItems}
                className="px-3 py-1.5 rounded-xl bg-surface border-2 border-border text-xs font-black text-text transition-all active:scale-95 hover:border-caution-border hover:text-caution disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <FormattedMessage id="logicgates.action.clear" defaultMessage="Clear" />
              </button>
            </div>
          </div>
        </div>
      </ToolPanel>
    </div>
  );
};

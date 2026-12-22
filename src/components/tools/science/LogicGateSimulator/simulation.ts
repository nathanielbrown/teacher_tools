import type {
  ChallengeCheckResult,
  ChallengeRowResult,
  CircuitEvaluation,
  CircuitNode,
  CircuitWire,
  GateKind,
  LogicChallenge,
  LogicGateKind,
  TruthTableData,
  TruthTableRow,
  ViewportCamera,
} from './types';

export const BOARD_WIDTH = 960;
export const BOARD_HEIGHT = 540;
export const WORLD_MIN_X = -2400;
export const WORLD_MAX_X = 3600;
export const WORLD_MIN_Y = -1800;
export const WORLD_MAX_Y = 2400;
export const GRID_STEP = 20;
export const MAX_NODES = 64;
export const MAX_TRUTH_TABLE_INPUTS = 4;
export const MIN_ZOOM = 0.35;
export const MAX_ZOOM = 2.5;
export const DEFAULT_ZOOM = 1;

export const LOGIC_GATE_KINDS: LogicGateKind[] = [
  'AND',
  'OR',
  'NOT',
  'NAND',
  'NOR',
  'XOR',
  'XNOR',
];

export const getNodeSize = (kind: GateKind): { width: number; height: number } => {
  if (kind === 'INPUT' || kind === 'OUTPUT') {
    return { width: 76, height: 52 };
  }
  if (kind === 'NOT') {
    return { width: 88, height: 54 };
  }
  return { width: 96, height: 60 };
};

export const getInputPinCount = (kind: GateKind): number => {
  if (kind === 'INPUT') return 0;
  if (kind === 'OUTPUT' || kind === 'NOT') return 1;
  return 2;
};

export const hasOutputPin = (kind: GateKind): boolean => kind !== 'OUTPUT';

export const getInputPinPosition = (
  node: CircuitNode,
  pinIndex: number
): { x: number; y: number } => {
  const { width } = getNodeSize(node.kind);
  const count = getInputPinCount(node.kind);
  const x = node.x - width / 2;
  if (count <= 1) {
    return { x, y: node.y };
  }
  return { x, y: pinIndex === 0 ? node.y - 14 : node.y + 14 };
};

export const getOutputPinPosition = (node: CircuitNode): { x: number; y: number } => {
  const { width } = getNodeSize(node.kind);
  return { x: node.x + width / 2, y: node.y };
};

export const evaluateGate = (kind: GateKind, inputs: boolean[], ownValue?: boolean): boolean => {
  const a = Boolean(inputs[0]);
  const b = Boolean(inputs[1]);

  switch (kind) {
    case 'INPUT':
      return Boolean(ownValue);
    case 'OUTPUT':
      return a;
    case 'NOT':
      return !a;
    case 'AND':
      return a && b;
    case 'OR':
      return a || b;
    case 'NAND':
      return !(a && b);
    case 'NOR':
      return !(a || b);
    case 'XOR':
      return a !== b;
    case 'XNOR':
      return a === b;
  }
};

export const evaluateCircuit = (
  nodes: CircuitNode[],
  wires: CircuitWire[],
  inputOverrides?: Record<string, boolean>
): CircuitEvaluation => {
  const nodeMap = new Map<string, CircuitNode>();
  const nodeValues: Record<string, boolean> = {};

  for (const node of nodes) {
    nodeMap.set(node.id, node);
    if (node.kind === 'INPUT') {
      nodeValues[node.id] =
        inputOverrides && node.id in inputOverrides
          ? Boolean(inputOverrides[node.id])
          : Boolean(node.value);
    } else {
      nodeValues[node.id] = false;
    }
  }

  const incomingByNode = new Map<string, Map<number, string>>();
  for (const wire of wires) {
    if (!nodeMap.has(wire.fromNodeId) || !nodeMap.has(wire.toNodeId)) continue;
    let pinMap = incomingByNode.get(wire.toNodeId);
    if (!pinMap) {
      pinMap = new Map<number, string>();
      incomingByNode.set(wire.toNodeId, pinMap);
    }
    pinMap.set(wire.toPinIndex, wire.fromNodeId);
  }

  const maxIterations = Math.max(nodes.length + 6, 24);
  let stabilized = false;

  for (let iter = 0; iter < maxIterations; iter++) {
    let changed = false;
    const nextValues: Record<string, boolean> = {};

    for (const node of nodes) {
      if (node.kind === 'INPUT') {
        nextValues[node.id] = nodeValues[node.id];
        continue;
      }
      const pinCount = getInputPinCount(node.kind);
      const pinMap = incomingByNode.get(node.id);
      const inputs: boolean[] = [];
      for (let i = 0; i < pinCount; i++) {
        const sourceId = pinMap?.get(i);
        inputs.push(sourceId ? Boolean(nodeValues[sourceId]) : false);
      }
      const result = evaluateGate(node.kind, inputs);
      nextValues[node.id] = result;
      if (result !== nodeValues[node.id]) {
        changed = true;
      }
    }

    for (const node of nodes) {
      nodeValues[node.id] = nextValues[node.id];
    }

    if (!changed) {
      stabilized = true;
      break;
    }
  }

  const inputPinValues: Record<string, boolean[]> = {};
  for (const node of nodes) {
    const pinCount = getInputPinCount(node.kind);
    const pinMap = incomingByNode.get(node.id);
    const pins: boolean[] = [];
    for (let i = 0; i < pinCount; i++) {
      const sourceId = pinMap?.get(i);
      pins.push(sourceId ? Boolean(nodeValues[sourceId]) : false);
    }
    inputPinValues[node.id] = pins;
  }

  const wireValues: Record<string, boolean> = {};
  for (const wire of wires) {
    wireValues[wire.id] = Boolean(nodeValues[wire.fromNodeId]);
  }

  return {
    nodeValues,
    wireValues,
    inputPinValues,
    hasFeedbackLoop: !stabilized,
  };
};

export const canConnectWire = (
  nodes: CircuitNode[],
  wires: CircuitWire[],
  fromNodeId: string,
  toNodeId: string,
  toPinIndex: number
): boolean => {
  if (fromNodeId === toNodeId) return false;
  const fromNode = nodes.find((n) => n.id === fromNodeId);
  const toNode = nodes.find((n) => n.id === toNodeId);
  if (!fromNode || !toNode) return false;
  if (!hasOutputPin(fromNode.kind)) return false;

  const maxPins = getInputPinCount(toNode.kind);
  if (toPinIndex < 0 || toPinIndex >= maxPins) return false;

  const isDuplicate = wires.some(
    (w) =>
      w.fromNodeId === fromNodeId &&
      w.toNodeId === toNodeId &&
      w.toPinIndex === toPinIndex
  );
  return !isDuplicate;
};

export const connectWire = (
  nodes: CircuitNode[],
  wires: CircuitWire[],
  fromNodeId: string,
  toNodeId: string,
  toPinIndex: number,
  wireId: string
): CircuitWire[] => {
  if (!canConnectWire(nodes, wires, fromNodeId, toNodeId, toPinIndex)) {
    return wires;
  }
  const filtered = wires.filter(
    (w) => !(w.toNodeId === toNodeId && w.toPinIndex === toPinIndex)
  );
  return [...filtered, { id: wireId, fromNodeId, toNodeId, toPinIndex }];
};

export const buildWirePath = (x1: number, y1: number, x2: number, y2: number): string => {
  const dx = Math.max(48, Math.abs(x2 - x1) * 0.5);
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
};

export const sortIONodes = (nodes: CircuitNode[]): CircuitNode[] =>
  [...nodes].sort((a, b) => {
    const labelDiff = a.label.localeCompare(b.label);
    if (labelDiff !== 0) return labelDiff;
    if (a.y !== b.y) return a.y - b.y;
    return a.x - b.x;
  });

export const buildTruthTable = (
  nodes: CircuitNode[],
  wires: CircuitWire[]
): TruthTableData => {
  const inputNodes = sortIONodes(nodes.filter((n) => n.kind === 'INPUT'));
  const outputNodes = sortIONodes(nodes.filter((n) => n.kind === 'OUTPUT'));

  if (inputNodes.length === 0 || outputNodes.length === 0) {
    return { inputNodes, outputNodes, rows: [], tooManyInputs: false };
  }

  if (inputNodes.length > MAX_TRUTH_TABLE_INPUTS) {
    return { inputNodes, outputNodes, rows: [], tooManyInputs: true };
  }

  const currentInputs = inputNodes.map((n) => Boolean(n.value));
  const rowCount = 1 << inputNodes.length;
  const rows: TruthTableRow[] = [];

  for (let mask = 0; mask < rowCount; mask++) {
    const inputs: boolean[] = [];
    const overrides: Record<string, boolean> = {};
    for (let i = 0; i < inputNodes.length; i++) {
      const bitIndex = inputNodes.length - 1 - i;
      const bit = Boolean((mask >> bitIndex) & 1);
      inputs.push(bit);
      overrides[inputNodes[i].id] = bit;
    }

    const evaluation = evaluateCircuit(nodes, wires, overrides);
    const outputs = outputNodes.map((n) => Boolean(evaluation.nodeValues[n.id]));
    const isCurrent = inputs.every((val, idx) => val === currentInputs[idx]);

    rows.push({ inputs, outputs, isCurrent });
  }

  return { inputNodes, outputNodes, rows, tooManyInputs: false };
};

export const checkChallengeSolved = (
  challenge: LogicChallenge,
  nodes: CircuitNode[],
  wires: CircuitWire[]
): ChallengeCheckResult => {
  const lockedInputIds = new Set(
    challenge.nodes.filter((n) => n.kind === 'INPUT').map((n) => n.id)
  );
  const lockedOutputIds = new Set(
    challenge.nodes.filter((n) => n.kind === 'OUTPUT').map((n) => n.id)
  );

  const inputNodes = sortIONodes(
    nodes.filter((n) => n.kind === 'INPUT' && lockedInputIds.has(n.id))
  );
  const outputNodes = sortIONodes(
    nodes.filter((n) => n.kind === 'OUTPUT' && lockedOutputIds.has(n.id))
  );

  const allOutputsWired =
    outputNodes.length > 0 &&
    outputNodes.every((outNode) =>
      wires.some((w) => w.toNodeId === outNode.id && w.toPinIndex === 0)
    );

  const currentInputs = inputNodes.map((n) => Boolean(n.value));
  const totalRows = inputNodes.length > 0 ? 1 << inputNodes.length : 0;
  const rowResults: ChallengeRowResult[] = [];
  let passedRows = 0;
  let hasFeedbackLoop = false;

  for (let mask = 0; mask < totalRows; mask++) {
    const inputs: boolean[] = [];
    const overrides: Record<string, boolean> = {};
    for (let i = 0; i < inputNodes.length; i++) {
      const bitIndex = inputNodes.length - 1 - i;
      const bit = Boolean((mask >> bitIndex) & 1);
      inputs.push(bit);
      overrides[inputNodes[i].id] = bit;
    }

    const evaluation = evaluateCircuit(nodes, wires, overrides);
    if (evaluation.hasFeedbackLoop) {
      hasFeedbackLoop = true;
    }

    const expected = challenge.expectedOutputs(inputs).map(Boolean);
    const actual = outputNodes.map((n) => Boolean(evaluation.nodeValues[n.id]));
    const matches =
      expected.length === actual.length && expected.every((val, idx) => val === actual[idx]);

    if (matches) {
      passedRows++;
    }

    rowResults.push({
      inputs,
      expected,
      actual,
      matches,
      isCurrent: inputs.every((val, idx) => val === currentInputs[idx]),
    });
  }

  const solved = allOutputsWired && !hasFeedbackLoop && totalRows > 0 && passedRows === totalRows;

  return {
    solved,
    passedRows,
    totalRows,
    allOutputsWired,
    hasFeedbackLoop,
    rowResults,
  };
};

export const clampZoom = (zoom: number): number =>
  Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));

export const computeFitCamera = (
  nodes: CircuitNode[],
  viewWidth: number,
  viewHeight: number
): ViewportCamera => {
  const safeW = viewWidth > 0 ? viewWidth : BOARD_WIDTH;
  const safeH = viewHeight > 0 ? viewHeight : BOARD_HEIGHT;

  if (nodes.length === 0) {
    return { centerX: BOARD_WIDTH / 2, centerY: BOARD_HEIGHT / 2, zoom: DEFAULT_ZOOM };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const node of nodes) {
    const { width, height } = getNodeSize(node.kind);
    minX = Math.min(minX, node.x - width / 2);
    maxX = Math.max(maxX, node.x + width / 2);
    minY = Math.min(minY, node.y - height / 2);
    maxY = Math.max(maxY, node.y + height / 2);
  }

  const padding = 90;
  const boxW = Math.max(120, maxX - minX + padding * 2);
  const boxH = Math.max(120, maxY - minY + padding * 2);
  const zoom = Math.max(MIN_ZOOM, Math.min(1.15, Math.min(safeW / boxW, safeH / boxH)));

  return {
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
    zoom,
  };
};

export const snapToGrid = (value: number, min: number, max: number): number => {
  const snapped = Math.round(value / GRID_STEP) * GRID_STEP;
  return Math.max(min, Math.min(max, snapped));
};

export const findFreeSpawnPosition = (
  kind: GateKind,
  nodes: CircuitNode[],
  viewRect?: { x: number; y: number; width: number; height: number }
): { x: number; y: number } => {
  const { width, height } = getNodeSize(kind);
  const minX = WORLD_MIN_X + width / 2 + 16;
  const maxX = WORLD_MAX_X - width / 2 - 16;
  const minY = WORLD_MIN_Y + height / 2 + 16;
  const maxY = WORLD_MAX_Y - height / 2 - 16;

  let xCandidates: number[];
  let yCandidates: number[];

  if (viewRect && viewRect.width > 0 && viewRect.height > 0) {
    const baseRatio = kind === 'INPUT' ? 0.2 : kind === 'OUTPUT' ? 0.8 : 0.5;
    const baseX = viewRect.x + viewRect.width * baseRatio;
    const baseY = viewRect.y + viewRect.height * 0.5;
    const stepX = Math.max(100, Math.min(140, viewRect.width * 0.14));
    const stepY = Math.max(88, Math.min(110, viewRect.height * 0.18));

    xCandidates =
      kind === 'INPUT'
        ? [baseX, baseX + stepX * 0.75, baseX - stepX * 0.5]
        : kind === 'OUTPUT'
          ? [baseX, baseX - stepX * 0.75, baseX + stepX * 0.5]
          : [
              baseX,
              baseX - stepX,
              baseX + stepX,
              baseX - stepX * 0.5,
              baseX + stepX * 0.5,
              baseX - stepX * 1.5,
              baseX + stepX * 1.5,
            ];
    yCandidates = [
      baseY,
      baseY - stepY,
      baseY + stepY,
      baseY - stepY * 2,
      baseY + stepY * 2,
      baseY - stepY * 0.5,
      baseY + stepY * 0.5,
    ];

    xCandidates = xCandidates.map((x) => snapToGrid(x, minX, maxX));
    yCandidates = yCandidates.map((y) => snapToGrid(y, minY, maxY));
  } else {
    xCandidates =
      kind === 'INPUT'
        ? [120, 200, 120]
        : kind === 'OUTPUT'
          ? [840, 760, 840]
          : [480, 360, 600, 420, 540, 300, 660];
    yCandidates = [260, 160, 360, 100, 420, 220, 320];
  }

  for (const x of xCandidates) {
    for (const y of yCandidates) {
      const tooClose = nodes.some((n) => Math.hypot(n.x - x, n.y - y) < 84);
      if (!tooClose) {
        return { x, y };
      }
    }
  }

  const offset = (nodes.length % 5) * 20;
  return {
    x: snapToGrid(xCandidates[0] + offset, minX, maxX),
    y: snapToGrid(yCandidates[0] + offset, minY, maxY),
  };
};

export const getNextInputLabel = (nodes: CircuitNode[]): string => {
  const existing = new Set(
    nodes.filter((n) => n.kind === 'INPUT').map((n) => n.label.toUpperCase())
  );
  for (let code = 65; code <= 90; code++) {
    const letter = String.fromCharCode(code);
    if (!existing.has(letter)) return letter;
  }
  let idx = 1;
  while (existing.has(`IN ${idx}`)) idx++;
  return `IN ${idx}`;
};

export const getNextOutputLabel = (nodes: CircuitNode[]): string => {
  const existing = new Set(
    nodes.filter((n) => n.kind === 'OUTPUT').map((n) => n.label.toUpperCase())
  );
  if (!existing.has('OUT')) return 'OUT';
  let idx = 2;
  while (existing.has(`OUT ${idx}`)) idx++;
  return `OUT ${idx}`;
};

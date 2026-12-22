import { describe, expect, it } from 'vitest';
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  DEFAULT_ZOOM,
  MIN_ZOOM,
  buildTruthTable,
  canConnectWire,
  checkChallengeSolved,
  computeFitCamera,
  connectWire,
  evaluateCircuit,
  evaluateGate,
  findFreeSpawnPosition,
} from '../components/tools/science/LogicGateSimulator/simulation';
import { LOGIC_CHALLENGES, SANDBOX_PRESETS } from '../components/tools/science/LogicGateSimulator/presets';
import type { CircuitNode, CircuitWire } from '../components/tools/science/LogicGateSimulator/types';

describe('LogicGateSimulator simulation engine', () => {
  it('evaluates all 9 gate kinds accurately', () => {
    expect(evaluateGate('INPUT', [], true)).toBe(true);
    expect(evaluateGate('INPUT', [], false)).toBe(false);
    expect(evaluateGate('OUTPUT', [true])).toBe(true);
    expect(evaluateGate('OUTPUT', [false])).toBe(false);

    expect(evaluateGate('NOT', [false])).toBe(true);
    expect(evaluateGate('NOT', [true])).toBe(false);

    const pairs: [boolean, boolean][] = [
      [false, false],
      [false, true],
      [true, false],
      [true, true],
    ];

    expect(pairs.map((p) => evaluateGate('AND', p))).toEqual([false, false, false, true]);
    expect(pairs.map((p) => evaluateGate('OR', p))).toEqual([false, true, true, true]);
    expect(pairs.map((p) => evaluateGate('NAND', p))).toEqual([true, true, true, false]);
    expect(pairs.map((p) => evaluateGate('NOR', p))).toEqual([true, false, false, false]);
    expect(pairs.map((p) => evaluateGate('XOR', p))).toEqual([false, true, true, false]);
    expect(pairs.map((p) => evaluateGate('XNOR', p))).toEqual([true, false, false, true]);
  });

  it('evaluates multi-gate circuits (AND + NOT = NAND and Half Adder)', () => {
    const halfAdder = SANDBOX_PRESETS.find((p) => p.id === 'half_adder')!;
    const eval11 = evaluateCircuit(halfAdder.nodes, halfAdder.wires);
    expect(eval11.hasFeedbackLoop).toBe(false);
    expect(eval11.nodeValues['out-sum']).toBe(false);
    expect(eval11.nodeValues['out-carry']).toBe(true);

    const eval10 = evaluateCircuit(halfAdder.nodes, halfAdder.wires, {
      'in-a': true,
      'in-b': false,
    });
    expect(eval10.nodeValues['out-sum']).toBe(true);
    expect(eval10.nodeValues['out-carry']).toBe(false);

    // NAND built from AND + NOT
    const nandNodes: CircuitNode[] = [
      { id: 'a', kind: 'INPUT', x: 100, y: 100, label: 'A', value: true },
      { id: 'b', kind: 'INPUT', x: 100, y: 200, label: 'B', value: true },
      { id: 'and', kind: 'AND', x: 300, y: 150, label: 'AND' },
      { id: 'not', kind: 'NOT', x: 500, y: 150, label: 'NOT' },
      { id: 'out', kind: 'OUTPUT', x: 700, y: 150, label: 'OUT' },
    ];
    const nandWires: CircuitWire[] = [
      { id: 'w1', fromNodeId: 'a', toNodeId: 'and', toPinIndex: 0 },
      { id: 'w2', fromNodeId: 'b', toNodeId: 'and', toPinIndex: 1 },
      { id: 'w3', fromNodeId: 'and', toNodeId: 'not', toPinIndex: 0 },
      { id: 'w4', fromNodeId: 'not', toNodeId: 'out', toPinIndex: 0 },
    ];
    expect(evaluateCircuit(nandNodes, nandWires).nodeValues['out']).toBe(false);
    expect(evaluateCircuit(nandNodes, nandWires, { a: true, b: false }).nodeValues['out']).toBe(true);
  });

  it('detects oscillating feedback loops safely without hanging', () => {
    const nodes: CircuitNode[] = [
      { id: 'n1', kind: 'NOT', x: 200, y: 200, label: 'NOT' },
      { id: 'n2', kind: 'OR', x: 400, y: 200, label: 'OR' },
    ];
    const wires: CircuitWire[] = [
      { id: 'w1', fromNodeId: 'n1', toNodeId: 'n2', toPinIndex: 0 },
      { id: 'w2', fromNodeId: 'n2', toNodeId: 'n1', toPinIndex: 0 },
    ];

    const result = evaluateCircuit(nodes, wires);
    expect(result.hasFeedbackLoop).toBe(true);
  });

  it('validates wire connections and replaces an occupied input pin', () => {
    const nodes: CircuitNode[] = [
      { id: 'a', kind: 'INPUT', x: 100, y: 100, label: 'A', value: true },
      { id: 'b', kind: 'INPUT', x: 100, y: 200, label: 'B', value: false },
      { id: 'g', kind: 'NOT', x: 300, y: 150, label: 'NOT' },
      { id: 'o', kind: 'OUTPUT', x: 500, y: 150, label: 'OUT' },
    ];

    expect(canConnectWire(nodes, [], 'a', 'a', 0)).toBe(false);
    expect(canConnectWire(nodes, [], 'o', 'g', 0)).toBe(false);
    expect(canConnectWire(nodes, [], 'a', 'g', 1)).toBe(false);
    expect(canConnectWire(nodes, [], 'a', 'g', 0)).toBe(true);

    const w1 = connectWire(nodes, [], 'a', 'g', 0, 'wire-1');
    expect(w1).toHaveLength(1);
    // Exact duplicate is ignored
    expect(connectWire(nodes, w1, 'a', 'g', 0, 'wire-dup')).toBe(w1);
    // Connecting B to the same pin replaces wire-1
    const w2 = connectWire(nodes, w1, 'b', 'g', 0, 'wire-2');
    expect(w2).toHaveLength(1);
    expect(w2[0].fromNodeId).toBe('b');
    expect(w2[0].id).toBe('wire-2');
  });

  it('builds canonical truth tables and caps at 4 inputs', () => {
    const andPreset = SANDBOX_PRESETS.find((p) => p.id === 'basic_and')!;
    const table = buildTruthTable(andPreset.nodes, andPreset.wires);
    expect(table.tooManyInputs).toBe(false);
    expect(table.rows).toHaveLength(4);
    expect(table.rows.map((r) => r.inputs)).toEqual([
      [false, false],
      [false, true],
      [true, false],
      [true, true],
    ]);
    expect(table.rows.map((r) => r.outputs[0])).toEqual([false, false, false, true]);
    expect(table.rows.filter((r) => r.isCurrent)).toHaveLength(1);
    expect(table.rows[2].isCurrent).toBe(true); // A=1, B=0

    const tooManyNodes: CircuitNode[] = [
      { id: 'i1', kind: 'INPUT', x: 0, y: 0, label: 'A', value: false },
      { id: 'i2', kind: 'INPUT', x: 0, y: 0, label: 'B', value: false },
      { id: 'i3', kind: 'INPUT', x: 0, y: 0, label: 'C', value: false },
      { id: 'i4', kind: 'INPUT', x: 0, y: 0, label: 'D', value: false },
      { id: 'i5', kind: 'INPUT', x: 0, y: 0, label: 'E', value: false },
      { id: 'o1', kind: 'OUTPUT', x: 0, y: 0, label: 'OUT' },
    ];
    expect(buildTruthTable(tooManyNodes, []).tooManyInputs).toBe(true);
  });

  it('verifies every challenge starts unsolved and passes with a reference circuit', () => {
    for (const challenge of LOGIC_CHALLENGES) {
      const initial = checkChallengeSolved(challenge, challenge.nodes, challenge.wires);
      expect(initial.solved, `${challenge.id} should start unsolved`).toBe(false);
    }

    // 1. inverter
    {
      const c = LOGIC_CHALLENGES.find((x) => x.id === 'inverter')!;
      const nodes: CircuitNode[] = [...c.nodes, { id: 'g', kind: 'NOT', x: 480, y: 260, label: 'NOT' }];
      const wires: CircuitWire[] = [
        { id: 'w1', fromNodeId: 'c-in-a', toNodeId: 'g', toPinIndex: 0 },
        { id: 'w2', fromNodeId: 'g', toNodeId: 'c-out', toPinIndex: 0 },
      ];
      expect(checkChallengeSolved(c, nodes, wires).solved).toBe(true);
    }

    // 2. both_on
    {
      const c = LOGIC_CHALLENGES.find((x) => x.id === 'both_on')!;
      const nodes: CircuitNode[] = [...c.nodes, { id: 'g', kind: 'AND', x: 480, y: 260, label: 'AND' }];
      const wires: CircuitWire[] = [
        { id: 'w1', fromNodeId: 'c-in-a', toNodeId: 'g', toPinIndex: 0 },
        { id: 'w2', fromNodeId: 'c-in-b', toNodeId: 'g', toPinIndex: 1 },
        { id: 'w3', fromNodeId: 'g', toNodeId: 'c-out', toPinIndex: 0 },
      ];
      expect(checkChallengeSolved(c, nodes, wires).solved).toBe(true);
    }

    // 3. either_on
    {
      const c = LOGIC_CHALLENGES.find((x) => x.id === 'either_on')!;
      const nodes: CircuitNode[] = [...c.nodes, { id: 'g', kind: 'OR', x: 480, y: 260, label: 'OR' }];
      const wires: CircuitWire[] = [
        { id: 'w1', fromNodeId: 'c-in-a', toNodeId: 'g', toPinIndex: 0 },
        { id: 'w2', fromNodeId: 'c-in-b', toNodeId: 'g', toPinIndex: 1 },
        { id: 'w3', fromNodeId: 'g', toNodeId: 'c-out', toPinIndex: 0 },
      ];
      expect(checkChallengeSolved(c, nodes, wires).solved).toBe(true);
    }

    // 4. nand_build
    {
      const c = LOGIC_CHALLENGES.find((x) => x.id === 'nand_build')!;
      const nodes: CircuitNode[] = [
        ...c.nodes,
        { id: 'g1', kind: 'AND', x: 380, y: 260, label: 'AND' },
        { id: 'g2', kind: 'NOT', x: 580, y: 260, label: 'NOT' },
      ];
      const wires: CircuitWire[] = [
        { id: 'w1', fromNodeId: 'c-in-a', toNodeId: 'g1', toPinIndex: 0 },
        { id: 'w2', fromNodeId: 'c-in-b', toNodeId: 'g1', toPinIndex: 1 },
        { id: 'w3', fromNodeId: 'g1', toNodeId: 'g2', toPinIndex: 0 },
        { id: 'w4', fromNodeId: 'g2', toNodeId: 'c-out', toPinIndex: 0 },
      ];
      expect(checkChallengeSolved(c, nodes, wires).solved).toBe(true);
    }

    // 5. different_inputs
    {
      const c = LOGIC_CHALLENGES.find((x) => x.id === 'different_inputs')!;
      const nodes: CircuitNode[] = [...c.nodes, { id: 'g', kind: 'XOR', x: 480, y: 260, label: 'XOR' }];
      const wires: CircuitWire[] = [
        { id: 'w1', fromNodeId: 'c-in-a', toNodeId: 'g', toPinIndex: 0 },
        { id: 'w2', fromNodeId: 'c-in-b', toNodeId: 'g', toPinIndex: 1 },
        { id: 'w3', fromNodeId: 'g', toNodeId: 'c-out', toPinIndex: 0 },
      ];
      expect(checkChallengeSolved(c, nodes, wires).solved).toBe(true);
    }

    // 6. half_adder_challenge (verifies CARRY/SUM alphabetical sort ordering)
    {
      const c = LOGIC_CHALLENGES.find((x) => x.id === 'half_adder_challenge')!;
      const nodes: CircuitNode[] = [
        ...c.nodes,
        { id: 'g-sum', kind: 'XOR', x: 480, y: 180, label: 'XOR' },
        { id: 'g-carry', kind: 'AND', x: 480, y: 360, label: 'AND' },
      ];
      const wires: CircuitWire[] = [
        { id: 'w1', fromNodeId: 'c-in-a', toNodeId: 'g-sum', toPinIndex: 0 },
        { id: 'w2', fromNodeId: 'c-in-b', toNodeId: 'g-sum', toPinIndex: 1 },
        { id: 'w3', fromNodeId: 'c-in-a', toNodeId: 'g-carry', toPinIndex: 0 },
        { id: 'w4', fromNodeId: 'c-in-b', toNodeId: 'g-carry', toPinIndex: 1 },
        { id: 'w5', fromNodeId: 'g-sum', toNodeId: 'c-out-sum', toPinIndex: 0 },
        { id: 'w6', fromNodeId: 'g-carry', toNodeId: 'c-out-carry', toPinIndex: 0 },
      ];
      const res = checkChallengeSolved(c, nodes, wires);
      expect(res.solved).toBe(true);
      expect(res.passedRows).toBe(4);
      expect(res.totalRows).toBe(4);
    }
  });

  it('computes fit camera framing and spawns new gates inside a panned viewport', () => {
    const emptyCam = computeFitCamera([], 800, 600);
    expect(emptyCam).toEqual({
      centerX: BOARD_WIDTH / 2,
      centerY: BOARD_HEIGHT / 2,
      zoom: DEFAULT_ZOOM,
    });

    const spreadNodes: CircuitNode[] = [
      { id: 'left', kind: 'INPUT', x: -1200, y: -600, label: 'A', value: false },
      { id: 'right', kind: 'OUTPUT', x: 2400, y: 1200, label: 'OUT' },
    ];
    const spreadCam = computeFitCamera(spreadNodes, 960, 540);
    expect(spreadCam.centerX).toBeCloseTo(600);
    expect(spreadCam.centerY).toBeCloseTo(300);
    expect(spreadCam.zoom).toBe(MIN_ZOOM);

    const pannedView = { x: 1400, y: 800, width: 960, height: 540 };
    const spawn = findFreeSpawnPosition('AND', [], pannedView);
    expect(spawn.x).toBeGreaterThanOrEqual(pannedView.x);
    expect(spawn.x).toBeLessThanOrEqual(pannedView.x + pannedView.width);
    expect(spawn.y).toBeGreaterThanOrEqual(pannedView.y);
    expect(spawn.y).toBeLessThanOrEqual(pannedView.y + pannedView.height);
  });
});

import { describe, expect, it } from 'vitest';
import { MOLECULE_CHALLENGES } from '../components/tools/science/MolecularModels/challenges';
import {
  KNOWN_MOLECULES,
  MAX_ATOMS,
  addAtomToMolecule,
  analyzeMolecule,
  computeHillFormula,
  connectOrUpgradeBond,
  cycleBondOrder,
  fillOpenBondsWithHydrogen,
  getAtomChargeLabel,
  getAtomNeighbors,
  getAtomOpenValence,
  getUnstableAtomIds,
  isIonicBond,
  recognizeMolecule,
} from '../components/tools/science/MolecularModels/chemistry';
import {
  CAMERA_PRESETS,
  hitTestAtom,
  hitTestBond,
  projectAtoms,
  relaxMoleculeToEquilibrium,
} from '../components/tools/science/MolecularModels/geometry3d';
import {
  computePlanar2DLayout,
  projectAtoms2D,
} from '../components/tools/science/MolecularModels/layout2d';
import { PRESET_MOLECULES } from '../components/tools/science/MolecularModels/presets';
import type { MoleculeState, Vec3 } from '../components/tools/science/MolecularModels/types';

const makeIdFactory = () => {
  let count = 1;
  return (prefix: string) => `${prefix}_${count++}`;
};

const angleDeg = (a: Vec3, center: Vec3, b: Vec3): number => {
  const v1 = { x: a.x - center.x, y: a.y - center.y, z: a.z - center.z };
  const v2 = { x: b.x - center.x, y: b.y - center.y, z: b.z - center.z };
  const l1 = Math.hypot(v1.x, v1.y, v1.z);
  const l2 = Math.hypot(v2.x, v2.y, v2.z);
  const dot = v1.x * v2.x + v1.y * v2.y + v1.z * v2.z;
  const clamped = Math.max(-1, Math.min(1, dot / (l1 * l2)));
  return (Math.acos(clamped) * 180) / Math.PI;
};

const signedPointPlaneDist = (p: Vec3, a: Vec3, b: Vec3, c: Vec3): number => {
  const v1 = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const v2 = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
  const n = {
    x: v1.y * v2.z - v1.z * v2.y,
    y: v1.z * v2.x - v1.x * v2.z,
    z: v1.x * v2.y - v1.y * v2.x,
  };
  const len = Math.hypot(n.x, n.y, n.z);
  if (len < 1e-6) return 0;
  return ((p.x - a.x) * n.x + (p.y - a.y) * n.y + (p.z - a.z) * n.z) / len;
};

const tetraVolume = (a: Vec3, b: Vec3, c: Vec3, d: Vec3): number => {
  const v1 = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const v2 = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
  const v3 = { x: d.x - a.x, y: d.y - a.y, z: d.z - a.z };
  const cx = v2.y * v3.z - v2.z * v3.y;
  const cy = v2.z * v3.x - v2.x * v3.z;
  const cz = v2.x * v3.y - v2.y * v3.x;
  return Math.abs(v1.x * cx + v1.y * cy + v1.z * cz) / 6;
};

describe('MolecularModels chemistry engine', () => {
  it('formats chemical formulas using Hill notation', () => {
    expect(computeHillFormula([])).toBe('');
    const water = PRESET_MOLECULES.find((p) => p.id === 'water')!;
    const co2 = PRESET_MOLECULES.find((p) => p.id === 'carbon_dioxide')!;
    const methane = PRESET_MOLECULES.find((p) => p.id === 'methane')!;
    const ammonia = PRESET_MOLECULES.find((p) => p.id === 'ammonia')!;
    const ethanol = PRESET_MOLECULES.find((p) => p.id === 'ethanol')!;
    const hcl = PRESET_MOLECULES.find((p) => p.id === 'hydrogen_chloride')!;

    expect(computeHillFormula(water.state.atoms)).toBe('H2O');
    expect(computeHillFormula(co2.state.atoms)).toBe('CO2');
    expect(computeHillFormula(methane.state.atoms)).toBe('CH4');
    expect(computeHillFormula(ammonia.state.atoms)).toBe('H3N');
    expect(computeHillFormula(ethanol.state.atoms)).toBe('C2H6O');
    expect(computeHillFormula(hcl.state.atoms)).toBe('ClH');
  });

  it('adds atoms, auto-bonds to selected atom, and enforces valence and MAX_ATOMS', () => {
    const nextId = makeIdFactory();
    let state: MoleculeState = { atoms: [], bonds: [] };

    const rO = addAtomToMolecule(state, 'O', null, nextId);
    state = rO.nextState;
    expect(rO.attached).toBe(false);
    expect(getAtomOpenValence(state, rO.newAtomId!)).toBe(2);

    const rH1 = addAtomToMolecule(state, 'H', rO.newAtomId, nextId);
    state = rH1.nextState;
    expect(rH1.attached).toBe(true);
    expect(getAtomOpenValence(state, rO.newAtomId!)).toBe(1);

    const rH2 = addAtomToMolecule(state, 'H', rO.newAtomId, nextId);
    state = rH2.nextState;
    expect(rH2.attached).toBe(true);
    expect(getAtomOpenValence(state, rO.newAtomId!)).toBe(0);

    const rH3 = addAtomToMolecule(state, 'H', rO.newAtomId, nextId);
    state = rH3.nextState;
    expect(rH3.attached).toBe(false);

    while (state.atoms.length < MAX_ATOMS) {
      state = addAtomToMolecule(state, 'H', null, nextId).nextState;
    }
    const overflow = addAtomToMolecule(state, 'C', null, nextId);
    expect(overflow.newAtomId).toBeNull();
    expect(overflow.nextState.atoms.length).toBe(MAX_ATOMS);
  });

  it('tracks unstable atoms with open valences until satisfied', () => {
    const nextId = makeIdFactory();
    const oOnly = addAtomToMolecule({ atoms: [], bonds: [] }, 'O', null, nextId);
    expect(getUnstableAtomIds(oOnly.nextState)).toEqual([oOnly.newAtomId!]);

    const oneH = addAtomToMolecule(oOnly.nextState, 'H', oOnly.newAtomId, nextId);
    expect(getUnstableAtomIds(oneH.nextState)).toEqual([oOnly.newAtomId!]);

    const twoH = addAtomToMolecule(oneH.nextState, 'H', oOnly.newAtomId, nextId);
    expect(getUnstableAtomIds(twoH.nextState)).toEqual([]);
    const analysis = analyzeMolecule(twoH.nextState);
    expect(analysis.hasUnstableAtoms).toBe(false);
    expect(analysis.category).toBe('neutral');
  });

  it('cycles bond orders (1 -> 2 -> 3 -> remove) and blocks invalid upgrades', () => {
    const nextId = makeIdFactory();
    let state: MoleculeState = { atoms: [], bonds: [] };
    const n1 = addAtomToMolecule(state, 'N', null, nextId);
    state = n1.nextState;
    const n2 = addAtomToMolecule(state, 'N', n1.newAtomId, nextId);
    state = n2.nextState;

    const bondId = state.bonds[0].id;
    expect(state.bonds[0].order).toBe(1);

    const up2 = cycleBondOrder(state, bondId);
    expect(up2.action).toBe('upgraded');
    expect(up2.nextState.bonds[0].order).toBe(2);

    const up3 = cycleBondOrder(up2.nextState, bondId);
    expect(up3.action).toBe('upgraded');
    expect(up3.nextState.bonds[0].order).toBe(3);

    const blocked = connectOrUpgradeBond(up3.nextState, n1.newAtomId!, n2.newAtomId!, nextId);
    expect(blocked.action).toBe('blocked');

    const removed = cycleBondOrder(up3.nextState, bondId);
    expect(removed.action).toBe('removed');
    expect(removed.nextState.bonds).toHaveLength(0);
  });

  it('fills open valences with Hydrogen to complete methane', () => {
    const nextId = makeIdFactory();
    const { nextState: carbonOnly } = addAtomToMolecule(
      { atoms: [], bonds: [] },
      'C',
      null,
      nextId
    );
    const filled = fillOpenBondsWithHydrogen(carbonOnly, nextId);
    const analysis = analyzeMolecule(filled);
    expect(analysis.formula).toBe('CH4');
    expect(analysis.isComplete).toBe(true);
    expect(analysis.recognized?.id).toBe('methane');
    expect(analysis.category).toBe('fuel');
    expect(analysis.geometryShape).toBe('tetrahedral');
  });

  it('supports Na/Mg ionic bonds, charge labels, acids, bases, salts, and fallback classification', () => {
    expect(isIonicBond('Na', 'Cl')).toBe(true);
    expect(isIonicBond('Mg', 'Cl')).toBe(true);
    expect(isIonicBond('C', 'H')).toBe(false);

    // NaCl -> Salt with + and − charges
    const nacl = PRESET_MOLECULES.find((p) => p.id === 'sodium_chloride')!;
    const naclAnalysis = analyzeMolecule(nacl.state);
    expect(naclAnalysis.recognized?.id).toBe('sodium_chloride');
    expect(naclAnalysis.category).toBe('salt');
    expect(naclAnalysis.hasIonicBonds).toBe(true);
    expect(getAtomChargeLabel(nacl.state, nacl.state.atoms[0].id)).toBe('+');
    expect(getAtomChargeLabel(nacl.state, nacl.state.atoms[1].id)).toBe('−');

    // MgCl2 -> Salt with 2+ and − charges
    const mgcl2 = PRESET_MOLECULES.find((p) => p.id === 'magnesium_chloride')!;
    const mgcl2Analysis = analyzeMolecule(mgcl2.state);
    expect(mgcl2Analysis.recognized?.id).toBe('magnesium_chloride');
    expect(mgcl2Analysis.category).toBe('salt');
    expect(getAtomChargeLabel(mgcl2.state, mgcl2.state.atoms[0].id)).toBe('2+');
    expect(getAtomChargeLabel(mgcl2.state, mgcl2.state.atoms[1].id)).toBe('−');

    // Acids & Bases & Reactive
    expect(analyzeMolecule(PRESET_MOLECULES.find((p) => p.id === 'hydrogen_chloride')!.state).category).toBe('acid');
    expect(analyzeMolecule(PRESET_MOLECULES.find((p) => p.id === 'carbonic_acid')!.state).category).toBe('acid');
    expect(analyzeMolecule(PRESET_MOLECULES.find((p) => p.id === 'acetic_acid')!.state).category).toBe('acid');
    expect(analyzeMolecule(PRESET_MOLECULES.find((p) => p.id === 'sodium_hydroxide')!.state).category).toBe('base');
    expect(analyzeMolecule(PRESET_MOLECULES.find((p) => p.id === 'ammonia')!.state).category).toBe('base');
    const peroxide = analyzeMolecule(PRESET_MOLECULES.find((p) => p.id === 'hydrogen_peroxide')!.state);
    expect(peroxide.category).toBe('reactive');
    expect(peroxide.isReactiveMolecule).toBe(true);

    // Unrecognized ionic salt (MgF2) falls back to 'salt'
    const nextId = makeIdFactory();
    const mg = addAtomToMolecule({ atoms: [], bonds: [] }, 'Mg', null, nextId);
    const f1 = addAtomToMolecule(mg.nextState, 'F', mg.newAtomId, nextId);
    const f2 = addAtomToMolecule(f1.nextState, 'F', mg.newAtomId, nextId);
    const mgf2Analysis = analyzeMolecule(f2.nextState);
    expect(mgf2Analysis.recognized).toBeNull();
    expect(mgf2Analysis.category).toBe('salt');
  });

  it('recognizes all presets and distinguishes structural isomers (ethanol vs dimethyl ether)', () => {
    for (const preset of PRESET_MOLECULES) {
      const recognized = recognizeMolecule(preset.state);
      expect(recognized?.id, `preset ${preset.id}`).toBe(preset.id);
      expect(recognized?.category, `preset category ${preset.id}`).toBe(preset.category);
    }

    const nextId = makeIdFactory();
    let state: MoleculeState = { atoms: [], bonds: [] };
    const o = addAtomToMolecule(state, 'O', null, nextId);
    state = o.nextState;
    const c1 = addAtomToMolecule(state, 'C', o.newAtomId, nextId);
    state = c1.nextState;
    const c2 = addAtomToMolecule(state, 'C', o.newAtomId, nextId);
    state = c2.nextState;
    state = fillOpenBondsWithHydrogen(state, nextId);

    const etherAnalysis = analyzeMolecule(state);
    expect(etherAnalysis.formula).toBe('C2H6O');
    expect(etherAnalysis.recognized?.id).toBe('dimethyl_ether');

    const ethanol = PRESET_MOLECULES.find((p) => p.id === 'ethanol')!;
    const ethanolAnalysis = analyzeMolecule(ethanol.state);
    expect(ethanolAnalysis.formula).toBe('C2H6O');
    expect(ethanolAnalysis.recognized?.id).toBe('ethanol');
  });

  it('maps every challenge to a valid known molecule', () => {
    const knownIds = new Set(KNOWN_MOLECULES.map((m) => m.id));
    for (const challenge of MOLECULE_CHALLENGES) {
      expect(knownIds.has(challenge.targetMoleculeId), challenge.id).toBe(true);
    }
  });
});

describe('MolecularModels 2D layout & auto-fit', () => {
  it('lays out complex molecules and disconnected groups without overlapping atoms and fits inside viewport', () => {
    const checkIds = ['methane', 'ammonia', 'ethanol', 'acetic_acid', 'carbonic_acid'];
    for (const id of checkIds) {
      const preset = PRESET_MOLECULES.find((p) => p.id === id)!;
      const layout = computePlanar2DLayout(preset.state);
      const projected = projectAtoms2D(preset.state.atoms, layout, 800, 480, 'ball_stick', 1);

      for (const p of projected) {
        expect(p.sx, `${id} atom ${p.atom.id} sx`).toBeGreaterThanOrEqual(0);
        expect(p.sx, `${id} atom ${p.atom.id} sx`).toBeLessThanOrEqual(800);
        expect(p.sy, `${id} atom ${p.atom.id} sy`).toBeGreaterThanOrEqual(0);
        expect(p.sy, `${id} atom ${p.atom.id} sy`).toBeLessThanOrEqual(480);
      }

      for (let i = 0; i < projected.length; i++) {
        for (let j = i + 1; j < projected.length; j++) {
          const dist = Math.hypot(
            projected[i].sx - projected[j].sx,
            projected[i].sy - projected[j].sy
          );
          expect(dist, `${id} overlap ${i}-${j}`).toBeGreaterThan(28);
        }
      }
    }

    // Disconnected components stay separated and inside bounds
    const disconnected: MoleculeState = {
      atoms: [
        { id: 'a1', element: 'Na', x: 0, y: 0, z: 0 },
        { id: 'a2', element: 'Cl', x: 0, y: 0, z: 0 },
        { id: 'a3', element: 'O', x: 0, y: 0, z: 0 },
      ],
      bonds: [],
    };
    const discLayout = computePlanar2DLayout(disconnected);
    const discProj = projectAtoms2D(disconnected.atoms, discLayout, 640, 400, 'ball_stick', 1);
    for (let i = 0; i < discProj.length; i++) {
      expect(discProj[i].sx).toBeGreaterThanOrEqual(0);
      expect(discProj[i].sx).toBeLessThanOrEqual(640);
      for (let j = i + 1; j < discProj.length; j++) {
        const dist = Math.hypot(
          discProj[i].sx - discProj[j].sx,
          discProj[i].sy - discProj[j].sy
        );
        expect(dist).toBeGreaterThan(40);
      }
    }
  });
});

describe('MolecularModels 3D VSEPR geometry & camera projection', () => {
  it('relaxes CO2 to linear (~180 deg)', () => {
    const raw: MoleculeState = {
      atoms: [
        { id: 'c', element: 'C', x: 0, y: 0.2, z: 0 },
        { id: 'o1', element: 'O', x: -1.1, y: -0.4, z: 0.3 },
        { id: 'o2', element: 'O', x: 1.1, y: -0.3, z: -0.2 },
      ],
      bonds: [
        { id: 'b1', from: 'c', to: 'o1', order: 2 },
        { id: 'b2', from: 'c', to: 'o2', order: 2 },
      ],
    };
    const relaxed = relaxMoleculeToEquilibrium(raw, 200);
    const c = relaxed.atoms.find((a) => a.id === 'c')!;
    const o1 = relaxed.atoms.find((a) => a.id === 'o1')!;
    const o2 = relaxed.atoms.find((a) => a.id === 'o2')!;
    const ang = angleDeg(o1, c, o2);
    expect(ang).toBeGreaterThanOrEqual(175);
    expect(ang).toBeLessThanOrEqual(180.1);
  });

  it('relaxes H2O to bent (~104.5 deg)', () => {
    const raw: MoleculeState = {
      atoms: [
        { id: 'o', element: 'O', x: 0, y: 0, z: 0 },
        { id: 'h1', element: 'H', x: -1, y: 0.1, z: 0 },
        { id: 'h2', element: 'H', x: 1, y: -0.1, z: 0.1 },
      ],
      bonds: [
        { id: 'b1', from: 'o', to: 'h1', order: 1 },
        { id: 'b2', from: 'o', to: 'h2', order: 1 },
      ],
    };
    const relaxed = relaxMoleculeToEquilibrium(raw, 200);
    const o = relaxed.atoms.find((a) => a.id === 'o')!;
    const h1 = relaxed.atoms.find((a) => a.id === 'h1')!;
    const h2 = relaxed.atoms.find((a) => a.id === 'h2')!;
    const ang = angleDeg(h1, o, h2);
    expect(ang).toBeGreaterThanOrEqual(98.5);
    expect(ang).toBeLessThanOrEqual(110.5);
  });

  it('relaxes CH4 to a true 3D tetrahedron (~109.5 deg)', () => {
    const raw: MoleculeState = {
      atoms: [
        { id: 'c', element: 'C', x: 0, y: 0, z: 0 },
        { id: 'h1', element: 'H', x: 1.1, y: 0, z: 0 },
        { id: 'h2', element: 'H', x: -1.1, y: 0, z: 0 },
        { id: 'h3', element: 'H', x: 0, y: 1.1, z: 0 },
        { id: 'h4', element: 'H', x: 0, y: -1.1, z: 0 },
      ],
      bonds: [
        { id: 'b1', from: 'c', to: 'h1', order: 1 },
        { id: 'b2', from: 'c', to: 'h2', order: 1 },
        { id: 'b3', from: 'c', to: 'h3', order: 1 },
        { id: 'b4', from: 'c', to: 'h4', order: 1 },
      ],
    };
    const relaxed = relaxMoleculeToEquilibrium(raw, 240);
    const c = relaxed.atoms.find((a) => a.id === 'c')!;
    const hs = getAtomNeighbors(relaxed, 'c').map((n) => n.atom);
    expect(hs).toHaveLength(4);
    expect(tetraVolume(hs[0], hs[1], hs[2], hs[3])).toBeGreaterThan(0.5);

    for (let i = 0; i < hs.length; i++) {
      for (let j = i + 1; j < hs.length; j++) {
        const ang = angleDeg(hs[i], c, hs[j]);
        expect(ang).toBeGreaterThanOrEqual(103);
        expect(ang).toBeLessThanOrEqual(116);
      }
    }
  });

  it('relaxes NH3 to a 3D trigonal pyramid (~107 deg, N out of H plane)', () => {
    const raw: MoleculeState = {
      atoms: [
        { id: 'n', element: 'N', x: 0, y: 0, z: 0 },
        { id: 'h1', element: 'H', x: 1, y: 0, z: 0 },
        { id: 'h2', element: 'H', x: -0.5, y: 0.86, z: 0 },
        { id: 'h3', element: 'H', x: -0.5, y: -0.86, z: 0 },
      ],
      bonds: [
        { id: 'b1', from: 'n', to: 'h1', order: 1 },
        { id: 'b2', from: 'n', to: 'h2', order: 1 },
        { id: 'b3', from: 'n', to: 'h3', order: 1 },
      ],
    };
    const relaxed = relaxMoleculeToEquilibrium(raw, 220);
    const n = relaxed.atoms.find((a) => a.id === 'n')!;
    const hs = getAtomNeighbors(relaxed, 'n').map((nb) => nb.atom);
    const apexDist = Math.abs(signedPointPlaneDist(n, hs[0], hs[1], hs[2]));
    expect(apexDist).toBeGreaterThan(0.2);

    for (let i = 0; i < hs.length; i++) {
      for (let j = i + 1; j < hs.length; j++) {
        const ang = angleDeg(hs[i], n, hs[j]);
        expect(ang).toBeGreaterThanOrEqual(100);
        expect(ang).toBeLessThanOrEqual(114);
      }
    }
  });

  it('relaxes CH2O to trigonal planar (~120 deg)', () => {
    const raw: MoleculeState = {
      atoms: [
        { id: 'c', element: 'C', x: 0, y: 0, z: 0 },
        { id: 'o', element: 'O', x: 1.2, y: 0.2, z: 0.3 },
        { id: 'h1', element: 'H', x: -0.6, y: 0.9, z: -0.3 },
        { id: 'h2', element: 'H', x: -0.6, y: -0.9, z: 0.2 },
      ],
      bonds: [
        { id: 'b1', from: 'c', to: 'o', order: 2 },
        { id: 'b2', from: 'c', to: 'h1', order: 1 },
        { id: 'b3', from: 'c', to: 'h2', order: 1 },
      ],
    };
    const relaxed = relaxMoleculeToEquilibrium(raw, 200);
    const c = relaxed.atoms.find((a) => a.id === 'c')!;
    const nbs = getAtomNeighbors(relaxed, 'c').map((nb) => nb.atom);
    for (let i = 0; i < nbs.length; i++) {
      for (let j = i + 1; j < nbs.length; j++) {
        const ang = angleDeg(nbs[i], c, nbs[j]);
        expect(ang).toBeGreaterThanOrEqual(114);
        expect(ang).toBeLessThanOrEqual(126);
      }
    }
  });

  it('projects atoms across camera presets and supports atom/bond hit testing', () => {
    const water = PRESET_MOLECULES.find((p) => p.id === 'water')!;
    const front = projectAtoms(
      water.state.atoms,
      { ...CAMERA_PRESETS.front, zoom: 1 },
      800,
      500,
      'ball_stick'
    );
    const top = projectAtoms(
      water.state.atoms,
      { ...CAMERA_PRESETS.top, zoom: 1 },
      800,
      500,
      'ball_stick'
    );
    const side = projectAtoms(
      water.state.atoms,
      { ...CAMERA_PRESETS.side, zoom: 1 },
      800,
      500,
      'ball_stick'
    );

    const oProj = front[0];
    expect(hitTestAtom(front, oProj.sx, oProj.sy)?.id).toBe(oProj.atom.id);

    const hProj = front[1];
    const midX = (oProj.sx + hProj.sx) / 2;
    const midY = (oProj.sy + hProj.sy) / 2;
    const bondHit = hitTestBond(front, water.state.bonds, midX, midY, 16);
    expect(bondHit?.id).toBeDefined();

    expect(front[1].sy).not.toBeCloseTo(top[1].sy, 1);
    expect(front[1].sx).not.toBeCloseTo(side[1].sx, 1);
  });
});

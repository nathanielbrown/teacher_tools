import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { SeatingPlan } from '../components/tools/classroom/SeatingPlan';
import {
  ROOM_PRESETS,
  buildSeatingExportRows,
  createInitialPlan,
  createTable,
  generatePresetTables,
  getAllSeats,
  getRuleViolations,
  normalizeStoredPlan,
  rotateTable,
  shuffleSeating,
  swapSeatStudents,
  tablesOverlap,
  tidyTables,
} from '../components/tools/classroom/SeatingPlan/layout';
import type { RoomTable, SeatingRule } from '../components/tools/classroom/SeatingPlan/types';

const renderSeatingPlan = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <SeatingPlan />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('SeatingPlan layout helpers', () => {
  it('generates single, pair (2-seat), group (4-seat), group (6-seat), and U-shape tables', () => {
    const rowsTables = generatePresetTables('rows', 28);
    expect(rowsTables).toHaveLength(28);
    expect(rowsTables.every((t) => t.kind === 'single' && t.seats.length === 1)).toBe(true);

    const pairTables = generatePresetTables('pairs', 28);
    expect(pairTables).toHaveLength(14);
    expect(pairTables.every((t) => t.kind === 'pair' && t.seats.length === 2)).toBe(true);
    const frontRowY = Math.min(...pairTables.map((t) => t.y));
    const frontRowPairs = pairTables.filter((t) => t.y === frontRowY);
    expect(frontRowPairs).toHaveLength(4);
    const tidiedFrontRow = tidyTables(frontRowPairs);
    expect(tidiedFrontRow.every((t) => t.y === frontRowY)).toBe(true);

    const groupTables = generatePresetTables('groups', 28);
    expect(groupTables).toHaveLength(7);
    expect(groupTables.every((t) => t.kind === 'group4' && t.seats.length === 4)).toBe(true);

    const group6Tables = generatePresetTables('groups6', 28);
    expect(group6Tables).toHaveLength(5);
    expect(group6Tables.every((t) => t.kind === 'group6' && t.seats.length === 6)).toBe(true);

    const uTables = generatePresetTables('ushape', 28);
    expect(uTables).toHaveLength(28);
    expect(uTables.every((t) => t.kind === 'single' && t.seats.length === 1)).toBe(true);

    expect(createTable('pair', 29, 7).seats).toHaveLength(2);
    expect(createTable('group4', 31, 8).seats).toHaveLength(4);
    expect(createTable('group6', 35, 9).seats).toHaveLength(6);
  });

  it('produces zero overlapping tables across all presets and class sizes 12..36', () => {
    const sizes = [12, 20, 28, 36];
    for (const preset of ROOM_PRESETS) {
      for (const size of sizes) {
        const tables = generatePresetTables(preset, size);
        for (let i = 0; i < tables.length; i++) {
          for (let j = i + 1; j < tables.length; j++) {
            expect(
              tablesOverlap(tables[i], tables[j], 0),
              `Overlap in ${preset} (${size}): ${tables[i].id} vs ${tables[j].id}`
            ).toBe(false);
          }
        }
      }
    }
  });

  it('avoids overlap when creating tables, rotates tables cleanly, and tidies overlaps', () => {
    const existing = generatePresetTables('pairs', 12);
    const added = createTable('pair', 13, existing);
    expect(existing.some((t) => tablesOverlap(added, t, 0))).toBe(false);

    const rotated = rotateTable(added, true);
    expect(rotated.rotation).toBe(90);
    expect(rotateTable(rotated, true).rotation).toBe(0);

    const overlapping: RoomTable[] = [
      { id: 't1', kind: 'pair', x: 50, y: 50, rotation: 0, seats: [{ id: 's1', label: '1', student: 'A', locked: false }, { id: 's2', label: '2', student: 'B', locked: false }] },
      { id: 't2', kind: 'pair', x: 50, y: 50, rotation: 0, seats: [{ id: 's3', label: '3', student: 'C', locked: false }, { id: 's4', label: '4', student: 'D', locked: false }] },
    ];
    const tidied = tidyTables(overlapping);
    expect(tablesOverlap(tidied[0], tidied[1], 0)).toBe(false);
  });

  it('swaps unlocked seats and refuses locked swaps', () => {
    const plan = createInitialPlan(['Alice', 'Bob', 'Cara'], 'groups');
    const seats = getAllSeats(plan.tables);
    const swapped = swapSeatStudents(plan.tables, seats[0].seat.id, seats[1].seat.id);
    const swappedSeats = getAllSeats(swapped);
    expect(swappedSeats[0].seat.student).toBe('Bob');
    expect(swappedSeats[1].seat.student).toBe('Alice');

    const withLocked = swapped.map((t, ti) =>
      ti === 0
        ? {
            ...t,
            seats: t.seats.map((s, si) => (si === 0 ? { ...s, locked: true } : s)),
          }
        : t
    );
    const blockedSwap = swapSeatStudents(withLocked, seats[0].seat.id, seats[1].seat.id);
    expect(getAllSeats(blockedSwap)[0].seat.student).toBe('Bob');
    expect(getAllSeats(blockedSwap)[1].seat.student).toBe('Alice');
  });

  it('treats same-table seats as adjacent and resolves rules when shuffling 4-seat groups', () => {
    const students = Array.from({ length: 16 }, (_, i) => `S${i + 1}`);
    const plan = createInitialPlan(students, 'groups');

    // S1 and S2 sit at the same 4-seat group table -> apart rule violated
    const apartRule: SeatingRule = {
      id: 'r1',
      kind: 'apart',
      studentA: 'S1',
      studentB: 'S2',
    };
    expect(getRuleViolations(plan.tables, [apartRule])).toHaveLength(1);

    // Lock S3 in seat 3, shuffle with both apart and together rules
    const tablesWithLock = plan.tables.map((t, ti) =>
      ti === 0
        ? {
            ...t,
            seats: t.seats.map((s, si) => (si === 2 ? { ...s, locked: true } : s)),
          }
        : t
    );
    const togetherRule: SeatingRule = {
      id: 'r2',
      kind: 'together',
      studentA: 'S4',
      studentB: 'S5',
    };
    const shuffled = shuffleSeating(tablesWithLock, students, [apartRule, togetherRule]);

    expect(shuffled[0].seats[2].student).toBe('S3');
    expect(getRuleViolations(shuffled, [apartRule, togetherRule])).toHaveLength(0);

    const csvRows = buildSeatingExportRows(shuffled);
    expect(csvRows[2]).toEqual({
      Table: 'T1',
      Desk: '3',
      Student: 'S3',
      Locked: 'Yes',
    });
  });

  it('migrates legacy desks plan safely and maps unknown presets to custom', () => {
    const legacy = {
      preset: 'rows',
      desks: [
        { id: 'desk-1', label: '1', x: 20, y: 30, student: 'Alice', locked: true },
        { id: 'desk-2', label: '2', x: 40, y: 30, student: 'Bob', locked: false },
      ],
      rules: [],
      frontAtTop: false,
      snapToGrid: true,
    };

    const migrated = normalizeStoredPlan(legacy, ['Alice', 'Bob']);
    expect(migrated.preset).toBe('custom');
    expect(migrated.frontAtTop).toBe(false);
    expect(migrated.tables).toHaveLength(2);
    expect(migrated.tables[0].seats[0]).toMatchObject({
      student: 'Alice',
      locked: true,
    });

    const unknownPreset = normalizeStoredPlan(
      { preset: 'legacy_ushape', tables: [], rules: [] },
      ['Alice']
    );
    expect(unknownPreset.preset).toBe('custom');
  });
});

describe('SeatingPlan component', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('renders centered student names, swaps seats, locks on shuffle, and supports presets and undo', () => {
    renderSeatingPlan();

    expect(screen.getByTestId('classroom-map')).toBeInTheDocument();
    const seat1 = screen.getByTestId('seat-table-1-s1');
    const seat2 = screen.getByTestId('seat-table-2-s1');
    expect(seat1).toHaveTextContent('Student 1');
    expect(seat2).toHaveTextContent('Student 2');
    expect(seat1.className).toContain('text-center');

    // Click seat 1 then seat 2 -> swaps students
    fireEvent.click(seat1);
    fireEvent.click(seat2);
    expect(screen.getByTestId('seat-table-1-s1')).toHaveTextContent('Student 2');
    expect(screen.getByTestId('seat-table-2-s1')).toHaveTextContent('Student 1');

    // Undo restores previous order
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByTestId('seat-table-1-s1')).toHaveTextContent('Student 1');

    // Lock seat 1 via inline popover and shuffle -> Student 1 remains in seat 1
    fireEvent.click(screen.getByTestId('seat-table-1-s1'));
    fireEvent.click(screen.getByRole('button', { name: 'Lock' }));
    fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }));
    expect(screen.getByTestId('seat-table-1-s1')).toHaveTextContent('Student 1');

    // Switch through Pairs, Groups, Groups 6, and U-Shape
    fireEvent.click(screen.getByRole('button', { name: 'Pairs' }));
    expect(screen.getByTestId('seat-table-1-s1')).toBeInTheDocument();
    expect(screen.getByTestId('seat-table-1-s2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Groups' }));
    expect(screen.getByTestId('seat-table-1-s1')).toBeInTheDocument();
    expect(screen.getByTestId('seat-table-1-s4')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Groups 6' }));
    expect(screen.getByTestId('seat-table-1-s6')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'U-Shape' }));
    expect(screen.getByTestId('seat-table-1-s1')).toBeInTheDocument();

    // Flip Student View / Teacher View
    fireEvent.click(screen.getByRole('button', { name: 'Student View' }));
    expect(screen.getByRole('button', { name: 'Teacher View' })).toBeInTheDocument();

    // Unseat a student -> appears in unseated tray, Seat All restores them
    fireEvent.click(screen.getByTestId('seat-table-1-s1'));
    fireEvent.click(screen.getByRole('button', { name: 'Unseat' }));
    expect(screen.getByTestId('unseated-tray')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Seat All' }));
    expect(screen.queryByTestId('unseated-tray')).not.toBeInTheDocument();

    // Enter Edit Desks mode, add Pair (2), Group (4), Group (6), rotate, tidy, and delete table
    fireEvent.click(screen.getByRole('button', { name: 'Edit Desks' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pair (2)' }));
    expect(screen.getByRole('button', { name: 'Rotate' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Rotate' }));
    expect(screen.getByRole('button', { name: 'Delete Table' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Group (4)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Group (6)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tidy' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete Table' }));
  });
});

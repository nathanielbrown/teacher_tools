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
  buildSeatingExportRows,
  createInitialPlan,
  createTable,
  generatePresetTables,
  getAllSeats,
  getRuleViolations,
  normalizeStoredPlan,
  shuffleSeating,
  swapSeatStudents,
} from '../components/tools/classroom/SeatingPlan/layout';
import type { SeatingRule } from '../components/tools/classroom/SeatingPlan/types';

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
  it('generates single, pair (2-seat), and group (4-seat) tables across presets', () => {
    const rowsTables = generatePresetTables('rows', 28);
    expect(rowsTables).toHaveLength(28);
    expect(rowsTables.every((t) => t.kind === 'single' && t.seats.length === 1)).toBe(true);

    const pairTables = generatePresetTables('pairs', 28);
    expect(pairTables).toHaveLength(14);
    expect(pairTables.every((t) => t.kind === 'pair' && t.seats.length === 2)).toBe(true);

    const groupTables = generatePresetTables('groups', 28);
    expect(groupTables).toHaveLength(7);
    expect(groupTables.every((t) => t.kind === 'group4' && t.seats.length === 4)).toBe(true);

    expect(createTable('pair', 29, 7).seats).toHaveLength(2);
    expect(createTable('group4', 31, 8).seats).toHaveLength(4);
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

  it('migrates legacy desks plan safely via normalizeStoredPlan', () => {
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
    expect(migrated.frontAtTop).toBe(false);
    expect(migrated.tables).toHaveLength(2);
    expect(migrated.tables[0].seats[0]).toMatchObject({
      student: 'Alice',
      locked: true,
    });
  });
});

describe('SeatingPlan component', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('renders centered student names, swaps seats, locks on shuffle, and supports pair/group tables', () => {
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

    // Lock seat 1 and shuffle -> Student 2 remains in seat 1
    fireEvent.click(screen.getByTestId('seat-table-1-s1'));
    fireEvent.click(screen.getByRole('button', { name: 'Lock' }));
    fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }));
    expect(screen.getByTestId('seat-table-1-s1')).toHaveTextContent('Student 2');

    // Switch to Pairs (14 x 2-seat tables) and Groups (7 x 4-seat tables)
    fireEvent.click(screen.getByRole('button', { name: 'Pairs' }));
    expect(screen.getByTestId('seat-table-1-s1')).toBeInTheDocument();
    expect(screen.getByTestId('seat-table-1-s2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Groups' }));
    expect(screen.getByTestId('seat-table-1-s1')).toBeInTheDocument();
    expect(screen.getByTestId('seat-table-1-s4')).toBeInTheDocument();

    // Unseat a student from 4-seat table -> appears in unseated tray, Seat All restores them
    fireEvent.click(screen.getByTestId('seat-table-1-s2'));
    fireEvent.click(screen.getByRole('button', { name: 'Unseat' }));
    expect(screen.getByTestId('unseated-tray')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Seat All' }));
    expect(screen.queryByTestId('unseated-tray')).not.toBeInTheDocument();

    // Enter Edit Desks mode, add Pair (2) and Group (4) tables, and delete a table
    fireEvent.click(screen.getByRole('button', { name: 'Edit Desks' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pair (2)' }));
    expect(screen.getByRole('button', { name: 'Delete Table' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Group (4)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete Table' }));
  });
});

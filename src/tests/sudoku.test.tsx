import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { Sudoku } from '../components/tools/games/Sudoku';
import {
  generatePuzzle,
  countSolutions,
  hasConflict,
  findHintCell,
  getSudokuConfig,
} from '../components/tools/games/Sudoku/engine';

describe('Sudoku engine', () => {
  it('generates unique-solution puzzles with accurate clue counts for 4x4, 6x6, and 9x9 modes', () => {
    (
      [
        ['kid4', 4, 8],
        ['junior6', 6, 18],
        ['easy9', 9, 40],
        ['medium9', 9, 33],
        ['hard9', 9, 27],
      ] as const
    ).forEach(([mode, expectedSize, expectedClues]) => {
      const cfg = getSudokuConfig(mode);
      const { puzzle, solution } = generatePuzzle(mode);

      expect(puzzle).toHaveLength(expectedSize);
      expect(solution).toHaveLength(expectedSize);

      const clueCount = puzzle.flat().filter((v) => v !== 0).length;
      expect(clueCount).toBeGreaterThanOrEqual(expectedClues);
      expect(clueCount).toBeLessThanOrEqual(expectedClues + 4);
      expect(countSolutions(puzzle, cfg.boxRows, cfg.boxCols, 2)).toBe(1);
    });
  });

  it('detects row, column, and box conflicts and finds valid hints', () => {
    const grid = [
      [1, 2, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    expect(hasConflict(grid, 0, 2, 1, 2, 2, false)).toBe(true);
    expect(hasConflict(grid, 1, 0, 2, 2, 2, false)).toBe(true);
    expect(hasConflict(grid, 0, 3, 4, 2, 2, false)).toBe(false);

    const solution = [
      [1, 2, 3, 4],
      [3, 4, 1, 2],
      [2, 1, 4, 3],
      [4, 3, 2, 1],
    ];
    const hint = findHintCell(grid, grid, solution, { row: 0, col: 2 });
    expect(hint).toEqual({ row: 0, col: 2, value: 3 });
  });
});

describe('Sudoku component', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('rotates cell numbers on box click, supports keyboard erase and hints, and resets cleanly', async () => {
    const headerRef: { current: ReturnType<typeof useHeader> | null } = { current: null };
    const HeaderProbe = () => {
      const header = useHeader();
      headerRef.current = header;
      return <>{header.headerActions}</>;
    };

    render(
      <SettingsProvider>
        <HeaderProvider>
          <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
            <HeaderProbe />
            <Sudoku />
          </IntlProvider>
        </HeaderProvider>
      </SettingsProvider>
    );

    // Switch to 4x4 Kid mode
    fireEvent.click(screen.getByRole('button', { name: /4×4 Kid/i }));

    const emptyCell = screen.getAllByRole('button', { name: /empty$/i })[0];
    expect(emptyCell.textContent).toBe('');

    // Clicking the box rotates through 1 -> 2 -> 3 -> 4 -> ''
    fireEvent.click(emptyCell);
    expect(emptyCell.textContent).toBe('1');
    fireEvent.click(emptyCell);
    expect(emptyCell.textContent).toBe('2');
    fireEvent.click(emptyCell);
    expect(emptyCell.textContent).toBe('3');
    fireEvent.click(emptyCell);
    expect(emptyCell.textContent).toBe('4');
    fireEvent.click(emptyCell);
    expect(emptyCell.textContent).toBe('');

    // Click once to set 1, then erase via keyboard Delete
    fireEvent.click(emptyCell);
    expect(emptyCell.textContent).toBe('1');
    fireEvent.keyDown(window, { key: 'Delete' });
    expect(emptyCell.textContent).toBe('');

    // Use Hint button
    fireEvent.click(screen.getByRole('button', { name: /Hint/i }));
    expect(['1', '2', '3', '4']).toContain(emptyCell.textContent);

    // Reset clears user entries back to initial clues
    await act(async () => {
      headerRef.current?.onReset?.();
    });
    expect(emptyCell.textContent).toBe('');
  });
});

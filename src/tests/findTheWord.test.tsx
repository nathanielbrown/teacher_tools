import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MotionGlobalConfig } from 'framer-motion';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { FindTheWord } from '../components/tools/literacy/FindTheWord';
import { storage } from '@utils';

const GRID_SIZE = 12;
const SVG_CELL_SIZE = 100;
const PILL_THICKNESS = SVG_CELL_SIZE * 0.78;

const setViewportWidth = (width: number) => {
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    configurable: true,
    value: width,
  });
  act(() => {
    window.dispatchEvent(new Event('resize'));
  });
};

const renderWithProviders = (ui: React.ReactElement) =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          {ui}
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

const makeRect = (left: number, top: number, size: number): DOMRect =>
  ({
    x: left,
    y: top,
    top,
    left,
    right: left + size,
    bottom: top + size,
    width: size,
    height: size,
    toJSON: () => ({}),
  }) as DOMRect;

const cellCenter = (rect: DOMRect, r: number, c: number) => ({
  clientX: rect.left + ((c + 0.5) / GRID_SIZE) * rect.width,
  clientY: rect.top + ((r + 0.5) / GRID_SIZE) * rect.height,
});

const getLetterGridArray = (gridEl: HTMLElement): string[][] => {
  const letters = Array.from(gridEl.children)
    .filter((el) => el.tagName.toLowerCase() === 'div')
    .map((el) => el.textContent ?? '');
  const matrix: string[][] = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    matrix.push(letters.slice(r * GRID_SIZE, (r + 1) * GRID_SIZE));
  }
  return matrix;
};

const findWordPathInGrid = (
  matrix: string[][],
  word: string
): { start: { r: number; c: number }; end: { r: number; c: number } } | null => {
  const dirs = [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      for (const [dr, dc] of dirs) {
        let matched = true;
        for (let i = 0; i < word.length; i++) {
          const nr = r + i * dr;
          const nc = c + i * dc;
          if (nr < 0 || nr >= GRID_SIZE || nc < 0 || nc >= GRID_SIZE || matrix[nr][nc] !== word[i]) {
            matched = false;
            break;
          }
        }
        if (matched) {
          return {
            start: { r, c },
            end: { r: r + (word.length - 1) * dr, c: c + (word.length - 1) * dc },
          };
        }
      }
    }
  }
  return null;
};

const expectPillGeometry = (
  pill: Element,
  start: { r: number; c: number },
  end: { r: number; c: number }
) => {
  const x1 = (start.c + 0.5) * SVG_CELL_SIZE;
  const y1 = (start.r + 0.5) * SVG_CELL_SIZE;
  const x2 = (end.c + 0.5) * SVG_CELL_SIZE;
  const y2 = (end.r + 0.5) * SVG_CELL_SIZE;
  const distance = Math.hypot(x2 - x1, y2 - y1);
  const angle = Math.atan2(y2 - y1, x2 - x1) * (180 / Math.PI);
  const halfThickness = PILL_THICKNESS / 2;

  expect(Number(pill.getAttribute('x'))).toBeCloseTo(-halfThickness, 5);
  expect(Number(pill.getAttribute('y'))).toBeCloseTo(-halfThickness, 5);
  expect(Number(pill.getAttribute('width'))).toBeCloseTo(distance + PILL_THICKNESS, 5);
  expect(Number(pill.getAttribute('height'))).toBeCloseTo(PILL_THICKNESS, 5);
  expect(Number(pill.getAttribute('rx'))).toBeCloseTo(halfThickness, 5);
  expect(pill.getAttribute('transform')).toBe(`translate(${x1} ${y1}) rotate(${angle})`);
};

const startGame = async () => {
  renderWithProviders(<FindTheWord />);
  // The setup play button is the icon-only button on desktop
  const buttons = screen.getAllByRole('button');
  const playBtn = buttons.find((b) => b.className.includes('bg-dark-bg'));
  expect(playBtn).toBeDefined();
  fireEvent.click(playBtn!);
  const gridEl = await screen.findByTestId('findtheword-letter-grid');
  return gridEl;
};

describe('FindTheWord letter-area-relative selection', () => {
  const originalInnerWidth = window.innerWidth;
  const originalSetPointerCapture = Element.prototype.setPointerCapture;
  const originalReleasePointerCapture = Element.prototype.releasePointerCapture;

  beforeEach(() => {
    MotionGlobalConfig.skipAnimations = true;
    storage.clear();
    setViewportWidth(1440);
    Element.prototype.setPointerCapture = vi.fn();
    Element.prototype.releasePointerCapture = vi.fn();
  });

  afterEach(() => {
    cleanup();
    MotionGlobalConfig.skipAnimations = false;
    setViewportWidth(originalInnerWidth);
    Element.prototype.setPointerCapture = originalSetPointerCapture;
    Element.prototype.releasePointerCapture = originalReleasePointerCapture;
    vi.restoreAllMocks();
  });

  it('renders the SVG selection overlay inside the letter grid with a square 1200x1200 viewBox', async () => {
    const gridEl = await startGame();
    const overlay = screen.getByTestId('findtheword-selection-overlay');

    expect(gridEl.contains(overlay)).toBe(true);
    expect(overlay.getAttribute('viewBox')).toBe('0 0 1200 1200');
  });

  it('computes exact letter-area-relative SVG pill geometry for horizontal, upward vertical, and diagonal drags', async () => {
    const gridEl = await startGame();
    const rect = makeRect(120, 80, 480);
    vi.spyOn(gridEl, 'getBoundingClientRect').mockReturnValue(rect);

    const drags = [
      // Horizontal (left -> right)
      { start: { r: 0, c: 4 }, end: { r: 0, c: 8 } },
      // Vertical upward (bottom -> top, like MONKEY)
      { start: { r: 11, c: 4 }, end: { r: 6, c: 4 } },
      // Diagonal down-right
      { start: { r: 2, c: 1 }, end: { r: 6, c: 5 } },
    ];

    for (const { start, end } of drags) {
      fireEvent.pointerDown(gridEl, { pointerId: 1, ...cellCenter(rect, start.r, start.c) });
      fireEvent.pointerMove(gridEl, { pointerId: 1, ...cellCenter(rect, end.r, end.c) });

      const activePill = screen.getByTestId('findtheword-active-pill');
      expectPillGeometry(activePill, start, end);

      fireEvent.pointerCancel(gridEl, { pointerId: 1 });
      expect(screen.queryByTestId('findtheword-active-pill')).not.toBeInTheDocument();
    }
  });

  it('keeps found-word pills anchored and subsequent drags accurate after window resize and grid repositioning', async () => {
    const gridEl = await startGame();
    const initialRect = makeRect(120, 80, 480);
    const rectSpy = vi.spyOn(gridEl, 'getBoundingClientRect').mockReturnValue(initialRect);

    const matrix = getLetterGridArray(gridEl);
    // Find any word listed in the word bank
    const bankContainer = screen.getByText(enMessages['findtheword.label.bank']).closest('.flex-1');
    const bankWords = Array.from(bankContainer?.querySelectorAll('.overflow-y-auto > div') ?? [])
      .map((el) => el.textContent?.trim().toUpperCase() ?? '')
      .filter(Boolean);
    expect(bankWords.length).toBeGreaterThan(0);

    let chosenPath: { start: { r: number; c: number }; end: { r: number; c: number } } | null = null;
    for (const word of bankWords) {
      chosenPath = findWordPathInGrid(matrix, word);
      if (chosenPath) break;
    }
    expect(chosenPath).not.toBeNull();

    fireEvent.pointerDown(gridEl, {
      pointerId: 1,
      ...cellCenter(initialRect, chosenPath!.start.r, chosenPath!.start.c),
    });
    fireEvent.pointerMove(gridEl, {
      pointerId: 1,
      ...cellCenter(initialRect, chosenPath!.end.r, chosenPath!.end.c),
    });
    fireEvent.pointerUp(gridEl, {
      pointerId: 1,
      ...cellCenter(initialRect, chosenPath!.end.r, chosenPath!.end.c),
    });

    const foundPillBefore = screen.getByTestId('findtheword-found-pill');
    expectPillGeometry(foundPillBefore, chosenPath!.start, chosenPath!.end);
    const attrsBefore = {
      x: foundPillBefore.getAttribute('x'),
      y: foundPillBefore.getAttribute('y'),
      width: foundPillBefore.getAttribute('width'),
      height: foundPillBefore.getAttribute('height'),
      rx: foundPillBefore.getAttribute('rx'),
      transform: foundPillBefore.getAttribute('transform'),
    };

    // Simulate resizing the window and moving/resizing the letter grid area
    const resizedRect = makeRect(24, 190, 312);
    rectSpy.mockReturnValue(resizedRect);
    setViewportWidth(800);

    const foundPillAfter = screen.getByTestId('findtheword-found-pill');
    expect({
      x: foundPillAfter.getAttribute('x'),
      y: foundPillAfter.getAttribute('y'),
      width: foundPillAfter.getAttribute('width'),
      height: foundPillAfter.getAttribute('height'),
      rx: foundPillAfter.getAttribute('rx'),
      transform: foundPillAfter.getAttribute('transform'),
    }).toEqual(attrsBefore);

    // Subsequent pointer drag maps accurately to the resized letter grid rect
    const newStart = { r: 1, c: 9 };
    const newEnd = { r: 5, c: 9 };
    fireEvent.pointerDown(gridEl, {
      pointerId: 2,
      ...cellCenter(resizedRect, newStart.r, newStart.c),
    });
    fireEvent.pointerMove(gridEl, {
      pointerId: 2,
      ...cellCenter(resizedRect, newEnd.r, newEnd.c),
    });

    const activePillAfter = screen.getByTestId('findtheword-active-pill');
    expectPillGeometry(activePillAfter, newStart, newEnd);
  });
});

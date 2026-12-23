import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act, within, cleanup } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { Users } from 'lucide-react';
import { MotionGlobalConfig } from 'framer-motion';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { ToolPanel, ModalDialog, ListManagerPanel, AnalogueClock } from '@shared';
import { Sudoku } from '../components/tools/games/Sudoku';
import { BridgeCrossing } from '../components/tools/games/BridgeCrossing';
import { EmojiMatch } from '../components/tools/games/EmojiMatch';
import { PoolGame } from '../components/tools/games/PoolGame';
import { getTablePoint, TABLE_WIDTH, TABLE_HEIGHT } from '../components/tools/games/PoolGame/physics';
import { Crossword } from '../components/tools/literacy/Crossword';
import { LetterTracing } from '../components/tools/literacy/LetterTracing';
import { TimesTable } from '../components/tools/math/TimesTable';
import { FoldingNets } from '../components/tools/math/FoldingNets';
import { Graph } from '../components/tools/math/Graph';
import { BinaryNumbers } from '../components/tools/math/BinaryNumbers';
import { TellingTime } from '../components/tools/math/TellingTime';
import { InkDiffusion } from '../components/tools/science/InkDiffusion';
import { PeriodicTable } from '../components/tools/science/PeriodicTable';
import { RayOptics } from '../components/tools/science/RayOptics';
import { Tournaments } from '../components/tools/classroom/Tournaments';
import { EmotionPicker } from '../components/tools/classroom/EmotionPicker';
import { ColourPicker } from '../components/tools/creative/ColourPicker';
import { HigherOrLower } from '../components/tools/games/HigherOrLower';
import { storage } from '@utils';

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

const HeaderHost: React.FC = () => {
  const { headerActions, hasConfig, isConfigOpen, setIsConfigOpen } = useHeader();
  return (
    <div>
      <div data-testid="header-actions">{headerActions}</div>
      {hasConfig && (
        <button
          type="button"
          data-testid="toggle-config"
          onClick={() => setIsConfigOpen(!isConfigOpen)}
        >
          Toggle Config
        </button>
      )}
    </div>
  );
};

describe('Mobile & touch interface regressions', () => {
  const originalInnerWidth = window.innerWidth;

  beforeEach(() => {
    MotionGlobalConfig.skipAnimations = true;
    storage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    MotionGlobalConfig.skipAnimations = false;
    setViewportWidth(originalInnerWidth);
    vi.restoreAllMocks();
  });

  it('ToolPanel caps scale at 1:1 on tablet/mobile (<1024px) when fluid', () => {
    setViewportWidth(768);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: 740,
      bottom: 900,
      width: 740,
      height: 900,
      toJSON: () => ({}),
    } as DOMRect);

    let container!: HTMLElement;
    act(() => {
      const rendered = renderWithProviders(
        <ToolPanel baseWidth={440} baseHeight={800} fluid padding={20}>
          <div data-testid="tp-content">Content</div>
        </ToolPanel>
      );
      container = rendered.container;
    });

    const scaled = container.querySelector('.glass-card > div.z-10') as HTMLElement | null;
    expect(scaled).not.toBeNull();
    expect(scaled?.style.transform).toBe('scale(1)');
    expect(scaled?.style.width).toBe('720px');
  });

  it('ModalDialog renders via portal into document.body outside scaled container', () => {
    const { container } = renderWithProviders(
      <div data-testid="scaled-parent" style={{ transform: 'scale(0.5)' }}>
        <ModalDialog isOpen onClose={() => {}} title="Portal Test">
          <div data-testid="modal-body-content">Hello Portal</div>
        </ModalDialog>
      </div>
    );

    const scaledParent = screen.getByTestId('scaled-parent');
    const modalContent = screen.getByTestId('modal-body-content');

    expect(scaledParent.contains(modalContent)).toBe(false);
    expect(document.body.contains(modalContent)).toBe(true);
    expect(container.contains(modalContent)).toBe(false);
  });

  it('ListManagerPanel shows fullscreen mobile overlay and working close button even when hideClose is true', () => {
    setViewportWidth(375);
    const onClose = vi.fn();

    renderWithProviders(
      <ListManagerPanel
        isOpen
        hideClose
        onClose={onClose}
        icon={Users}
        title="Students"
        selectLabel="Class"
        selectedId="c1"
        onSelectChange={() => {}}
        options={[{ id: 'c1', name: 'Class 1' }]}
        sortLabel="Sort"
        shuffleLabel="Shuffle"
        itemsLabel="Names"
        items={['Alice', 'Bob']}
        onItemsChange={() => {}}
        placeholder="Names"
      />
    );

    const closeBtn = screen.getByRole('button', { name: 'Close' });
    expect(closeBtn).toBeInTheDocument();
    expect(closeBtn.className).toContain('lg:hidden');
    fireEvent.click(closeBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Sudoku on-screen number pad enters digits and clears selected empty cell', () => {
    setViewportWidth(375);
    renderWithProviders(<Sudoku />);

    const emptyCell = screen.getAllByRole('button', { name: /empty$/i })[0];
    fireEvent.click(emptyCell);
    // Box click cycles empty -> 1
    expect(emptyCell.textContent).toBe('1');

    // Direct entry via on-screen number pad sets exact digit
    fireEvent.click(screen.getByRole('button', { name: 'Set 4' }));
    expect(emptyCell.textContent).toBe('4');

    // Clear button resets cell back to empty
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(emptyCell.textContent).toBe('');
  });

  it('Crossword hidden input onChange enters a single letter without double-firing', async () => {
    setViewportWidth(375);
    const { container } = renderWithProviders(<Crossword />);

    fireEvent.click(screen.getByRole('button', { name: /Make Puzzle/i }));

    const hiddenInput = screen.getByLabelText('Crossword letter input') as HTMLInputElement;
    // Wait for AnimatePresence transition, then select the first clue button to focus its starting cell
    const clueButtons = await screen.findAllByRole('button', { name: /1\.\s*\?\?\?/i });
    fireEvent.click(clueButtons[0]);

    const selectedCellEl = Array.from(container.querySelectorAll('div')).find((el) =>
      el.className.includes('ring-indigo-600')
    );
    expect(selectedCellEl).toBeDefined();
    expect(selectedCellEl?.className).toContain('bg-surface');
    expect(selectedCellEl?.className).not.toContain('bg-primary/5');

    fireEvent.change(hiddenInput, { target: { value: 'k' } });
    expect(hiddenInput.value).toBe('');

    const gridCells = Array.from(container.querySelectorAll('div')).filter(
      (el) => el.className.includes('text-2xl font-black') && el.textContent?.includes('K')
    );
    expect(gridCells).toHaveLength(1);
  });

  it('TimesTable renders MathNumpad on mobile and submits an answer', () => {
    setViewportWidth(375);
    renderWithProviders(<TimesTable />);

    // Pick table 2 row button (not the MathNumpad digit button)
    const twoButtons = screen.getAllByRole('button', { name: '2' });
    const tableTwoBtn = twoButtons.find((b) => !b.className.includes('min-h-[52px]')) ?? twoButtons[0];
    fireEvent.click(tableTwoBtn);

    // Scope assertions to the MathNumpad grid (distinct from the Mastery Table buttons)
    const numpad = screen
      .getAllByRole('button', { name: '4' })
      .find((b) => b.className.includes('min-h-[52px]'))
      ?.closest('.grid-cols-3');
    expect(numpad).not.toBeNull();
    const pad = within(numpad as HTMLElement);
    expect(pad.getByRole('button', { name: '9' })).toBeInTheDocument();
    fireEvent.click(pad.getByRole('button', { name: '4' }));
    const submitBtn = pad
      .getAllByRole('button')
      .find((b) => /submit|check|enter|ok/i.test(b.getAttribute('aria-label') || b.textContent || ''));
    expect(submitBtn).toBeDefined();
    expect(submitBtn).not.toBeDisabled();
    fireEvent.click(submitBtn!);
  });

  it('InkDiffusion toggling Settings drawer on mobile preserves the simulation stage', () => {
    setViewportWidth(375);
    const { container } = renderWithProviders(
      <>
        <HeaderHost />
        <InkDiffusion />
      </>
    );

    const canvasesBefore = container.querySelectorAll('canvas');
    expect(canvasesBefore.length).toBeGreaterThanOrEqual(2);
    const firstCanvasRef = canvasesBefore[0];

    fireEvent.click(screen.getByTestId('toggle-config'));

    // Stage remains mounted (same canvas node instance) while Settings is open
    const canvasesAfter = container.querySelectorAll('canvas');
    expect(canvasesAfter.length).toBeGreaterThanOrEqual(2);
    expect(canvasesAfter[0]).toBe(firstCanvasRef);

    // Mobile layout fits on a single screen without scrolling, with side-by-side container-queried beakers
    const stage = screen.getByTestId('inkdiffusion-stage');
    expect(stage.className).toContain('overflow-hidden');
    expect(stage.className).not.toContain('overflow-y-auto');

    const beakersRow = screen.getByTestId('inkdiffusion-beakers');
    expect(beakersRow.className).toContain('flex-row');
    expect(beakersRow.className).not.toContain('flex-col');

    const beakerStages = screen.getAllByTestId('inkdiffusion-beaker-stage');
    expect(beakerStages).toHaveLength(2);
    beakerStages.forEach((beakerStage) => {
      expect(beakerStage.className).toContain('flex-1');
      expect(beakerStage.className).toContain('min-h-0');
      expect(beakerStage.style.containerType).toBe('size');
    });
  });

  it('Tournaments on mobile starts with class roster closed and toggles open/closed', async () => {
    setViewportWidth(375);
    renderWithProviders(
      <>
        <HeaderHost />
        <Tournaments />
      </>
    );

    // Roster panel is closed initially on mobile
    expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();

    // Header toggle opens roster panel
    const toggleBtn = screen.getByRole('button', { name: 'Toggle class roster' });
    fireEvent.click(toggleBtn);
    const closeBtn = screen.getByRole('button', { name: 'Close' });
    expect(closeBtn).toBeInTheDocument();

    // Close button closes roster panel again (wait for AnimatePresence exit)
    fireEvent.click(closeBtn);
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
    });
  });

  it('FoldingNets zoom in, zoom out, and reset buttons update scale label cleanly', () => {
    setViewportWidth(375);
    renderWithProviders(<FoldingNets />);

    const resetBtn = screen.getByRole('button', { name: 'Reset zoom' });
    expect(resetBtn).toHaveTextContent('100%');

    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(resetBtn).toHaveTextContent('120%');

    fireEvent.click(screen.getByRole('button', { name: 'Zoom out' }));
    expect(resetBtn).toHaveTextContent('100%');

    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(resetBtn).toHaveTextContent('140%');

    fireEvent.click(resetBtn);
    expect(resetBtn).toHaveTextContent('100%');
  });

  it('PeriodicTable mobile zoom buttons scale the grid cleanly', () => {
    setViewportWidth(375);
    renderWithProviders(<PeriodicTable />);

    const resetBtn = screen.getByRole('button', { name: 'Reset table zoom' });
    expect(resetBtn).toHaveTextContent('100%');

    fireEvent.click(screen.getByRole('button', { name: 'Zoom in table' }));
    expect(resetBtn).toHaveTextContent('115%');

    fireEvent.click(screen.getByRole('button', { name: 'Zoom out table' }));
    expect(resetBtn).toHaveTextContent('100%');

    fireEvent.click(screen.getByRole('button', { name: 'Zoom out table' }));
    expect(resetBtn).toHaveTextContent('85%');

    fireEvent.click(resetBtn);
    expect(resetBtn).toHaveTextContent('100%');

    // Compact single-screen mobile layout assertions
    const stage = screen.getByTestId('periodictable-stage');
    expect(stage.className).toContain('overflow-hidden');
    expect(stage.className).not.toContain('overflow-y-auto');

    const categories = screen.getByTestId('periodictable-categories');
    expect(categories.className).toContain('flex-nowrap');

    const inspector = screen.getByTestId('element-inspector');
    expect(inspector.className).toContain('p-2');
    const detailsRow = inspector.querySelector('.flex.items-center.gap-2');
    expect(detailsRow).not.toBeNull();
    expect(detailsRow?.className).not.toContain('flex-col');
  });

  it('AnalogueClock shows touch callout while dragging a hand and hides it on pointerUp', () => {
    vi.spyOn(SVGElement.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: 320,
      bottom: 320,
      width: 320,
      height: 320,
      toJSON: () => ({}),
    } as DOMRect);

    renderWithProviders(
      <AnalogueClock hours={3} minutes={15} interactive onChange={() => {}} />
    );

    const svg = screen.getByTestId('practice-clock');
    const minuteHand = screen.getByTestId('clock-minute-hand');

    expect(screen.queryByTestId('clock-touch-callout')).not.toBeInTheDocument();

    fireEvent.pointerDown(minuteHand, {
      pointerType: 'touch',
      pointerId: 1,
      clientX: 248,
      clientY: 160,
    });
    expect(screen.getByTestId('clock-touch-callout')).toHaveTextContent('3:15');

    fireEvent.pointerUp(svg, { pointerType: 'touch', pointerId: 1 });
    expect(screen.queryByTestId('clock-touch-callout')).not.toBeInTheDocument();
  });

  it('Graph shows touch callout during touch pointerDown/Move and plots point on pointerUp', () => {
    setViewportWidth(375);
    vi.spyOn(SVGElement.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: 1000,
      bottom: 1000,
      width: 1000,
      height: 1000,
      toJSON: () => ({}),
    } as DOMRect);

    renderWithProviders(<Graph />);

    // Select the main graph SVG with viewBox "0 0 1000 1000"
    const graphSvg = Array.from(document.querySelectorAll('svg')).find(
      (el) => el.getAttribute('viewBox') === '0 0 1000 1000'
    );
    expect(graphSvg).toBeDefined();
    const targetSvg = graphSvg!;

    expect(screen.queryByTestId('graph-touch-callout')).not.toBeInTheDocument();

    // At viewBox 1000x1000, center (500,500) is (0,0), inner size 880, range 10 -> 44px per unit
    fireEvent.pointerDown(targetSvg, {
      pointerType: 'touch',
      pointerId: 1,
      clientX: 500 + 44 * 3,
      clientY: 500 - 44 * 2,
    });
    expect(screen.getByTestId('graph-touch-callout')).toHaveTextContent('(3, 2)');

    fireEvent.pointerMove(targetSvg, {
      pointerType: 'touch',
      pointerId: 1,
      clientX: 500 + 44 * 4,
      clientY: 500 - 44 * 5,
    });
    expect(screen.getByTestId('graph-touch-callout')).toHaveTextContent('(4, 5)');

    fireEvent.pointerUp(targetSvg, {
      pointerType: 'touch',
      pointerId: 1,
      clientX: 500 + 44 * 4,
      clientY: 500 - 44 * 5,
    });
    expect(screen.queryByTestId('graph-touch-callout')).not.toBeInTheDocument();
    expect(screen.getByDisplayValue('(4, 5)')).toBeInTheDocument();
  });

  it('LetterTracing keeps Check button in non-scrolling stage and collapses Mastery on mobile', async () => {
    setViewportWidth(375);
    const { unmount } = renderWithProviders(<LetterTracing />);

    // Tracing stage uses container-queried flexible sizing and does not vertically scroll
    const canvasStage = screen.getByTestId('lettertracing-canvas-stage');
    expect(canvasStage.className).toContain('flex-1');
    expect(canvasStage.className).toContain('min-h-0');
    expect(canvasStage.style.containerType).toBe('size');

    const checkBtn = screen.getByRole('button', { name: 'Check' });
    const stageInner = canvasStage.parentElement;
    expect(stageInner).not.toBeNull();
    expect(stageInner?.className).toContain('overflow-hidden');
    expect(stageInner?.contains(checkBtn)).toBe(true);

    // Mastery starts collapsed on mobile
    const masteryToggle = screen.getByRole('button', { name: /Mastery/i });
    expect(masteryToggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: 'B' })).not.toBeInTheDocument();

    // Opening Mastery shows the sheet and letter grid; selecting a letter closes it
    fireEvent.click(masteryToggle);
    expect(masteryToggle).toHaveAttribute('aria-expanded', 'true');
    const closeBtn = screen.getByRole('button', { name: 'Close' });
    expect(closeBtn).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'B' }));

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
    });
    expect(screen.getByText(/Letter:\s*B/)).toBeInTheDocument();

    // Re-opening Mastery and clicking Close dismisses the overlay
    fireEvent.click(screen.getByRole('button', { name: /Mastery/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
    });

    unmount();

    // On desktop, Mastery letter grid renders immediately alongside the canvas without mobile toggle
    setViewportWidth(1440);
    renderWithProviders(<LetterTracing />);
    expect(screen.getByRole('button', { name: 'B' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mastery/i })).not.toBeInTheDocument();
  });

  it('PoolGame getTablePoint maps screen coordinates accurately when rotated -90deg', () => {
    const fakeEl = {
      getBoundingClientRect: () => ({
        x: 0,
        y: 0,
        left: 0,
        top: 0,
        right: 200,
        bottom: 400,
        width: 200,
        height: 400,
        toJSON: () => ({}),
      }),
    } as HTMLElement;

    expect(getTablePoint(0, 0, fakeEl, true)).toEqual({ x: TABLE_WIDTH, y: 0 });
    expect(getTablePoint(200, 400, fakeEl, true)).toEqual({ x: 0, y: TABLE_HEIGHT });
    expect(getTablePoint(100, 200, fakeEl, true)).toEqual({
      x: TABLE_WIDTH / 2,
      y: TABLE_HEIGHT / 2,
    });

    // Dragging downward on screen decreases table X so cue ball shoots upward into the rack
    const startPt = getTablePoint(100, 200, fakeEl, true);
    const draggedDownPt = getTablePoint(100, 300, fakeEl, true);
    expect(draggedDownPt.x).toBeLessThan(startPt.x);
    expect(draggedDownPt.y).toBe(startPt.y);
  });

  it('PoolGame rotates -90deg and scales to fit 100% on portrait mobile, stays horizontal on desktop', () => {
    setViewportWidth(375);
    const rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 340,
      bottom: 560,
      width: 340,
      height: 560,
      toJSON: () => ({}),
    } as DOMRect);

    const { unmount } = renderWithProviders(<PoolGame />);
    const mobileTable = screen.getByTestId('pool-table');
    expect(mobileTable).toHaveAttribute('data-rotated', 'true');
    expect(mobileTable.style.transform).toContain('rotate(-90deg)');

    const scaleMatch = mobileTable.style.transform.match(/scale\(([0-9.]+)\)/);
    expect(scaleMatch).not.toBeNull();
    const scale = parseFloat(scaleMatch![1]);
    expect(scale).toBeGreaterThan(0);
    expect(480 * scale).toBeLessThanOrEqual(340 + 0.001);
    expect(880 * scale).toBeLessThanOrEqual(560 + 0.001);

    unmount();

    // Desktop landscape viewport remains unrotated
    setViewportWidth(1440);
    rectSpy.mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 1060,
      bottom: 640,
      width: 1060,
      height: 640,
      toJSON: () => ({}),
    } as DOMRect);

    renderWithProviders(<PoolGame />);
    const desktopTable = screen.getByTestId('pool-table');
    expect(desktopTable).toHaveAttribute('data-rotated', 'false');
    expect(desktopTable.style.transform).not.toContain('rotate(-90deg)');
  });

  it('RayOptics uses a compact single-screen layout on mobile', () => {
    setViewportWidth(375);
    renderWithProviders(<RayOptics />);

    expect(screen.getByTestId('rayoptics-stage').className).toContain('overflow-hidden');
    expect(screen.getByTestId('rayoptics-elements').className).toContain('flex-nowrap');
    expect(screen.getByTestId('virtual-viewer').className).toContain('flex-row');
    expect(screen.getByTestId('rayoptics-readouts').className).toContain('grid-cols-5');
  });

  it('BinaryNumbers renders a compact single-row Challenge mode with compact numpad on mobile', () => {
    setViewportWidth(375);
    vi.spyOn(Math, 'random').mockReturnValue(0.2);

    renderWithProviders(
      <>
        <HeaderHost />
        <BinaryNumbers />
      </>
    );

    fireEvent.change(screen.getByLabelText('Mode'), { target: { value: 'challenge' } });

    expect(screen.getByTestId('binarynumbers-stage').className).toContain('overflow-hidden');
    expect(screen.getByTestId('binarynumbers-bits').className).toContain('grid-cols-8');

    const stats = screen.getByTestId('binarynumbers-challenge-stats');
    expect(stats).toHaveTextContent('Q1');
    expect(stats).toHaveTextContent('Lv 1');
    expect(stats).toHaveTextContent('0 pts');

    const fiveBtn = screen.getByRole('button', { name: '5' });
    expect(fiveBtn.className).toContain('min-h-[38px]');
    fireEvent.click(fiveBtn);
    expect(screen.getByTestId('binarynumbers-decimal-value')).toHaveTextContent('5');
  });

  it('TellingTime keeps a fixed-height feedback/action slot and non-scrolling stage during mobile play', () => {
    setViewportWidth(375);
    const { unmount } = renderWithProviders(<TellingTime />);

    // Read mode
    fireEvent.click(screen.getByRole('button', { name: /Start Practice/i }));
    expect(screen.getByTestId('tellingtime-stage').className).toContain('overflow-hidden');
    expect(screen.getByTestId('tellingtime-playing').className).toContain('justify-start');

    const readSlot = screen.getByTestId('time-feedback-slot');
    expect(readSlot.className).toContain('min-h-[68px]');
    expect(screen.queryByTestId('time-feedback-banner')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('time-choice-0'));
    const readBanner = screen.getByTestId('time-feedback-banner');
    expect(readSlot.contains(readBanner)).toBe(true);

    unmount();

    // Set mode: Check Time swaps in-place with feedback banner inside the same slot
    renderWithProviders(<TellingTime />);
    fireEvent.click(screen.getByRole('button', { name: /Set the Clock/i }));
    fireEvent.click(screen.getByRole('button', { name: /Start Practice/i }));

    const setSlot = screen.getByTestId('time-feedback-slot');
    const checkBtn = screen.getByRole('button', { name: /Check Time/i });
    expect(setSlot.contains(checkBtn)).toBe(true);

    fireEvent.click(checkBtn);
    const setBanner = screen.getByTestId('time-feedback-banner');
    expect(setSlot.contains(setBanner)).toBe(true);
  });

  it('EmojiMatch Easy fits on one mobile screen with larger emoji cards', () => {
    setViewportWidth(375);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: 340,
      bottom: 411,
      width: 340,
      height: 411,
      toJSON: () => ({}),
    } as DOMRect);

    renderWithProviders(<EmojiMatch />);

    fireEvent.click(screen.getByRole('button', { name: /Easy/i }));

    expect(screen.getByTestId('memory-match-stage').className).toContain('overflow-hidden');

    const gridStage = screen.getByTestId('memory-match-grid-stage');
    expect(gridStage.className).toContain('flex-1');
    expect(gridStage.className).toContain('min-h-0');

    const grid = screen.getByTestId('memory-match-grid');
    expect(grid.style.gridTemplateColumns).toBe('repeat(2, minmax(0, 1fr))');
    // Math.floor(((411 - 24) / 4) * 2 + 8) === 201
    expect(grid.style.width).toBe('201px');

    const cardButtons = screen.getAllByRole('button', { name: /^Card \d+$/ });
    expect(cardButtons).toHaveLength(8);
    expect(cardButtons[0].innerHTML).toContain('text-6xl');
  });

  it('BridgeCrossing renders passenger items as side-by-side squares on one mobile screen', () => {
    setViewportWidth(375);
    vi.useFakeTimers();

    try {
      renderWithProviders(<BridgeCrossing />);

      expect(screen.getByTestId('bridgecrossing-stage').className).toContain('overflow-hidden');

      const leftItems = screen.getByTestId('bridge-bank-items-left');
      const rightItems = screen.getByTestId('bridge-bank-items-right');
      expect(leftItems.className).toContain('grid-cols-3');
      expect(rightItems.className).toContain('grid-cols-3');

      const foxBtn = within(leftItems).getByRole('button', { name: /Fox/i });
      const chickenBtn = within(leftItems).getByRole('button', { name: /Chicken/i });
      const foodBtn = within(leftItems).getByRole('button', { name: /Food/i });
      expect(foxBtn.className).toContain('aspect-square');
      expect(chickenBtn.className).toContain('aspect-square');
      expect(foodBtn.className).toContain('aspect-square');

      fireEvent.click(chickenBtn);
      expect(within(chickenBtn).getByText('Ready')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /Cross Bridge/i }));
      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(within(rightItems).getByRole('button', { name: /Chicken/i })).toBeInTheDocument();
      expect(within(leftItems).queryByRole('button', { name: /Chicken/i })).not.toBeInTheDocument();
      expect(screen.getByText('Crossings').nextElementSibling).toHaveTextContent('1');
    } finally {
      vi.useRealTimers();
    }
  });

  it('EmotionPicker keeps intrinsic group heights on mobile without overlapping and toggles result view', async () => {
    setViewportWidth(375);
    renderWithProviders(<EmotionPicker />);

    const grid = screen.getByTestId('emotionpicker-grid');
    const gridClasses = grid.className.split(/\s+/);
    expect(gridClasses).toContain('shrink-0');
    expect(gridClasses).not.toContain('min-h-0');
    expect(gridClasses).toContain('lg:min-h-0');

    ['happy', 'calm', 'big', 'body'].forEach((groupId) => {
      const group = screen.getByTestId(`emotion-group-${groupId}`);
      expect(group.className.split(/\s+/)).not.toContain('min-h-0');
    });

    fireEvent.click(screen.getByRole('button', { name: /Overwhelmed/i }));
    await waitFor(() => {
      expect(screen.getByTestId('emotionpicker-result')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Change/i }));
    await waitFor(() => {
      expect(screen.getByTestId('emotionpicker-grid')).toBeInTheDocument();
    });
  });

  it('ColourPicker fits swatches and color info cards on a single mobile screen', () => {
    setViewportWidth(375);
    renderWithProviders(<ColourPicker />);

    expect(screen.getByTestId('colourpicker-stage').className).toContain('overflow-hidden');

    const grid = screen.getByTestId('colourpicker-grid');
    expect(grid.className).toContain('grid-cols-10');

    const controls = screen.getByTestId('colourpicker-controls');
    expect(controls.className).toContain('grid-cols-2');

    const nameCard = screen.getByTestId('colourpicker-card-name');
    const hexCard = screen.getByTestId('colourpicker-card-hex');
    const rgbCard = screen.getByTestId('colourpicker-card-rgb');
    expect(nameCard.className).toContain('col-span-2');
    expect(hexCard.className).toContain('col-span-1');
    expect(rgbCard.className).toContain('col-span-1');

    const swatches = within(grid).getAllByRole('button');
    expect(swatches).toHaveLength(50);

    const targetSwatch = swatches[10];
    const ariaLabel = targetSwatch.getAttribute('aria-label') ?? '';
    const match = /^(.+) \((#[0-9A-Fa-f]{6})\)$/.exec(ariaLabel);
    expect(match).not.toBeNull();
    const [, expectedName, expectedHex] = match!;
    const r = parseInt(expectedHex.slice(1, 3), 16);
    const g = parseInt(expectedHex.slice(3, 5), 16);
    const b = parseInt(expectedHex.slice(5, 7), 16);

    fireEvent.click(targetSwatch);
    expect(nameCard).toHaveTextContent(expectedName);
    expect(hexCard).toHaveTextContent(expectedHex);
    expect(rgbCard).toHaveTextContent(`${r}, ${g}, ${b}`);
  });

  it('HigherOrLower keeps dynamic hint text and playing view compact on mobile', async () => {
    setViewportWidth(375);
    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0.79); // target = 80 for range 100

    try {
      renderWithProviders(<HigherOrLower />);

      fireEvent.click(screen.getByRole('button', { name: '100' }));

      await waitFor(() => {
        expect(screen.getByLabelText(/Guess\?/i)).toBeInTheDocument();
      });

      const heading = document.getElementById('guess-input-label');
      const headingClasses = (heading?.className ?? '').split(/\s+/);
      expect(headingClasses).toContain('text-2xl');
      expect(headingClasses).not.toContain('text-6xl');

      const input = screen.getByLabelText(/Guess\?/i);
      fireEvent.change(input, { target: { value: '50' } });
      fireEvent.click(screen.getByRole('button', { name: /^Guess$/i }));

      const hint = screen.getByTestId('higherorlower-hint');
      const hintClasses = hint.className.split(/\s+/);
      expect(hint).toHaveTextContent('Higher than 50');
      expect(hintClasses).toContain('text-lg');
      expect(hintClasses).not.toContain('text-5xl');
    } finally {
      randomSpy.mockRestore();
    }
  });
});

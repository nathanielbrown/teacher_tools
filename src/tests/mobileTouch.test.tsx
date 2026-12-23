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
import { Crossword } from '../components/tools/literacy/Crossword';
import { TimesTable } from '../components/tools/math/TimesTable';
import { FoldingNets } from '../components/tools/math/FoldingNets';
import { Graph } from '../components/tools/math/Graph';
import { InkDiffusion } from '../components/tools/science/InkDiffusion';
import { PeriodicTable } from '../components/tools/science/PeriodicTable';
import { Tournaments } from '../components/tools/classroom/Tournaments';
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
});

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React, { useRef } from 'react';
import { IntlProvider } from 'react-intl';
import { Star } from 'lucide-react';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import {
  ChallengeBar,
  HelpSteps,
  MemoryMatchGame,
  SegmentedControl,
  SettingsSection,
  ThemeIcon,
  ToolCard,
  ToolPanel,
  ToolShell,
} from '@shared';
import {
  useChallengeProgress,
  useElementSize,
  useSelectedClass,
  useWheelSpin,
} from '@hooks';
import { downloadCanvasPng, readFileAsText, storage } from '@utils';
import { STORAGE_KEYS } from '@data/storageKeys';

const withProviders = (ui: React.ReactElement) => (
  <SettingsProvider>
    <HeaderProvider>
      <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
        {ui}
      </IntlProvider>
    </HeaderProvider>
  </SettingsProvider>
);

describe('Shared Refactors', () => {
  beforeEach(() => {
    storage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders HelpSteps using prefix + stepCount shorthand', () => {
    render(
      <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
        <HelpSteps prefix="groupmaker" stepCount={4} />
      </IntlProvider>
    );

    expect(screen.getByText(enMessages['groupmaker.help.title'])).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
  });

  it('suppresses empty HelpSteps heading when title=""', () => {
    const { container } = render(
      <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
        <HelpSteps prefix="colourHunt" stepCount={4} title="" />
      </IntlProvider>
    );
    expect(container.querySelector('h3')).toBeNull();
  });

  it('renders SettingsSection label and children', () => {
    render(
      <SettingsSection label="Difficulty">
        <button type="button">Easy</button>
      </SettingsSection>
    );

    expect(screen.getByText('Difficulty')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Easy' })).toBeInTheDocument();
  });

  it('renders SegmentedControl options, marks active, and triggers onChange', () => {
    const onChange = vi.fn();
    render(
      <SegmentedControl<'a' | 'b'>
        value="a"
        onChange={onChange}
        options={[
          { value: 'a', label: 'Mode A' },
          { value: 'b', label: 'Mode B' },
        ]}
      />
    );

    const btnA = screen.getByRole('button', { name: 'Mode A' });
    const btnB = screen.getByRole('button', { name: 'Mode B' });
    expect(btnA.className).toContain('bg-primary');
    expect(btnB.className).not.toContain('bg-primary');

    fireEvent.click(btnB);
    expect(onChange).toHaveBeenCalledWith('b');
  });

  it('downloadCanvasPng returns false when canvas is missing or lacks toDataURL', () => {
    expect(downloadCanvasPng(null, 'test.png')).toBe(false);
    expect(downloadCanvasPng(undefined, 'test.png')).toBe(false);
    expect(downloadCanvasPng({} as HTMLCanvasElement, 'test.png')).toBe(false);
  });

  it('downloadCanvasPng triggers download when canvas supports toDataURL', () => {
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const canvas = { toDataURL: vi.fn().mockReturnValue('data:image/png;base64,abc') } as unknown as HTMLCanvasElement;

    expect(downloadCanvasPng(canvas, 'snap.png')).toBe(true);
    expect(canvas.toDataURL).toHaveBeenCalledWith('image/png');
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  it('readFileAsText resolves text content from a File', async () => {
    const file = new File(['hello,world'], 'test.csv', { type: 'text/csv' });
    await expect(readFileAsText(file)).resolves.toBe('hello,world');
  });

  it('useElementSize measures element bounding rect', () => {
    const Harness = () => {
      const ref = useRef<HTMLDivElement>(null);
      const size = useElementSize(ref, { width: 10, height: 20 });
      return (
        <div ref={ref} data-testid="box">
          {size.width}x{size.height}
        </div>
      );
    };

    render(<Harness />);
    expect(screen.getByTestId('box')).toHaveTextContent('0x0');
  });

  it('ToolShell renders children, registers header, and toggles SettingsPanel', () => {
    const onReset = vi.fn();
    const ToggleBtn = () => {
      const { setIsConfigOpen, isConfigOpen, onReset: headerReset } = useHeader();
      return (
        <>
          <button type="button" onClick={() => setIsConfigOpen(!isConfigOpen)}>
            Toggle Config
          </button>
          <button type="button" onClick={() => headerReset?.()}>
            Trigger Reset
          </button>
        </>
      );
    };

    render(
      withProviders(
        <ToolShell
          help={<HelpSteps prefix="groupmaker" stepCount={4} />}
          onReset={onReset}
          settings={<div>Settings Body</div>}
        >
          <div>Tool Content</div>
          <ToggleBtn />
        </ToolShell>
      )
    );

    expect(screen.getByText('Tool Content')).toBeInTheDocument();
    expect(screen.queryByText('Settings Body')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Toggle Config' }));
    expect(screen.getByText('Settings Body')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Trigger Reset' }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('useSelectedClass resolves default class and updates selectedClassId', () => {
    const Harness = () => {
      const { classes, activeClassId, setSelectedClassId, students } = useSelectedClass({
        storageKey: 'test_selected_class',
      });
      return (
        <div>
          <span data-testid="class-id">{activeClassId}</span>
          <span data-testid="student-count">{students.length}</span>
          <button type="button" onClick={() => setSelectedClassId(classes[classes.length - 1]?.id ?? 'custom')}>
            Switch
          </button>
        </div>
      );
    };

    render(withProviders(<Harness />));
    expect(screen.getByTestId('class-id').textContent).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Switch' }));
    expect(screen.getByTestId('class-id').textContent).toBeTruthy();
  });

  it('useChallengeProgress tracks solved challenges and wraps navigation', () => {
    const challenges = [{ id: 'c1', label: 'One' }, { id: 'c2', label: 'Two' }];
    const Harness = () => {
      const [solved, setSolved] = React.useState(false);
      const cp = useChallengeProgress({
        challenges,
        storageKey: 'test_challenge_progress',
        isActive: true,
        isSolved: solved,
      });
      return (
        <div>
          <span data-testid="active">{cp.activeChallenge.id}</span>
          <span data-testid="count">{cp.completedCount}</span>
          <button type="button" onClick={() => setSolved(true)}>Solve</button>
          <button type="button" onClick={cp.nextChallenge}>Next</button>
          <button type="button" onClick={cp.prevChallenge}>Prev</button>
        </div>
      );
    };

    render(withProviders(<Harness />));
    expect(screen.getByTestId('active')).toHaveTextContent('c1');
    expect(screen.getByTestId('count')).toHaveTextContent('0');

    fireEvent.click(screen.getByRole('button', { name: 'Solve' }));
    expect(screen.getByTestId('count')).toHaveTextContent('1');

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByTestId('active')).toHaveTextContent('c2');

    fireEvent.click(screen.getByRole('button', { name: 'Prev' }));
    expect(screen.getByTestId('active')).toHaveTextContent('c1');
  });

  it('ChallengeBar renders progress, toggles hint, and triggers nav callbacks', () => {
    const onPrev = vi.fn();
    const onNext = vi.fn();
    const onToggleHint = vi.fn();

    render(
      <ChallengeBar
        index={0}
        total={3}
        title="Build Water"
        description="Connect H2O"
        isSolved={false}
        completedCount={1}
        onPrev={onPrev}
        onNext={onNext}
        hintText="Use 2 H and 1 O"
        isHintVisible={true}
        onToggleHint={onToggleHint}
      />
    );

    expect(screen.getByText('Build Water')).toBeInTheDocument();
    expect(screen.getByText('Use 2 H and 1 O')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Previous challenge' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next challenge' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hint' }));
    expect(onPrev).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(onToggleHint).toHaveBeenCalledTimes(1);
  });

  it('MemoryMatchGame matches a pair and reaches winner state', () => {
    vi.useFakeTimers();

    render(
      withProviders(
        <MemoryMatchGame
          title="Test Match"
          help={<div>Help</div>}
          defaultLevel="easy"
          levels={[
            {
              key: 'easy',
              label: 'Easy',
              cardsCountLabel: '2 Cards',
              color: '#10b981',
              icon: Star,
              gridColsClass: 'grid-cols-2',
            },
          ]}
          buildDeck={() => [
            { id: 0, pairId: 'A', label: 'A1' },
            { id: 1, pairId: 'A', label: 'A2' },
          ]}
          renderCardFront={(card) => card.label}
          getHiddenCardLabel={(idx) => `Card ${idx + 1}`}
          getRevealedCardLabel={(card) => card.label}
        />
      )
    );

    fireEvent.click(screen.getByRole('button', { name: /Easy/i }));
    const cards = screen.getAllByRole('button', { name: /^Card \d+$/ });
    expect(cards).toHaveLength(2);

    fireEvent.click(cards[0]);
    fireEvent.click(cards[1]);
    act(() => {
      vi.advanceTimersByTime(1600);
    });

    expect(screen.getByText('Winner!')).toBeInTheDocument();
  });

  it('useWheelSpin initializes cleanly and resets rotation', () => {
    const Harness = () => {
      const { isSpinning, rotation, resetRotation } = useWheelSpin();
      return (
        <div>
          <span data-testid="state">{isSpinning ? 'spinning' : 'idle'}:{rotation}</span>
          <button type="button" onClick={resetRotation}>Reset</button>
        </div>
      );
    };

    render(<Harness />);
    expect(screen.getByTestId('state')).toHaveTextContent('idle:0');
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByTestId('state')).toHaveTextContent('idle:0');
  });

  it('ToolPanel scalable={false} renders canonical shell without transform scaling and scopes wrapperClassName', () => {
    const { container } = render(
      <ToolPanel scalable={false} wrapperClassName="min-h-[360px]" contentClassName="gap-3 p-4">
        <div>Full-bleed content</div>
      </ToolPanel>
    );

    const outerWrapper = container.firstElementChild as HTMLElement;
    const panel = container.querySelector('[data-tool-panel]') as HTMLElement | null;
    const contentWrapper = panel?.querySelector(':scope > div.z-10') as HTMLElement | null;

    expect(outerWrapper.className).toContain('min-h-[360px]');
    expect(panel).not.toBeNull();
    expect(panel?.className).toContain('glass-card');
    expect(panel?.className).toContain('rounded-main');
    expect(panel?.className).toContain('border-card');
    expect(panel?.className).toContain('border-white');
    expect(panel?.className).toContain('text-text');
    expect(panel?.className).not.toContain('min-h-[360px]');

    expect(contentWrapper).not.toBeNull();
    expect(contentWrapper?.className).toContain('flex-col');
    expect(contentWrapper?.className).toContain('gap-3');
    expect(contentWrapper?.style.transform).toBe('');
  });

  it('ToolCard renders surface, muted, and background variants with theme tokens', () => {
    const { getByTestId } = render(
      <div>
        <ToolCard data-testid="card-default">Default</ToolCard>
        <ToolCard data-testid="card-muted" variant="muted">Muted</ToolCard>
        <ToolCard data-testid="card-bg" variant="background">Background</ToolCard>
      </div>
    );

    for (const id of ['card-default', 'card-muted', 'card-bg']) {
      const el = getByTestId(id);
      expect(el.className).toContain('rounded-card');
      expect(el.className).toContain('border-card');
      expect(el.className).toContain('border-border');
      expect(el.className).toContain('text-text');
    }

    expect(getByTestId('card-default').className).toContain('bg-surface');
    expect(getByTestId('card-muted').className).toContain('bg-surface-muted/60');
    expect(getByTestId('card-bg').className).toContain('bg-background');
  });

  it('ThemeIcon renders emoji when useEmoji is true and icon otherwise', () => {
    const { container, rerender } = render(
      <ThemeIcon useEmoji emoji="🌳" icon={Star} />
    );
    expect(container.textContent).toBe('🌳');
    expect(container.querySelector('svg')).toBeNull();

    rerender(<ThemeIcon useEmoji={false} emoji="🌳" icon={Star} />);
    expect(container.querySelector('svg')).not.toBeNull();
    expect(container.textContent).toBe('');
  });

  it('SettingsProvider migrates legacy early-years theme to primary', () => {
    storage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify({ theme: 'early-years' }));
    render(
      <SettingsProvider>
        <div>Child</div>
      </SettingsProvider>
    );
    expect(document.documentElement.getAttribute('data-theme')).toBe('primary');
  });
});

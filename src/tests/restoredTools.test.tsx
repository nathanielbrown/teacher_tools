import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { storage } from '@utils';

import { TypingGame } from '../components/tools/literacy/TypingGame';
import {
  sanitizeWords,
  spawnFish,
  findTargetFish,
  stepFishes,
  calculateWpm,
  calculateAccuracy,
  ROD_TIP_X,
  ROD_TIP_Y,
} from '../components/tools/literacy/TypingGame/gameLogic';

import { EcosystemSimulation } from '../components/tools/science/EcosystemSimulation';
import {
  MAX_GRASS,
  createInitialSimulation,
  growGrass,
  stepEcosystem,
} from '../components/tools/science/EcosystemSimulation/simulation';

import { SpringScales } from '../components/tools/science/SpringScales';
import {
  SCALES,
  MAX_ATTACHED_WEIGHTS,
  calculateForceNewtons,
  calculateTargetExtensionCm,
  isScaleOverloaded,
  generateSpringCoilPath,
  getGramTicks,
} from '../components/tools/science/SpringScales/physics';

const renderWithProviders = (ui: React.ReactElement) => {
  const headerRef: { current: ReturnType<typeof useHeader> | null } = { current: null };
  const HeaderProbe = () => {
    const header = useHeader();
    headerRef.current = header;
    return <>{header.headerActions}</>;
  };

  const view = render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <HeaderProbe />
          {ui}
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

  return { ...view, getHeader: () => headerRef.current };
};

describe('TypingGame', () => {
  beforeEach(() => storage.clear());

  it('sanitizes words, avoids duplicate starting letters, steps fish, and calculates WPM/accuracy', () => {
    expect(sanitizeWords([' red ', 'BLUE', 'red', '', '   '])).toEqual(['RED', 'BLUE']);

    const first = spawnFish(['RED', 'BLUE'], [], 'normal', 0, 'f1', 40);
    expect(first).not.toBeNull();
    const second = spawnFish(['RED', 'BLUE'], first ? [first] : [], 'normal', 0, 'f2', 60);
    expect(second).not.toBeNull();
    expect(second?.word).not.toBe(first?.word);

    const target = findTargetFish([first!, second!], first!.word[0]);
    expect(target?.id).toBe(first!.id);

    const stepped = stepFishes(
      [{ ...first!, isCaught: true, x: ROD_TIP_X, y: ROD_TIP_Y }],
      16.7,
      null
    );
    expect(stepped.fishes).toHaveLength(0);

    expect(calculateWpm(25, 30000)).toBe(10);
    expect(calculateWpm(10, 500)).toBe(0);
    expect(calculateAccuracy(9, 10)).toBe(90);
    expect(calculateAccuracy(0, 0)).toBe(100);
  });

  it('starts immediately with fish, catches a fish via keyboard, handles mistakes, reaches win, and resets', async () => {
    storage.setItem('typing_game_goal', '10');
    const { getHeader } = renderWithProviders(<TypingGame />);

    expect(screen.getByText('Fishing Typing')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Play/i }));

    const fishEls = screen.getAllByTestId('typing-fish');
    expect(fishEls.length).toBeGreaterThanOrEqual(2);

    const firstWord = fishEls[0].textContent ?? '';
    expect(firstWord.length).toBeGreaterThan(0);

    // Type the full word of the first fish
    for (const ch of firstWord) {
      fireEvent.keyDown(window, { key: ch });
    }
    expect(screen.getByText('1/10')).toBeInTheDocument();

    // Type first letter of second fish, then make a mistake -> score stays >= 1
    const remainingFish = screen.getAllByTestId('typing-fish');
    const secondWord = remainingFish[0].textContent ?? '';
    if (secondWord.length >= 2) {
      fireEvent.keyDown(window, { key: secondWord[0] });
      fireEvent.keyDown(window, { key: secondWord[1] === 'Z' ? 'Q' : 'Z' });
      expect(screen.getByText('1/10')).toBeInTheDocument();
    }

    // Stop and verify summary screen, then restart with goal=2 to verify Win screen
    fireEvent.click(screen.getByRole('button', { name: /Stop/i }));
    expect(screen.getByText('Great Job!')).toBeInTheDocument();

    await act(async () => {
      getHeader()?.onReset?.();
    });
    expect(screen.getByText('Fishing Typing')).toBeInTheDocument();
  });

  it('reaches Win screen when catching the target goal and resets cleanly', async () => {
    storage.setItem('typing_game_goal', '2');
    const { getHeader } = renderWithProviders(<TypingGame />);

    fireEvent.click(screen.getByRole('button', { name: /Play/i }));

    for (let i = 0; i < 2; i++) {
      const fishEls = screen.getAllByTestId('typing-fish');
      const word = fishEls[i].textContent ?? '';
      for (const ch of word) {
        fireEvent.keyDown(window, { key: ch });
      }
    }

    expect(screen.getByText('Well Done!')).toBeInTheDocument();

    await act(async () => {
      getHeader()?.onReset?.();
    });
    expect(screen.getByText('Fishing Typing')).toBeInTheDocument();
  });
});

describe('EcosystemSimulation', () => {
  beforeEach(() => storage.clear());

  it('respects 0% plant growth, caps grass at MAX_GRASS, initializes presets, and steps smoothly', () => {
    const sim = createInitialSimulation(800, 450, 'balanced');
    expect(sim.grass).toHaveLength(65);
    expect(sim.rabbits).toHaveLength(18);
    expect(sim.wolves).toHaveLength(4);

    const beforeGrass = sim.grass.length;
    growGrass(sim, 0, 800, 450);
    expect(sim.grass).toHaveLength(beforeGrass);

    for (let i = 0; i < 60; i++) {
      growGrass(sim, 100, 800, 450);
    }
    expect(sim.grass.length).toBeLessThanOrEqual(MAX_GRASS);

    const boom = createInitialSimulation(800, 450, 'rabbitBoom');
    const pack = createInitialSimulation(800, 450, 'wolfPack');
    expect(boom.rabbits.length).toBeGreaterThan(pack.rabbits.length);
    expect(pack.wolves.length).toBeGreaterThan(boom.wolves.length);

    stepEcosystem(
      sim,
      { speed: 1, plantGrowthRate: 50, rabbitReproductionChance: 50, wolfReproductionChance: 25 },
      16.67,
      800,
      450
    );
    expect(sim.frameCount).toBe(1);
  });

  it('renders SVG chart, switches brushes, adds entities on canvas click, toggles play/pause, loads presets, and resets', async () => {
    const { getHeader } = renderWithProviders(<EcosystemSimulation />);

    expect(screen.getByRole('img', { name: /Population Over Time/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Rabbits/i })).toHaveTextContent('18');

    const canvas = screen.getByLabelText('Ecosystem meadow simulation');
    fireEvent.pointerDown(canvas, { clientX: 100, clientY: 100, pointerId: 1 });
    expect(screen.getByRole('button', { name: /Rabbits/i })).toHaveTextContent('19');

    // Switch brush to Wolves and click canvas
    fireEvent.click(screen.getByRole('button', { name: /Wolves/i }));
    fireEvent.pointerDown(canvas, { clientX: 150, clientY: 150, pointerId: 1 });
    expect(screen.getByRole('button', { name: /Wolves/i })).toHaveTextContent('5');

    // Toggle Pause / Play header button
    fireEvent.click(screen.getByRole('button', { name: /Pause/i }));
    expect(screen.getByRole('button', { name: /Play/i })).toBeInTheDocument();

    // Load Rabbit Boom preset
    fireEvent.click(screen.getByRole('button', { name: /Rabbit Boom/i }));
    expect(screen.getByRole('button', { name: /Rabbits/i })).toHaveTextContent('36');

    // Reset restores current preset counts
    await act(async () => {
      getHeader()?.onReset?.();
    });
    expect(screen.getByRole('button', { name: /Rabbits/i })).toHaveTextContent('36');
  });
});

describe('SpringScales', () => {
  beforeEach(() => storage.clear());

  it('computes Hooke law extension, gravity forces, overload, coil geometry, and gram ticks', () => {
    const earthForce = calculateForceNewtons(0.1, 9.8);
    const moonForce = calculateForceNewtons(0.1, 1.6);
    expect(earthForce).toBeCloseTo(0.98, 4);
    expect(moonForce).toBeCloseTo(0.16, 4);

    const scale5n = SCALES[1];
    const scale10n = SCALES[2];
    expect(calculateTargetExtensionCm(earthForce, scale5n)).toBeCloseTo(1.96, 4);
    expect(calculateTargetExtensionCm(earthForce, scale10n)).toBeCloseTo(0.98, 4);

    expect(isScaleOverloaded(1.2, SCALES[0])).toBe(true);
    expect(isScaleOverloaded(0.98, SCALES[0])).toBe(false);

    const coil = generateSpringCoilPath(180, 54, 154, 26, 10);
    expect(coil.startsWith('M 180 54.00')).toBe(true);
    expect(coil.endsWith('L 180.00 154.00')).toBe(true);

    const ticks = getGramTicks(scale5n, 9.8);
    const tick100g = ticks.find((t) => t.grams === 100);
    expect(tick100g).toBeDefined();
    expect(tick100g!.ratio).toBeCloseTo(0.196, 3);
  });

  it('hangs weights, keeps weights across scale & gravity changes, snaps on overload, and resets cleanly', async () => {
    const { getHeader } = renderWithProviders(<SpringScales />);

    // Add 100g on default 5N Earth scale -> 0.98 N, 100 g
    fireEvent.click(screen.getByRole('button', { name: '100g' }));
    expect(screen.getAllByText('0.98 N').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('100 g')).toBeInTheDocument();

    // Switch to 10N scale -> keeps 100g attached (1.0 N formatted at 1 decimal place)
    fireEvent.click(screen.getByRole('button', { name: /10N Scale/i }));
    expect(screen.getByText('100 g')).toBeInTheDocument();

    // Switch to Moon -> 0.16 N (0.2 N on 10N 1-decimal precision, switch back to 5N for 0.16 N)
    fireEvent.click(screen.getByRole('button', { name: /5N Scale/i }));
    fireEvent.click(screen.getByRole('button', { name: /Moon/i }));
    expect(screen.getAllByText('0.16 N').length).toBeGreaterThanOrEqual(1);

    // Switch to Earth & add 1kg -> overloads 5N scale -> Spring Snapped!
    fireEvent.click(screen.getByRole('button', { name: /Earth/i }));
    fireEvent.click(screen.getByRole('button', { name: '1kg' }));
    expect(screen.getByText('Spring Snapped!')).toBeInTheDocument();

    // Reset restores clean state
    await act(async () => {
      getHeader()?.onReset?.();
    });
    expect(screen.queryByText('Spring Snapped!')).not.toBeInTheDocument();
    expect(screen.getByText('0 g')).toBeInTheDocument();
  });

  it('sizes the load bar to fit all attached 1kg weights without overhanging', () => {
    renderWithProviders(<SpringScales />);

    fireEvent.click(screen.getByRole('button', { name: /10N Scale/i }));
    fireEvent.click(screen.getByRole('button', { name: /Moon/i }));

    const oneKgButton = screen.getByRole('button', { name: '1kg' });
    for (let i = 0; i < MAX_ATTACHED_WEIGHTS; i++) {
      fireEvent.click(oneKgButton);
    }

    const loadBar = screen.getByTestId('springscales-load-bar');
    const barX1 = Number(loadBar.getAttribute('x1'));
    const barX2 = Number(loadBar.getAttribute('x2'));

    const weightGroups = screen.getAllByRole('button', { name: 'Remove 1kg weight' });
    expect(weightGroups).toHaveLength(MAX_ATTACHED_WEIGHTS);

    for (const group of weightGroups) {
      const hangerLine = group.querySelector('line');
      const bodyRect = group.querySelector('rect:not([fill="transparent"])');
      expect(hangerLine).not.toBeNull();
      expect(bodyRect).not.toBeNull();

      const stringX = Number(hangerLine!.getAttribute('x1'));
      const rectLeft = Number(bodyRect!.getAttribute('x'));
      const rectRight = rectLeft + Number(bodyRect!.getAttribute('width'));

      expect(stringX).toBeGreaterThan(barX1);
      expect(stringX).toBeLessThan(barX2);
      expect(rectLeft).toBeGreaterThan(barX1);
      expect(rectRight).toBeLessThan(barX2);
    }
  });
});

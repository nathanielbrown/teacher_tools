import React from 'react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MotionGlobalConfig } from 'framer-motion';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { MarbleCounting } from '../components/tools/math/MarbleCounting';
import {
  MARBLE_SIZE,
  areMarbleTypesCompatible,
  pickDistinctMarbleTypes,
  stepMarblePhysics,
  type MarbleItem,
} from '../components/tools/math/MarbleCounting/physics';

const makeMarble = (overrides: Partial<MarbleItem>): MarbleItem => ({
  id: 'm1',
  name: 'Red',
  x: 50,
  y: 50,
  vx: 0,
  vy: 0,
  color: 'bg-red-600',
  size: MARBLE_SIZE,
  ...overrides,
});

describe('MarbleCounting physics & color contrast', () => {
  beforeEach(() => {
    MotionGlobalConfig.skipAnimations = true;
  });

  afterEach(() => {
    MotionGlobalConfig.skipAnimations = false;
  });

  it('never picks similar marble colors in the same round', () => {
    for (let i = 0; i < 200; i++) {
      const picked = pickDistinctMarbleTypes(3);
      expect(picked).toHaveLength(3);
      for (let a = 0; a < picked.length; a++) {
        for (let b = a + 1; b < picked.length; b++) {
          expect(areMarbleTypesCompatible(picked[a], picked[b])).toBe(true);
        }
      }
    }
  });

  it('bounces marble outer edges at container walls (480x320, halfX=5%, halfY=7.5%)', () => {
    const width = 480;
    const height = 320;
    const halfX = (MARBLE_SIZE / 2 / width) * 100; // 5%
    const halfY = (MARBLE_SIZE / 2 / height) * 100; // 7.5%

    const stepped = stepMarblePhysics(
      [
        makeMarble({ id: 'left', x: 2, y: 50, vx: -1, vy: 0 }),
        makeMarble({ id: 'right', x: 98, y: 50, vx: 1, vy: 0 }),
        makeMarble({ id: 'top', x: 50, y: 3, vx: 0, vy: -1 }),
        makeMarble({ id: 'bottom', x: 50, y: 97, vx: 0, vy: 1 }),
      ],
      width,
      height
    );

    const [left, right, top, bottom] = stepped;
    expect(left.x).toBeCloseTo(halfX, 5);
    expect(left.vx).toBeGreaterThan(0);

    expect(right.x).toBeCloseTo(100 - halfX, 5);
    expect(right.vx).toBeLessThan(0);

    expect(top.y).toBeCloseTo(halfY, 5);
    expect(top.vy).toBeGreaterThan(0);

    expect(bottom.y).toBeCloseTo(100 - halfY, 5);
    expect(bottom.vy).toBeLessThan(0);
  });

  it('keeps colliding marbles clamped inside wall boundaries after separation', () => {
    const width = 480;
    const height = 320;
    const halfX = (MARBLE_SIZE / 2 / width) * 100;
    const halfY = (MARBLE_SIZE / 2 / height) * 100;

    const stepped = stepMarblePhysics(
      [
        makeMarble({ id: 'a', x: halfX, y: 50, vx: 0, vy: 0 }),
        makeMarble({ id: 'b', x: halfX + 2, y: 50, vx: 0, vy: 0 }),
      ],
      width,
      height
    );

    for (const m of stepped) {
      expect(m.x).toBeGreaterThanOrEqual(halfX);
      expect(m.x).toBeLessThanOrEqual(100 - halfX);
      expect(m.y).toBeGreaterThanOrEqual(halfY);
      expect(m.y).toBeLessThanOrEqual(100 - halfY);
    }
  });

  it('renders marbles centered with calc(% - 24px) so motion scale never drops the offset', async () => {
    render(
      <SettingsProvider>
        <HeaderProvider>
          <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
            <MarbleCounting />
          </IntlProvider>
        </HeaderProvider>
      </SettingsProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Easy/i }));
    const marbles = await screen.findAllByTestId('marble-item');
    expect(marbles.length).toBeGreaterThanOrEqual(3);

    for (const el of marbles) {
      expect(el.style.left).toMatch(/^calc\([^)]+ - 24px\)$/);
      expect(el.style.top).toMatch(/^calc\([^)]+ - 24px\)$/);
      expect(el.style.transform).not.toContain('translate(-50%, -50%)');
    }
  });
});

import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { ClassRex } from '../components/tools/games/ClassRex';
import {
  createInitialWorld,
  computeNightFactor,
  triggerJump,
  stepWorld,
  GROUND_Y,
} from '../components/tools/games/ClassRex/game';

describe('ClassRex engine', () => {
  it('starts in daylight at score 0 and transitions smoothly to night after 250 points', () => {
    expect(computeNightFactor(0)).toBe(0);
    expect(computeNightFactor(120)).toBe(0);
    expect(computeNightFactor(285)).toBeCloseTo(0.5, 2);
    expect(computeNightFactor(400)).toBe(1);
    expect(computeNightFactor(600)).toBe(0);
  });

  it('handles jump lift-off, landing, and obstacle collision', () => {
    const world = createInitialWorld('PLAYING');
    expect(triggerJump(world)).toBe(true);
    expect(world.rex.isJumping).toBe(true);

    // Advance until landing
    let landed = false;
    for (let i = 0; i < 80; i++) {
      const outcome = stepWorld(world, 16.67);
      if (outcome.didLand) {
        landed = true;
        break;
      }
    }
    expect(landed).toBe(true);
    expect(world.rex.y + world.rex.height).toBeCloseTo(GROUND_Y, 1);

    // Place an obstacle directly on Rex to verify collision detection
    world.obstacles = [
      {
        x: world.rex.x + 12,
        y: GROUND_Y - 40,
        width: 30,
        height: 40,
        kind: 'small',
        wingPhase: 0,
      },
    ];
    const crashOutcome = stepWorld(world, 16.67);
    expect(crashOutcome.didCrash).toBe(true);
    expect(world.phase).toBe('GAMEOVER');
  });
});

describe('ClassRex component', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('renders Start overlay, enters PLAYING state on Play click, and returns to START on Reset', async () => {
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
            <ClassRex />
          </IntlProvider>
        </HeaderProvider>
      </SettingsProvider>
    );

    const playBtn = screen.getByRole('button', { name: /^Play$/i });
    fireEvent.click(playBtn);
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /^Play$/i })).not.toBeInTheDocument();
    });

    await act(async () => {
      headerRef.current?.onReset?.();
    });
    expect(screen.getByRole('button', { name: /^Play$/i })).toBeInTheDocument();
  });
});

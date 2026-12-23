import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MotionGlobalConfig } from 'framer-motion';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { SongMaker } from '../components/tools/creative/SongMaker';
import { storage } from '@utils';

const renderSongMaker = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <SongMaker />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('SongMaker instrument pulsing', () => {
  beforeEach(() => {
    storage.clear();
    MotionGlobalConfig.skipAnimations = true;
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    MotionGlobalConfig.skipAnimations = false;
  });

  it('pulses instruments, percussion labels, and active cells on tap and playback', () => {
    renderSongMaker();

    const marimbaBtn = screen.getByTestId('instrument-btn-marimba');
    const pianoBtn = screen.getByTestId('instrument-btn-piano');
    const kickLabel = screen.getByTestId('percussion-label-kick');

    expect(marimbaBtn).toHaveAttribute('data-pulse-count', '0');
    expect(pianoBtn).toHaveAttribute('data-pulse-count', '0');
    expect(kickLabel).toHaveAttribute('data-pulse-count', '0');

    // Place a Marimba note on step 0
    fireEvent.pointerDown(screen.getByTestId('song-cell-0-0'), { button: 0, pointerType: 'mouse' });
    expect(marimbaBtn).toHaveAttribute('data-pulse-count', '1');

    // Switch to Piano and place a note on step 1
    fireEvent.click(pianoBtn);
    fireEvent.pointerDown(screen.getByTestId('song-cell-1-1'), { button: 0, pointerType: 'mouse' });
    expect(pianoBtn).toHaveAttribute('data-pulse-count', '1');

    // Place a Kick drum hit on step 0 (default 2 octaves Major = 14 note rows, Kick is row 14)
    fireEvent.pointerDown(screen.getByTestId('song-cell-14-0'), { button: 0, pointerType: 'mouse' });
    expect(kickLabel).toHaveAttribute('data-pulse-count', '1');

    // Start playback (default tempo 120 BPM, splits 2 => 250ms per step)
    fireEvent.click(screen.getByRole('button', { name: /Play/i }));

    act(() => {
      vi.advanceTimersByTime(250);
    });

    expect(marimbaBtn).toHaveAttribute('data-pulse-count', '2');
    expect(kickLabel).toHaveAttribute('data-pulse-count', '2');
    expect(pianoBtn).toHaveAttribute('data-pulse-count', '1');
    expect(screen.getByTestId('song-cell-0-0').querySelector('[data-playing="true"]')).not.toBeNull();
    expect(screen.getByTestId('song-cell-1-1').querySelector('[data-playing="true"]')).toBeNull();

    act(() => {
      vi.advanceTimersByTime(250);
    });

    expect(pianoBtn).toHaveAttribute('data-pulse-count', '2');
    expect(screen.getByTestId('song-cell-1-1').querySelector('[data-playing="true"]')).not.toBeNull();
  });

  it('renders custom SVG icons for all melodic and percussion instruments in labels and grid cells', () => {
    renderSongMaker();

    ['marimba', 'piano', 'woodwind', 'synth', 'strings'].forEach((id) => {
      const btn = screen.getByTestId(`instrument-btn-${id}`);
      expect(btn.querySelector(`svg[data-instrument-icon="${id}"]`)).not.toBeNull();
    });

    ['kick', 'tom', 'snare', 'hihat', 'symbol'].forEach((id) => {
      const label = screen.getByTestId(`percussion-label-${id}`);
      expect(label.querySelector(`svg[data-instrument-icon="${id}"]`)).not.toBeNull();
    });

    fireEvent.pointerDown(screen.getByTestId('song-cell-0-0'), { button: 0, pointerType: 'mouse' });
    expect(
      screen.getByTestId('song-cell-0-0').querySelector('svg[data-instrument-icon="marimba"]')
    ).not.toBeNull();

    fireEvent.click(screen.getByTestId('instrument-btn-strings'));
    fireEvent.pointerDown(screen.getByTestId('song-cell-2-1'), { button: 0, pointerType: 'mouse' });
    expect(
      screen.getByTestId('song-cell-2-1').querySelector('svg[data-instrument-icon="strings"]')
    ).not.toBeNull();

    fireEvent.pointerDown(screen.getByTestId('song-cell-14-0'), { button: 0, pointerType: 'mouse' });
    expect(
      screen.getByTestId('song-cell-14-0').querySelector('svg[data-instrument-icon="kick"]')
    ).not.toBeNull();

    fireEvent.pointerDown(screen.getByTestId('song-cell-18-1'), { button: 0, pointerType: 'mouse' });
    const symbolIcon = screen
      .getByTestId('song-cell-18-1')
      .querySelector('svg[data-instrument-icon="symbol"]');
    expect(symbolIcon).not.toBeNull();
    expect(symbolIcon?.getAttribute('class')).toContain('text-slate-700/80');
  });
});

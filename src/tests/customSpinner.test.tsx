import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import { MotionGlobalConfig } from 'framer-motion';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { CustomSpinner } from '../components/tools/games/CustomSpinner';
import { computeSliceTextLayout } from '../components/shared/spinWheelLayout';
import {
  computeSpinTargetRotation,
  parseSpinnerLines,
} from '../components/tools/games/CustomSpinner/presets';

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

const HeaderTestControls = () => {
  const { setIsConfigOpen } = useHeader();
  return (
    <button type="button" onClick={() => setIsConfigOpen((prev) => !prev)}>
      Toggle Test Settings
    </button>
  );
};

const renderCustomSpinner = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <HeaderTestControls />
          <CustomSpinner />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('CustomSpinner helpers', () => {
  it('parses newline choices and computes aligned target rotation', () => {
    expect(parseSpinnerLines('  Red \n\n Blue \r\n Green  ')).toEqual([
      'Red',
      'Blue',
      'Green',
    ]);

    const rot = computeSpinTargetRotation(0, 0, 4, 5, 0);
    // For 4 items, segment 0 center is at 45 deg -> aligned top pointer is 315 mod 360
    expect(Math.round(rot % 360)).toBe(315);
  });

  it('scales slice text font size down for longer labels and wraps multi-word labels cleanly', () => {
    const shortLayout = computeSliceTextLayout('Hi', 6);
    const mediumLayout = computeSliceTextLayout('Pick a Game', 6);
    const longSingleWord = computeSliceTextLayout('Supercalifragilistic', 6);
    const longMultiWord = computeSliceTextLayout('Do Ten Jumping Jacks Right Now', 6);

    expect(shortLayout.fontSize).toBeGreaterThan(mediumLayout.fontSize);
    expect(mediumLayout.fontSize).toBeGreaterThan(longSingleWord.fontSize);
    expect(longSingleWord.fontSize).toBeGreaterThanOrEqual(1.9);
    expect(longMultiWord.lines.length).toBe(2);
    expect(longMultiWord.fontSize).toBeGreaterThanOrEqual(1.9);
  });
});

describe('CustomSpinner component', () => {
  beforeEach(() => {
    storage.clear();
    MotionGlobalConfig.skipAnimations = true;
    setViewportWidth(1280);
  });

  it('moves choices and presets into config sidebar and supports shared Wheel/List modes', async () => {
    renderCustomSpinner();

    // Open by default on desktop
    expect(screen.getByTestId('spinner-count')).toHaveTextContent('6');

    const textarea = screen.getByLabelText('Choices (one per line)');
    fireEvent.change(textarea, { target: { value: 'Apples\nBananas\nPears' } });
    expect(screen.getByTestId('spinner-count')).toHaveTextContent('3');
    expect(screen.getByText('Apples')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Class Rewards' }));
    expect(screen.getByTestId('spinner-count')).toHaveTextContent('6');
    expect(screen.getByText('Pick a Game')).toBeInTheDocument();

    // Main stage stays free of choices editor and supports Wheel/List switcher
    fireEvent.click(screen.getByRole('button', { name: 'Toggle Test Settings' }));
    await waitFor(() => {
      expect(screen.queryByLabelText('Choices (one per line)')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'List' }));
    await waitFor(() => {
      expect(screen.getByTestId('customspinner-list')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Wheel' }));
    await waitFor(() => {
      expect(screen.queryByTestId('customspinner-list')).not.toBeInTheDocument();
    });
  });

  it('starts with config closed on mobile so the spinner stage fills the screen', () => {
    setViewportWidth(375);
    renderCustomSpinner();

    expect(screen.queryByLabelText('Choices (one per line)')).not.toBeInTheDocument();
    expect(screen.getByTestId('customspinner-stage')).toBeInTheDocument();
  });
});

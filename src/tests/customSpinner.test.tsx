import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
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

const HeaderTestControls = () => {
  const { setIsConfigOpen } = useHeader();
  return (
    <button type="button" onClick={() => setIsConfigOpen(true)}>
      Open Test Settings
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
  });

  it('updates slices from textarea and loads preset wheels', () => {
    renderCustomSpinner();

    expect(screen.getByTestId('spinner-count')).toHaveTextContent('6');

    const textarea = screen.getByLabelText('Choices (one per line)');
    fireEvent.change(textarea, { target: { value: 'Apples\nBananas\nPears' } });
    expect(screen.getByTestId('spinner-count')).toHaveTextContent('3');
    expect(screen.getByText('Apples')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Class Rewards' }));
    expect(screen.getByTestId('spinner-count')).toHaveTextContent('6');
    expect(screen.getByText('Pick a Game')).toBeInTheDocument();
  });
});

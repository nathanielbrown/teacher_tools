import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { SnowflakeMaker } from '../components/tools/creative/SnowflakeMaker';
import {
  getWedgeVertices,
  screenToWedgeNormalized,
  generateRandomSnowflakeCuts,
} from '../components/tools/creative/SnowflakeMaker/geometry';

describe('SnowflakeMaker geometry and component', () => {
  it('computes accurate wedge vertices and coordinate mapping', () => {
    const verts6 = getWedgeVertices(6);
    expect(verts6[0]).toEqual({ x: 0, y: 0 });
    expect(verts6[1]).toEqual({ x: 0, y: -1 });
    expect(verts6[2].x).toBeCloseTo(0.5, 5);
    expect(verts6[2].y).toBeCloseTo(-Math.sqrt(3) / 2, 5);

    const mapped = screenToWedgeNormalized(200, 200, 400, 400, 6);
    expect(Number.isFinite(mapped.x)).toBe(true);
    expect(Number.isFinite(mapped.y)).toBe(true);
  });

  it('generates valid surprise cut patterns', () => {
    const cuts = generateRandomSnowflakeCuts(6);
    expect(cuts.length).toBeGreaterThanOrEqual(5);
    for (const cut of cuts) {
      if (cut.type === 'stamp') {
        expect(cut.size).toBeGreaterThan(0);
        expect(cut.y).toBeLessThanOrEqual(0);
      }
    }
  });

  it('renders SnowflakeMaker and supports Surprise, Undo, and Redo actions', () => {
    const HeaderHost: React.FC = () => {
      const { headerActions, onReset } = useHeader();
      return (
        <div>
          <div data-testid="header-actions">{headerActions}</div>
          {onReset && (
            <button onClick={() => onReset()} data-testid="header-reset">
              Reset
            </button>
          )}
        </div>
      );
    };

    render(
      <SettingsProvider>
        <HeaderProvider>
          <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
            <HeaderHost />
            <SnowflakeMaker />
          </IntlProvider>
        </HeaderProvider>
      </SettingsProvider>
    );

    expect(screen.getByText('Scissors')).toBeInTheDocument();
    expect(screen.getByText('Triangle')).toBeInTheDocument();
    expect(screen.getByText('Circle')).toBeInTheDocument();
    expect(screen.getByText('Diamond')).toBeInTheDocument();

    // Select a shape stamp and switch tools cleanly
    fireEvent.click(screen.getByText('Triangle'));
    fireEvent.click(screen.getByText('Spin'));
    expect(screen.getByText('Folded Paper')).toBeInTheDocument();
    expect(screen.getByText('Your Snowflake')).toBeInTheDocument();

    // Exercise Surprise, Undo, Redo, and Reset header actions
    const undoBtn = screen.getByRole('button', { name: 'Undo' });
    const redoBtn = screen.getByRole('button', { name: 'Redo' });
    expect(undoBtn).toBeDisabled();
    expect(redoBtn).toBeDisabled();

    fireEvent.click(screen.getByText('Surprise'));
    expect(undoBtn).not.toBeDisabled();

    fireEvent.click(undoBtn);
    expect(redoBtn).not.toBeDisabled();

    fireEvent.click(redoBtn);
    fireEvent.click(screen.getByTestId('header-reset'));
    expect(undoBtn).toBeDisabled();
  });
});

import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { LogicGateSimulator } from '../components/tools/science/LogicGateSimulator';

const renderLogicGates = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <LogicGateSimulator />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('LogicGateSimulator component', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('renders Sandbox mode with default AND circuit and toggles input B to light output', () => {
    renderLogicGates();

    expect(screen.getByRole('button', { name: 'Sandbox' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Challenges' })).toBeInTheDocument();
    expect(screen.getByText('Truth Table')).toBeInTheDocument();
    expect(screen.getByLabelText('Output OUT OFF')).toBeInTheDocument();

    // Flip switch B via keyboard (works cleanly without SVG CTM in JSDOM)
    const inputB = screen.getByLabelText('Input B OFF');
    fireEvent.keyDown(inputB, { key: 'Enter' });

    expect(screen.getByLabelText('Input B ON')).toBeInTheDocument();
    expect(screen.getByLabelText('Output OUT ON')).toBeInTheDocument();
  });

  it('adds a gate from the palette and clears the board', () => {
    renderLogicGates();

    fireEvent.click(screen.getByRole('button', { name: 'XOR' }));
    expect(screen.getByLabelText('XOR gate')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.queryByLabelText('XOR gate')).not.toBeInTheDocument();
    expect(screen.getByText('Add an input and an output to see the truth table.')).toBeInTheDocument();
  });

  it('solves Challenge 1 (Flip the Signal) by adding and wiring a NOT gate', () => {
    renderLogicGates();

    fireEvent.click(screen.getByRole('button', { name: 'Challenges' }));
    expect(screen.getByText('Flip the Signal')).toBeInTheDocument();
    expect(screen.queryByText('Solved!')).not.toBeInTheDocument();

    // Add a NOT gate from the allowed challenge palette
    fireEvent.click(screen.getByRole('button', { name: 'NOT' }));

    // Wire A output -> NOT input -> OUT input via pin clicks
    fireEvent.click(screen.getByLabelText('A output pin'));
    fireEvent.click(screen.getByLabelText('NOT input pin 1'));

    fireEvent.click(screen.getByLabelText('NOT output pin'));
    fireEvent.click(screen.getByLabelText('OUT input pin 1'));

    expect(screen.getByText('Solved!')).toBeInTheDocument();
  });

  it('switches between Symbols and Words for both the board and bottom palette', () => {
    renderLogicGates();

    // Default Symbols mode keeps accessible palette names while rendering SVG icons (no text content)
    const andButton = screen.getByRole('button', { name: 'AND' });
    expect(andButton.textContent).toBe('');
    expect(andButton.querySelector('svg')).not.toBeNull();
    // Board AND gate has no visible text label in Symbols mode (only <title>AND</title>)
    const boardAnd = screen.getByLabelText('AND gate');
    expect(boardAnd.querySelector('text')).toBeNull();

    // Switch to Words mode (persisted in storage and rendered inside SettingsPanel)
    storage.setItem('logic_gates_style', JSON.stringify('words'));
    renderLogicGates();

    const wordsButtons = screen.getAllByRole('button', { name: 'AND' });
    const wordsAndButton = wordsButtons.find((btn) => btn.textContent === 'AND');
    expect(wordsAndButton).toBeDefined();
    expect(wordsAndButton?.querySelector('svg')).toBeNull();

    const boardGates = screen.getAllByLabelText('AND gate');
    const wordsBoardGate = boardGates.find((el) => el.querySelector('text')?.textContent === 'AND');
    expect(wordsBoardGate).toBeDefined();
  });

  it('supports zooming in, zooming out, and fitting the circuit view', () => {
    const { container } = renderLogicGates();
    const svg = container.querySelector('svg[viewBox]');
    expect(svg).not.toBeNull();

    const initialViewBox = svg?.getAttribute('viewBox') ?? '';
    const fitBtn = screen.getByRole('button', { name: 'Fit View' });
    const initialPercent = parseInt(fitBtn.textContent ?? '0', 10);

    fireEvent.click(screen.getByRole('button', { name: 'Zoom In' }));
    const zoomedInPercent = parseInt(fitBtn.textContent ?? '0', 10);
    expect(zoomedInPercent).toBeGreaterThan(initialPercent);
    expect(svg?.getAttribute('viewBox')).not.toBe(initialViewBox);

    fireEvent.click(screen.getByRole('button', { name: 'Zoom Out' }));
    fireEvent.click(screen.getByRole('button', { name: 'Zoom Out' }));
    const zoomedOutPercent = parseInt(fitBtn.textContent ?? '0', 10);
    expect(zoomedOutPercent).toBeLessThan(initialPercent);

    fireEvent.click(fitBtn);
    expect(parseInt(fitBtn.textContent ?? '0', 10)).toBe(initialPercent);
  });
});

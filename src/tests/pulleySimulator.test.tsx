import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { PulleySimulator } from '../components/tools/science/PulleySimulator';

const renderPulleySimulator = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <PulleySimulator />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('PulleySimulator component', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('renders Sandbox mode, updates required effort across rigs, and manages counterweights', () => {
    renderPulleySimulator();

    expect(screen.getByRole('button', { name: 'Sandbox' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Challenges/ })).toBeInTheDocument();

    // Default 60 N load on 1× Fixed shows 60 N effort (in pill, load crate, load button)
    expect(screen.getAllByText('60 N').length).toBeGreaterThanOrEqual(2);

    // Switch to 4× Tackle -> required effort updates to 15 N
    fireEvent.click(screen.getByRole('button', { name: '4× Tackle' }));
    expect(screen.getByText('15 N')).toBeInTheDocument();

    // Hang 10 N + 5 N weights -> counterweight total updates to 15 N and Balanced! appears
    fireEvent.click(screen.getByRole('button', { name: '+10 N' }));
    fireEvent.click(screen.getByRole('button', { name: '+5 N' }));
    expect(screen.getByText('Balanced!')).toBeInTheDocument();
    expect(screen.getAllByText('15 N').length).toBeGreaterThanOrEqual(2);

    // Clear weights resets counterweight back to 0 N
    fireEvent.click(screen.getByRole('button', { name: 'Clear Weights' }));
    expect(screen.queryByText('Balanced!')).not.toBeInTheDocument();
  });

  it('solves Perfect Balance and Heavy Crate in Challenges mode', () => {
    renderPulleySimulator();

    fireEvent.click(screen.getByRole('button', { name: /Challenges/ }));
    expect(screen.getByText('First Lift')).toBeInTheDocument();

    // Select Challenge 3: Perfect Balance (60 N on 2× Movable)
    fireEvent.click(screen.getByRole('button', { name: /Perfect Balance/ }));
    expect(screen.getByText('Hang weights to balance the 60 N load!')).toBeInTheDocument();
    expect(screen.queryByText('Solved!')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '+20 N' }));
    fireEvent.click(screen.getByRole('button', { name: '+10 N' }));
    expect(screen.getByText('Solved!')).toBeInTheDocument();

    // Select Challenge 5: Heavy Crate (120 N, solve by switching to 4× Tackle and adding 30 N)
    fireEvent.click(screen.getByRole('button', { name: /Heavy Crate/ }));
    expect(screen.getByText('Balance 120 N with just 30 N of weights!')).toBeInTheDocument();
    expect(screen.queryByText('Solved!')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '4× Tackle' }));
    fireEvent.click(screen.getByRole('button', { name: '+20 N' }));
    fireEvent.click(screen.getByRole('button', { name: '+10 N' }));
    expect(screen.getByText('Solved!')).toBeInTheDocument();
  });

  it('shows a clear PULL handle and animated Drag down! hint until pulled', () => {
    renderPulleySimulator();

    const handle = screen.getByTestId('pulley-pull-handle');
    expect(handle).toBeInTheDocument();
    expect(handle.textContent).toContain('PULL');

    const hint = screen.getByTestId('pulley-pull-hint');
    expect(hint).toBeInTheDocument();
    expect(hint.textContent).toContain('Drag down!');

    // Pressing ArrowDown lifts the load and hides the initial hint
    fireEvent.keyDown(handle, { key: 'ArrowDown' });
    expect(screen.getAllByText('0.10 m').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByTestId('pulley-pull-hint')).not.toBeInTheDocument();
    expect(screen.getByTestId('pulley-pull-handle').textContent).toContain('PULL');
  });
});

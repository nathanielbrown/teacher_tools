import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { RayOptics } from '../components/tools/science/RayOptics';

const renderTool = () =>
  render(
    <IntlProvider locale="en" defaultLocale="en">
      <SettingsProvider>
        <HeaderProvider>
          <RayOptics />
        </HeaderProvider>
      </SettingsProvider>
    </IntlProvider>
  );

describe('RayOptics component', () => {
  it('renders Convex Lens bench with exact initial solution badges', () => {
    renderTool();
    expect(screen.getByText('Convex Lens')).toBeInTheDocument();
    expect(screen.getByText('Real')).toBeInTheDocument();
    expect(screen.getByText('Inverted')).toBeInTheDocument();
    expect(screen.getByText('Diminished')).toBeInTheDocument();
  });

  it('switches optical elements and updates badges immediately', () => {
    renderTool();
    fireEvent.click(screen.getByRole('button', { name: 'Plane Mirror' }));
    expect(screen.getByText('Virtual')).toBeInTheDocument();
    expect(screen.getByText('Upright')).toBeInTheDocument();
    expect(screen.getByText('Same Size')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Concave Lens' }));
    expect(screen.getByText('Virtual')).toBeInTheDocument();
    expect(screen.getByText('Diminished')).toBeInTheDocument();
  });

  it('shows behind-the-eye blurry warning when real image converges past the eye', () => {
    renderTool();
    // Initial convex lens: f=10, d_o=24 -> image at +17.1 (in front of eye at +44)
    expect(screen.queryByText(/behind eye/i)).not.toBeInTheDocument();

    // Move object closer to F (d_o = 12 -> d_i = (10*12)/2 = +60 cm, past eye at +44 cm)
    const slider = screen.getAllByRole('slider')[0];
    fireEvent.change(slider, { target: { value: '12' } });
    expect(screen.getByText('Blurry — image forms behind eye')).toBeInTheDocument();
  });
});

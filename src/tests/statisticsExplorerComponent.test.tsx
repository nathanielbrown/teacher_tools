import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { StatisticsExplorer } from '../components/tools/math/StatisticsExplorer';

const renderTool = () =>
  render(
    <IntlProvider locale="en" defaultLocale="en">
      <SettingsProvider>
        <HeaderProvider>
          <StatisticsExplorer />
        </HeaderProvider>
      </SettingsProvider>
    </IntlProvider>
  );

describe('StatisticsExplorer component', () => {
  it('renders starter Test Scores dataset and updates stats when adding an outlier', () => {
    renderTool();
    expect(screen.getByText('Dot Plot')).toBeInTheDocument();
    expect(screen.getByText('Box-and-Whisker Plot')).toBeInTheDocument();
    expect(screen.getByText('Histogram')).toBeInTheDocument();
    expect(screen.getByText('Stem-and-Leaf Plot')).toBeInTheDocument();
    expect(screen.getByTestId('scatter-plot-card')).toBeInTheDocument();

    const input = screen.getByLabelText('Add number');
    fireEvent.change(input, { target: { value: '200' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add value' }));

    // Outlier 200 appears in summary card and Right-Skewed badge updates
    expect(screen.getByText('Right-Skewed')).toBeInTheDocument();
    expect(screen.getAllByText('200').length).toBeGreaterThanOrEqual(1);
  });

  it('switches to With Outlier preset and renders single chart views', () => {
    renderTool();
    fireEvent.click(screen.getByRole('button', { name: 'With Outlier' }));
    expect(screen.getAllByText('45').length).toBeGreaterThanOrEqual(1);
  });
});

import React from 'react';
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { TangramBuilder } from '../components/tools/math/TangramBuilder';
import { TellingTime } from '../components/tools/math/TellingTime';
import { SinkOrFloat } from '../components/tools/science/SinkOrFloat';
import { AreaPerimeterGrid } from '../components/tools/math/AreaPerimeterGrid';
import { CircuitsBuilder } from '../components/tools/science/CircuitsBuilder';
import { SentenceBuilder } from '../components/tools/literacy/SentenceBuilder';
import { FoldingNets } from '../components/tools/math/FoldingNets';
import { PeriodicTable } from '../components/tools/science/PeriodicTable';
import { BohrAtom } from '../components/tools/science/BohrAtom';
import { StatisticsExplorer } from '../components/tools/math/StatisticsExplorer';
import { KinematicsLab } from '../components/tools/science/KinematicsLab';
import { RayOptics } from '../components/tools/science/RayOptics';

const TOOLS: Array<[string, React.FC]> = [
  ['TangramBuilder', TangramBuilder],
  ['TellingTime', TellingTime],
  ['SinkOrFloat', SinkOrFloat],
  ['AreaPerimeterGrid', AreaPerimeterGrid],
  ['CircuitsBuilder', CircuitsBuilder],
  ['SentenceBuilder', SentenceBuilder],
  ['FoldingNets', FoldingNets],
  ['PeriodicTable', PeriodicTable],
  ['BohrAtom', BohrAtom],
  ['StatisticsExplorer', StatisticsExplorer],
  ['KinematicsLab', KinematicsLab],
  ['RayOptics', RayOptics],
];

describe('ToolPanel vertical layout regression guard', () => {
  it.each(TOOLS)('%s renders ToolPanel with alignTop and a single flex-col w-full wrapper', (_name, Component) => {
    const { container } = render(
      <SettingsProvider>
        <HeaderProvider>
          <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
            <Component />
          </IntlProvider>
        </HeaderProvider>
      </SettingsProvider>
    );

    const scaledWrapper = container.querySelector('.glass-card > div.z-10');
    expect(scaledWrapper).not.toBeNull();
    expect(scaledWrapper?.className).toContain('flex-col');
    expect(scaledWrapper?.children.length).toBe(1);

    const innerRoot = scaledWrapper?.children[0];
    expect(innerRoot?.className).toContain('flex-col');
    expect(innerRoot?.className).toContain('w-full');
  });
});

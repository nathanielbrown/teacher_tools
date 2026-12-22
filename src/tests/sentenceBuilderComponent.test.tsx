import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { SentenceBuilder } from '../components/tools/literacy/SentenceBuilder';

const renderWithProviders = (ui: React.ReactElement) => {
  const headerRef: { current: ReturnType<typeof useHeader> | null } = { current: null };
  const HeaderProbe = () => {
    const header = useHeader();
    headerRef.current = header;
    return <>{header.headerActions}</>;
  };

  const view = render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <HeaderProbe />
          {ui}
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

  return { ...view, getHeader: () => headerRef.current };
};

describe('SentenceBuilder component', () => {
  beforeEach(() => storage.clear());

  it('builds a sentence from word bank + custom word and saves it to notebook', () => {
    renderWithProviders(<SentenceBuilder />);

    fireEvent.click(screen.getByRole('button', { name: 'the' }));
    fireEvent.click(screen.getByTestId('pos-tab-noun'));
    fireEvent.click(screen.getByRole('button', { name: 'cat' }));
    fireEvent.click(screen.getByTestId('pos-tab-verb'));
    fireEvent.click(screen.getByRole('button', { name: 'jumped' }));

    // Add custom word and punctuation
    const input = screen.getByPlaceholderText('Add your own word...');
    fireEvent.change(input, { target: { value: 'high' } });
    fireEvent.click(screen.getByRole('button', { name: /Add/i }));

    fireEvent.click(screen.getByTestId('pos-tab-punctuation'));
    fireEvent.click(screen.getByRole('button', { name: '!' }));

    expect(screen.getByTestId('sentence-preview')).toHaveTextContent(
      'The cat jumped high!'
    );

    fireEvent.click(screen.getByRole('button', { name: /Save/i }));
    expect(screen.getByTestId('saved-notebook')).toHaveTextContent(
      'The cat jumped high!'
    );
  });

  it('solves Scramble puzzle using Hint and runs Grammar Quiz mode with clean reset', async () => {
    const { getHeader } = renderWithProviders(<SentenceBuilder />);

    fireEvent.click(screen.getByRole('button', { name: 'Scramble' }));
    // First puzzle has 5 tokens -> click Hint 5 times
    const hintBtn = screen.getByRole('button', { name: /Hint/i });
    for (let i = 0; i < 5; i++) {
      fireEvent.click(hintBtn);
    }
    fireEvent.click(screen.getByRole('button', { name: /Check/i }));
    expect(screen.getByTestId('scramble-feedback')).toHaveTextContent(
      'The sleepy cat napped.'
    );

    // Switch to Grammar Quiz mode
    fireEvent.click(screen.getByRole('button', { name: 'Quiz' }));
    fireEvent.click(screen.getByRole('button', { name: /Start Quiz/i }));
    expect(screen.getByTestId('quiz-target-word')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('quiz-choice-noun'));

    await act(async () => {
      getHeader()?.onReset?.();
    });
    expect(screen.getByRole('button', { name: /Start Quiz/i })).toBeInTheDocument();
  });
});

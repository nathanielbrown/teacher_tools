import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import enMessages from '../i18n/en.json';
import { WordCloud } from '../components/tools/literacy/WordCloud';

const renderWordCloud = () => {
  const TestHeaderBar = () => {
    const { isConfigOpen, setIsConfigOpen, headerActions } = useHeader();
    return (
      <div>
        <button type="button" onClick={() => setIsConfigOpen(!isConfigOpen)}>
          Toggle Settings Test
        </button>
        {headerActions}
      </div>
    );
  };

  return render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <TestHeaderBar />
          <WordCloud />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );
};

describe('WordCloud component', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders default sample words in the SVG cloud', () => {
    renderWordCloud();
    expect(screen.getByRole('img', { name: 'Word Cloud' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'space' })).toBeInTheDocument();
  });

  it('strips common words by default and restores them when toggled off', () => {
    renderWordCloud();
    fireEvent.click(screen.getByRole('button', { name: 'Toggle Settings Test' }));

    const textarea = screen.getByPlaceholderText('Paste a story, article, or word list here...');
    fireEvent.change(textarea, {
      target: { value: 'ocean ocean whale reef the a I' },
    });

    expect(screen.getByRole('button', { name: 'ocean' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'whale' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'reef' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'the' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'a' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'I' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Remove common words' }));

    expect(screen.getByRole('button', { name: 'the' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'a' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'I' })).toBeInTheDocument();
  });

  it('loads words from a mocked HTML URL and shows CORS fallback on fetch failure', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      headers: { get: () => 'text/html; charset=utf-8' },
      text: async () =>
        '<html><body><article><p>volcano volcano lava magma</p></article></body></html>',
    } as unknown as Response);

    renderWordCloud();
    fireEvent.click(screen.getByRole('button', { name: 'Toggle Settings Test' }));
    fireEvent.click(screen.getByRole('button', { name: 'From URL' }));

    const input = screen.getByPlaceholderText('https://en.wikipedia.org/wiki/Solar_System');
    fireEvent.change(input, { target: { value: 'https://example.org/volcano' } });
    fireEvent.click(screen.getByRole('button', { name: 'Load' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'volcano' })).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'lava' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'magma' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Simulate CORS / network failure
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    fireEvent.change(input, { target: { value: 'https://blocked.example.org/page' } });
    fireEvent.click(screen.getByRole('button', { name: 'Load' }));

    await waitFor(() => {
      expect(
        screen.getByText(/This site blocks direct reading in the browser/i)
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Switch to Paste Text' }));
    expect(
      screen.getByPlaceholderText('Paste a story, article, or word list here...')
    ).toBeInTheDocument();
  });

  it('activates the stage outline drawing pad when Draw Shape is clicked', () => {
    renderWordCloud();
    fireEvent.click(screen.getByRole('button', { name: 'Draw Shape' }));

    expect(screen.getByText('Draw your shape outline on the canvas')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Done' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear' })).toBeInTheDocument();
  });
});

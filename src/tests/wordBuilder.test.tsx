import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import confetti from 'canvas-confetti';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { WordBuilder } from '../components/tools/literacy/WordBuilder';
import { segmentWordToTiles } from '../components/tools/literacy/WordBuilder/phonicsData';
import enMessages from '../i18n/en.json';

interface HeaderSnapshot {
  headerActions: React.ReactNode;
  isConfigOpen: boolean;
  setIsConfigOpen: (open: boolean) => void;
  onReset: (() => void) | null;
}

const audioSrcs: string[] = [];
let autoEndAudio = true;
const speechSpeakSpy = vi.fn();
const speechCancelSpy = vi.fn();

class MockSpeechSynthesisUtterance {
  text: string;
  rate = 1;
  lang = '';
  voice: unknown = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(text: string) {
    this.text = text;
  }
}

class MockAudio {
  private _src = '';
  playbackRate = 1;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;

  get src() {
    return this._src;
  }

  set src(value: string) {
    this._src = value;
    if (value) audioSrcs.push(value);
  }

  pause() {}

  play() {
    if (autoEndAudio) {
      queueMicrotask(() => this.onended?.());
    }
    return Promise.resolve();
  }
}

const renderWordBuilder = () => {
  let headerRef: HeaderSnapshot | null = null;

  const HeaderHarness = () => {
    const header = useHeader();
    React.useEffect(() => {
      headerRef = {
        headerActions: header.headerActions,
        isConfigOpen: header.isConfigOpen,
        setIsConfigOpen: header.setIsConfigOpen,
        onReset: header.onReset,
      };
    });
    return <div data-testid="header-actions">{header.headerActions}</div>;
  };

  const utils = render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <HeaderHarness />
          <WordBuilder />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

  return {
    ...utils,
    getHeader: () => headerRef!,
  };
};

describe('segmentWordToTiles', () => {
  it('segments CVC, digraph, double-consonant, long-vowel, and blend words', () => {
    expect(segmentWordToTiles('cat').map((t) => t.char)).toEqual(['c', 'a', 't']);
    expect(segmentWordToTiles('ship').map((t) => t.char)).toEqual(['sh', 'i', 'p']);
    expect(segmentWordToTiles('duck').map((t) => t.char)).toEqual(['d', 'u', 'ck']);
    expect(segmentWordToTiles('bright').map((t) => t.char)).toEqual(['br', 'igh', 't']);
    expect(segmentWordToTiles('hand').map((t) => t.char)).toEqual(['h', 'a', 'nd']);
    expect(segmentWordToTiles('rain').map((t) => t.char)).toEqual(['r', 'ai', 'n']);
  });
});

describe('WordBuilder', () => {
  beforeEach(() => {
    localStorage.clear();
    audioSrcs.length = 0;
    autoEndAudio = true;
    speechSpeakSpy.mockReset();
    speechCancelSpy.mockReset();
    vi.mocked(confetti).mockClear();

    vi.stubGlobal('Audio', MockAudio);
    vi.stubGlobal('SpeechSynthesisUtterance', MockSpeechSynthesisUtterance);
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      writable: true,
      value: {
        getVoices: vi.fn().mockReturnValue([]),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        cancel: speechCancelSpy,
        pause: vi.fn(),
        resume: vi.fn(),
        speak: (utterance: MockSpeechSynthesisUtterance) => {
          speechSpeakSpy(utterance.text);
          if (autoEndAudio) {
            queueMicrotask(() => utterance.onend?.());
          }
        },
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('builds upright tiles with dot/dash sound buttons, supports tap-to-swap and single-tile remove', async () => {
    const { container } = renderWordBuilder();

    // Add c, a, t from phonics bank
    fireEvent.click(screen.getByRole('button', { name: 'c' }));
    fireEvent.click(screen.getByRole('button', { name: 'a' }));
    fireEvent.click(screen.getByRole('button', { name: 't' }));

    // Ensure no italic class is applied to placed tiles or root tool workspace
    expect(container.querySelector('.italic')).toBeNull();

    // Single letters have dot sound buttons
    expect(container.querySelectorAll('[data-sound-button="dot"]')).toHaveLength(3);

    // Swap middle tile 'a' -> 'o' (cat -> cot)
    fireEvent.click(screen.getByRole('button', { name: 'a', pressed: false }));
    expect(await screen.findByText(/Tap a sound below to swap a/i)).toBeInTheDocument();

    // Click 'o' in phonics bank to replace 'a' in place
    fireEvent.click(screen.getByRole('button', { name: 'o' }));
    await waitFor(() => {
      expect(screen.queryByText(/Tap a sound below to swap/i)).toBeNull();
    });
    expect(screen.getByRole('button', { name: 'Remove o' })).toBeInTheDocument();

    // Swap 'c' -> 'sh' to verify dash sound button for digraph
    fireEvent.click(screen.getByRole('button', { name: 'c', pressed: false }));
    fireEvent.click(screen.getByRole('button', { name: 'sh' }));
    expect(container.querySelectorAll('[data-sound-button="dash"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-sound-button="dot"]')).toHaveLength(2);

    // Remove just 't' via its × button
    fireEvent.click(screen.getByRole('button', { name: 'Remove t' }));
    expect(screen.queryByRole('button', { name: 'Remove t' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Remove sh' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove o' })).toBeInTheDocument();
  });

  it('supports keyboard typing and Backspace, ignoring events inside inputs/textareas', () => {
    renderWordBuilder();

    // Typing letters builds tiles
    fireEvent.keyDown(window, { key: 'c' });
    fireEvent.keyDown(window, { key: 'a' });
    fireEvent.keyDown(window, { key: 't' });
    expect(screen.getByRole('button', { name: 'Remove c' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove a' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove t' })).toBeInTheDocument();

    // Backspace removes last tile
    fireEvent.keyDown(window, { key: 'Backspace' });
    expect(screen.queryByRole('button', { name: 'Remove t' })).toBeNull();

    // Events inside input / textarea are ignored
    const input = document.createElement('input');
    document.body.appendChild(input);
    fireEvent.keyDown(input, { key: 'z' });
    expect(screen.queryByRole('button', { name: 'Remove z' })).toBeNull();
    document.body.removeChild(input);

    const textarea = document.createElement('textarea');
    document.body.appendChild(textarea);
    fireEvent.keyDown(textarea, { key: 'x' });
    expect(screen.queryByRole('button', { name: 'Remove x' })).toBeNull();
    document.body.removeChild(textarea);
  });

  it('blends via speechSynthesis for whole word without fetching <wholeword>.ogg and stops cleanly', async () => {
    const { getHeader } = renderWordBuilder();

    fireEvent.keyDown(window, { key: 'c' });
    fireEvent.keyDown(window, { key: 'a' });
    fireEvent.keyDown(window, { key: 't' });
    audioSrcs.length = 0;

    // Trigger Blend (Listen)
    fireEvent.click(screen.getByRole('button', { name: 'Listen' }));

    await waitFor(() => {
      expect(speechSpeakSpy).toHaveBeenCalledWith('cat');
    });

    // Must never request /assets/audio/phonics/cat.ogg
    expect(audioSrcs.some((src) => src.includes('cat.ogg'))).toBe(false);
    expect(audioSrcs).toContain('/assets/audio/phonics/c.ogg');
    expect(audioSrcs).toContain('/assets/audio/phonics/a.ogg');
    expect(audioSrcs).toContain('/assets/audio/phonics/t.ogg');

    // Playback finishes and Listen returns (not stuck)
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Listen' })).toBeInTheDocument();
    });

    // Test Stop interrupts active playback cleanly without hanging
    autoEndAudio = false;
    fireEvent.click(screen.getByRole('button', { name: 'Listen' }));
    expect(screen.getByRole('button', { name: 'Stop' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(screen.getByRole('button', { name: 'Listen' })).toBeInTheDocument();
    expect(speechCancelSpy).toHaveBeenCalled();

    // Test Reset also stops active playback cleanly
    fireEvent.click(screen.getByRole('button', { name: 'Listen' }));
    expect(screen.getByRole('button', { name: 'Stop' })).toBeInTheDocument();

    act(() => {
      getHeader().onReset?.();
    });
    expect(screen.getByRole('button', { name: 'Listen' })).toBeInTheDocument();
  });

  it('supports Challenge mode with incorrect and correct checks plus confetti', async () => {
    renderWordBuilder();

    // Switch to Challenge mode (default first word in wb-cvc is 'cat')
    fireEvent.click(screen.getByRole('button', { name: 'Challenge' }));
    expect(screen.getByText('Build the word you hear')).toBeInTheDocument();

    // Build wrong word: cot
    fireEvent.keyDown(window, { key: 'c' });
    fireEvent.keyDown(window, { key: 'o' });
    fireEvent.keyDown(window, { key: 't' });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));

    expect(screen.getByText(/Almost! Listen again/i)).toBeInTheDocument();
    expect(vi.mocked(confetti)).not.toHaveBeenCalled();

    // Swap 'o' -> 'a' to build 'cat'
    fireEvent.click(screen.getByRole('button', { name: 'o', pressed: false }));
    fireEvent.click(screen.getByRole('button', { name: 'a' }));
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));

    expect(await screen.findByText(/Great job! You built cat!/i)).toBeInTheDocument();
    expect(vi.mocked(confetti)).toHaveBeenCalledTimes(1);
  });

  it('updates UI from settings toggles (uppercase, sound buttons, phonics groups)', () => {
    const { container, getHeader } = renderWordBuilder();

    fireEvent.keyDown(window, { key: 'c' });
    expect(container.querySelectorAll('[data-sound-button="dot"]')).toHaveLength(1);

    // Open SettingsPanel via header context
    act(() => {
      getHeader().setIsConfigOpen(true);
    });

    // Switch Letter Case to uppercase (ABC)
    fireEvent.click(screen.getByRole('button', { name: 'ABC' }));
    expect(screen.getByRole('button', { name: 'C', pressed: false })).toBeInTheDocument();

    // Toggle Sound Buttons off
    fireEvent.click(screen.getByRole('button', { name: /Sound Buttons/i }));
    expect(container.querySelectorAll('[data-sound-button]')).toHaveLength(0);

    // Disable 'End Blends' phonics group
    const endBlendsToggle = screen.getByRole('button', { name: 'End Blends', pressed: true });
    fireEvent.click(endBlendsToggle);
    expect(screen.getByRole('button', { name: 'End Blends', pressed: false })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'ND' })).toBeNull();
  });
});

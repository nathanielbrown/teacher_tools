import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { QRCodeGenerator } from '../components/tools/creative/QRCodeGenerator';
import {
  MAX_QR_LENGTH,
  getContrastRatio,
  hasScanContrastIssue,
  sanitizeQrText,
} from '../components/tools/creative/QRCodeGenerator/utils';

const HeaderConfigToggleButton = () => {
  const { setIsConfigOpen } = useHeader();
  return (
    <button type="button" onClick={() => setIsConfigOpen(true)}>
      Open Test Settings
    </button>
  );
};

const renderQRCodeGenerator = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <HeaderConfigToggleButton />
          <QRCodeGenerator />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('QRCodeGenerator helpers', () => {
  it('trims and clamps QR text to MAX_QR_LENGTH', () => {
    expect(sanitizeQrText('  https://classrex.com  ')).toBe('https://classrex.com');
    expect(sanitizeQrText('   ')).toBe('');
    const oversized = 'a'.repeat(MAX_QR_LENGTH + 40);
    expect(sanitizeQrText(oversized)).toHaveLength(MAX_QR_LENGTH);
  });

  it('computes contrast ratios and flags low-contrast color pairs', () => {
    expect(getContrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1);
    expect(getContrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
    expect(hasScanContrastIssue('#0f172a', '#ffffff')).toBe(false);
    expect(hasScanContrastIssue('#fef08a', '#ffffff')).toBe(true);
    expect(hasScanContrastIssue('#ffffff', '#f8fafc')).toBe(true);
  });
});

describe('QRCodeGenerator component', () => {
  beforeEach(() => {
    storage.clear();
    vi.restoreAllMocks();
  });

  it('renders QR canvas, updates text, handles empty state, and downloads PNG', () => {
    const toDataUrlSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'toDataURL')
      .mockReturnValue('data:image/png;base64,mock');
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    const { container } = renderQRCodeGenerator();

    expect(container.querySelector('canvas')).toBeInTheDocument();
    const downloadBtn = screen.getByRole('button', { name: /download/i });
    expect(downloadBtn).toBeEnabled();

    // Download triggers PNG export
    fireEvent.click(downloadBtn);
    expect(toDataUrlSpy).toHaveBeenCalledWith('image/png');
    expect(anchorClickSpy).toHaveBeenCalled();

    // Typing updates value and char count
    const textarea = screen.getByLabelText('Type a link or message...');
    fireEvent.change(textarea, { target: { value: 'Hello Class' } });
    expect(screen.getByTestId('qr-char-count')).toHaveTextContent(`11/${MAX_QR_LENGTH}`);

    // Clearing hides canvas, shows empty hint, and disables download
    fireEvent.click(screen.getByRole('button', { name: /clear/i }));
    expect(container.querySelector('canvas')).not.toBeInTheDocument();
    expect(screen.getByTestId('qr-empty-state')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /download/i })).toBeDisabled();
  });

  it('shows contrast warning when low-contrast colors are chosen in settings', () => {
    renderQRCodeGenerator();

    fireEvent.click(screen.getByRole('button', { name: 'Open Test Settings' }));

    const fgInput = screen.getByLabelText('Code Color');
    const bgInput = screen.getByLabelText('Background');

    fireEvent.change(fgInput, { target: { value: '#ffffff' } });
    fireEvent.change(bgInput, { target: { value: '#f8fafc' } });

    expect(screen.getByRole('alert')).toHaveTextContent('Low contrast');
  });
});

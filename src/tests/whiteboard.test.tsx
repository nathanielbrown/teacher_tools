import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { Whiteboard } from '../components/tools/creative/Whiteboard';
import {
  BACKGROUNDS,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  drawBackground,
  drawStroke,
  exportCompositeBoard,
} from '../components/tools/creative/Whiteboard/canvas';

const renderWhiteboard = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <Whiteboard />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('Whiteboard canvas helpers', () => {
  it('draws every background preset and stroke type without errors', () => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;

    BACKGROUNDS.forEach((bg) => {
      expect(() => drawBackground(ctx, LOGICAL_WIDTH, LOGICAL_HEIGHT, bg, false)).not.toThrow();
    });

    expect(() =>
      drawStroke(ctx, {
        id: 's1',
        tool: 'pen',
        color: '#0f172a',
        size: 5,
        points: [{ x: 10, y: 10 }, { x: 40, y: 40 }],
      })
    ).not.toThrow();

    expect(() =>
      drawStroke(ctx, {
        id: 's2',
        tool: 'eraser',
        color: '#000000',
        size: 5,
        points: [{ x: 20, y: 20 }],
      })
    ).not.toThrow();
  });

  it('exports composite PNG data url', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,board');
    const result = exportCompositeBoard([], 'grid', false);
    expect(result).toBe('data:image/png;base64,board');
  });
});

describe('Whiteboard component', () => {
  beforeEach(() => {
    storage.clear();
    vi.restoreAllMocks();
  });

  it('draws strokes, undoes/redoes, clears, and switches tools', () => {
    renderWhiteboard();

    const canvas = screen.getByTestId('whiteboard-canvas');
    const clearBtn = screen.getByRole('button', { name: /clear/i });
    expect(clearBtn).toBeDisabled();

    fireEvent.pointerDown(canvas, { clientX: 50, clientY: 50, pointerId: 1 });
    fireEvent.pointerMove(canvas, { clientX: 120, clientY: 120, pointerId: 1 });
    fireEvent.pointerUp(canvas, { clientX: 120, clientY: 120, pointerId: 1 });

    expect(clearBtn).toBeEnabled();

    fireEvent.click(screen.getByLabelText('Undo'));
    expect(clearBtn).toBeDisabled();

    fireEvent.click(screen.getByLabelText('Redo'));
    expect(clearBtn).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: 'Highlight' }));
    fireEvent.click(screen.getByRole('button', { name: 'Eraser' }));
    fireEvent.click(clearBtn);
    expect(clearBtn).toBeDisabled();
  });
});

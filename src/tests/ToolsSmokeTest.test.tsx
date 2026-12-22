import { describe, it, expect, vi } from 'vitest';
import { render, act } from '@testing-library/react';
import React from 'react';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { tools } from '../data/tools';

// Mock scrollIntoView as it's not implemented in JSDOM
window.HTMLElement.prototype.scrollIntoView = vi.fn();

// Mock speechSynthesis
Object.defineProperty(window, 'speechSynthesis', {
  value: {
    getVoices: vi.fn().mockReturnValue([]),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    speak: vi.fn(),
    cancel: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    onvoiceschanged: null,
  },
  writable: true
});

import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import Matter from 'matter-js';

// Mock Matter.Bodies.fromVertices and Render as they might be missing in test env
const patchMatter = (obj: any) => {
  if (!obj) return;
  if (obj.Bodies && !obj.Bodies.fromVertices) obj.Bodies.fromVertices = () => ({});
  if (!obj.Render) obj.Render = {};
  
  // Always mock these to ensure they work in JSDOM
  obj.Render.create = () => ({ 
    canvas: { 
      style: {}, 
      remove: () => {} 
    } 
  });
  obj.Render.run = () => {};
  obj.Render.stop = () => {};
};

patchMatter(Matter);
if ((Matter as any).default) patchMatter((Matter as any).default);

describe('Tools Smoke Test', () => {
  // We iterate over the actual tools array used by the app
  tools.forEach((tool) => {
    if (!tool.component || tool.hidden) {
        return;
    }

    it(`renders ${tool.name} and passes interaction smoke test`, async () => {
      let capturedHeader: ReturnType<typeof useHeader> | null = null;
      
      const HeaderCapture = ({ onCapture }: { onCapture: (h: ReturnType<typeof useHeader>) => void }) => {
        const header = useHeader();
        onCapture(header);
        return null;
      };

      // We wrap in providers to satisfy useSettings(), useHeader(), etc.
      const { container, unmount } = render(
        <React.Suspense fallback={<div>Loading...</div>}>
          <SettingsProvider>
            <HeaderProvider>
              <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
                <HeaderCapture onCapture={(h) => { capturedHeader = h; }} />
                <tool.component />
              </IntlProvider>
            </HeaderProvider>
          </SettingsProvider>
        </React.Suspense>
      );

      // 1. Verify Info Content
      // Stability: Every tool should provide educational info (via i18n `tool.<id>.info` or header/registry fallback)
      const header = capturedHeader as ReturnType<typeof useHeader> | null;
      const i18nInfoKey = `tool.${tool.id}.info` as keyof typeof enMessages;
      const hasInfo = Boolean(enMessages[i18nInfoKey]) || Boolean(tool.infoContent) || Boolean(header?.headerInfo);
      expect(hasInfo, `Tool ${tool.name} is missing educational info (tool.${tool.id}.info)`).toBe(true);

      // 1b. Verify ToolPanel inner wrapper layout invariants
      container.querySelectorAll('.glass-card').forEach((card) => {
        const scaledWrapper = card.querySelector(':scope > div.z-10');
        if (!scaledWrapper) return;
        expect(
          scaledWrapper.className,
          `Tool ${tool.name} ToolPanel scaled wrapper must use flex-col`
        ).toContain('flex-col');
        expect(
          card.className,
          `Tool ${tool.name} ToolPanel outer card must not put overflow-y-auto on className`
        ).not.toContain('overflow-y-auto');
      });

      // 2. Test Rendering of Info Content (to catch crashes in the info view)
      const renderWithProviders = (ui: React.ReactElement) => {
        return render(
          <SettingsProvider>
            <HeaderProvider>
              <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
                {ui}
              </IntlProvider>
            </HeaderProvider>
          </SettingsProvider>
        );
      };

      if (tool.infoContent) {
        renderWithProviders(<div>{tool.infoContent}</div>);
      }
      if (header?.helpContent) {
        if (Array.isArray(header.helpContent)) {
          renderWithProviders(
            <div>{header.helpContent.map((c: React.ReactNode, i: number) => <p key={i}>{c}</p>)}</div>
          );
        } else {
          renderWithProviders(<div>{header.helpContent}</div>);
        }
      }

      // 3. Test Reset Functionality
      // Stability: Calling reset should never crash the tool
      if (header?.onReset) {
        const resetHandler = typeof header.onReset === 'function' ? header.onReset : null;
        
        if (resetHandler) {
          await act(async () => {
            // Check if it's the pattern where we pass a function to a setter
            // Many tools do: setOnReset(() => reset)
            try {
              // Try calling it. If it returns a function, that's the actual reset logic.
              const result: unknown = resetHandler();
              if (typeof result === 'function') {
                (result as () => void)();
              }
            } catch (e) {
              console.error(`Reset failed for ${tool.name}:`, e);
              throw e;
            }
          });
        }
      }

      // Clean up after each render to keep memory usage low
      unmount();
    });
  });
});

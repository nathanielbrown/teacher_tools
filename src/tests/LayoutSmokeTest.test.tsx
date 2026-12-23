import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { Layout } from '../components/Layout';
import App from '../App';

// Mock logo
vi.mock('../assets/ClassRex_logo.png', () => ({
  default: 'logo.png'
}));

// Mock scrollIntoView
window.HTMLElement.prototype.scrollIntoView = vi.fn();

describe('Layout Smoke Test', () => {
  const renderLayout = (currentTool = 'home') => {
    return render(
      <SettingsProvider>
        <HeaderProvider>
          <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
            <Layout 
              currentTool={currentTool}
              activeTab="Teacher Tools"
              onNavigate={vi.fn()}
              onTabChange={vi.fn()}
            >
              <div data-testid="tool-content">Tool Content</div>
            </Layout>
          </IntlProvider>
        </HeaderProvider>
      </SettingsProvider>
    );
  };

  it('renders the layout and the tool content', () => {
    renderLayout();
    expect(screen.getByTestId('tool-content')).toBeDefined();
    // Use a more specific selector for ClassRex (e.g., in the sidebar)
    expect(screen.getAllByText('ClassRex').length).toBeGreaterThan(0);
  });

  it('opens and closes the about modal', async () => {
    renderLayout();
    
    // There might be multiple info icons, let's use the title
    const aboutButton = screen.getByTitle('About ClassRex');
    fireEvent.click(aboutButton);
    
    expect(screen.getByRole('heading', { name: /About ClassRex/i })).toBeDefined();
    
    const closeButton = screen.getByText('❌');
    fireEvent.click(closeButton);
    
    expect(screen.queryByText('About ClassRex')).toBeNull();
  });

  it('renders the tool header and the combined help & info panel', async () => {
    renderLayout('storystarters');
    
    // Use heading level 1 to distinguish the tool header from the sidebar link and guide/FAQ headings
    expect(screen.getByRole('heading', { level: 1, name: /Story Starters/i })).toBeDefined();

    // Classroom Guide is not rendered outside the Help area
    expect(screen.queryByText('Classroom Guide')).toBeNull();
    expect(screen.queryByText('Target Year Levels')).toBeNull();
    expect(screen.queryByText('Frequently Asked Questions')).toBeNull();

    const helpInfoButton = screen.getByTitle('Help & Usage');
    fireEvent.click(helpInfoButton);
    expect(helpInfoButton.className).toContain('bg-primary');
    expect(helpInfoButton.className).not.toContain('bg-slate-800');

    // Confirm both areas are merged into a single panel with no duplicates
    expect(screen.getAllByText('Information')).toHaveLength(1);
    expect(screen.getAllByText('How to Use')).toHaveLength(1);
    expect(screen.getAllByText('Target Year Levels')).toHaveLength(1);
    expect(screen.getAllByText('Frequently Asked Questions')).toHaveLength(1);
    
    const closeOverlayButton = screen.getAllByRole('button').find(b => b.innerHTML.includes('X') || b.querySelector('svg'));
    if (closeOverlayButton) {
        fireEvent.click(closeOverlayButton);
    }
  });

  it('keeps definite h-full height on tool stage when entering fullscreen', () => {
    renderLayout('lettertracing');

    const enterFullscreenBtn = screen.getByTitle('Enter Fullscreen');
    fireEvent.click(enterFullscreenBtn);

    const exitFullscreenBtn = screen.getByTitle('Exit Fullscreen');
    expect(exitFullscreenBtn).toBeInTheDocument();
    expect(exitFullscreenBtn.className).toContain('bg-primary');
    expect(exitFullscreenBtn.className).not.toContain('bg-slate-800');
    const main = screen.getByRole('main');
    const motionContainer = main.firstElementChild as HTMLElement;
    const stageWrapper = motionContainer.firstElementChild as HTMLElement;

    expect(motionContainer.className).toContain('h-full');
    expect(motionContainer.className).not.toContain('min-h-full');
    expect(stageWrapper.className).toContain('h-full');
  });

  it('mounts the root App entry point without circular initialization errors', async () => {
    render(<App />);
    const brands = await screen.findAllByText('ClassRex');
    expect(brands.length).toBeGreaterThan(0);
  });
});

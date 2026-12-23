import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { MetadataManager } from '../App';
import { NotFoundPage } from '../components/NotFoundPage';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { Dashboard } from '../components/Dashboard';
import { HelpOverlay } from '../components/layout/HelpOverlay';
import { ToolGuideSection } from '../components/layout/ToolGuideSection';
import { tools } from '@data/tools';
import {
  SITE_URL,
  TOOL_SYNONYMS,
  formatYearRangeLabels,
  formatTypicalAgeRange,
  getToolHelpStepsFromMessages,
  buildToolSeoTitle,
  buildToolMetaDescription,
  buildToolFaqs,
  buildJsonLdGraph,
} from '@data/seo';

describe('SEO & GEO helpers', () => {
  it('formats year ranges for Years, Grades, Ages, and short badges', () => {
    expect(formatYearRangeLabels([0, 6])).toEqual({
      yearsLabel: 'Prep–Year 6',
      gradesLabel: 'Grades K–6',
      agesLabel: 'Ages 5–12',
      shortBadge: 'K–6',
    });
    expect(formatYearRangeLabels([7, 12])).toEqual({
      yearsLabel: 'Year 7–Year 12',
      gradesLabel: 'Grades 7–12',
      agesLabel: 'Ages 12–18',
      shortBadge: 'Y7–12',
    });
  });

  it('builds rich tool titles and concise meta descriptions', () => {
    expect(buildToolSeoTitle('Countdown', 'Teacher Tools')).toBe(
      'Countdown — Free Interactive Classroom Tool | ClassRex'
    );
    expect(buildToolSeoTitle('Higher Or Lower', 'Classroom Games')).toBe(
      'Higher Or Lower — Free Educational Classroom Game | ClassRex'
    );

    const desc = buildToolMetaDescription(
      'Countdown',
      'Visual Time Management for Lessons',
      'Set a timer and choose from multiple visualization modes.',
      [0, 12]
    );
    expect(desc.length).toBeLessThanOrEqual(160);
    expect(desc.toLowerCase()).toContain('free');
    expect(desc.toLowerCase()).toContain('offline');
  });

  it('builds 3 fallback or 4 AEO FAQ items and matching HowTo JSON-LD graph for tools', () => {
    const fallbackFaqs = buildToolFaqs({
      toolName: 'Countdown',
      shortDesc: 'Visual Time Management for Lessons',
      infoText: 'Set a timer with multiple visualization modes.',
      yearRange: [0, 12],
      sectionName: 'Time & Scheduling',
      mainSection: 'Teacher Tools',
    });
    expect(fallbackFaqs).toHaveLength(3);

    const helpSteps = getToolHelpStepsFromMessages('countdown', enMessages, enMessages);
    expect(helpSteps.length).toBeGreaterThanOrEqual(2);

    const faqs = buildToolFaqs({
      toolName: 'Countdown',
      shortDesc: 'Visual Time Management for Lessons',
      infoText: 'Set a timer with multiple visualization modes.',
      yearRange: [0, 12],
      sectionName: 'Time & Scheduling',
      mainSection: 'Teacher Tools',
      helpSteps,
      synonyms: TOOL_SYNONYMS.countdown,
    });
    expect(faqs).toHaveLength(4);
    expect(faqs[1].question).toBe('How do you use Countdown?');
    expect(faqs[1].answer).toContain('1)');
    expect(formatTypicalAgeRange([0, 6])).toBe('5-12');

    const ld = buildJsonLdGraph({
      kind: 'tool',
      url: `${SITE_URL}/TeacherTools/countdown`,
      toolName: 'Countdown',
      description: 'Visual timer for classrooms.',
      shortDesc: 'Visual Time Management for Lessons',
      mainSection: 'Teacher Tools',
      sectionName: 'Time & Scheduling',
      yearRange: [0, 12],
      imageUrl: `${SITE_URL}/og/teacher-tools.png`,
      breadcrumbs: [
        { name: 'ClassRex', url: `${SITE_URL}/` },
        { name: 'Teacher Tools', url: `${SITE_URL}/TeacherTools` },
        { name: 'Countdown', url: `${SITE_URL}/TeacherTools/countdown` },
      ],
      faqs,
      helpSteps,
      keywords: TOOL_SYNONYMS.countdown,
    });
    const graph = ld['@graph'] as Array<Record<string, unknown>>;
    const appNode = graph.find(
      (n) => Array.isArray(n['@type']) && n['@type'].includes('WebApplication')
    );
    expect(appNode).toBeDefined();
    expect(appNode?.typicalAgeRange).toBe('5-18');
    expect(Array.isArray(appNode?.audience)).toBe(true);
    expect(typeof appNode?.keywords).toBe('string');
    expect(graph.some((n) => n['@type'] === 'BreadcrumbList')).toBe(true);
    expect(graph.some((n) => n['@type'] === 'FAQPage')).toBe(true);
    const howToNode = graph.find((n) => n['@type'] === 'HowTo');
    expect(howToNode).toBeDefined();
    expect(Array.isArray(howToNode?.step)).toBe(true);
  });

  it('ensures every visible classroom tool has rich info and localized help steps', () => {
    const visibleTools = tools.filter((t) => !t.hidden && t.id !== 'config');
    for (const tool of visibleTools) {
      const info = (enMessages as Record<string, string>)[`tool.${tool.id}.info`];
      expect(info, `Missing tool.${tool.id}.info`).toBeTruthy();
      expect(info.length, `tool.${tool.id}.info too short`).toBeGreaterThanOrEqual(100);

      const steps = getToolHelpStepsFromMessages(tool.id, enMessages, enMessages);
      expect(steps.length, `Tool ${tool.id} needs >= 2 localized help steps`).toBeGreaterThanOrEqual(2);
    }
  });

  it('builds hub and about JSON-LD graphs', () => {
    const hub = buildJsonLdGraph({
      kind: 'hub',
      url: `${SITE_URL}/TeacherTools`,
      title: 'Teacher Tools | ClassRex',
      description: 'Teacher tools',
      imageUrl: `${SITE_URL}/og/teacher-tools.png`,
      breadcrumbs: [{ name: 'ClassRex', url: `${SITE_URL}/` }],
      items: [{ name: 'Countdown', url: `${SITE_URL}/TeacherTools/countdown`, description: 'Timer' }],
    });
    const hubGraph = hub['@graph'] as Array<Record<string, unknown>>;
    expect(hubGraph.some((n) => n['@type'] === 'CollectionPage')).toBe(true);
    expect(hubGraph.some((n) => n['@type'] === 'WebSite')).toBe(true);

    const about = buildJsonLdGraph({
      kind: 'about',
      url: `${SITE_URL}/about`,
      title: 'About ClassRex',
      description: 'About page',
      imageUrl: `${SITE_URL}/og/default.png`,
      breadcrumbs: [{ name: 'ClassRex', url: `${SITE_URL}/` }],
    });
    const aboutGraph = about['@graph'] as Array<Record<string, unknown>>;
    expect(aboutGraph.some((n) => n['@type'] === 'AboutPage')).toBe(true);
  });
});

describe('MetadataManager head tags', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
  });

  const renderMeta = (currentTool: string, activeTab: string, locale: 'en' | 'fr' = 'en') =>
    render(
      <IntlProvider locale={locale} messages={enMessages} defaultLocale="en">
        <MetadataManager currentTool={currentTool} activeTab={activeTab} locale={locale} />
      </IntlProvider>
    );

  it('sets canonical URL matching routed path, hreflang alternates, and JSON-LD for tools', () => {
    renderMeta('higherorlower', 'Classroom Games', 'en');
    expect(document.title).toContain('Free Educational Classroom Game');
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      `${SITE_URL}/ClassroomGames/higherorlower`
    );
    expect(document.querySelectorAll('link[rel="alternate"][hreflang]').length).toBe(7); // 6 locales + x-default
    const ld = JSON.parse(document.getElementById('classrex-jsonld')?.textContent || '{}');
    expect(Array.isArray(ld['@graph'])).toBe(true);
  });

  it('sets Classroom Games hub title (not Teacher Tools) and noindex on config', () => {
    renderMeta('home', 'Classroom Games', 'en');
    expect(document.title).toContain('Classroom Games');
    expect(document.title).not.toContain('Teacher Tools');

    renderMeta('config', 'Teacher Tools', 'en');
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'noindex, follow'
    );
    expect(document.querySelectorAll('link[rel="alternate"][hreflang]').length).toBe(0);
  });

  it('sets noindex and removes hreflang for unknown tools and pre-fills NotFoundPage search', () => {
    renderMeta('doesnotexist999', 'Teacher Tools', 'en');
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'noindex, follow'
    );
    expect(document.querySelectorAll('link[rel="alternate"][hreflang]').length).toBe(0);

    const { rerender } = render(
      <SettingsProvider>
        <HeaderProvider>
          <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
            <NotFoundPage
              unknownPath="doesnotexist999"
              onNavigate={() => {}}
              onTabChange={() => {}}
            />
          </IntlProvider>
        </HeaderProvider>
      </SettingsProvider>
    );
    expect(screen.getByRole('heading', { name: /Tool not found/i })).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toHaveValue('doesnotexist999');
    expect(screen.getByText(/No tools matched your search/i)).toBeInTheDocument();

    rerender(
      <SettingsProvider>
        <HeaderProvider>
          <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
            <NotFoundPage
              unknownPath="dice-roll"
              onNavigate={() => {}}
              onTabChange={() => {}}
            />
          </IntlProvider>
        </HeaderProvider>
      </SettingsProvider>
    );
    expect(screen.getByRole('searchbox')).toHaveValue('dice roll');
    expect(screen.getByRole('link', { name: /Dice Roller/i })).toBeInTheDocument();
  });
});

describe('Target year levels moved from menus to Help & Guide sections', () => {
  const wrap = (ui: React.ReactElement) =>
    render(
      <SettingsProvider>
        <HeaderProvider>
          <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
            {ui}
          </IntlProvider>
        </HeaderProvider>
      </SettingsProvider>
    );

  it('omits year-level badges from Dashboard tool cards', () => {
    wrap(<Dashboard activeTab="Teacher Tools" onNavigate={() => {}} />);
    expect(screen.queryByText('K–6')).toBeNull();
    expect(screen.queryByText('K–12')).toBeNull();
    expect(screen.queryByText('Y7–12')).toBeNull();
  });

  it('renders Target Year Levels, Information, How to Use, and FAQs inside HelpOverlay', () => {
    const clockTool = tools.find((t) => t.id === 'clock')!;
    wrap(
      <HelpOverlay
        tool={clockTool}
        isPrimary={false}
        headerInfo={null}
        helpContent={null}
        onClose={() => {}}
      />
    );
    expect(screen.getByText('Target Year Levels')).toBeInTheDocument();
    expect(screen.getAllByText(/Prep–Year 6/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Grades K–6/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Ages 5–12/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Information')).toBeInTheDocument();
    expect(screen.getByText('How to Use')).toBeInTheDocument();
    expect(screen.getByText(/How do you use Analogue Digital Clock\?/)).toBeInTheDocument();
  });

  it('renders Target Year Levels, Information, semantic How to Use list, and 4 FAQs in ToolGuideSection', () => {
    const clockTool = tools.find((t) => t.id === 'clock')!;
    const { container } = wrap(
      <ToolGuideSection
        tool={clockTool}
        isPrimary={false}
        onNavigate={() => {}}
        onTabChange={() => {}}
      />
    );
    expect(screen.getByText('Target Year Levels')).toBeInTheDocument();
    expect(screen.getAllByText(/Prep–Year 6/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Information')).toBeInTheDocument();
    expect(screen.getByText('How to Use')).toBeInTheDocument();
    const listItems = container.querySelectorAll('ol li');
    expect(listItems.length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/How do you use Analogue Digital Clock\?/)).toBeInTheDocument();
  });
});

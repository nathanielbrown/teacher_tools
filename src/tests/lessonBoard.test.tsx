import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { LessonBoard } from '../components/tools/classroom/LessonBoard';
import {
  BOARD_TEMPLATE_ORDER,
  createTemplateContent,
  getBoardScaleClasses,
} from '../components/tools/classroom/LessonBoard/templates';

const HeaderTestControls = () => {
  const { headerActions } = useHeader();
  return <div data-testid="header-actions-host">{headerActions}</div>;
};

const renderLessonBoard = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <HeaderTestControls />
          <LessonBoard />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('LessonBoard helpers', () => {
  it('builds starter content for all 5 templates and font scales', () => {
    BOARD_TEMPLATE_ORDER.forEach((tpl) => {
      const content = createTemplateContent(tpl);
      expect(content.heading.length).toBeGreaterThan(0);
    });

    expect(getBoardScaleClasses('huge').heading).toContain('text-4xl');
    expect(getBoardScaleClasses('normal').body).toContain('text-base');
  });
});

describe('LessonBoard component', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('switches templates, checks off steps, adds a step, and toggles Present mode', () => {
    renderLessonBoard();

    expect(screen.getByTestId('lessonboard-walt')).toBeInTheDocument();

    // Check off first WILF step
    fireEvent.click(screen.getByLabelText('Toggle Write at least 3 clear sentences'));

    // Add a new step
    fireEvent.click(screen.getByRole('button', { name: 'Add Step' }));
    expect(screen.getByDisplayValue('New step')).toBeInTheDocument();

    // Switch across Morning, Must Do, Big Message, and Now & Next
    fireEvent.click(screen.getByRole('button', { name: 'Morning' }));
    expect(screen.getByTestId('lessonboard-morning')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Must Do' }));
    expect(screen.getByTestId('lessonboard-checklist')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Big Message' }));
    expect(screen.getByTestId('lessonboard-banner')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Now & Next' }));
    expect(screen.getByTestId('lessonboard-now-next')).toBeInTheDocument();

    // Toggle Present mode via header action
    fireEvent.click(screen.getByRole('button', { name: 'Present' }));
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });
});

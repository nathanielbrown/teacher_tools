import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { ClassJobs } from '../components/tools/classroom/ClassJobs';
import {
  buildJobsExportRows,
  createDefaultJobsPlan,
  getUpNextStudents,
  rotateJobsPlan,
  shuffleJobsPlan,
} from '../components/tools/classroom/ClassJobs/roster';

const HeaderTestControls = () => {
  const { setIsConfigOpen } = useHeader();
  return (
    <button type="button" onClick={() => setIsConfigOpen(true)}>
      Open Test Settings
    </button>
  );
};

const renderClassJobs = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <HeaderTestControls />
          <ClassJobs />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('ClassJobs helpers', () => {
  const students = Array.from({ length: 12 }, (_, i) => `Student ${i + 1}`);

  it('assigns, rotates fairly, shuffles, and exports jobs', () => {
    const plan = createDefaultJobsPlan(students);
    expect(plan.jobs).toHaveLength(8);
    expect(plan.jobs[0].student).toBe('Student 1');

    const rotated = rotateJobsPlan(plan, students);
    expect(rotated.rotationOffset).toBe(8);
    expect(rotated.jobs[0].student).toBe('Student 9');

    const upNext = getUpNextStudents(rotated, students, 3);
    expect(upNext).toEqual(['Student 5', 'Student 6', 'Student 7']);

    const shuffled = shuffleJobsPlan(rotated, students);
    const assignedNames = shuffled.jobs.map((j) => j.student);
    expect(new Set(assignedNames).size).toBe(8);

    const rows = buildJobsExportRows(plan.jobs);
    expect(rows[0]).toEqual({ Job: 'Line Leader', Student: 'Student 1' });
  });
});

describe('ClassJobs component', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('rotates jobs, reassigns a student, and adds a custom job in settings', () => {
    renderClassJobs();

    expect(screen.getByTestId('job-student-job-1')).toHaveTextContent('Student 1');

    fireEvent.click(screen.getByRole('button', { name: 'Rotate Jobs' }));
    expect(screen.getByTestId('job-student-job-1')).toHaveTextContent('Student 9');

    fireEvent.change(screen.getByLabelText('Assign Line Leader'), {
      target: { value: 'Student 3' },
    });
    expect(screen.getByTestId('job-student-job-1')).toHaveTextContent('Student 3');

    fireEvent.click(screen.getByRole('button', { name: 'Open Test Settings' }));
    fireEvent.change(screen.getByPlaceholderText('Job name...'), {
      target: { value: 'Bell Ringer' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getByText('Bell Ringer')).toBeInTheDocument();
  });
});

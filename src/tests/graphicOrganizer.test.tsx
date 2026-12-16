import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { GraphicOrganizer } from '../components/tools/literacy/GraphicOrganizer';
import {
  buildExportRows,
  clampNotePosition,
  classifyNoteZone,
  createDefaultBoard,
  createPresetBoard,
  getZoneCounts,
} from '../components/tools/literacy/GraphicOrganizer/templates';

const renderGraphicOrganizer = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <GraphicOrganizer />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('GraphicOrganizer helpers', () => {
  it('clamps note positions inside board boundaries', () => {
    expect(clampNotePosition(-10, 120)).toEqual({ x: 8, y: 90 });
    expect(clampNotePosition(150, -5)).toEqual({ x: 92, y: 12 });
    expect(clampNotePosition(42.34, 55.66)).toEqual({ x: 42.3, y: 55.7 });
  });

  it('classifies notes accurately in 2-circle Venn diagram', () => {
    const titles = ['Land', 'Water'];
    expect(classifyNoteZone('venn2', { x: 25, y: 52 }, titles).id).toBe('zone-0');
    expect(classifyNoteZone('venn2', { x: 75, y: 52 }, titles).id).toBe('zone-1');
    expect(classifyNoteZone('venn2', { x: 50, y: 52 }, titles).id).toBe('both');
    expect(classifyNoteZone('venn2', { x: 8, y: 12 }, titles).id).toBe('outside');
  });

  it('classifies notes accurately in 3-circle Venn, T-Chart, KWL, and Mind Map', () => {
    expect(classifyNoteZone('venn3', { x: 50, y: 50 }, ['A', 'B', 'C']).id).toBe('all');
    expect(classifyNoteZone('venn3', { x: 25, y: 35 }, ['A', 'B', 'C']).label).toBe('A');

    expect(classifyNoteZone('tchart', { x: 20, y: 50 }, ['Pros', 'Cons']).label).toBe('Pros');
    expect(classifyNoteZone('tchart', { x: 80, y: 50 }, ['Pros', 'Cons']).label).toBe('Cons');

    expect(classifyNoteZone('kwl', { x: 15, y: 40 }, ['Know', 'Want', 'Learned']).label).toBe('Know');
    expect(classifyNoteZone('kwl', { x: 50, y: 40 }, ['Know', 'Want', 'Learned']).label).toBe('Want');
    expect(classifyNoteZone('kwl', { x: 85, y: 40 }, ['Know', 'Want', 'Learned']).label).toBe('Learned');

    expect(classifyNoteZone('mindmap', { x: 30, y: 30 }, ['Planets']).label).toBe('Planets');
  });

  it('computes zone counts and CSV export rows from presets', () => {
    const animals = createPresetBoard('animals_venn');
    const counts = getZoneCounts(animals.template, animals.board);
    expect(counts.find((c) => c.id === 'zone-0')?.count).toBe(2);
    expect(counts.find((c) => c.id === 'both')?.count).toBe(2);
    expect(counts.find((c) => c.id === 'zone-1')?.count).toBe(2);

    const rows = buildExportRows(animals.template, animals.board);
    expect(rows.length).toBe(6);
    expect(rows[0]).toEqual({ Zone: 'Land Animals', Idea: 'Lion' });

    const emptyBoard = createDefaultBoard('tchart');
    expect(emptyBoard.notes).toEqual([]);
  });
});

describe('GraphicOrganizer component', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('adds, edits, and deletes sticky notes and switches templates', () => {
    renderGraphicOrganizer();

    const input = screen.getByPlaceholderText('Add idea...');
    fireEvent.change(input, { target: { value: 'Solar Energy' } });
    fireEvent.submit(input.closest('form')!);

    expect(screen.getByText('Solar Energy')).toBeInTheDocument();

    // Edit card
    fireEvent.click(screen.getByLabelText('Edit card'));
    const editInput = screen.getByDisplayValue('Solar Energy');
    fireEvent.change(editInput, { target: { value: 'Wind Power' } });
    fireEvent.click(screen.getByLabelText('Save card'));

    expect(screen.getByText('Wind Power')).toBeInTheDocument();

    // Switch template to T-Chart and back to KWL
    fireEvent.click(screen.getAllByRole('button', { name: 'T-Chart' })[0]);
    expect(screen.getByDisplayValue('Side A')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Side B')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'KWL Chart' })[0]);
    expect(screen.getByDisplayValue('Know')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Want to Know')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Learned')).toBeInTheDocument();

    // Switch back to 2-Circle Venn and delete card
    fireEvent.click(screen.getAllByRole('button', { name: '2-Circle Venn' })[0]);
    expect(screen.getByText('Wind Power')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Delete card'));
    expect(screen.queryByText('Wind Power')).not.toBeInTheDocument();
  });
});

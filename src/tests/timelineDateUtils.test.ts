import { describe, it, expect } from 'vitest';
import {
  formatCompactYear,
  formatEventDate,
  formatEventDateRange,
  getEventSortValue,
  getEventLinearValue,
  getEventEndLinearValue,
  getLinearDateDetails,
  formatTickLabel,
  getCappedIncrements,
  computeAxisOffsets,
  getEventDateGroupKey,
  groupEventsByDate,
  selectSmartGroupGranularity,
} from '../components/tools/creative/TimelineBuilder/dateUtils';
import {
  parseTimelineCsv,
  serializeTimelineCsv,
} from '../components/tools/creative/TimelineBuilder/csvUtils';
import type { TimelineEvent, TimelineRenderNode } from '../components/tools/creative/TimelineBuilder/types';

describe('TimelineBuilder dateUtils', () => {
  it('formats BCE, CE, and million-year dates cleanly', () => {
    expect(formatCompactYear(1666)).toBe((1666).toLocaleString());
    expect(formatCompactYear(-500)).toBe('500 BCE');
    expect(formatCompactYear(-65000000)).toBe('65M BCE');
  });

  it('formats all four dateType granularities and date ranges', () => {
    expect(formatEventDate('year', 1969)).toBe((1969).toLocaleString());
    expect(formatEventDate('month', 1969, 7)).toBe(`Jul ${(1969).toLocaleString()}`);
    expect(formatEventDate('date', 1969, 7, 20)).toBe(`20 Jul ${(1969).toLocaleString()}`);
    expect(formatEventDate('datetime', 1969, 7, 20, '20:17')).toBe(
      `20 Jul ${(1969).toLocaleString()} 20:17`
    );

    expect(
      formatEventDateRange({
        dateType: 'year',
        year: 1914,
        endYear: 1918,
        text: 'WWI',
        emoji: '⚔️',
      })
    ).toBe(`${(1914).toLocaleString()} – ${(1918).toLocaleString()}`);

    expect(
      getEventEndLinearValue({
        dateType: 'year',
        year: 1914,
        endYear: 1918,
        text: 'WWI',
        emoji: '⚔️',
      })
    ).toBe(1918);
    expect(
      getEventEndLinearValue({
        dateType: 'year',
        year: 1914,
        text: 'Single',
        emoji: '⚔️',
      })
    ).toBeNull();
  });

  it('orders BCE and CE events monotonically with getEventSortValue', () => {
    const bce = getEventSortValue({ dateType: 'year', year: -300, text: 'A', emoji: '🏛️' });
    const earlyCe = getEventSortValue({ dateType: 'month', year: 1603, month: 3, text: 'B', emoji: '👑' });
    const laterCe = getEventSortValue({ dateType: 'date', year: 1603, month: 3, day: 24, text: 'C', emoji: '👑' });
    expect(bce).toBeLessThan(earlyCe);
    expect(earlyCe).toBeLessThan(laterCe);
  });

  it('maps linear dates to readable tick labels across scales', () => {
    const val = getEventLinearValue({
      dateType: 'datetime',
      year: 2024,
      month: 6,
      day: 15,
      time: '12:00',
      text: 'Test',
      emoji: '☀️',
    });
    const details = getLinearDateDetails(val);
    expect(details.year).toBe(2024);
    expect(details.month).toBe(6);
    expect(formatTickLabel(val, 'yearly')).toBe('Jun');
    expect(formatTickLabel(val, 'decade')).toBe((2024).toLocaleString());
  });

  it('caps intermediate year increments safely', () => {
    expect(getCappedIncrements(1900, 1950, 10)).toEqual([1910, 1920, 1930, 1940]);
    expect(getCappedIncrements(1900, 1950, 0)).toEqual([]);
  });

  it('separates overlapping cards and clamps within axis bounds', () => {
    const nodes: TimelineRenderNode[] = [
      {
        id: 'a',
        year: 1900,
        linearVal: 1900,
        endLinearVal: null,
        events: [{ id: 'a', dateType: 'year', year: 1900, text: 'A', emoji: '🌍' }],
        dateString: '1900',
        isEven: true,
        color: 'indigo',
      },
      {
        id: 'b',
        year: 1901,
        linearVal: 1901,
        endLinearVal: null,
        events: [{ id: 'b', dateType: 'year', year: 1901, text: 'B', emoji: '🚀' }],
        dateString: '1901',
        isEven: true,
        color: 'sky',
      },
    ];
    const axisLen = 800;
    const getPct = (val: number) => (val === 1900 ? 1 : 2);
    const offsets = computeAxisOffsets(nodes, axisLen, getPct, () => 200, 10, 8);

    const centerA = (getPct(1900) / 100) * axisLen + offsets[0];
    const centerB = (getPct(1901) / 100) * axisLen + offsets[1];

    expect(centerA - 100).toBeGreaterThanOrEqual(8);
    expect(centerB - centerA).toBeGreaterThanOrEqual(210);
    expect(centerB + 100).toBeLessThanOrEqual(axisLen - 8);
  });

  it('groups events sharing the same date while keeping distinct dates and ranges separate', () => {
    const events: TimelineEvent[] = [
      {
        id: '1',
        dateType: 'year',
        year: 1914,
        endYear: 1918,
        text: 'World War I',
        emoji: '⚔️',
        color: 'rose',
      },
      {
        id: '2',
        dateType: 'datetime',
        year: 1969,
        month: 7,
        day: 20,
        time: '20:17',
        text: 'Eagle lands on the Moon',
        emoji: '🚀',
        color: 'indigo',
      },
      {
        id: '3',
        dateType: 'datetime',
        year: 1969,
        month: 7,
        day: 20,
        time: '22:56',
        text: 'First step on the Moon',
        emoji: '🌙',
        color: 'sky',
      },
      {
        id: '4',
        dateType: 'year',
        year: 1969,
        text: 'ARPANET first message',
        emoji: '💻',
        color: 'violet',
      },
    ];

    expect(getEventDateGroupKey(events[1])).toBe(getEventDateGroupKey(events[2]));
    expect(getEventDateGroupKey(events[2])).not.toBe(getEventDateGroupKey(events[3]));

    const groups = groupEventsByDate(events);
    expect(groups).toHaveLength(3);
    expect(groups[0].label).toBe('1914');
    expect(groups[1].events).toHaveLength(2);
    expect(groups[1].granularity).toBe('month');
    expect(groups[1].label).toBe('Jul 1969');
    expect(groups[1].colors).toEqual(['indigo', 'sky']);
    expect(groups[2].events).toHaveLength(1);
    expect(groups[2].label).toBe('1969');
  });

  it('tries century, decade, year, month, day, then hour, picking the first with <=50% in one group and uniform labels', () => {
    const mk = (
      id: string,
      year: number,
      month?: number,
      day?: number,
      time?: string
    ): TimelineEvent => ({
      id,
      dateType: time ? 'datetime' : day ? 'date' : month ? 'month' : 'year',
      year,
      month,
      day,
      time,
      text: `Event ${id}`,
      emoji: '🌍',
    });

    // 1. Century: World History years -> selects 'century' with uniform ...00s labels
    const centuryEvents = [
      mk('1', 1603),
      mk('2', 1666),
      mk('3', 1804),
      mk('4', 1859),
      mk('5', 1914),
      mk('6', 1969, 7, 20),
      mk('7', 1989),
      mk('8', 2020),
    ];
    expect(selectSmartGroupGranularity(centuryEvents)).toBe('century');
    const centuryGroups = groupEventsByDate(centuryEvents);
    expect(centuryGroups.map((g) => g.label)).toEqual(['1600s', '1800s', '1900s', '2000s']);
    expect(centuryGroups.map((g) => g.events.length)).toEqual([2, 2, 3, 1]);

    // 2. Decade: Space Exploration years -> century is 6/7 > 50%, selects 'decade' with ...0s labels
    const decadeEvents = [
      mk('1', 1957),
      mk('2', 1961),
      mk('3', 1969, 7, 20),
      mk('4', 1977),
      mk('5', 1990),
      mk('6', 1998),
      mk('7', 2021),
    ];
    expect(selectSmartGroupGranularity(decadeEvents)).toBe('decade');
    const decadeGroups = groupEventsByDate(decadeEvents);
    expect(decadeGroups.map((g) => g.label)).toEqual(['1950s', '1960s', '1970s', '1990s', '2020s']);
    expect(decadeGroups.map((g) => g.events.length)).toEqual([1, 2, 1, 2, 1]);

    // 3. Year: 4 in 2024 + 4 in 2025 -> decade is 100% > 50%, selects 'year'
    const yearEvents = [
      mk('1', 2024, 1, 5),
      mk('2', 2024, 3, 12),
      mk('3', 2024, 6, 18),
      mk('4', 2024, 9, 25),
      mk('5', 2025, 2, 1),
      mk('6', 2025, 4, 10),
      mk('7', 2025, 7, 15),
      mk('8', 2025, 11, 20),
    ];
    expect(selectSmartGroupGranularity(yearEvents)).toBe('year');
    const yearGroups = groupEventsByDate(yearEvents);
    expect(yearGroups.map((g) => g.label)).toEqual(['2024', '2025']);
    expect(yearGroups.map((g) => g.events.length)).toEqual([4, 4]);

    // 4. Month: all 8 in 2026 across 3 months [4, 2, 2] -> selects 'month'
    const monthEvents = [
      mk('1', 2026, 1, 2),
      mk('2', 2026, 1, 10),
      mk('3', 2026, 1, 20),
      mk('4', 2026, 1, 28),
      mk('5', 2026, 3, 5),
      mk('6', 2026, 3, 18),
      mk('7', 2026, 6, 1),
      mk('8', 2026, 6, 15),
    ];
    expect(selectSmartGroupGranularity(monthEvents)).toBe('month');
    const monthGroups = groupEventsByDate(monthEvents);
    expect(monthGroups.map((g) => g.label)).toEqual(['Jan 2026', 'Mar 2026', 'Jun 2026']);

    // 5. Day: all 8 in Jul 1969 across 3 days [4, 2, 2] -> selects 'day'
    const dayEvents = [
      mk('1', 1969, 7, 16, '09:00'),
      mk('2', 1969, 7, 16, '12:00'),
      mk('3', 1969, 7, 16, '15:00'),
      mk('4', 1969, 7, 16, '18:00'),
      mk('5', 1969, 7, 20, '20:17'),
      mk('6', 1969, 7, 20, '22:56'),
      mk('7', 1969, 7, 24, '10:00'),
      mk('8', 1969, 7, 24, '16:00'),
    ];
    expect(selectSmartGroupGranularity(dayEvents)).toBe('day');
    const dayGroups = groupEventsByDate(dayEvents);
    expect(dayGroups.map((g) => g.label)).toEqual(['16 Jul 1969', '20 Jul 1969', '24 Jul 1969']);

    // 6. Hour: all 8 on 15 May 2026 across 3 hours [4, 2, 2] -> selects 'hour'
    const hourEvents = [
      mk('1', 2026, 5, 15, '08:05'),
      mk('2', 2026, 5, 15, '08:20'),
      mk('3', 2026, 5, 15, '08:40'),
      mk('4', 2026, 5, 15, '08:55'),
      mk('5', 2026, 5, 15, '09:10'),
      mk('6', 2026, 5, 15, '09:45'),
      mk('7', 2026, 5, 15, '11:00'),
      mk('8', 2026, 5, 15, '11:30'),
    ];
    expect(selectSmartGroupGranularity(hourEvents)).toBe('hour');
    const hourGroups = groupEventsByDate(hourEvents);
    expect(hourGroups.map((g) => g.label)).toEqual([
      '15 May 2026 08:00',
      '15 May 2026 09:00',
      '15 May 2026 11:00',
    ]);
  });
});

describe('TimelineBuilder csvUtils', () => {
  it('round-trips rich 5-column events cleanly through serializeTimelineCsv & parseTimelineCsv', () => {
    const events: TimelineEvent[] = [
      {
        id: '1',
        dateType: 'year',
        year: -66000000,
        text: 'Dinosaurs extinct, big impact',
        emoji: '🌋',
        color: 'rose',
      },
      {
        id: '2',
        dateType: 'year',
        year: 1914,
        endYear: 1918,
        text: 'World War I',
        emoji: '⚔️',
        color: 'amber',
      },
      {
        id: '3',
        dateType: 'datetime',
        year: 1969,
        month: 7,
        day: 20,
        time: '20:17',
        text: 'Moon "Eagle" lands',
        emoji: '🚀',
        color: 'indigo',
      },
    ];

    const csv = serializeTimelineCsv(events);
    const parsed = parseTimelineCsv(csv);

    expect(parsed.errorCount).toBe(0);
    expect(parsed.validEvents).toHaveLength(3);
    expect(parsed.validEvents[0]).toMatchObject({
      year: -66000000,
      text: 'Dinosaurs extinct, big impact',
      emoji: '🌋',
      color: 'rose',
    });
    expect(parsed.validEvents[1]).toMatchObject({
      year: 1914,
      endYear: 1918,
      text: 'World War I',
      emoji: '⚔️',
      color: 'amber',
    });
    expect(parsed.validEvents[2]).toMatchObject({
      dateType: 'datetime',
      year: 1969,
      month: 7,
      day: 20,
      time: '20:17',
      text: 'Moon "Eagle" lands',
      emoji: '🚀',
      color: 'indigo',
    });
  });

  it('supports shorthand 2-, 3-, and 4-column rows', () => {
    const csv = [
      '1969, Moon Landing',
      '1666, 🔥, Great Fire of London',
      '1914, 1918, World War I',
      '1998, 2011, 🛰️, ISS Built',
      '2020, 🦠, amber, Covid-19 Pandemic',
    ].join('\n');

    const parsed = parseTimelineCsv(csv);
    expect(parsed.errorCount).toBe(0);
    expect(parsed.validEvents).toHaveLength(5);
    expect(parsed.validEvents[0].text).toBe('Moon Landing');
    expect(parsed.validEvents[1].emoji).toBe('🔥');
    expect(parsed.validEvents[2].endYear).toBe(1918);
    expect(parsed.validEvents[3]).toMatchObject({ year: 1998, endYear: 2011, emoji: '🛰️' });
    expect(parsed.validEvents[4]).toMatchObject({ year: 2020, emoji: '🦠', color: 'amber' });
  });

  it('ignores bad lines individually while preserving valid lines and flagging exact error spans', () => {
    const csv = [
      'date,end_date,emoji,color,description',
      '1969,,🚀,indigo,First Moon Landing',
      'not-a-date,,🚀,indigo,Bad date event',
      '1950,1940,⚔️,rose,End before start',
      '1989,,💻,neonpink,Bad color event',
      '2000,,📱,sky,',
      '"1995,,🚀,sky,Unclosed quote',
      '2010,2012,🌟,emerald,extra,Too many columns',
      '2021,,🌟,violet,James Webb Launch',
    ].join('\n');

    const parsed = parseTimelineCsv(csv);

    // Only the 2 valid event lines survive
    expect(parsed.validEvents.map((e) => e.text)).toEqual([
      'First Moon Landing',
      'James Webb Launch',
    ]);
    expect(parsed.errorCount).toBe(6);

    const badDateLine = parsed.lines[2];
    expect(badDateLine.status).toBe('error');
    expect(badDateLine.raw.slice(badDateLine.errorStart, badDateLine.errorEnd)).toBe('not-a-date');

    const badRangeLine = parsed.lines[3];
    expect(badRangeLine.status).toBe('error');
    expect(badRangeLine.raw.slice(badRangeLine.errorStart, badRangeLine.errorEnd)).toBe('1940');

    const badColorLine = parsed.lines[4];
    expect(badColorLine.status).toBe('error');
    expect(badColorLine.raw.slice(badColorLine.errorStart, badColorLine.errorEnd)).toBe('neonpink');

    const emptyDescLine = parsed.lines[5];
    expect(emptyDescLine.status).toBe('error');

    const unclosedQuoteLine = parsed.lines[6];
    expect(unclosedQuoteLine.status).toBe('error');
    expect(unclosedQuoteLine.errorStart).toBe(0);

    const extraColsLine = parsed.lines[7];
    expect(extraColsLine.status).toBe('error');
    expect(extraColsLine.raw.slice(extraColsLine.errorStart, extraColsLine.errorEnd)).toContain(
      'Too many columns'
    );
  });
});

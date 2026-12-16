import { describe, it, expect } from 'vitest';
import {
  formatCompactYear,
  formatEventDate,
  getEventSortValue,
  getEventLinearValue,
  getLinearDateDetails,
  formatTickLabel,
  getCappedIncrements,
} from '../components/tools/creative/TimelineBuilder/dateUtils';

describe('TimelineBuilder dateUtils', () => {
  it('formats BCE, CE, and million-year dates cleanly', () => {
    expect(formatCompactYear(1666)).toBe((1666).toLocaleString());
    expect(formatCompactYear(-500)).toBe('500 BCE');
    expect(formatCompactYear(-65000000)).toBe('65M BCE');
  });

  it('formats all four dateType granularities', () => {
    expect(formatEventDate('year', 1969)).toBe((1969).toLocaleString());
    expect(formatEventDate('month', 1969, 7)).toBe(`Jul ${(1969).toLocaleString()}`);
    expect(formatEventDate('date', 1969, 7, 20)).toBe(`20 Jul ${(1969).toLocaleString()}`);
    expect(formatEventDate('datetime', 1969, 7, 20, '20:17')).toBe(
      `20 Jul ${(1969).toLocaleString()} 20:17`
    );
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
});

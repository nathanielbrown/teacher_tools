import {
  MONTH_NAMES,
  TIMELINE_COLOR_IDS,
  TimelineEvent,
  TimelineEventColor,
} from './types';
import { getEventSortValue } from './dateUtils';

export interface ParsedCsvLine {
  lineNumber: number;
  raw: string;
  status: 'empty' | 'header' | 'valid' | 'error';
  event?: TimelineEvent;
  errorMessage?: string;
  errorStart?: number;
  errorEnd?: number;
}

export interface CsvParseResult {
  lines: ParsedCsvLine[];
  validEvents: TimelineEvent[];
  errorCount: number;
}

interface CsvCellToken {
  value: string;
  rawStart: number;
  rawEnd: number;
}

interface SplitCsvResult {
  cells: CsvCellToken[];
  unclosedQuote: boolean;
  unclosedStart: number;
}

interface ParsedDateValue {
  dateType: TimelineEvent['dateType'];
  year: number;
  month?: number;
  day?: number;
  time?: string;
}

const isEmojiToken = (str: string): boolean => {
  const trimmed = str.trim();
  if (!trimmed || trimmed.length > 8) return false;
  if (/^[a-zA-Z0-9\s.,:/\-+]+$/.test(trimmed)) return false;
  return /\p{Extended_Pictographic}|\p{Emoji_Presentation}/u.test(trimmed) || trimmed.charCodeAt(0) > 127;
};

const isColorToken = (str: string): str is TimelineEventColor =>
  (TIMELINE_COLOR_IDS as readonly string[]).includes(str.trim().toLowerCase());

/**
 * Splits a single CSV line into cells with exact character spans in `line` for error highlighting.
 */
export const splitCsvLine = (line: string): SplitCsvResult => {
  const cells: CsvCellToken[] = [];
  let i = 0;
  const len = line.length;

  while (i <= len) {
    const rawStart = i;
    if (i < len && line[i] === '"') {
      let value = '';
      const quoteStart = i;
      i++; // skip opening quote
      let closed = false;
      while (i < len) {
        if (line[i] === '"') {
          if (i + 1 < len && line[i + 1] === '"') {
            value += '"';
            i += 2;
          } else {
            closed = true;
            i++; // skip closing quote
            break;
          }
        } else {
          value += line[i];
          i++;
        }
      }
      if (!closed) {
        return { cells, unclosedQuote: true, unclosedStart: quoteStart };
      }
      // Consume trailing whitespace before next comma or EOL
      while (i < len && line[i] !== ',') {
        if (!/\s/.test(line[i])) {
          // Unexpected trailing chars after closing quote -> mark rest of field
          value += line[i];
        }
        i++;
      }
      const rawEnd = i;
      cells.push({ value: value.trim(), rawStart, rawEnd });
      if (i < len && line[i] === ',') {
        i++;
        if (i === len) {
          cells.push({ value: '', rawStart: len, rawEnd: len });
          break;
        }
      } else {
        break;
      }
    } else {
      let value = '';
      while (i < len && line[i] !== ',') {
        value += line[i];
        i++;
      }
      const rawEnd = i;
      cells.push({ value: value.trim(), rawStart, rawEnd });
      if (i < len && line[i] === ',') {
        i++;
        if (i === len) {
          cells.push({ value: '', rawStart: len, rawEnd: len });
          break;
        }
      } else {
        break;
      }
    }
  }

  return { cells, unclosedQuote: false, unclosedStart: 0 };
};

const parseStrictYearToken = (tok: string, isBCE: boolean): number | null => {
  const clean = tok.trim();
  if (!clean) return null;

  const millionMatch = clean.match(/^(-?\d+(?:\.\d+)?)m$/i);
  if (millionMatch) {
    const num = Number(millionMatch[1]);
    if (!Number.isFinite(num)) return null;
    const scaled = Math.round(num * 1000000);
    return isBCE ? -Math.abs(scaled) : scaled;
  }

  if (!/^-?\d+$/.test(clean)) return null;
  const num = Number(clean);
  if (!Number.isSafeInteger(num)) return null;
  return isBCE ? -Math.abs(num) : num;
};

const parseStrictInt = (tok: string, min: number, max: number): number | null => {
  if (!/^\d+$/.test(tok.trim())) return null;
  const n = Number(tok.trim());
  if (!Number.isInteger(n) || n < min || n > max) return null;
  return n;
};

const parseStrictTime = (tok: string): string | null => {
  const match = tok.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
};

const findMonthIndex = (tok: string): number => {
  const lower = tok.trim().toLowerCase();
  if (lower.length < 3) return -1;
  return MONTH_NAMES.findIndex((m) => m.toLowerCase() === lower.slice(0, 3));
};

/**
 * Strictly parses a single date string (no inline range). Returns null if unrecognized.
 */
const parseSingleDateCell = (raw: string): ParsedDateValue | null => {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const bceMatch = trimmed.match(/\bbce$/i);
  const isBCE = Boolean(bceMatch);
  const body = bceMatch ? trimmed.slice(0, bceMatch.index).trim() : trimmed;
  if (!body) return null;

  // Format: YYYY/MM[/DD [HH:MM]] or YYYY-MM[-DD [HH:MM]] (supporting leading '-' for BCE years)
  const sepMatch = body.match(/^(-?\d+(?:\.\d+)?m?)\s*([/-])\s*(.+)$/i);
  if (sepMatch) {
    const year = parseStrictYearToken(sepMatch[1], isBCE);
    if (year === null) return null;
    const sep = sepMatch[2];
    const restParts = sepMatch[3].split(sep);
    if (restParts.length === 1) {
      const month = parseStrictInt(restParts[0], 1, 12);
      if (month === null) return null;
      return { dateType: 'month', year, month };
    }
    if (restParts.length === 2) {
      const month = parseStrictInt(restParts[0], 1, 12);
      if (month === null) return null;
      const dayTimeTokens = restParts[1].trim().split(/\s+/).filter(Boolean);
      if (dayTimeTokens.length === 1) {
        const day = parseStrictInt(dayTimeTokens[0], 1, 31);
        if (day === null) return null;
        return { dateType: 'date', year, month, day };
      }
      if (dayTimeTokens.length === 2) {
        const day = parseStrictInt(dayTimeTokens[0], 1, 31);
        const time = parseStrictTime(dayTimeTokens[1]);
        if (day === null || time === null) return null;
        return { dateType: 'datetime', year, month, day, time };
      }
      return null;
    }
    return null;
  }

  const tokens = body.split(/\s+/).filter(Boolean);
  if (tokens.length === 1) {
    const year = parseStrictYearToken(tokens[0], isBCE);
    if (year === null) return null;
    return { dateType: 'year', year };
  }

  if (tokens.length === 2) {
    const m0 = findMonthIndex(tokens[0]);
    const m1 = findMonthIndex(tokens[1]);
    if (m1 !== -1) {
      const year = parseStrictYearToken(tokens[0], isBCE);
      if (year === null) return null;
      return { dateType: 'month', year, month: m1 + 1 };
    }
    if (m0 !== -1) {
      const year = parseStrictYearToken(tokens[1], isBCE);
      if (year === null) return null;
      return { dateType: 'month', year, month: m0 + 1 };
    }
    return null;
  }

  if (tokens.length === 3 || tokens.length === 4) {
    const m1 = findMonthIndex(tokens[1]);
    if (m1 === -1) return null;
    const day = parseStrictInt(tokens[0], 1, 31);
    const year = parseStrictYearToken(tokens[2], isBCE);
    if (day === null || year === null) return null;
    if (tokens.length === 3) {
      return { dateType: 'date', year, month: m1 + 1, day };
    }
    const time = parseStrictTime(tokens[3]);
    if (time === null) return null;
    return { dateType: 'datetime', year, month: m1 + 1, day, time };
  }

  return null;
};

export interface ParsedDateOrRange {
  start: ParsedDateValue;
  end?: ParsedDateValue;
}

/**
 * Parses a date cell, optionally supporting an inline range separated by `–` or `..`.
 */
export const parseCsvDateCell = (rawCell: string): ParsedDateOrRange | null => {
  const trimmed = rawCell.trim();
  if (!trimmed) return null;

  const rangeMatch = trimmed.match(/^(.+?)\s*(?:–|\.\.)\s*(.+)$/);
  if (rangeMatch) {
    const start = parseSingleDateCell(rangeMatch[1]);
    const end = parseSingleDateCell(rangeMatch[2]);
    if (!start || !end) return null;
    const startSort = getEventSortValue({ ...start, text: '', emoji: 'ℹ️' });
    const endSort = getEventSortValue({ ...end, text: '', emoji: 'ℹ️' });
    if (endSort < startSort) return null;
    return { start, end };
  }

  const single = parseSingleDateCell(trimmed);
  return single ? { start: single } : null;
};

const buildErrorLine = (
  lineNumber: number,
  raw: string,
  errorMessage: string,
  errorStart = 0,
  errorEnd = raw.length
): ParsedCsvLine => ({
  lineNumber,
  raw,
  status: 'error',
  errorMessage,
  errorStart: Math.max(0, Math.min(errorStart, raw.length)),
  errorEnd: Math.max(0, Math.min(Math.max(errorEnd, errorStart + 1), raw.length)),
});

const isHeaderRow = (cells: CsvCellToken[]): boolean => {
  if (cells.length < 2) return false;
  const first = cells[0].value.toLowerCase();
  const last = cells[cells.length - 1].value.toLowerCase();
  return first === 'date' && (last === 'description' || last === 'text' || last === 'event');
};

/**
 * Parses multi-line CSV text line-by-line. Valid lines produce TimelineEvents;
 * bad lines are ignored and returned with exact red highlight character bounds.
 */
export const parseTimelineCsv = (text: string): CsvParseResult => {
  const rawLines = text.split(/\r?\n/);
  const lines: ParsedCsvLine[] = [];
  const validEvents: TimelineEvent[] = [];
  let errorCount = 0;

  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i];
    const lineNumber = i + 1;

    if (!raw.trim()) {
      lines.push({ lineNumber, raw, status: 'empty' });
      continue;
    }

    const split = splitCsvLine(raw);
    if (split.unclosedQuote) {
      errorCount++;
      lines.push(
        buildErrorLine(
          lineNumber,
          raw,
          `Line ${lineNumber}: Unclosed quote`,
          split.unclosedStart,
          raw.length
        )
      );
      continue;
    }

    const { cells } = split;
    if (isHeaderRow(cells)) {
      lines.push({ lineNumber, raw, status: 'header' });
      continue;
    }

    if (cells.length < 2) {
      errorCount++;
      lines.push(
        buildErrorLine(
          lineNumber,
          raw,
          `Line ${lineNumber}: Needs at least a date and description separated by a comma`,
          0,
          raw.length
        )
      );
      continue;
    }

    if (cells.length > 5) {
      errorCount++;
      lines.push(
        buildErrorLine(
          lineNumber,
          raw,
          `Line ${lineNumber}: Too many columns (max 5: date, end_date, emoji, color, description)`,
          cells[5].rawStart,
          raw.length
        )
      );
      continue;
    }

    // Column 0 is always the start date (or inline range)
    const startCell = cells[0];
    const parsedStart = parseCsvDateCell(startCell.value);
    if (!parsedStart) {
      errorCount++;
      lines.push(
        buildErrorLine(
          lineNumber,
          raw,
          `Line ${lineNumber}: Unrecognized date "${startCell.value}"`,
          startCell.rawStart,
          startCell.rawEnd
        )
      );
      continue;
    }

    let endParsed: ParsedDateValue | undefined = parsedStart.end;
    let emoji = 'ℹ️';
    let color: TimelineEventColor = 'indigo';
    const descCell = cells[cells.length - 1];

    let lineError: ParsedCsvLine | null = null;

    if (cells.length === 3) {
      const mid = cells[1];
      if (mid.value) {
        if (isEmojiToken(mid.value)) {
          emoji = mid.value;
        } else if (isColorToken(mid.value)) {
          color = mid.value.toLowerCase() as TimelineEventColor;
        } else {
          const maybeEnd = parseSingleDateCell(mid.value);
          if (maybeEnd) {
            endParsed = maybeEnd;
          } else {
            lineError = buildErrorLine(
              lineNumber,
              raw,
              `Line ${lineNumber}: Unrecognized emoji, color, or end date "${mid.value}"`,
              mid.rawStart,
              mid.rawEnd
            );
          }
        }
      }
    } else if (cells.length === 4) {
      const c1 = cells[1];
      const c2 = cells[2];

      if (isEmojiToken(c1.value) && (!c2.value || isColorToken(c2.value))) {
        emoji = c1.value;
        if (c2.value) color = c2.value.toLowerCase() as TimelineEventColor;
      } else if (c1.value && isEmojiToken(c1.value) && c2.value && !isColorToken(c2.value)) {
        lineError = buildErrorLine(
          lineNumber,
          raw,
          `Line ${lineNumber}: Unknown color "${c2.value}" (use: ${TIMELINE_COLOR_IDS.join(', ')})`,
          c2.rawStart,
          c2.rawEnd
        );
      } else {
        // Interpret as date, end_date, emoji, description
        if (c1.value) {
          const maybeEnd = parseSingleDateCell(c1.value);
          if (!maybeEnd) {
            lineError = buildErrorLine(
              lineNumber,
              raw,
              `Line ${lineNumber}: Unrecognized end date or emoji "${c1.value}"`,
              c1.rawStart,
              c1.rawEnd
            );
          } else {
            endParsed = maybeEnd;
          }
        }
        if (!lineError && c2.value) {
          if (isEmojiToken(c2.value)) {
            emoji = c2.value;
          } else if (isColorToken(c2.value)) {
            color = c2.value.toLowerCase() as TimelineEventColor;
          } else {
            lineError = buildErrorLine(
              lineNumber,
              raw,
              `Line ${lineNumber}: Unrecognized emoji "${c2.value}"`,
              c2.rawStart,
              c2.rawEnd
            );
          }
        }
      }
    } else if (cells.length === 5) {
      const endCell = cells[1];
      const emojiCell = cells[2];
      const colorCell = cells[3];

      if (endCell.value) {
        const maybeEnd = parseSingleDateCell(endCell.value);
        if (!maybeEnd) {
          lineError = buildErrorLine(
            lineNumber,
            raw,
            `Line ${lineNumber}: Unrecognized end date "${endCell.value}"`,
            endCell.rawStart,
            endCell.rawEnd
          );
        } else {
          endParsed = maybeEnd;
        }
      }

      if (!lineError && emojiCell.value) {
        if (!isEmojiToken(emojiCell.value)) {
          lineError = buildErrorLine(
            lineNumber,
            raw,
            `Line ${lineNumber}: Invalid emoji "${emojiCell.value}"`,
            emojiCell.rawStart,
            emojiCell.rawEnd
          );
        } else {
          emoji = emojiCell.value;
        }
      }

      if (!lineError && colorCell.value) {
        if (!isColorToken(colorCell.value)) {
          lineError = buildErrorLine(
            lineNumber,
            raw,
            `Line ${lineNumber}: Unknown color "${colorCell.value}" (use: ${TIMELINE_COLOR_IDS.join(', ')})`,
            colorCell.rawStart,
            colorCell.rawEnd
          );
        } else {
          color = colorCell.value.toLowerCase() as TimelineEventColor;
        }
      }
    }

    if (lineError) {
      errorCount++;
      lines.push(lineError);
      continue;
    }

    if (endParsed) {
      const startSort = getEventSortValue({ ...parsedStart.start, text: '', emoji });
      const endSort = getEventSortValue({ ...endParsed, text: '', emoji });
      if (endSort < startSort) {
        const errTarget = cells.length >= 3 && cells[1].value ? cells[1] : startCell;
        errorCount++;
        lines.push(
          buildErrorLine(
            lineNumber,
            raw,
            `Line ${lineNumber}: End date must be on or after start date`,
            errTarget.rawStart,
            errTarget.rawEnd
          )
        );
        continue;
      }
    }

    if (!descCell.value) {
      errorCount++;
      lines.push(
        buildErrorLine(
          lineNumber,
          raw,
          `Line ${lineNumber}: Description cannot be empty`,
          Math.max(0, descCell.rawStart - 1),
          raw.length
        )
      );
      continue;
    }

    const event: TimelineEvent = {
      id: `csv-${lineNumber}`,
      dateType: parsedStart.start.dateType,
      year: parsedStart.start.year,
      month: parsedStart.start.month,
      day: parsedStart.start.day,
      time: parsedStart.start.time,
      endYear: endParsed?.year,
      endMonth: endParsed?.month,
      endDay: endParsed?.day,
      text: descCell.value,
      emoji,
      color,
    };

    validEvents.push(event);
    lines.push({ lineNumber, raw, status: 'valid', event });
  }

  return { lines, validEvents, errorCount };
};

const formatCsvYear = (year: number): string => {
  const absYear = Math.abs(year);
  let yStr: string;
  if (absYear >= 1000000 && absYear % 100000 === 0) {
    const millions = absYear / 1000000;
    yStr = Number.isInteger(millions) ? `${millions}M` : `${millions.toFixed(1)}M`;
  } else {
    yStr = String(absYear);
  }
  return year < 0 ? `${yStr} BCE` : yStr;
};

export const formatCsvDateCell = (
  dateType: TimelineEvent['dateType'],
  year: number,
  month?: number,
  day?: number,
  time?: string
): string => {
  if (dateType === 'year' || !month) {
    return formatCsvYear(year);
  }

  const mm = String(month).padStart(2, '0');
  if (dateType === 'month' || !day) {
    return `${year}-${mm}`;
  }

  const dd = String(day).padStart(2, '0');
  if (dateType === 'datetime' && time) {
    return `${year}-${mm}-${dd} ${time}`;
  }

  return `${year}-${mm}-${dd}`;
};

const escapeCsvField = (value: string): string => {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
};

/**
 * Serializes TimelineEvents into canonical 5-column CSV (`date,end_date,emoji,color,description`).
 */
export const serializeTimelineCsv = (events: TimelineEvent[]): string => {
  const header = 'date,end_date,emoji,color,description';
  const rows = events.map((ev) => {
    const startStr = formatCsvDateCell(ev.dateType, ev.year, ev.month, ev.day, ev.time);
    const endDateType: TimelineEvent['dateType'] = ev.endDay
      ? 'date'
      : ev.endMonth
        ? 'month'
        : 'year';
    const endStr =
      ev.endYear !== undefined
        ? formatCsvDateCell(endDateType, ev.endYear, ev.endMonth, ev.endDay)
        : '';
    const emojiStr = ev.emoji || 'ℹ️';
    const colorStr = ev.color || 'indigo';
    const descStr = escapeCsvField(ev.text);
    return [
      escapeCsvField(startStr),
      escapeCsvField(endStr),
      emojiStr,
      colorStr,
      descStr,
    ].join(',');
  });
  return [header, ...rows].join('\n');
};

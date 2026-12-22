import React, { useState, useEffect } from 'react';
import { Trash2, Clock, CalendarRange } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import { ModalDialog } from '@shared';
import {
  EVENT_COLORS,
  HISTORICAL_EMOJIS,
  MONTH_NAMES,
  TimelineEvent,
  TimelineEventColor,
} from './types';
import { getEventSortValue } from './dateUtils';

export interface EventFormModalProps {
  isOpen: boolean;
  initialEvent: TimelineEvent | null;
  onSave: (eventData: Omit<TimelineEvent, 'id'>, existingId?: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
  onPlayTick: () => void;
}

/**
 * Child-friendly modal for adding or editing a single timeline event with optional time,
 * date range, color category, and emoji.
 */
export const EventFormModal: React.FC<EventFormModalProps> = ({
  isOpen,
  initialEvent,
  onSave,
  onDelete,
  onClose,
  onPlayTick,
}) => {
  const intl = useIntl();

  const [yearAbs, setYearAbs] = useState<string>('2026');
  const [isBCE, setIsBCE] = useState<boolean>(false);
  const [month, setMonth] = useState<number>(0);
  const [day, setDay] = useState<number>(0);
  const [includeTime, setIncludeTime] = useState<boolean>(false);
  const [time, setTime] = useState<string>('12:00');

  const [hasRange, setHasRange] = useState<boolean>(false);
  const [endYearAbs, setEndYearAbs] = useState<string>('2026');
  const [endIsBCE, setEndIsBCE] = useState<boolean>(false);
  const [endMonth, setEndMonth] = useState<number>(0);
  const [endDay, setEndDay] = useState<number>(0);

  const [text, setText] = useState<string>('');
  const [emoji, setEmoji] = useState<string>('🌍');
  const [color, setColor] = useState<TimelineEventColor>('indigo');

  useEffect(() => {
    if (!isOpen) return;
    if (initialEvent) {
      setYearAbs(String(Math.abs(initialEvent.year)));
      setIsBCE(initialEvent.year < 0);
      setMonth(initialEvent.month ?? 0);
      setDay(initialEvent.day ?? 0);
      setIncludeTime(initialEvent.dateType === 'datetime');
      setTime(initialEvent.time ?? '12:00');

      const hasEnd = initialEvent.endYear !== undefined;
      setHasRange(hasEnd);
      setEndYearAbs(String(Math.abs(initialEvent.endYear ?? initialEvent.year)));
      setEndIsBCE((initialEvent.endYear ?? initialEvent.year) < 0);
      setEndMonth(initialEvent.endMonth ?? 0);
      setEndDay(initialEvent.endDay ?? 0);

      setText(initialEvent.text);
      setEmoji(initialEvent.emoji || 'ℹ️');
      setColor(initialEvent.color ?? 'indigo');
    } else {
      const currentYear = new Date().getFullYear();
      setYearAbs(String(currentYear));
      setIsBCE(false);
      setMonth(0);
      setDay(0);
      setIncludeTime(false);
      setTime('12:00');

      setHasRange(false);
      setEndYearAbs(String(currentYear));
      setEndIsBCE(false);
      setEndMonth(0);
      setEndDay(0);

      setText('');
      setEmoji('🌍');
      setColor('indigo');
    }
  }, [isOpen, initialEvent]);

  const parsedStartYear = Number(yearAbs);
  const signedStartYear = Number.isFinite(parsedStartYear)
    ? isBCE
      ? -Math.abs(Math.round(parsedStartYear))
      : Math.abs(Math.round(parsedStartYear))
    : NaN;

  const parsedEndYear = Number(endYearAbs);
  const signedEndYear = Number.isFinite(parsedEndYear)
    ? endIsBCE
      ? -Math.abs(Math.round(parsedEndYear))
      : Math.abs(Math.round(parsedEndYear))
    : NaN;

  const isStartValid = yearAbs.trim() !== '' && !Number.isNaN(signedStartYear);
  const isEndValid = !hasRange || (endYearAbs.trim() !== '' && !Number.isNaN(signedEndYear));

  const isRangeOrderValid = (() => {
    if (!hasRange || !isStartValid || !isEndValid) return true;
    const startSort = getEventSortValue({
      dateType: includeTime ? 'datetime' : day > 0 ? 'date' : month > 0 ? 'month' : 'year',
      year: signedStartYear,
      month: month > 0 ? month : undefined,
      day: day > 0 ? day : undefined,
      time: includeTime ? time : undefined,
      text: '',
      emoji: 'ℹ️',
    });
    const endSort = getEventSortValue({
      dateType: endDay > 0 ? 'date' : endMonth > 0 ? 'month' : 'year',
      year: signedEndYear,
      month: endMonth > 0 ? endMonth : undefined,
      day: endDay > 0 ? endDay : undefined,
      text: '',
      emoji: 'ℹ️',
    });
    return endSort >= startSort;
  })();

  const canSave = Boolean(text.trim()) && isStartValid && isEndValid && isRangeOrderValid;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;

    let resolvedDateType: TimelineEvent['dateType'] = 'year';
    if (includeTime) resolvedDateType = 'datetime';
    else if (day > 0) resolvedDateType = 'date';
    else if (month > 0) resolvedDateType = 'month';

    const resolvedMonth =
      resolvedDateType === 'datetime' || resolvedDateType === 'date'
        ? month || 1
        : resolvedDateType === 'month'
          ? month
          : undefined;
    const resolvedDay =
      resolvedDateType === 'datetime' || resolvedDateType === 'date' ? day || 1 : undefined;

    const eventData: Omit<TimelineEvent, 'id'> = {
      dateType: resolvedDateType,
      year: signedStartYear,
      month: resolvedMonth,
      day: resolvedDay,
      time: resolvedDateType === 'datetime' ? time : undefined,
      endYear: hasRange ? signedEndYear : undefined,
      endMonth: hasRange && (endMonth > 0 || endDay > 0) ? endMonth || 1 : undefined,
      endDay: hasRange && endDay > 0 ? endDay : undefined,
      text: text.trim(),
      emoji: emoji.trim() || 'ℹ️',
      color,
    };

    onPlayTick();
    onSave(eventData, initialEvent?.id);
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      title={
        initialEvent ? (
          <FormattedMessage id="timeline.edit_event" defaultMessage="Edit Event" />
        ) : (
          <FormattedMessage id="timeline.add_event" defaultMessage="Add Event" />
        )
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-left text-xs text-text">
        {/* Start Date Row */}
        <div className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-4 space-y-1">
              <label className="text-[10px] font-black uppercase tracking-widest text-text/60">
                <FormattedMessage id="timeline.form.year" defaultMessage="Year" />{' '}
                <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min={0}
                value={yearAbs}
                onChange={(e) => setYearAbs(e.target.value)}
                className="w-full bg-surface-muted border-2 border-border rounded-xl px-3 py-2 font-bold text-text focus:border-primary focus:outline-none"
                required
              />
            </div>

            <div className="sm:col-span-3 space-y-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-text/60 block">
                <FormattedMessage id="timeline.form.era" defaultMessage="Era" />
              </span>
              <div className="grid grid-cols-2 gap-1 bg-surface-muted p-1 rounded-xl border border-border">
                <button
                  type="button"
                  onClick={() => {
                    onPlayTick();
                    setIsBCE(false);
                  }}
                  className={`py-1.5 rounded-lg text-[10px] font-black uppercase transition-colors ${
                    !isBCE ? 'bg-primary text-white' : 'text-text/60 hover:text-text'
                  }`}
                >
                  CE
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onPlayTick();
                    setIsBCE(true);
                  }}
                  className={`py-1.5 rounded-lg text-[10px] font-black uppercase transition-colors ${
                    isBCE ? 'bg-primary text-white' : 'text-text/60 hover:text-text'
                  }`}
                >
                  BCE
                </button>
              </div>
            </div>

            <div className="sm:col-span-3 space-y-1">
              <label className="text-[10px] font-black uppercase tracking-widest text-text/60">
                <FormattedMessage id="timeline.form.month" defaultMessage="Month" />
              </label>
              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="w-full bg-surface-muted border-2 border-border rounded-xl px-2 py-2 font-bold text-text focus:border-primary focus:outline-none text-xs"
              >
                <option value={0}>--</option>
                {MONTH_NAMES.map((name, i) => (
                  <option key={name} value={i + 1}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="text-[10px] font-black uppercase tracking-widest text-text/60">
                <FormattedMessage id="timeline.form.day" defaultMessage="Day" />
              </label>
              <select
                value={day}
                onChange={(e) => setDay(Number(e.target.value))}
                className="w-full bg-surface-muted border-2 border-border rounded-xl px-2 py-2 font-bold text-text focus:border-primary focus:outline-none text-xs"
              >
                <option value={0}>--</option>
                {Array.from({ length: 31 }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {i + 1}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Optional Time & Range toggles */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onPlayTick();
                setIncludeTime((prev) => !prev);
              }}
              className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 transition-colors ${
                includeTime
                  ? 'bg-primary/15 border-primary text-primary'
                  : 'bg-surface-muted border-border text-text/70 hover:text-text'
              }`}
            >
              <Clock size={13} />
              <FormattedMessage id="timeline.form.add_time" defaultMessage="Add Time" />
            </button>

            <button
              type="button"
              onClick={() => {
                onPlayTick();
                setHasRange((prev) => !prev);
              }}
              className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 transition-colors ${
                hasRange
                  ? 'bg-primary/15 border-primary text-primary'
                  : 'bg-surface-muted border-border text-text/70 hover:text-text'
              }`}
            >
              <CalendarRange size={13} />
              <FormattedMessage id="timeline.form.date_range" defaultMessage="Date Range" />
            </button>

            {includeTime && (
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="bg-surface-muted border-2 border-border rounded-xl px-3 py-1 font-bold text-text focus:border-primary focus:outline-none"
              />
            )}
          </div>

          {/* Optional End Date Row */}
          {hasRange && (
            <div className="p-3 bg-surface-muted rounded-2xl border border-border space-y-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-text/60 block">
                <FormattedMessage id="timeline.form.end_date" defaultMessage="End Date" />
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                <div className="sm:col-span-4 space-y-1">
                  <input
                    type="number"
                    min={0}
                    value={endYearAbs}
                    onChange={(e) => setEndYearAbs(e.target.value)}
                    aria-label="End year"
                    className="w-full bg-surface border-2 border-border rounded-xl px-3 py-1.5 font-bold text-text focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-3 grid grid-cols-2 gap-1 bg-surface p-1 rounded-xl border border-border">
                  <button
                    type="button"
                    onClick={() => {
                      onPlayTick();
                      setEndIsBCE(false);
                    }}
                    className={`py-1 rounded-lg text-[10px] font-black uppercase transition-colors ${
                      !endIsBCE ? 'bg-primary text-white' : 'text-text/60 hover:text-text'
                    }`}
                  >
                    CE
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onPlayTick();
                      setEndIsBCE(true);
                    }}
                    className={`py-1 rounded-lg text-[10px] font-black uppercase transition-colors ${
                      endIsBCE ? 'bg-primary text-white' : 'text-text/60 hover:text-text'
                    }`}
                  >
                    BCE
                  </button>
                </div>
                <div className="sm:col-span-3">
                  <select
                    value={endMonth}
                    onChange={(e) => setEndMonth(Number(e.target.value))}
                    aria-label="End month"
                    className="w-full bg-surface border-2 border-border rounded-xl px-2 py-1.5 font-bold text-text focus:border-primary focus:outline-none text-xs"
                  >
                    <option value={0}>--</option>
                    {MONTH_NAMES.map((name, i) => (
                      <option key={name} value={i + 1}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <select
                    value={endDay}
                    onChange={(e) => setEndDay(Number(e.target.value))}
                    aria-label="End day"
                    className="w-full bg-surface border-2 border-border rounded-xl px-2 py-1.5 font-bold text-text focus:border-primary focus:outline-none text-xs"
                  >
                    <option value={0}>--</option>
                    {Array.from({ length: 31 }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        {i + 1}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {!isRangeOrderValid && (
                <p className="text-[11px] font-bold text-rose-500">
                  <FormattedMessage
                    id="timeline.form.range_error"
                    defaultMessage="End date must be on or after the start date."
                  />
                </p>
              )}
            </div>
          )}
        </div>

        {/* Description */}
        <div className="space-y-1">
          <label className="text-[10px] font-black uppercase tracking-widest text-text/60">
            <FormattedMessage id="timeline.description" defaultMessage="What happened?" />{' '}
            <span className="text-rose-500">*</span>
          </label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={intl.formatMessage({
              id: 'timeline.placeholder_desc',
              defaultMessage: 'Explain what happened...',
            })}
            rows={3}
            className="w-full bg-surface-muted border-2 border-border rounded-xl px-3.5 py-2.5 font-bold text-text focus:border-primary focus:outline-none resize-none"
          />
        </div>

        {/* Color Category */}
        <div className="space-y-1.5">
          <span className="text-[10px] font-black uppercase tracking-widest text-text/60 block">
            <FormattedMessage id="timeline.form.color" defaultMessage="Color" />
          </span>
          <div className="flex items-center gap-2.5">
            {EVENT_COLORS.map((c) => {
              const active = color === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onPlayTick();
                    setColor(c.id);
                  }}
                  aria-label={c.id}
                  className={`w-7 h-7 rounded-full border-2 transition-transform ${
                    active ? 'scale-110 border-text' : 'border-transparent hover:scale-105'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              );
            })}
          </div>
        </div>

        {/* Emoji Picker */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[10px] font-black uppercase tracking-widest text-text/60">
              <FormattedMessage id="timeline.select_emoji" defaultMessage="Choose Emoji" />
            </label>
            <input
              type="text"
              value={emoji}
              onChange={(e) => setEmoji(e.target.value)}
              maxLength={4}
              aria-label="Custom emoji"
              className="w-12 text-center bg-surface-muted border border-border rounded-lg py-0.5 text-base focus:border-primary focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-9 gap-1 bg-surface-muted p-2 border border-border rounded-xl max-h-28 overflow-y-auto custom-scrollbar">
            {HISTORICAL_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => {
                  onPlayTick();
                  setEmoji(em);
                }}
                className={`h-8 rounded-lg text-lg flex items-center justify-center border transition-all ${
                  emoji === em
                    ? 'bg-primary/15 border-primary scale-105'
                    : 'border-transparent hover:bg-surface active:scale-90'
                }`}
              >
                {em}
              </button>
            ))}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-2 flex flex-wrap items-center gap-2.5">
          {initialEvent && (
            <button
              type="button"
              onClick={() => {
                onPlayTick();
                onDelete(initialEvent.id);
              }}
              className="px-4 py-2.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500 hover:text-white transition-colors font-black uppercase tracking-wider flex items-center gap-1.5"
            >
              <Trash2 size={14} />
              <FormattedMessage id="timeline.delete" defaultMessage="Delete" />
            </button>
          )}
          <div className="flex-1 flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-2xl bg-surface-muted border border-border text-text/80 hover:text-text transition-colors uppercase tracking-wider font-black"
            >
              <FormattedMessage id="timeline.close" defaultMessage="Close" />
            </button>
            <button
              type="submit"
              disabled={!canSave}
              className="flex-1 py-2.5 rounded-2xl bg-primary text-white hover:opacity-90 disabled:opacity-40 transition-all uppercase tracking-wider font-black active:scale-95"
            >
              <FormattedMessage id="timeline.save" defaultMessage="Save Event" />
            </button>
          </div>
        </div>
      </form>
    </ModalDialog>
  );
};

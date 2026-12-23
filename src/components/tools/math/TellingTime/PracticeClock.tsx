import React from 'react';
import { AnalogueClock } from '@shared';
import type { ClockTime } from './types';

interface PracticeClockProps {
  time: ClockTime;
  interactive: boolean;
  gearedHands: boolean;
  showMinuteHelpers: boolean;
  showPastTo: boolean;
  ghostTarget?: ClockTime | null;
  size?: 'md' | 'sm';
  className?: string;
  onChange?: (next: ClockTime) => void;
  onTick?: () => void;
}

export const PracticeClock: React.FC<PracticeClockProps> = ({
  time,
  interactive,
  gearedHands,
  showMinuteHelpers,
  showPastTo,
  ghostTarget = null,
  size = 'md',
  className = '',
  onChange,
  onTick,
}) => (
  <AnalogueClock
    hours={time.hours}
    minutes={time.minutes}
    interactive={interactive}
    gearedHands={gearedHands}
    showMinuteHelpers={showMinuteHelpers}
    showPastTo={showPastTo}
    ghostTarget={ghostTarget}
    size={size}
    className={className}
    testId={size === 'sm' ? 'practice-clock-mini' : 'practice-clock'}
    onChange={onChange}
    onTick={onTick}
  />
);

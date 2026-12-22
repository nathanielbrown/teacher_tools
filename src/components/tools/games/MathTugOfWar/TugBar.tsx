import React from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, ArrowLeftRight, Flag } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';

interface TugBarProps {
  ropePosition: number;
  winSteps: number;
  blueScore: number;
  redScore: number;
  winner: 'blue' | 'red' | null;
}

/**
 * Horizontal Tug of War progress bar that grows and slides toward the winning team.
 */
export const TugBar: React.FC<TugBarProps> = ({
  ropePosition,
  winSteps,
  blueScore,
  redScore,
  winner,
}) => {
  const intl = useIntl();
  const safeSteps = Math.max(1, winSteps);
  const clamped = Math.max(-safeSteps, Math.min(safeSteps, ropePosition));
  const percent = ((clamped + safeSteps) / (safeSteps * 2)) * 100;

  const leadingLabel =
    clamped < 0
      ? intl.formatMessage({ id: 'mathtugofwar.team.blue', defaultMessage: 'Blue Team' })
      : clamped > 0
      ? intl.formatMessage({ id: 'mathtugofwar.team.red', defaultMessage: 'Red Team' })
      : '0';

  const tickIndices = Array.from({ length: safeSteps * 2 + 1 }, (_, i) => i - safeSteps);

  return (
    <div className="w-full flex flex-col gap-2.5 shrink-0">
      {/* Team Score Labels */}
      <div className="flex items-center justify-between gap-2">
        <div
          className={`flex items-center gap-2 px-3 md:px-5 py-1.5 md:py-2 rounded-2xl bg-blue-600 text-white font-black text-xs md:text-base uppercase tracking-wider transition-transform ${
            winner === 'blue' ? 'scale-105' : ''
          }`}
        >
          <Flag size={16} aria-hidden="true" />
          <span>
            <FormattedMessage id="mathtugofwar.team.blue" defaultMessage="Blue Team" />
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-white/20 tabular-nums">{blueScore}</span>
        </div>

        <div className="hidden sm:flex items-center gap-1.5 text-xs md:text-sm font-black uppercase tracking-widest text-text/60 tabular-nums">
          <span>
            {clamped === 0 ? '0' : `${Math.abs(clamped)} / ${safeSteps}`}
          </span>
        </div>

        <div
          className={`flex items-center gap-2 px-3 md:px-5 py-1.5 md:py-2 rounded-2xl bg-rose-600 text-white font-black text-xs md:text-base uppercase tracking-wider transition-transform ${
            winner === 'red' ? 'scale-105' : ''
          }`}
        >
          <span className="px-2 py-0.5 rounded-lg bg-white/20 tabular-nums">{redScore}</span>
          <span>
            <FormattedMessage id="mathtugofwar.team.red" defaultMessage="Red Team" />
          </span>
          <Flag size={16} aria-hidden="true" />
        </div>
      </div>

      {/* Tug Bar Track */}
      <div
        role="meter"
        aria-label="Tug of War"
        aria-valuemin={-safeSteps}
        aria-valuemax={safeSteps}
        aria-valuenow={clamped}
        aria-valuetext={leadingLabel}
        data-rope-position={clamped}
        className="relative w-full h-10 md:h-12 flex items-center"
      >
        <div className="w-full h-8 md:h-10 rounded-full bg-surface-muted border-4 border-border relative overflow-hidden">
          {/* Blue Goal Zone Indicator */}
          <div className="absolute inset-y-0 left-0 w-3 bg-blue-600/25" aria-hidden="true" />
          {/* Red Goal Zone Indicator */}
          <div className="absolute inset-y-0 right-0 w-3 bg-rose-600/25" aria-hidden="true" />

          {/* Directional Pull Fill Bar growing from center */}
          {clamped < 0 && (
            <motion.div
              initial={false}
              animate={{ left: `${percent}%`, width: `${50 - percent}%` }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className="absolute inset-y-0 bg-blue-500"
              aria-hidden="true"
            />
          )}
          {clamped > 0 && (
            <motion.div
              initial={false}
              animate={{ left: '50%', width: `${percent - 50}%` }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className="absolute inset-y-0 bg-rose-500"
              aria-hidden="true"
            />
          )}

          {/* Step Tick Marks */}
          {tickIndices.map((tick) => {
            if (tick === -safeSteps || tick === safeSteps) return null;
            const tickPercent = ((tick + safeSteps) / (safeSteps * 2)) * 100;
            const isCenter = tick === 0;
            return (
              <div
                key={tick}
                style={{ left: `${tickPercent}%` }}
                className={`absolute top-0 bottom-0 -translate-x-1/2 ${
                  isCenter ? 'w-1 bg-text/30' : 'w-0.5 bg-border'
                }`}
                aria-hidden="true"
              />
            );
          })}
        </div>

        {/* Sliding Knot Marker */}
        <motion.div
          initial={false}
          animate={{ left: `${percent}%` }}
          transition={{ type: 'spring', stiffness: 320, damping: 26 }}
          className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-11 h-11 md:w-14 md:h-14 rounded-full border-4 flex items-center justify-center transition-colors ${
            clamped < 0
              ? 'bg-blue-600 border-surface text-white'
              : clamped > 0
              ? 'bg-rose-600 border-surface text-white'
              : 'bg-surface border-border text-text'
          }`}
          aria-hidden="true"
        >
          {clamped < 0 ? (
            <ArrowLeft size={22} strokeWidth={3} />
          ) : clamped > 0 ? (
            <ArrowRight size={22} strokeWidth={3} />
          ) : (
            <ArrowLeftRight size={20} strokeWidth={3} />
          )}
        </motion.div>
      </div>
    </div>
  );
};

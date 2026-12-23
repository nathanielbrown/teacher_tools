import React from 'react';

interface InstrumentIconProps {
  instrumentId: string;
  size?: number;
  className?: string;
}

export const InstrumentIcon: React.FC<InstrumentIconProps> = ({
  instrumentId,
  size = 20,
  className = '',
}) => {
  const sharedProps = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true as const,
    'data-instrument-icon': instrumentId,
  };

  switch (instrumentId) {
    case 'marimba':
      return (
        <svg {...sharedProps}>
          {/* Frame rails */}
          <line x1="2.5" y1="10.5" x2="21.5" y2="10.5" opacity="0.55" />
          <line x1="2.5" y1="15.5" x2="21.5" y2="15.5" opacity="0.55" />
          {/* 4 graduated wooden bars */}
          <rect x="3" y="6" width="3.4" height="14" rx="1" fill="currentColor" fillOpacity="0.28" />
          <rect x="7.8" y="7.5" width="3.4" height="11.5" rx="1" fill="currentColor" fillOpacity="0.28" />
          <rect x="12.6" y="9" width="3.4" height="9" rx="1" fill="currentColor" fillOpacity="0.28" />
          <rect x="17.4" y="10.5" width="3.4" height="6.5" rx="1" fill="currentColor" fillOpacity="0.28" />
          {/* Diagonal mallet */}
          <line x1="20.5" y1="2.8" x2="14.5" y2="7.5" strokeWidth="1.8" />
          <circle cx="13.8" cy="7.9" r="1.5" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'piano':
      return (
        <svg {...sharedProps}>
          <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" fill="currentColor" fillOpacity="0.16" />
          {/* White key dividers */}
          <line x1="7.25" y1="12.5" x2="7.25" y2="19.5" />
          <line x1="12" y1="12.5" x2="12" y2="19.5" />
          <line x1="16.75" y1="12.5" x2="16.75" y2="19.5" />
          {/* Black keys */}
          <rect x="5.6" y="4.5" width="3.1" height="8" rx="0.8" fill="currentColor" stroke="none" />
          <rect x="10.45" y="4.5" width="3.1" height="8" rx="0.8" fill="currentColor" stroke="none" />
          <rect x="15.3" y="4.5" width="3.1" height="8" rx="0.8" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'woodwind':
      return (
        <svg {...sharedProps}>
          <g transform="rotate(-42 12 12)">
            {/* Flute/recorder body */}
            <rect x="2" y="9.2" width="20" height="5.6" rx="2.4" fill="currentColor" fillOpacity="0.2" />
            {/* Mouthpiece band */}
            <line x1="6.4" y1="9.2" x2="6.4" y2="14.8" />
            {/* Finger holes */}
            <circle cx="10.5" cy="12" r="1.05" fill="currentColor" stroke="none" />
            <circle cx="14.1" cy="12" r="1.05" fill="currentColor" stroke="none" />
            <circle cx="17.7" cy="12" r="1.05" fill="currentColor" stroke="none" />
          </g>
        </svg>
      );

    case 'synth':
      return (
        <svg {...sharedProps}>
          <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" fill="currentColor" fillOpacity="0.16" />
          {/* Waveform screen */}
          <polyline points="5.5,10 7.7,7.2 9.9,12.2 12.1,7.2 14.3,12.2 16.5,7.2 18.5,10" strokeWidth="1.75" />
          {/* Divider */}
          <line x1="2.5" y1="14" x2="21.5" y2="14" opacity="0.6" />
          {/* Control knobs */}
          <circle cx="7" cy="16.8" r="1.25" fill="currentColor" stroke="none" />
          <circle cx="12" cy="16.8" r="1.25" fill="currentColor" stroke="none" />
          <circle cx="17" cy="16.8" r="1.25" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'strings':
      return (
        <svg {...sharedProps}>
          {/* Scroll & neck */}
          <circle cx="12" cy="3.1" r="1.15" fill="currentColor" stroke="none" />
          <line x1="12" y1="4.2" x2="12" y2="9.2" strokeWidth="2.1" />
          {/* Figure-8 violin body */}
          <path
            d="M9.6 9.3 C6.7 9.6 6.2 12.6 8.3 13.8 C6 15.2 6.3 20 12 20 C17.7 20 18 15.2 15.7 13.8 C17.8 12.6 17.3 9.6 14.4 9.3 C13.5 9.2 10.5 9.2 9.6 9.3 Z"
            fill="currentColor"
            fillOpacity="0.24"
          />
          {/* Strings & bridge */}
          <line x1="12" y1="9.6" x2="12" y2="18.2" strokeWidth="1.2" opacity="0.8" />
          <line x1="9.9" y1="16" x2="14.1" y2="16" strokeWidth="1.5" />
          {/* Diagonal bow */}
          <line x1="3.2" y1="19.8" x2="20.8" y2="7.2" strokeWidth="1.5" />
        </svg>
      );

    case 'kick':
      return (
        <svg {...sharedProps}>
          {/* Bass drum spur legs */}
          <line x1="5.2" y1="17" x2="3" y2="21" />
          <line x1="18.8" y1="17" x2="21" y2="21" />
          {/* Round bass drum shell */}
          <circle cx="12" cy="11.5" r="7.5" fill="currentColor" fillOpacity="0.24" />
          {/* Inner drumhead ring */}
          <circle cx="12" cy="11.5" r="5" strokeWidth="1.4" opacity="0.7" />
          {/* Lower beater impact dot */}
          <circle cx="12" cy="14.4" r="1.45" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'tom':
      return (
        <svg {...sharedProps}>
          {/* Angled drumstick */}
          <line x1="20.2" y1="3.8" x2="13.5" y2="8.8" strokeWidth="1.7" />
          <circle cx="13" cy="9.1" r="1.3" fill="currentColor" stroke="none" />
          {/* Deep cylindrical tom body */}
          <path
            d="M4.5 9.5 V16.8 C4.5 18.8 7.9 20.2 12 20.2 C16.1 20.2 19.5 18.8 19.5 16.8 V9.5"
            fill="currentColor"
            fillOpacity="0.24"
          />
          {/* Top head oval */}
          <ellipse cx="12" cy="9.5" rx="7.5" ry="2.8" fill="currentColor" fillOpacity="0.12" />
          {/* Tension lugs */}
          <line x1="8.2" y1="11.9" x2="8.2" y2="19.3" strokeWidth="1.2" opacity="0.65" />
          <line x1="12" y1="12.3" x2="12" y2="20.1" strokeWidth="1.2" opacity="0.65" />
          <line x1="15.8" y1="11.9" x2="15.8" y2="19.3" strokeWidth="1.2" opacity="0.65" />
        </svg>
      );

    case 'snare':
      return (
        <svg {...sharedProps}>
          {/* Crossed drumsticks */}
          <line x1="5.5" y1="3.5" x2="17" y2="9.2" strokeWidth="1.5" />
          <line x1="18.5" y1="3.5" x2="7" y2="9.2" strokeWidth="1.5" />
          {/* Shallow snare shell */}
          <path
            d="M4.5 9.5 V13.8 C4.5 15.2 7.9 16.2 12 16.2 C16.1 16.2 19.5 15.2 19.5 13.8 V9.5"
            fill="currentColor"
            fillOpacity="0.24"
          />
          {/* Top head oval */}
          <ellipse cx="12" cy="9.5" rx="7.5" ry="2.2" fill="currentColor" fillOpacity="0.14" />
          {/* Compact tripod stand */}
          <line x1="12" y1="16.2" x2="12" y2="21.2" strokeWidth="1.7" />
          <line x1="12" y1="18.4" x2="7.5" y2="21.2" strokeWidth="1.5" />
          <line x1="12" y1="18.4" x2="16.5" y2="21.2" strokeWidth="1.5" />
        </svg>
      );

    case 'hihat':
      return (
        <svg {...sharedProps}>
          {/* Top stand rod */}
          <line x1="12" y1="2.8" x2="12" y2="21.2" strokeWidth="1.7" />
          {/* Upper & lower cymbal discs */}
          <ellipse cx="12" cy="8.2" rx="7.2" ry="1.8" fill="currentColor" fillOpacity="0.32" />
          <ellipse cx="12" cy="11.2" rx="7.2" ry="1.8" fill="currentColor" fillOpacity="0.22" />
          {/* Tripod base */}
          <line x1="12" y1="17.8" x2="6.8" y2="21.2" strokeWidth="1.6" />
          <line x1="12" y1="17.8" x2="17.2" y2="21.2" strokeWidth="1.6" />
        </svg>
      );

    case 'symbol':
      return (
        <svg {...sharedProps}>
          {/* Shimmer arcs */}
          <path d="M5.5 5.4 Q8.2 3.2 11 4.2" strokeWidth="1.4" opacity="0.7" />
          <path d="M13.5 3.6 Q16.6 2.8 19.2 5" strokeWidth="1.4" opacity="0.7" />
          {/* Tripod stand */}
          <line x1="12" y1="9.6" x2="12" y2="21.2" strokeWidth="1.7" />
          <line x1="12" y1="17.6" x2="6.8" y2="21.2" strokeWidth="1.6" />
          <line x1="12" y1="17.6" x2="17.2" y2="21.2" strokeWidth="1.6" />
          {/* Wide tilted crash cymbal */}
          <g transform="rotate(-14 12 9.4)">
            <ellipse cx="12" cy="9.4" rx="9" ry="2.2" fill="currentColor" fillOpacity="0.28" />
            <path d="M9.6 8.4 Q12 6.2 14.4 8.4" fill="currentColor" fillOpacity="0.45" />
          </g>
        </svg>
      );

    default:
      return (
        <svg {...sharedProps}>
          <path d="M9 18V6l10-2v12" />
          <circle cx="6.5" cy="18" r="2.5" fill="currentColor" fillOpacity="0.3" />
          <circle cx="16.5" cy="16" r="2.5" fill="currentColor" fillOpacity="0.3" />
        </svg>
      );
  }
};

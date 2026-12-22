import React, { useRef } from 'react';

interface TouchButtonProps {
  onPress: () => void;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
  children: React.ReactNode;
}

/**
 * Multi-touch friendly button for interactive TVs and tablets.
 * Fires immediately on pointerDown (supporting simultaneous touches across teams)
 * while suppressing the follow-up synthetic click and preserving keyboard/click support.
 */
export const TouchButton: React.FC<TouchButtonProps> = ({
  onPress,
  disabled = false,
  className = '',
  ariaLabel,
  children,
}) => {
  const suppressNextClickRef = useRef(false);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    suppressNextClickRef.current = true;
    onPress();
  };

  const handleKeyDown = () => {
    suppressNextClickRef.current = false;
  };

  const handleClick = () => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    if (!disabled) {
      onPress();
    }
  };

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={handlePointerDown}
      onKeyDown={handleKeyDown}
      onClick={handleClick}
      aria-label={ariaLabel}
      className={`touch-none select-none ${className}`}
    >
      {children}
    </button>
  );
};

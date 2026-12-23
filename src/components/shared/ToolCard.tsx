import React from 'react';

export interface ToolCardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Surface fill variant mapped to semantic theme tokens. */
  variant?: 'surface' | 'muted' | 'background';
}

const VARIANT_CLASSES: Record<NonNullable<ToolCardProps['variant']>, string> = {
  surface: 'bg-surface',
  muted: 'bg-surface-muted/60',
  background: 'bg-background',
};

/**
 * Standardized inner card container aligned to theme radius and border-width tokens.
 */
export const ToolCard: React.FC<ToolCardProps> = ({
  variant = 'surface',
  className = '',
  children,
  ...rest
}) => {
  const variantClass = VARIANT_CLASSES[variant];
  return (
    <div
      className={`${variantClass} rounded-card border-card border-border text-text ${className}`.trim()}
      {...rest}
    >
      {children}
    </div>
  );
};

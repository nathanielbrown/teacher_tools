import React, { ReactNode } from 'react';
import { FormattedMessage } from 'react-intl';

export interface HelpStepItem {
  id?: string;
  defaultMessage?: string;
  content?: ReactNode;
  badgeClassName?: string;
}

interface HelpStepsProps {
  title?: ReactNode;
  titleId?: string;
  titleDefault?: string;
  steps: Array<HelpStepItem | ReactNode>;
  italic?: boolean;
}

const DEFAULT_BADGE_CLASSES = [
  'bg-primary/5 text-primary',
  'bg-blue-50 text-blue-600',
  'bg-success-bg text-success',
  'bg-caution-bg text-caution',
  'bg-purple-50 text-purple-600',
];

const isHelpStepItem = (step: HelpStepItem | ReactNode): step is HelpStepItem =>
  typeof step === 'object' &&
  step !== null &&
  !React.isValidElement(step) &&
  ('id' in step || 'defaultMessage' in step || 'content' in step);

const BOLD_VALUES = {
  b: (chunks: ReactNode) => <b>{chunks}</b>,
};

/**
 * Renders standardized numbered help instructions inside the Help & Usage overlay.
 */
export const HelpSteps: React.FC<HelpStepsProps> = ({
  title,
  titleId,
  titleDefault,
  steps,
  italic = false,
}) => {
  const hasHeading = Boolean(title || titleId || titleDefault);

  return (
    <div className="space-y-4 font-['Outfit']">
      {hasHeading && (
        <h3 className={`text-xl font-black text-text uppercase tracking-tight ${italic ? 'italic' : ''}`}>
          {title ?? (
            titleId ? (
              <FormattedMessage id={titleId} defaultMessage={titleDefault} />
            ) : (
              titleDefault
            )
          )}
        </h3>
      )}
      <div className={`space-y-3 ${italic ? 'italic' : ''}`}>
        {steps.map((step, index) => {
          const item = isHelpStepItem(step) ? step : { content: step };
          const badgeClass =
            item.badgeClassName ?? DEFAULT_BADGE_CLASSES[index % DEFAULT_BADGE_CLASSES.length];

          return (
            <div key={item.id ?? index} className="flex gap-3 text-left">
              <div
                className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${badgeClass}`}
              >
                {index + 1}
              </div>
              <p className="text-sm text-text/80 font-medium leading-tight">
                {item.content ??
                  (item.id ? (
                    <FormattedMessage
                      id={item.id}
                      defaultMessage={item.defaultMessage}
                      values={BOLD_VALUES}
                    />
                  ) : (
                    item.defaultMessage
                  ))}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
};

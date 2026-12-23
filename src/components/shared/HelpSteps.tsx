import React, { ReactNode } from 'react';
import { FormattedMessage } from 'react-intl';

export interface HelpStepItem {
  id?: string;
  defaultMessage?: string;
  content?: ReactNode;
  badgeClassName?: string;
}

interface HelpStepsBaseProps {
  title?: ReactNode;
  titleId?: string;
  titleDefault?: string;
  italic?: boolean;
}

interface HelpStepsExplicitProps extends HelpStepsBaseProps {
  steps: Array<HelpStepItem | ReactNode>;
  prefix?: never;
  stepCount?: never;
}

interface HelpStepsShorthandProps extends HelpStepsBaseProps {
  prefix: string;
  stepCount: number;
  steps?: never;
}

type HelpStepsProps = HelpStepsExplicitProps | HelpStepsShorthandProps;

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
 * Supports either an explicit `steps` array or a compact `{ prefix, stepCount }` shorthand
 * matching `<prefix>.help.title` and `<prefix>.help.step1..stepN` in locale files.
 */
export const HelpSteps: React.FC<HelpStepsProps> = ({
  title,
  titleId,
  titleDefault,
  steps,
  prefix,
  stepCount,
  italic = false,
}) => {
  const resolvedTitleId =
    title !== undefined ? undefined : (titleId ?? (prefix ? `${prefix}.help.title` : undefined));
  const resolvedSteps: Array<HelpStepItem | ReactNode> =
    prefix !== undefined && stepCount !== undefined
      ? Array.from({ length: stepCount }, (_, i) => ({ id: `${prefix}.help.step${i + 1}` }))
      : (steps ?? []);
  const hasHeading = Boolean((title && title !== '') || resolvedTitleId || titleDefault);

  return (
    <div className="space-y-4 font-['Outfit']">
      {hasHeading && (
        <h3 className={`text-xl font-black text-text uppercase tracking-tight ${italic ? 'italic' : ''}`}>
          {title ?? (
            resolvedTitleId ? (
              <FormattedMessage id={resolvedTitleId} defaultMessage={titleDefault} />
            ) : (
              titleDefault
            )
          )}
        </h3>
      )}
      <ol className={`space-y-3 list-none ${italic ? 'italic' : ''}`}>
        {resolvedSteps.map((step, index) => {
          const item = isHelpStepItem(step) ? step : { content: step };
          const badgeClass =
            item.badgeClassName ?? DEFAULT_BADGE_CLASSES[index % DEFAULT_BADGE_CLASSES.length];

          return (
            <li key={item.id ?? index} className="flex gap-3 text-left">
              <div
                aria-hidden="true"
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
            </li>
          );
        })}
      </ol>
    </div>
  );
};

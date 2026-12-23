import React, { ReactNode, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { FormattedMessage, useIntl } from 'react-intl';
import { Check, Code2, Link2, ChevronRight, X, Info, HelpCircle } from 'lucide-react';
import { ThemeIcon } from '@shared';
import { tools, sectionKeyMap, type Tool } from '@data/tools';
import {
  SITE_URL,
  TOOL_SYNONYMS,
  buildToolFaqs,
  formatYearRangeLabels,
  getToolHelpStepsFromMessages,
} from '@data/seo';
import { VALID_TABS_REVERSE_MAP, buildLocalizedPathname } from '@hooks/useAppRoute';
import { handleSpaLinkClick } from '@utils';
import { DEFAULT_LOCALE, enMessages, isSupportedLocale, type Locale } from '../../i18n';
import { useSettings } from '@contexts/SettingsContext';

const renderOverlayContent = (content: ReactNode) => {
  if (!content) return null;
  if (typeof content === 'string') return <p>{content}</p>;
  if (Array.isArray(content)) {
    return (
      <div className="space-y-4">
        {content.map((item, i) => {
          if (typeof item === 'string') {
            const [title, ...rest] = item.split(':');
            if (rest.length > 0 && title.length < 40) {
              return (
                <p key={i}>
                  <strong className="text-text">{title}:</strong>
                  {rest.join(':')}
                </p>
              );
            }
            return <p key={i}>{item}</p>;
          }
          return <React.Fragment key={i}>{item as ReactNode}</React.Fragment>;
        })}
      </div>
    );
  }
  return content;
};

export interface ToolGuideSectionProps {
  tool: Tool;
  isPrimary: boolean;
  headerInfo?: ReactNode;
  helpContent?: ReactNode;
  onNavigate?: (toolId: string) => void;
  onTabChange?: (tab: string) => void;
  onClose?: () => void;
}

export const ToolGuideSection: React.FC<ToolGuideSectionProps> = ({
  tool,
  isPrimary,
  headerInfo,
  helpContent,
  onNavigate,
  onTabChange,
  onClose,
}) => {
  const intl = useIntl();
  const { settings } = useSettings();
  const locale: Locale = isSupportedLocale(settings.language) ? settings.language : DEFAULT_LOCALE;
  const [copiedState, setCopiedState] = useState<'link' | 'embed' | null>(null);

  const isOverlay = Boolean(onClose);
  const isClassroomTool = tool.id !== 'config';
  const hasNav = Boolean(onNavigate && onTabChange);

  const toolName = intl.formatMessage({ id: `tool.${tool.id}.name`, defaultMessage: tool.name });
  const shortDesc = intl.formatMessage({
    id: `tool.${tool.id}.description`,
    defaultMessage: tool.description,
  });
  const infoText = intl.formatMessage({
    id: `tool.${tool.id}.info`,
    defaultMessage: shortDesc,
  });
  const sectionName = intl.formatMessage({
    id: sectionKeyMap[tool.section] || 'section.unknown',
    defaultMessage: tool.section,
  });
  const mainSectionLabel = intl.formatMessage({
    id:
      tool.mainSection === 'Student Tools'
        ? 'nav.student_tools'
        : tool.mainSection === 'Classroom Games'
          ? 'nav.classroom_games'
          : 'nav.teacher_tools',
    defaultMessage: tool.mainSection,
  });

  const tabPath = VALID_TABS_REVERSE_MAP[tool.mainSection] || 'TeacherTools';
  const tabHref = buildLocalizedPathname(`/${tabPath}`, locale);
  const homeHref = buildLocalizedPathname('/', locale);
  const canonicalUrl = `${SITE_URL}${buildLocalizedPathname(`/${tabPath}/${tool.id}`, locale)}`;
  const embedUrl = `${canonicalUrl}?embed=1`;
  const embedCode = `<iframe src="${embedUrl}" title="${toolName} — ClassRex" width="100%" height="640" style="border:0;border-radius:16px;" allowfullscreen loading="lazy"></iframe>`;

  const activeMessages = intl.messages as Record<string, string>;
  const yearLabels = formatYearRangeLabels(tool.yearRange);
  const synonyms = useMemo(() => TOOL_SYNONYMS[tool.id] || [], [tool.id]);
  const helpSteps = useMemo(
    () => getToolHelpStepsFromMessages(tool.id, activeMessages, enMessages),
    [tool.id, activeMessages]
  );

  const faqs = useMemo(
    () =>
      isClassroomTool
        ? buildToolFaqs({
            toolName,
            shortDesc,
            infoText,
            yearRange: tool.yearRange,
            sectionName,
            mainSection: tool.mainSection,
            helpSteps,
            synonyms,
          })
        : [],
    [isClassroomTool, toolName, shortDesc, infoText, tool.yearRange, sectionName, tool.mainSection, helpSteps, synonyms]
  );

  const relatedTools = useMemo(() => {
    if (!isClassroomTool || !hasNav) return [];
    const sameSection = tools.filter(
      (candidate) => !candidate.hidden && candidate.id !== tool.id && candidate.section === tool.section
    );
    const sameTab = tools.filter(
      (candidate) =>
        !candidate.hidden &&
        candidate.id !== tool.id &&
        candidate.section !== tool.section &&
        candidate.mainSection === tool.mainSection
    );
    const seen = new Set<string>();
    const combined: Tool[] = [];
    for (const candidate of [...sameSection, ...sameTab]) {
      if (seen.has(candidate.id)) continue;
      seen.add(candidate.id);
      combined.push(candidate);
      if (combined.length >= 6) break;
    }
    return combined;
  }, [isClassroomTool, hasNav, tool.id, tool.section, tool.mainSection]);

  const copyToClipboard = async (value: string, type: 'link' | 'embed') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedState(type);
      setTimeout(() => setCopiedState(null), 2000);
    } catch {
      setCopiedState(null);
    }
  };

  const fallbackStepsNode =
    helpSteps.length > 0 ? (
      <ol className="space-y-2.5 list-none">
        {helpSteps.map((step, index) => (
          <li
            key={index}
            className="flex items-start gap-3 bg-surface-muted border border-border rounded-2xl p-3"
          >
            <span
              aria-hidden="true"
              className="w-6 h-6 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-xs font-black shrink-0"
            >
              {index + 1}
            </span>
            <p className="text-sm font-medium text-text/85 leading-relaxed">{step}</p>
          </li>
        ))}
      </ol>
    ) : null;

  const breadcrumbNode =
    isClassroomTool && hasNav && onNavigate && onTabChange ? (
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-text/60">
        <a
          href={homeHref}
          onClick={(e) => handleSpaLinkClick(e, () => onNavigate('home'))}
          className="hover:text-primary transition-colors"
        >
          ClassRex
        </a>
        <ChevronRight size={14} aria-hidden="true" />
        <a
          href={tabHref}
          onClick={(e) => handleSpaLinkClick(e, () => onTabChange(tool.mainSection))}
          className="hover:text-primary transition-colors"
        >
          {mainSectionLabel}
        </a>
        <ChevronRight size={14} aria-hidden="true" />
        <span className="text-text/80">{sectionName}</span>
        <ChevronRight size={14} aria-hidden="true" />
        <span className="text-text font-black" aria-current="page">
          {toolName}
        </span>
      </nav>
    ) : null;

  const card = (
    <article
      className={`w-full bg-surface rounded-[2rem] p-6 md:p-10 ${
        isOverlay ? 'border-4 border-border' : 'border border-border'
      } space-y-8 font-['Outfit'] text-text`}
      onClick={isOverlay ? (e) => e.stopPropagation() : undefined}
    >
      {/* Header Bar */}
      {isOverlay ? (
        <div className="space-y-4 pb-4 border-b border-border">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <h2 className="text-xl md:text-2xl font-black text-text flex items-center gap-2">
                <ThemeIcon
                  useEmoji={isPrimary}
                  emoji="❓"
                  emojiClassName="text-xl leading-none"
                  icon={HelpCircle}
                  iconSize={24}
                  iconClassName="text-primary"
                />
                <span>
                  <FormattedMessage id="header.tooltip.help" defaultMessage="Help & Usage" />
                </span>
              </h2>
              <p className="text-xs md:text-sm font-bold text-text/60 truncate">{toolName}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-surface-muted hover:bg-border text-text/60 hover:text-text transition-all hover:scale-105 active:scale-95 flex items-center justify-center shrink-0"
              title="Close"
              aria-label="Close"
            >
              <X size={20} strokeWidth={2.5} />
            </button>
          </div>
          {breadcrumbNode}
        </div>
      ) : (
        <div className="space-y-4">
          {breadcrumbNode}
          <h2 className="text-xl md:text-2xl font-black text-text tracking-tight">
            <FormattedMessage id="guide.title" defaultMessage="Classroom Guide" />
          </h2>
        </div>
      )}

      {/* Target Year Levels & Quick Facts */}
      {isClassroomTool && (
        <dl className="bg-surface-muted border border-border rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-0.5">
            <dt className="text-[10px] font-black uppercase tracking-wider text-text/50">
              <FormattedMessage id="guide.meta.targetLevels" defaultMessage="Target Year Levels" />
            </dt>
            <dd className="text-sm font-black text-text">
              {yearLabels.yearsLabel} · {yearLabels.gradesLabel}
            </dd>
          </div>
          <div className="space-y-0.5">
            <dt className="text-[10px] font-black uppercase tracking-wider text-text/50">
              <FormattedMessage id="guide.meta.ages" defaultMessage="Age Range" />
            </dt>
            <dd className="text-sm font-black text-text">{yearLabels.agesLabel}</dd>
          </div>
          <div className="space-y-0.5">
            <dt className="text-[10px] font-black uppercase tracking-wider text-text/50">
              <FormattedMessage id="guide.meta.category" defaultMessage="Category" />
            </dt>
            <dd className="text-sm font-black text-text">
              {mainSectionLabel} — {sectionName}
            </dd>
          </div>
          <div className="space-y-0.5">
            <dt className="text-[10px] font-black uppercase tracking-wider text-text/50">
              <FormattedMessage id="guide.meta.access" defaultMessage="Access & Privacy" />
            </dt>
            <dd className="flex flex-wrap gap-1.5 pt-0.5">
              <span className="px-2.5 py-0.5 rounded-full bg-surface border border-border text-[11px] font-black text-emerald-700">
                <FormattedMessage id="guide.badge.free" defaultMessage="100% Free" />
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-surface border border-border text-[11px] font-black text-indigo-700">
                <FormattedMessage id="guide.badge.offline" defaultMessage="Works Offline" />
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-surface border border-border text-[11px] font-black text-amber-700">
                <FormattedMessage id="guide.badge.noLogin" defaultMessage="No Login" />
              </span>
            </dd>
          </div>
        </dl>
      )}

      {/* Two-Column Information & How to Use */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
        <section className="space-y-4">
          <h3 className="text-lg font-black text-primary pb-2 border-b-2 border-border flex items-center gap-2">
            <ThemeIcon
              useEmoji={isPrimary}
              emoji="ℹ️"
              emojiClassName="text-lg leading-none"
              icon={Info}
              iconSize={18}
            />
            <span>
              <FormattedMessage id="help.section.information" defaultMessage="Information" />
            </span>
          </h3>
          <div className="text-text/80 font-medium leading-relaxed space-y-3">
            {headerInfo || (
              <FormattedMessage
                id={`tool.${tool.id}.info`}
                defaultMessage={typeof tool.infoContent === 'string' ? tool.infoContent : undefined}
              >
                {(txt) => renderOverlayContent(txt || tool.infoContent)}
              </FormattedMessage>
            )}
          </div>
          {isClassroomTool && synonyms.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-2">
              <span className="text-xs font-black text-text/55 mr-1">
                <FormattedMessage id="guide.meta.alsoKnownAs" defaultMessage="Also known as" />:
              </span>
              {synonyms.map((term) => (
                <span
                  key={term}
                  className="px-2.5 py-0.5 rounded-full bg-surface-muted border border-border text-[11px] font-bold text-text/75"
                >
                  {term}
                </span>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <h3 className="text-lg font-black text-rose-600 pb-2 border-b-2 border-border flex items-center gap-2">
            <ThemeIcon
              useEmoji={isPrimary}
              emoji="❓"
              emojiClassName="text-lg leading-none"
              icon={HelpCircle}
              iconSize={18}
            />
            <span>
              <FormattedMessage id="help.section.howToUse" defaultMessage="How to Use" />
            </span>
          </h3>
          <div className="text-text/80 font-medium leading-relaxed space-y-3">
            {renderOverlayContent(helpContent || tool.helpContent) || fallbackStepsNode}
          </div>
        </section>
      </div>

      {/* Frequently Asked Questions (verbatim match with FAQPage JSON-LD) */}
      {isClassroomTool && faqs.length > 0 && (
        <div className="space-y-4 pt-6 border-t border-border">
          <h2 className="text-lg md:text-xl font-black text-text tracking-tight">
            <FormattedMessage id="guide.faq.title" defaultMessage="Frequently Asked Questions" />
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {faqs.map((faq) => (
              <div
                key={faq.question}
                className="bg-surface-muted border border-border rounded-2xl p-4 space-y-2"
              >
                <h3 className="text-sm font-black text-text leading-snug">{faq.question}</h3>
                <p className="text-xs font-medium text-text/75 leading-relaxed">{faq.answer}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Share & Embed */}
      {isClassroomTool && (
        <div className="space-y-3 pt-6 border-t border-border">
          <h2 className="text-lg md:text-xl font-black text-text tracking-tight">
            <FormattedMessage id="guide.share.title" defaultMessage="Share & Embed" />
          </h2>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => copyToClipboard(canonicalUrl, 'link')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-surface-muted border border-border text-xs font-black text-text hover:text-primary transition-colors"
            >
              {copiedState === 'link' ? <Check size={16} /> : <Link2 size={16} />}
              <span>
                {copiedState === 'link' ? (
                  <FormattedMessage id="guide.share.copied" defaultMessage="Copied!" />
                ) : (
                  <FormattedMessage id="guide.share.copyLink" defaultMessage="Copy Link" />
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={() => copyToClipboard(embedCode, 'embed')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-surface-muted border border-border text-xs font-black text-text hover:text-primary transition-colors"
            >
              {copiedState === 'embed' ? <Check size={16} /> : <Code2 size={16} />}
              <span>
                {copiedState === 'embed' ? (
                  <FormattedMessage id="guide.share.copied" defaultMessage="Copied!" />
                ) : (
                  <FormattedMessage id="guide.share.copyEmbed" defaultMessage="Copy Embed Code" />
                )}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Related Classroom Tools */}
      {isClassroomTool && hasNav && onNavigate && relatedTools.length > 0 && (
        <div className="space-y-4 pt-6 border-t border-border">
          <h2 className="text-lg md:text-xl font-black text-text tracking-tight">
            <FormattedMessage id="guide.related.title" defaultMessage="Related Classroom Tools" />
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {relatedTools.map((rel) => {
              const relTabPath = VALID_TABS_REVERSE_MAP[rel.mainSection] || 'TeacherTools';
              const relHref = buildLocalizedPathname(`/${relTabPath}/${rel.id}`, locale);
              return (
                <a
                  key={`${rel.id}-${rel.mainSection}`}
                  href={relHref}
                  onClick={(e) => handleSpaLinkClick(e, () => onNavigate(rel.id))}
                  className="flex items-start gap-3 p-3.5 rounded-2xl bg-surface-muted border border-border hover:border-primary/40 transition-colors"
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${rel.color || '#6366f1'}15`, color: rel.color || '#6366f1' }}
                  >
                    <ThemeIcon
                      useEmoji={isPrimary}
                      emoji={rel.emoji}
                      emojiClassName="text-xl leading-none"
                      icon={rel.icon}
                      iconSize={20}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-black text-text truncate">
                      <FormattedMessage id={`tool.${rel.id}.name`} defaultMessage={rel.name} />
                    </p>
                    <p className="text-xs font-medium text-text/65 line-clamp-2">
                      <FormattedMessage
                        id={`tool.${rel.id}.description`}
                        defaultMessage={rel.description}
                      />
                    </p>
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      )}

      {/* Footer Links */}
      {isClassroomTool && hasNav && onNavigate && onTabChange && (
        <footer className="pt-6 border-t border-border flex flex-wrap items-center justify-between gap-4 text-xs font-bold text-text/60">
          <div className="flex flex-wrap items-center gap-4">
            <a
              href={buildLocalizedPathname('/TeacherTools', locale)}
              onClick={(e) => handleSpaLinkClick(e, () => onTabChange('Teacher Tools'))}
              className="hover:text-primary transition-colors"
            >
              <FormattedMessage id="nav.teacher_tools" defaultMessage="Teacher Tools" />
            </a>
            <a
              href={buildLocalizedPathname('/ClassroomGames', locale)}
              onClick={(e) => handleSpaLinkClick(e, () => onTabChange('Classroom Games'))}
              className="hover:text-secondary transition-colors"
            >
              <FormattedMessage id="nav.classroom_games" defaultMessage="Classroom Games" />
            </a>
            <a
              href={buildLocalizedPathname('/StudentTools', locale)}
              onClick={(e) => handleSpaLinkClick(e, () => onTabChange('Student Tools'))}
              className="hover:text-accent transition-colors"
            >
              <FormattedMessage id="nav.student_tools" defaultMessage="Student Tools" />
            </a>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href={buildLocalizedPathname('/about', locale)}
              onClick={(e) => handleSpaLinkClick(e, () => onNavigate('about'))}
              className="hover:text-text transition-colors underline"
            >
              <FormattedMessage id="nav.about" defaultMessage="About" />
            </a>
            <a
              href={buildLocalizedPathname('/privacy', locale)}
              onClick={(e) => handleSpaLinkClick(e, () => onNavigate('privacy'))}
              className="hover:text-text transition-colors underline"
            >
              <FormattedMessage id="nav.privacy" defaultMessage="Privacy Policy" />
            </a>
          </div>
        </footer>
      )}
    </article>
  );

  if (isOverlay) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.98, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 10 }}
        transition={{ duration: 0.2 }}
        className="w-full flex-1 flex flex-col justify-start items-center py-2 pb-8"
        onClick={onClose}
      >
        {card}
      </motion.div>
    );
  }

  return (
    <section
      aria-label={`${toolName} guide`}
      className="w-full max-w-7xl mx-auto mt-10 mb-8 font-['Outfit'] text-text"
    >
      {card}
    </section>
  );
};

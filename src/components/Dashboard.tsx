import { motion } from 'framer-motion';
import React from 'react';
import { useSettings } from '@contexts/SettingsContext';
import { tools, mainSections, sectionKeyMap, matchesYearFilter } from '@data/tools';
import { VALID_TABS_REVERSE_MAP, buildLocalizedPathname } from '@hooks/useAppRoute';
import { useIsMobile } from '@hooks';
import { handleSpaLinkClick } from '@utils';
import { ThemeIcon } from '@shared';
import { FormattedMessage, useIntl } from 'react-intl';
import { DEFAULT_LOCALE, isSupportedLocale, type Locale } from '../i18n';

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.04 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0 },
};

const TAB_THEME_STYLES = {
  'Teacher Tools': {
    text: 'text-primary',
    iconBg: 'bg-primary/10',
    gradient: 'from-primary/20 to-primary/5',
    descId: 'dashboard.desc.teacherTools',
    descDefault: 'Everything you need to manage and inspire your classroom.',
  },
  'Classroom Games': {
    text: 'text-secondary',
    iconBg: 'bg-secondary/10',
    gradient: 'from-secondary/20 to-secondary/5',
    descId: 'dashboard.desc.classroomGames',
    descDefault: 'Fun and educational games to boost engagement.',
  },
  'Student Tools': {
    text: 'text-accent',
    iconBg: 'bg-accent/10',
    gradient: 'from-accent/20 to-accent/5',
    descId: 'dashboard.desc.studentTools',
    descDefault: 'Interactive tools designed to empower student learning.',
  },
} as const;

interface DashboardProps {
  onNavigate: (tool: string) => void;
  activeTab: string;
}

export const Dashboard: React.FC<DashboardProps> = ({ onNavigate, activeTab }) => {
  const { settings } = useSettings();
  const intl = useIntl();
  const isMobile = useIsMobile(1024);
  const isPrimary = settings.theme === 'primary';
  const locale: Locale = isSupportedLocale(settings.language) ? settings.language : DEFAULT_LOCALE;

  const activeMainSection = mainSections.find((m) => m.title === activeTab);
  if (!activeMainSection) return null;

  const colors =
    TAB_THEME_STYLES[activeTab as keyof typeof TAB_THEME_STYLES] ??
    TAB_THEME_STYLES['Student Tools'];

  return (
    <div className="space-y-8 pb-12 font-['Outfit']">
      <div className="flex flex-col items-center text-center space-y-4 px-4 italic">
        <motion.h1
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-4xl md:text-6xl font-black tracking-tight text-text"
        >
          {isPrimary ? (
            <FormattedMessage
              id="dashboard.title.nature"
              defaultMessage="Explore {section}"
              values={{ section: activeTab }}
            />
          ) : (
            intl.formatMessage({
              id: `dashboard.section.${activeTab.toLowerCase().replace(/\s+/g, '')}.title`,
              defaultMessage: activeTab,
            })
          )}
        </motion.h1>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="text-slate-500 font-medium text-lg max-w-2xl"
        >
          <FormattedMessage id={colors.descId} defaultMessage={colors.descDefault} />
        </motion.p>
      </div>

      <div className="glass-card p-6 md:p-12 rounded-card space-y-12">
        <div className="space-y-12">
          {activeMainSection.subSections.map((subSection, sectionIdx) => {
            const sectionTools = tools.filter(
              (t) =>
                !t.hidden &&
                t.mainSection === activeMainSection.title &&
                t.section === subSection.name &&
                matchesYearFilter(t.yearRange, settings.selectedYear)
            );
            if (sectionTools.length === 0) return null;

            return (
              <motion.div
                key={subSection.name}
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: sectionIdx * 0.1 }}
                className="space-y-6"
              >
                <div className="flex items-center gap-6 px-2 italic">
                  <div className="flex items-center gap-3">
                    <div
                      className={`p-3 rounded-2xl ${colors.iconBg} ${colors.text} flex items-center justify-center`}
                    >
                      <ThemeIcon
                        useEmoji={isPrimary}
                        emoji={subSection.emoji}
                        emojiClassName="text-2xl leading-none"
                        icon={subSection.icon}
                        iconSize={24}
                      />
                    </div>
                    <h2 className="text-2xl font-black text-text tracking-tight">
                      {intl.formatMessage({
                        id:
                          sectionKeyMap[subSection.name] ||
                          `dashboard.subsection.${subSection.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
                        defaultMessage: subSection.name,
                      })}
                    </h2>
                  </div>
                  <div className="flex-1 h-px bg-gradient-to-r from-slate-200 via-slate-100 to-transparent" />
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest bg-background px-3 py-1 rounded-full border border-border">
                    <FormattedMessage
                      id="dashboard.toolCount"
                      defaultMessage="{count} {count, plural, one {Tool} other {Tools}}"
                      values={{ count: sectionTools.length }}
                    />
                  </span>
                </div>

                <motion.div
                  className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 md:gap-6"
                  variants={containerVariants}
                  initial="hidden"
                  animate="show"
                >
                  {sectionTools.map((tool) => {
                    const toolColor = tool.color || '#6366f1';
                    const tabPath = VALID_TABS_REVERSE_MAP[tool.mainSection] || 'TeacherTools';
                    const toolHref = buildLocalizedPathname(`/${tabPath}/${tool.id}`, locale);

                    return (
                      <motion.a
                        key={`${tool.id}-${tool.mainSection}-${tool.section}`}
                        href={toolHref}
                        variants={itemVariants}
                        whileHover={{
                          scale: 1.04,
                          y: -6,
                          transition: { type: 'spring', stiffness: 400, damping: 12 },
                        }}
                        whileTap={{ scale: 0.96 }}
                        onClick={(e) => handleSpaLinkClick(e, () => onNavigate(tool.id))}
                        className="group relative bg-white/40 hover:bg-white p-3 md:p-5 rounded-[1.5rem] md:rounded-[2rem] border border-white transition-all duration-500 flex flex-col items-center text-center gap-2 md:gap-3 h-full"
                      >
                        <div
                          className={`absolute inset-0 rounded-[2rem] bg-gradient-to-br ${colors.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500`}
                        />

                        <div
                          className="relative z-10 p-2 md:p-3.5 rounded-xl md:rounded-2xl transition-all duration-500 group-hover:scale-110 group-hover:rotate-6 flex items-center justify-center"
                          style={{ backgroundColor: `${toolColor}15`, color: toolColor }}
                        >
                          <div className="leading-none flex items-center justify-center transform group-hover:scale-110 transition-transform w-8 h-8 md:w-12 md:h-12">
                            <ThemeIcon
                              useEmoji={isPrimary}
                              emoji={tool.emoji}
                              emojiClassName="text-2xl md:text-4xl"
                              icon={tool.icon}
                              iconSize={isMobile ? 24 : 38}
                            />
                          </div>
                        </div>

                        <div className="relative z-10 w-full space-y-1">
                          <span className="block text-xs md:text-sm font-black text-text leading-snug group-hover:text-black transition-colors line-clamp-2 w-full px-1 italic">
                            <FormattedMessage
                              id={`tool.${tool.id.toLowerCase()}.name`}
                              defaultMessage={tool.name}
                            />
                          </span>
                          <span className="hidden md:block text-[11px] font-medium text-text/55 line-clamp-2 leading-tight px-1">
                            <FormattedMessage
                              id={`tool.${tool.id.toLowerCase()}.description`}
                              defaultMessage={tool.description}
                            />
                          </span>
                        </div>

                        {isPrimary && (
                          <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-emerald-100 rounded-full blur-xl opacity-0 group-hover:opacity-100 transition-opacity" />
                        )}
                      </motion.a>
                    );
                  })}
                </motion.div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Semantic Crawl-Friendly Footer */}
      <footer className="max-w-7xl mx-auto px-4 pt-2 flex flex-wrap items-center justify-between gap-4 text-xs font-bold text-text/60">
        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-4">
          <a
            href={buildLocalizedPathname('/TeacherTools', locale)}
            onClick={(e) => {
              handleSpaLinkClick(e, () => {
                window.history.pushState({}, '', buildLocalizedPathname('/TeacherTools', locale));
                window.dispatchEvent(new PopStateEvent('popstate'));
              });
            }}
            className="hover:text-primary transition-colors"
          >
            <FormattedMessage id="nav.teacher_tools" defaultMessage="Teacher Tools" />
          </a>
          <a
            href={buildLocalizedPathname('/ClassroomGames', locale)}
            onClick={(e) => {
              handleSpaLinkClick(e, () => {
                window.history.pushState({}, '', buildLocalizedPathname('/ClassroomGames', locale));
                window.dispatchEvent(new PopStateEvent('popstate'));
              });
            }}
            className="hover:text-secondary transition-colors"
          >
            <FormattedMessage id="nav.classroom_games" defaultMessage="Classroom Games" />
          </a>
          <a
            href={buildLocalizedPathname('/StudentTools', locale)}
            onClick={(e) => {
              handleSpaLinkClick(e, () => {
                window.history.pushState({}, '', buildLocalizedPathname('/StudentTools', locale));
                window.dispatchEvent(new PopStateEvent('popstate'));
              });
            }}
            className="hover:text-accent transition-colors"
          >
            <FormattedMessage id="nav.student_tools" defaultMessage="Student Tools" />
          </a>
        </nav>
        <div className="flex items-center gap-4">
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
    </div>
  );
};

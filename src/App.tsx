import React, { useState, useEffect, Suspense } from 'react';
import { IntlProvider, useIntl, FormattedMessage } from 'react-intl';
import { MotionConfig } from 'framer-motion';
import { SettingsProvider, useSettings } from '@contexts/SettingsContext';
import { HeaderProvider } from '@contexts/HeaderContext';
import { ToolErrorBoundary } from '@shared';
import {
  useAppRoute,
  usePwaAndSpeech,
  upsertHeadTag,
  buildExpectedPathname,
  buildLocalizedPathname,
  VALID_TABS_REVERSE_MAP,
} from '@hooks/useAppRoute';
import { useUsageTracker } from '@hooks';
import { useAppVersionUpdate } from '@hooks/useAppVersionUpdate';
import { tools, sectionKeyMap } from '@data/tools';
import {
  SITE_URL,
  LOCALE_OG_MAP,
  TOOL_SYNONYMS,
  getOgImagePath,
  getToolHelpStepsFromMessages,
  buildToolSeoTitle,
  buildToolMetaDescription,
  buildToolFaqs,
  buildJsonLdGraph,
} from '@data/seo';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { PrivacyPolicy } from './components/PrivacyPolicy';
import { AboutPage } from './components/AboutPage';
import { NotFoundPage } from './components/NotFoundPage';
import { GDPRConsent } from './components/GDPRConsent';
import { UpdateBanner } from './components/UpdateBanner';
import { OfflineBanner } from './components/OfflineBanner';
import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  enMessages,
  isSupportedLocale,
  loadMessages,
  type Locale,
} from './i18n';

function App() {
  usePwaAndSpeech();

  return (
    <MotionConfig reducedMotion="user">
      <SettingsProvider>
        <AppShell />
      </SettingsProvider>
    </MotionConfig>
  );
}

const ToolLoadingFallback = () => (
  <div className="flex-1 flex flex-col items-center justify-center gap-4 min-h-[320px] p-8">
    <div
      className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"
      aria-hidden="true"
    />
    <p className="text-sm font-bold text-text/60">
      <FormattedMessage id="tool.loading" defaultMessage="Loading tool…" />
    </p>
  </div>
);

const AppShell = () => {
  const { settings } = useSettings();
  const locale: Locale = isSupportedLocale(settings.language) ? settings.language : DEFAULT_LOCALE;
  const { currentTool, setCurrentTool, activeTab, handleTabChange, isEmbedMode } =
    useAppRoute(locale);
  useUsageTracker(currentTool);
  const { isUpdateAvailable, availableVersion, applyUpdate, dismissUpdate } =
    useAppVersionUpdate(currentTool === 'home');

  const renderTool = () => {
    if (currentTool === 'home') {
      return <Dashboard onNavigate={setCurrentTool} activeTab={activeTab} />;
    }

    if (currentTool === 'about') {
      return <AboutPage onNavigate={setCurrentTool} onTabChange={handleTabChange} />;
    }

    if (currentTool === 'privacy' || currentTool === 'privacy-policy') {
      return <PrivacyPolicy />;
    }

    const tool =
      tools.find((t) => t.id === currentTool && t.mainSection === activeTab) ??
      tools.find((t) => t.id === currentTool);
    if (tool && tool.component) {
      const ToolComponent = tool.component;
      return (
        <ToolErrorBoundary key={tool.id} onGoHome={() => setCurrentTool('home')}>
          <Suspense fallback={<ToolLoadingFallback />}>
            <ToolComponent />
          </Suspense>
        </ToolErrorBoundary>
      );
    }

    return (
      <NotFoundPage
        unknownPath={currentTool}
        onNavigate={setCurrentTool}
        onTabChange={handleTabChange}
      />
    );
  };

  return (
    <IntlWrapper currentTool={currentTool} activeTab={activeTab} locale={locale}>
      <HeaderProvider>
        <Layout
          onNavigate={setCurrentTool}
          activeTab={activeTab}
          onTabChange={handleTabChange}
          currentTool={currentTool}
          isEmbedMode={isEmbedMode}
        >
          {renderTool()}
        </Layout>
        {!isEmbedMode && <OfflineBanner />}
        {!isEmbedMode && isUpdateAvailable && (
          <UpdateBanner
            version={availableVersion}
            onReload={applyUpdate}
            onDismiss={dismissUpdate}
          />
        )}
        {!isEmbedMode && <GDPRConsent />}
      </HeaderProvider>
    </IntlWrapper>
  );
};

export const MetadataManager = ({
  currentTool,
  activeTab,
  locale = DEFAULT_LOCALE,
}: {
  currentTool: string;
  activeTab: string;
  locale?: Locale;
}) => {
  const intl = useIntl();

  useEffect(() => {
    const basePathname = buildExpectedPathname(
      currentTool,
      activeTab,
      typeof window !== 'undefined' ? window.location.pathname : '/'
    );
    const localizedPathname = buildLocalizedPathname(basePathname, locale);
    const fullCanonicalUrl = `${SITE_URL}${localizedPathname}`;
    const enUrl = `${SITE_URL}${basePathname}`;

    let title = '';
    let description =
      'Free online interactive tools and games for teachers and students. No login, zero cookies, works offline for classroom management, math, literacy, and science.';
    let ogImagePath = getOgImagePath(activeTab);
    let robots = 'index, follow';

    const homeLabel = intl.formatMessage({ id: 'nav.dashboard', defaultMessage: 'ClassRex' });
    const tabPath = VALID_TABS_REVERSE_MAP[activeTab] || 'TeacherTools';
    const tabLabel =
      activeTab === 'Student Tools'
        ? intl.formatMessage({ id: 'nav.student_tools', defaultMessage: 'Student Tools' })
        : activeTab === 'Classroom Games'
          ? intl.formatMessage({ id: 'nav.classroom_games', defaultMessage: 'Classroom Games' })
          : intl.formatMessage({ id: 'nav.teacher_tools', defaultMessage: 'Teacher Tools' });

    let jsonLd: Record<string, unknown>;

    if (currentTool === 'config') {
      robots = 'noindex, follow';
      title = `${intl.formatMessage({ id: 'nav.settings', defaultMessage: 'Settings' })} | ClassRex`;
      jsonLd = buildJsonLdGraph({
        kind: 'privacy',
        url: fullCanonicalUrl,
        title,
        description,
        imageUrl: `${SITE_URL}${ogImagePath}`,
        breadcrumbs: [
          { name: homeLabel, url: `${SITE_URL}${buildLocalizedPathname('/', locale)}` },
          { name: intl.formatMessage({ id: 'nav.settings', defaultMessage: 'Settings' }), url: fullCanonicalUrl },
        ],
      });
    } else if (currentTool === 'about') {
      title = 'About ClassRex — Free Offline Privacy-First Classroom Tools | ClassRex';
      description =
        'Learn how ClassRex delivers 110+ free, offline-capable, zero-cookie interactive classroom tools built for teacher efficiency and student privacy (COPPA, GDPR, FERPA, APPs).';
      ogImagePath = '/og/default.png';
      jsonLd = buildJsonLdGraph({
        kind: 'about',
        url: fullCanonicalUrl,
        title,
        description,
        imageUrl: `${SITE_URL}${ogImagePath}`,
        breadcrumbs: [
          { name: 'ClassRex', url: `${SITE_URL}${buildLocalizedPathname('/', locale)}` },
          { name: intl.formatMessage({ id: 'nav.about', defaultMessage: 'About' }), url: fullCanonicalUrl },
        ],
      });
    } else if (currentTool === 'privacy' || currentTool === 'privacy-policy') {
      const privacyTitle = intl.formatMessage({ id: 'privacy.title', defaultMessage: 'Privacy Policy' });
      title = `${privacyTitle} | ClassRex`;
      description =
        'ClassRex privacy policy: 100% local storage, zero cookies, zero cloud tracking, offline PWA architecture aligned with COPPA, GDPR, FERPA, and Australian Privacy Principles.';
      ogImagePath = '/og/default.png';
      jsonLd = buildJsonLdGraph({
        kind: 'privacy',
        url: fullCanonicalUrl,
        title,
        description,
        imageUrl: `${SITE_URL}${ogImagePath}`,
        breadcrumbs: [
          { name: 'ClassRex', url: `${SITE_URL}${buildLocalizedPathname('/', locale)}` },
          { name: privacyTitle, url: fullCanonicalUrl },
        ],
      });
    } else if (currentTool !== 'home') {
      const tool =
        tools.find((t) => t.id === currentTool && t.mainSection === activeTab) ??
        tools.find((t) => t.id === currentTool);

      if (tool) {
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
        const toolTabPath = VALID_TABS_REVERSE_MAP[tool.mainSection] || tabPath;
        const toolTabUrl = `${SITE_URL}${buildLocalizedPathname(`/${toolTabPath}`, locale)}`;
        const toolTabLabel =
          tool.mainSection === 'Student Tools'
            ? intl.formatMessage({ id: 'nav.student_tools', defaultMessage: 'Student Tools' })
            : tool.mainSection === 'Classroom Games'
              ? intl.formatMessage({ id: 'nav.classroom_games', defaultMessage: 'Classroom Games' })
              : intl.formatMessage({ id: 'nav.teacher_tools', defaultMessage: 'Teacher Tools' });

        title = buildToolSeoTitle(toolName, tool.mainSection);
        description = buildToolMetaDescription(toolName, shortDesc, infoText, tool.yearRange);
        ogImagePath = getOgImagePath(tool.mainSection);

        const activeMessages = intl.messages as Record<string, string>;
        const helpSteps = getToolHelpStepsFromMessages(tool.id, activeMessages, enMessages);
        const synonyms = TOOL_SYNONYMS[tool.id] || [];

        const faqs = buildToolFaqs({
          toolName,
          shortDesc,
          infoText,
          yearRange: tool.yearRange,
          sectionName,
          mainSection: tool.mainSection,
          helpSteps,
          synonyms,
        });

        jsonLd = buildJsonLdGraph({
          kind: 'tool',
          url: fullCanonicalUrl,
          toolName,
          description,
          shortDesc,
          mainSection: tool.mainSection,
          sectionName,
          yearRange: tool.yearRange,
          imageUrl: `${SITE_URL}${ogImagePath}`,
          breadcrumbs: [
            { name: 'ClassRex', url: `${SITE_URL}${buildLocalizedPathname('/', locale)}` },
            { name: toolTabLabel, url: toolTabUrl },
            { name: toolName, url: fullCanonicalUrl },
          ],
          faqs,
          helpSteps,
          keywords: synonyms,
        });
      } else {
        robots = 'noindex, follow';
        title = `${intl.formatMessage({ id: 'notfound.title', defaultMessage: 'Tool not found' })} | ClassRex`;
        jsonLd = buildJsonLdGraph({
          kind: 'privacy',
          url: fullCanonicalUrl,
          title,
          description,
          imageUrl: `${SITE_URL}${ogImagePath}`,
          breadcrumbs: [{ name: 'ClassRex', url: `${SITE_URL}/` }],
        });
      }
    } else {
      const suffix =
        activeTab === 'Classroom Games'
          ? 'Free Educational Classroom Games'
          : activeTab === 'Student Tools'
            ? 'Free Interactive Learning Tools'
            : 'Free Interactive Classroom Tools';
      title = `${tabLabel} — ${suffix} | ClassRex`;
      description =
        activeTab === 'Classroom Games'
          ? 'Free interactive classroom games for primary and secondary students. No login, zero ads, works offline on smartboards and tablets.'
          : activeTab === 'Student Tools'
            ? 'Free interactive math manipulatives, literacy tools, science simulations, and creative apps for students. Offline-ready and privacy-first.'
            : 'Free online teacher tools: visual timers, random name picker, noise meter, group maker, seating plan, and whiteboard. No login, works offline.';

      const visibleTabTools = tools.filter((t) => !t.hidden && t.mainSection === activeTab);
      jsonLd = buildJsonLdGraph({
        kind: 'hub',
        url: fullCanonicalUrl,
        title,
        description,
        imageUrl: `${SITE_URL}${ogImagePath}`,
        breadcrumbs: [
          { name: 'ClassRex', url: `${SITE_URL}${buildLocalizedPathname('/', locale)}` },
          { name: tabLabel, url: fullCanonicalUrl },
        ],
        items: visibleTabTools.map((t) => ({
          name: intl.formatMessage({ id: `tool.${t.id}.name`, defaultMessage: t.name }),
          url: `${SITE_URL}${buildLocalizedPathname(`/${tabPath}/${t.id}`, locale)}`,
          description: intl.formatMessage({
            id: `tool.${t.id}.description`,
            defaultMessage: t.description,
          }),
        })),
      });
    }

    const fullOgImageUrl = `${SITE_URL}${ogImagePath}`;

    document.title = title;
    upsertHeadTag('meta', 'meta[name="robots"]', { name: 'robots', content: robots });
    upsertHeadTag('meta', 'meta[name="description"]', { name: 'description', content: description });
    upsertHeadTag('link', 'link[rel="canonical"]', { rel: 'canonical', href: fullCanonicalUrl });
    upsertHeadTag('meta', 'meta[property="og:title"]', { property: 'og:title', content: title });
    upsertHeadTag('meta', 'meta[property="og:description"]', {
      property: 'og:description',
      content: description,
    });
    upsertHeadTag('meta', 'meta[property="og:url"]', {
      property: 'og:url',
      content: fullCanonicalUrl,
    });
    upsertHeadTag('meta', 'meta[property="og:site_name"]', {
      property: 'og:site_name',
      content: 'ClassRex',
    });
    upsertHeadTag('meta', 'meta[property="og:locale"]', {
      property: 'og:locale',
      content: LOCALE_OG_MAP[locale] || 'en_AU',
    });
    upsertHeadTag('meta', 'meta[property="og:image"]', {
      property: 'og:image',
      content: fullOgImageUrl,
    });
    upsertHeadTag('meta', 'meta[property="og:image:alt"]', {
      property: 'og:image:alt',
      content: title,
    });
    upsertHeadTag('meta', 'meta[name="twitter:card"]', {
      name: 'twitter:card',
      content: 'summary_large_image',
    });
    upsertHeadTag('meta', 'meta[name="twitter:title"]', { name: 'twitter:title', content: title });
    upsertHeadTag('meta', 'meta[name="twitter:description"]', {
      name: 'twitter:description',
      content: description,
    });
    upsertHeadTag('meta', 'meta[name="twitter:image"]', {
      name: 'twitter:image',
      content: fullOgImageUrl,
    });

    // Manage hreflang alternates for all 6 supported locales + x-default
    if (robots.startsWith('index')) {
      SUPPORTED_LOCALES.forEach((loc) => {
        upsertHeadTag('link', `link[rel="alternate"][hreflang="${loc}"]`, {
          rel: 'alternate',
          hreflang: loc,
          href: `${SITE_URL}${buildLocalizedPathname(basePathname, loc)}`,
        });
      });
      upsertHeadTag('link', 'link[rel="alternate"][hreflang="x-default"]', {
        rel: 'alternate',
        hreflang: 'x-default',
        href: enUrl,
      });
    } else {
      document.querySelectorAll('link[rel="alternate"][hreflang]').forEach((el) => el.remove());
    }

    // Inject structured Schema.org JSON-LD graph
    let ldScript = document.getElementById('classrex-jsonld') as HTMLScriptElement | null;
    if (!ldScript) {
      ldScript = document.createElement('script');
      ldScript.id = 'classrex-jsonld';
      ldScript.type = 'application/ld+json';
      document.head.appendChild(ldScript);
    }
    ldScript.textContent = JSON.stringify(jsonLd);
  }, [currentTool, activeTab, locale, intl]);

  return null;
};

const IntlWrapper = ({
  children,
  currentTool,
  activeTab,
  locale,
}: {
  children: React.ReactNode;
  currentTool: string;
  activeTab: string;
  locale: Locale;
}) => {
  // Start synchronously with English messages to avoid blocking first paint behind a spinner
  const [messagesByLocale, setMessagesByLocale] = useState<Partial<Record<Locale, Record<string, string>>>>({
    en: enMessages,
  });

  useEffect(() => {
    if (messagesByLocale[locale]) return;
    let isCancelled = false;
    loadMessages(locale).then((loaded) => {
      if (!isCancelled) {
        setMessagesByLocale((prev) => ({ ...prev, [locale]: loaded }));
      }
    });
    return () => {
      isCancelled = true;
    };
  }, [locale, messagesByLocale]);

  const activeMessages = messagesByLocale[locale] ?? enMessages;

  return (
    <IntlProvider key={locale} locale={locale} messages={activeMessages} defaultLocale="en">
      <MetadataManager currentTool={currentTool} activeTab={activeTab} locale={locale} />
      {children}
    </IntlProvider>
  );
};

export default App;

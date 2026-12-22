import React, { useState, useEffect } from 'react';
import { IntlProvider, useIntl } from 'react-intl';
import { SettingsProvider, useSettings } from '@contexts/SettingsContext';
import { HeaderProvider } from '@contexts/HeaderContext';
import { ToolErrorBoundary } from '@shared';
import { useAppRoute, usePwaAndSpeech, upsertHeadTag } from '@hooks/useAppRoute';
import { useUsageTracker } from '@hooks';
import { tools } from '@data/tools';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { PrivacyPolicy } from './components/PrivacyPolicy';
import { GDPRConsent } from './components/GDPRConsent';
import { loadMessages, Locale } from './i18n';

function App() {
  usePwaAndSpeech();
  const { currentTool, setCurrentTool, activeTab, handleTabChange } = useAppRoute();
  useUsageTracker(currentTool);

  const renderTool = () => {
    if (currentTool === 'home') {
      return <Dashboard onNavigate={setCurrentTool} activeTab={activeTab} />;
    }

    if (currentTool === 'privacy' || currentTool === 'privacy-policy') {
      return <PrivacyPolicy />;
    }

    const tool = tools.find((t) => t.id === currentTool);
    if (tool && tool.component) {
      const ToolComponent = tool.component;
      return (
        <ToolErrorBoundary key={tool.id} onGoHome={() => setCurrentTool('home')}>
          <ToolComponent />
        </ToolErrorBoundary>
      );
    }

    return <Dashboard onNavigate={setCurrentTool} activeTab={activeTab} />;
  };

  return (
    <SettingsProvider>
      <IntlWrapper currentTool={currentTool} activeTab={activeTab}>
        <HeaderProvider>
          <Layout
            onNavigate={setCurrentTool}
            activeTab={activeTab}
            onTabChange={handleTabChange}
            currentTool={currentTool}
          >
            {renderTool()}
          </Layout>
          <GDPRConsent />
        </HeaderProvider>
      </IntlWrapper>
    </SettingsProvider>
  );
}

const MetadataManager = ({ currentTool, activeTab }: { currentTool: string; activeTab: string }) => {
  const intl = useIntl();

  useEffect(() => {
    let title =
      activeTab === 'Student Tools'
        ? `${intl.formatMessage({ id: 'nav.student_tools', defaultMessage: 'Student Tools' })} | ClassRex`
        : `${intl.formatMessage({ id: 'nav.teacher_tools', defaultMessage: 'Teacher Tools' })} | ClassRex`;

    let description =
      'Free online interactive tools and games for teachers and students. Perfect for classroom management, math, literacy, science, and more.';
    let canonicalPath = '';

    if (currentTool === 'privacy' || currentTool === 'privacy-policy') {
      title = `${intl.formatMessage({ id: 'privacy.title', defaultMessage: 'Privacy Policy' })} | ClassRex`;
      canonicalPath = 'privacy';
    } else if (currentTool !== 'home') {
      const tool = tools.find((t) => t.id === currentTool);
      if (tool) {
        title = `${intl.formatMessage({ id: `tool.${tool.id}.name`, defaultMessage: tool.name })} | ClassRex`;
        description = intl.formatMessage({
          id: `tool.${tool.id}.description`,
          defaultMessage: tool.description,
        });
        canonicalPath = tool.id;
      }
    }

    const fullCanonicalUrl = canonicalPath
      ? `https://beta.classrex.com/${canonicalPath}`
      : 'https://beta.classrex.com/';

    document.title = title;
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
  }, [currentTool, activeTab, intl]);

  return null;
};

const IntlWrapper = ({
  children,
  currentTool,
  activeTab,
}: {
  children: React.ReactNode;
  currentTool: string;
  activeTab: string;
}) => {
  const { settings } = useSettings();
  const locale = (settings.language || 'en') as Locale;
  const [messages, setMessages] = useState<Record<string, string> | null>(null);

  useEffect(() => {
    loadMessages(locale).then(setMessages);
  }, [locale]);

  if (!messages) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <IntlProvider key={locale} locale={locale} messages={messages} defaultLocale="en">
      <MetadataManager currentTool={currentTool} activeTab={activeTab} />
      {children}
    </IntlProvider>
  );
};

export default App;

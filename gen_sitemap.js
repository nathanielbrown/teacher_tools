import fs from 'fs';
import path from 'path';
import {
  ROOT_DIR,
  SITE_URL,
  LOCALES,
  DEFAULT_LOCALE,
  loadUniqueTools,
  loadGitLastModMap,
  getLastModForPath,
  buildLocalizedPath,
} from './scripts/seo-data.mjs';

const gitMap = loadGitLastModMap();
const tools = loadUniqueTools();

const maxDate = (dates) => {
  let latest = null;
  for (const d of dates) {
    if (d && (!latest || d > latest)) latest = d;
  }
  return latest;
};

const toolEntries = tools.map((tool) => ({
  basePath: `/${tool.tabPath}/${tool.id}`,
  mainSection: tool.mainSection,
  changefreq: 'weekly',
  priority: '0.8',
  lastmod: getLastModForPath(gitMap, tool.sourcePath),
}));

const dashboardLastMod = getLastModForPath(gitMap, 'src/components/Dashboard.tsx');
const aboutLastMod = maxDate([
  getLastModForPath(gitMap, 'src/components/AboutPage.tsx'),
  getLastModForPath(gitMap, 'src/components/AboutContent.tsx'),
  getLastModForPath(gitMap, 'src/components/AboutModal.tsx'),
]);
const privacyLastMod = getLastModForPath(gitMap, 'src/components/PrivacyPolicy.tsx');

const tabLastMod = (mainSection) =>
  maxDate([
    dashboardLastMod,
    ...toolEntries.filter((t) => t.mainSection === mainSection).map((t) => t.lastmod),
  ]);

const siteLastMod = maxDate([
  dashboardLastMod,
  aboutLastMod,
  privacyLastMod,
  ...toolEntries.map((t) => t.lastmod),
]);

const baseRoutes = [
  { basePath: '/', changefreq: 'daily', priority: '1.0', lastmod: siteLastMod },
  {
    basePath: '/TeacherTools',
    changefreq: 'daily',
    priority: '0.9',
    lastmod: tabLastMod('Teacher Tools'),
  },
  {
    basePath: '/ClassroomGames',
    changefreq: 'daily',
    priority: '0.9',
    lastmod: tabLastMod('Classroom Games'),
  },
  {
    basePath: '/StudentTools',
    changefreq: 'daily',
    priority: '0.9',
    lastmod: tabLastMod('Student Tools'),
  },
  { basePath: '/about', changefreq: 'monthly', priority: '0.7', lastmod: aboutLastMod },
  { basePath: '/privacy', changefreq: 'monthly', priority: '0.5', lastmod: privacyLastMod },
  ...toolEntries,
];

const renderAlternates = (basePath) => {
  const lines = LOCALES.map(
    (loc) =>
      `    <xhtml:link rel="alternate" hreflang="${loc}" href="${SITE_URL}${buildLocalizedPath(basePath, loc)}" />`
  );
  lines.push(
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE_URL}${buildLocalizedPath(basePath, DEFAULT_LOCALE)}" />`
  );
  return lines.join('\n');
};

let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n`;

let urlCount = 0;
for (const route of baseRoutes) {
  const alternates = renderAlternates(route.basePath);
  for (const locale of LOCALES) {
    const loc = `${SITE_URL}${buildLocalizedPath(route.basePath, locale)}`;
    xml += `  <url>\n`;
    xml += `    <loc>${loc}</loc>\n`;
    if (route.lastmod) {
      xml += `    <lastmod>${route.lastmod}</lastmod>\n`;
    }
    xml += `    <changefreq>${route.changefreq}</changefreq>\n`;
    xml += `    <priority>${route.priority}</priority>\n`;
    xml += `${alternates}\n`;
    xml += `  </url>\n`;
    urlCount++;
  }
}

xml += `</urlset>\n`;
fs.writeFileSync(path.join(ROOT_DIR, 'public', 'sitemap.xml'), xml, 'utf8');

const distinctDates = new Set(toolEntries.map((t) => t.lastmod).filter(Boolean));
const missingLastMod = toolEntries.filter((t) => !t.lastmod).length;
console.log(
  `Sitemap generated with ${tools.length} unique tools (${urlCount} localized URLs, ${distinctDates.size} distinct tool lastmod dates, ${missingLastMod} without git history).`
);

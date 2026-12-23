#!/usr/bin/env node
/**
 * Compact tool inventory for humans and AI assistants.
 * Prints every registered tool's id, tab, file path, line count, shared hooks/panels, and storage keys
 * without opening dozens of files.
 *
 * Usage:
 *   npm run tools:list
 *   npm run tools:list -- <filter>   (matches id, tab, category, or file name)
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const toolsDataDir = path.join(root, 'src', 'data', 'tools');
const regFiles = ['teacherTools.tsx', 'classroomGames.tsx', 'studentTools.tsx'];
const filter = (process.argv[2] || '').toLowerCase();

const rows = [];

for (const regFile of regFiles) {
  const src = fs.readFileSync(path.join(toolsDataDir, regFile), 'utf8');

  // Map ComponentName -> relative file path (supports eager imports and lazyTool declarations)
  const importMap = {};
  const importRe = /import\s+\{\s*([^}]+)\s*\}\s+from\s+['"]([^'"]+)['"]/g;
  let m;
  while ((m = importRe.exec(src)) !== null) {
    const names = m[1].split(',').map((s) => s.trim().split(/\s+as\s+/).pop().trim());
    const relPath = m[2];
    for (const name of names) {
      importMap[name] = relPath;
    }
  }
  const lazyRe = /const\s+(\w+)\s*=\s*lazyTool\(\(\)\s*=>\s*import\(['"]([^'"]+)['"]\)/g;
  while ((m = lazyRe.exec(src)) !== null) {
    importMap[m[1]] = m[2];
  }

  // Extract each tool object { id, mainSection, component, hidden }
  const entryRe = /\{\s*id:\s*'([^']+)'[\s\S]*?mainSection:\s*'([^']+)'[\s\S]*?component:\s*([A-Za-z0-9_]+)([\s\S]*?)\}/g;
  while ((m = entryRe.exec(src)) !== null) {
    const [, id, mainSection, compName, tail] = m;
    const isHidden = /hidden:\s*true/.test(tail);
    const relImport = importMap[compName] || '';
    const resolvedTsx = relImport
      ? path.resolve(toolsDataDir, relImport + '.tsx')
      : '';
    const shortPath = resolvedTsx && fs.existsSync(resolvedTsx)
      ? path.relative(root, resolvedTsx).replace(/\\/g, '/')
      : relImport;

    let lines = 0;
    let storageKeys = [];
    let flags = [];

    if (resolvedTsx && fs.existsSync(resolvedTsx)) {
      const compSrc = fs.readFileSync(resolvedTsx, 'utf8');
      lines = compSrc.split('\n').length;

      const keyRe = /useLocalStorage(?:<[^>]+>)?\(\s*(?:'([^']+)'|"([^"]+)"|(STORAGE_KEYS\.[A-Z_]+))/g;
      let km;
      while ((km = keyRe.exec(compSrc)) !== null) {
        storageKeys.push(km[1] || km[2] || km[3]);
      }

      if (compSrc.includes('SettingsPanel')) flags.push('Settings');
      if (compSrc.includes('ClassPanel') || compSrc.includes('ClassHeaderSelect')) flags.push('Class');
      if (compSrc.includes('useWordLists') || compSrc.includes('WordPanel')) flags.push('Words');
      if (compSrc.includes('useQuizSession')) flags.push('Quiz');
      if (compSrc.includes('useAnimationFrame') || compSrc.includes('matter-js')) flags.push('Canvas/Sim');
    }

    rows.push({
      id: isHidden ? `${id} (hidden)` : id,
      tab: mainSection.replace('Teacher Tools', 'Teacher').replace('Classroom Games', 'Games').replace('Student Tools', 'Student'),
      file: shortPath.replace('src/components/tools/', ''),
      lines,
      flags: flags.join(',') || '-',
      keys: storageKeys.join(', ') || '-',
    });
  }
}

const filtered = filter
  ? rows.filter(
      (r) =>
        r.id.toLowerCase().includes(filter) ||
        r.tab.toLowerCase().includes(filter) ||
        r.file.toLowerCase().includes(filter) ||
        r.flags.toLowerCase().includes(filter)
    )
  : rows;

const pad = (s, n) => String(s).padEnd(n);
const wId = Math.max(4, ...filtered.map((r) => r.id.length));
const wTab = Math.max(7, ...filtered.map((r) => r.tab.length));
const wFile = Math.max(12, ...filtered.map((r) => r.file.length));
const wLines = 5;
const wFlags = Math.max(8, ...filtered.map((r) => r.flags.length));

console.log(
  `${pad('ID', wId)} | ${pad('TAB', wTab)} | ${pad('TOOL FILE (src/components/tools/)', wFile)} | ${pad('LINES', wLines)} | ${pad('FEATURES', wFlags)} | STORAGE KEYS`
);
console.log('-'.repeat(wId + wTab + wFile + wLines + wFlags + 35));
for (const r of filtered) {
  console.log(
    `${pad(r.id, wId)} | ${pad(r.tab, wTab)} | ${pad(r.file, wFile)} | ${String(r.lines).padStart(wLines)} | ${pad(r.flags, wFlags)} | ${r.keys}`
  );
}
console.log(`\nTotal: ${filtered.length} tool entries`);

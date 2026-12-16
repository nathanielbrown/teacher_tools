#!/usr/bin/env node
/**
 * Lightweight CLI for inspecting and updating src/i18n/*.json without loading entire locale files.
 *
 * Usage:
 *   node tooling/i18n.cjs get <prefixOrKey> [lang=en]
 *   node tooling/i18n.cjs set <key> <value> [lang=en]
 *   node tooling/i18n.cjs set-all <key> <jsonLocaleMap>   e.g. '{"en":"Hi","fr":"Salut"}'
 *   node tooling/i18n.cjs delete <key1> [key2 ...]
 *   node tooling/i18n.cjs missing [lang]
 *   node tooling/i18n.cjs unused
 */
const fs = require('fs');
const path = require('path');

const I18N_DIR = path.resolve(__dirname, '..', 'src', 'i18n');
const LOCALES = ['en', 'fr', 'ja', 'th', 'vi', 'zh'];

const loadLocale = (lang) => {
  const filePath = path.join(I18N_DIR, `${lang}.json`);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Locale file not found: ${filePath}`);
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
};

const saveLocale = (lang, data) => {
  const filePath = path.join(I18N_DIR, `${lang}.json`);
  const sorted = Object.fromEntries(Object.keys(data).sort().map((k) => [k, data[k]]));
  fs.writeFileSync(filePath, JSON.stringify(sorted, null, 2) + '\n', 'utf8');
};

const [, , command, ...args] = process.argv;

if (command === 'get') {
  const [prefix = '', lang = 'en'] = args;
  const data = loadLocale(lang);
  const matches = Object.entries(data).filter(([k]) => k.startsWith(prefix) || k.includes(prefix));
  console.log(JSON.stringify(Object.fromEntries(matches), null, 2));
} else if (command === 'set') {
  const [key, value, lang = 'en'] = args;
  if (!key || value === undefined) {
    console.error('Usage: node tooling/i18n.cjs set <key> <value> [lang=en]');
    process.exit(1);
  }
  const data = loadLocale(lang);
  data[key] = value;
  saveLocale(lang, data);
  console.log(`Set ${key} in ${lang}.json`);
} else if (command === 'set-all') {
  const [key, mapJson] = args;
  if (!key || !mapJson) {
    console.error('Usage: node tooling/i18n.cjs set-all <key> \'{"en":"...","fr":"..."}\'');
    process.exit(1);
  }
  const map = JSON.parse(mapJson);
  for (const [lang, value] of Object.entries(map)) {
    if (!LOCALES.includes(lang)) continue;
    const data = loadLocale(lang);
    data[key] = value;
    saveLocale(lang, data);
  }
  console.log(`Updated ${key} in: ${Object.keys(map).join(', ')}`);
} else if (command === 'delete') {
  if (args.length === 0) {
    console.error('Usage: node tooling/i18n.cjs delete <key1> [key2 ...]');
    process.exit(1);
  }
  for (const lang of LOCALES) {
    const data = loadLocale(lang);
    let removed = 0;
    for (const key of args) {
      if (key in data) {
        delete data[key];
        removed++;
      }
    }
    if (removed > 0) saveLocale(lang, data);
  }
  console.log(`Deleted ${args.length} key(s) across locales.`);
} else if (command === 'missing') {
  const targetLocales = args[0] ? [args[0]] : LOCALES.filter((l) => l !== 'en');
  const enKeys = Object.keys(loadLocale('en'));
  for (const lang of targetLocales) {
    const data = loadLocale(lang);
    const missing = enKeys.filter((k) => !data[k]);
    console.log(`${lang}: ${missing.length} missing`);
    if (missing.length > 0 && args[0]) {
      missing.forEach((k) => console.log(`  - ${k}`));
    }
  }
} else if (command === 'unused') {
  const { findUnusedKeys } = require('../find_unused_keys.cjs');
  const res = findUnusedKeys();
  console.log(`Checked ${res.totalChecked} keys (${res.dynamicAssumedUsed} dynamic). Unused: ${res.unused.length}`);
  res.unused.forEach((k) => console.log(`  - ${k}`));
} else {
  console.log('Commands: get <prefix> [lang] | set <key> <val> [lang] | set-all <key> <jsonMap> | delete <keys...> | missing [lang] | unused');
}

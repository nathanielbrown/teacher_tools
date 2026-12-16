---
name: i18n-updates
description: >-
  How to inspect, add, update, and prune translation keys in src/i18n/*.json using tooling/i18n.cjs
  without loading full 1,100+ line locale JSON files into context.
---

# Managing Translations (`src/i18n/`)

Six locales are maintained: `en`, `fr`, `ja`, `th`, `vi`, `zh`.
**Do NOT read entire `src/i18n/*.json` files** — use `tooling/i18n.cjs` (or `npm run i18n -- ...`) instead.

## Commands
- **Search existing keys by prefix or substring:**
  ```powershell
  node tooling/i18n.cjs get "countdown."
  node tooling/i18n.cjs get "countdown." fr
  ```
- **Set a single key in one locale (defaults to `en`):**
  ```powershell
  node tooling/i18n.cjs set "mytool.title" "My Tool"
  ```
- **Set a key across multiple locales at once:**
  ```powershell
  node tooling/i18n.cjs set-all "mytool.title" '{"en":"My Tool","fr":"Mon Outil","ja":"マイツール","th":"เครื่องมือ","vi":"Công cụ","zh":"我的工具"}'
  ```
- **Delete obsolete keys across all 6 locales:**
  ```powershell
  node tooling/i18n.cjs delete "old.key.one" "old.key.two"
  ```
- **Check missing translations & orphan keys:**
  ```powershell
  node tooling/i18n.cjs missing
  node tooling/i18n.cjs missing fr
  node tooling/i18n.cjs unused
  ```

## Dynamic Key Patterns
If your component builds i18n IDs dynamically with template literals (e.g. `` `mytool.mode.${mode}` ``), add a matching regex to `dynamicPatterns` in `find_unused_keys.cjs` so `TranslationProgress.test.ts` and `node tooling/i18n.cjs unused` recognize them as active.

## Verification
Run `npm run check` — `src/tests/TranslationProgress.test.ts` prints translation coverage and confirms `0` orphaned keys.

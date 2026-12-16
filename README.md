# ClassRex (`teacher_tools`)

Interactive, privacy-first classroom tools and games for teachers and students. Built with React 19, TypeScript (`strict: true`), Vite, Tailwind CSS, Framer Motion, and `react-intl`. All data stays locally in the browser with GDPR-aware storage.

## Quick Start

```bash
npm install
npm run dev
```

## Scripts

- `npm run dev` — Start Vite dev server
- `npm run check` — Run `type-check`, `lint`, and `vitest` in one command
- `npm run build` — Regenerate sitemap, type-check, and create production PWA build (`ANALYZE=true npm run build` for bundle stats)
- `npm run test` — Run Vitest suite
- `npm run lint` — Run ESLint (enforces strict typing, functional code, and GDPR storage rules)
- `npm run i18n -- <cmd>` — Inspect/edit translation keys across `src/i18n/*.json`
- `npm run tools:list -- [filter]` — Print a compact inventory of all registered tools, files, features, and storage keys

See [AGENTS.md](./AGENTS.md) for the full task lookup table, path aliases (`@shared`, `@hooks`, `@utils`, `@contexts/*`, `@data/*`), architecture map, and contribution conventions.

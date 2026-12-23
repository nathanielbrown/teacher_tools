import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist'] },
  {
    extends: [
      js.configs.recommended,
      ...tseslint.configs.recommended,
    ],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: {
        ...globals.browser,
        ...globals.node,
        ...globals.vitest,
      },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', {
        varsIgnorePattern: '^_',
        argsIgnorePattern: '^_',
      }],
      'no-restricted-globals': ['error', {
        name: 'localStorage',
        message: 'Use GDPR-aware `storage` (@utils) or `useLocalStorage` (@hooks) instead of raw localStorage.',
      }],
      'no-restricted-properties': ['error',
        {
          object: 'window',
          property: 'localStorage',
          message: 'Use GDPR-aware `storage` (@utils) or `useLocalStorage` (@hooks) instead of window.localStorage.',
        },
        {
          object: 'globalThis',
          property: 'localStorage',
          message: 'Use GDPR-aware `storage` (@utils) or `useLocalStorage` (@hooks) instead of globalThis.localStorage.',
        },
      ],
      'no-restricted-syntax': ['error',
        {
          selector: 'ClassDeclaration',
          message: 'Prefer functional/declarative TypeScript over ES6 classes (only ToolErrorBoundary.tsx is exempt).',
        },
        {
          selector: 'JSXOpeningElement[name.name=/^(ToolPanel|ToolShell)$/] > JSXAttribute[name.name="wrapperClassName"] Literal[value=/(?:^|\\s)(?:bg-|border-|rounded-|p-|px-|py-|pt-|pb-|pl-|pr-|overflow-y-auto|gap-)/]',
          message: 'ToolPanel/ToolShell wrapperClassName is for outer flex positioning only (e.g. min-h-[360px] lg:min-h-0, order-1 lg:order-2). Do NOT put bg/border/rounded/padding/gap/overflow-y-auto here.',
        },
        {
          selector: 'JSXOpeningElement[name.name=/^(ToolPanel|ToolShell)$/] > JSXAttribute[name.name="wrapperClassName"] TemplateElement[value.raw=/(?:^|\\s)(?:bg-|border-|rounded-|p-|px-|py-|pt-|pb-|pl-|pr-|overflow-y-auto|gap-)/]',
          message: 'ToolPanel/ToolShell wrapperClassName is for outer flex positioning only (e.g. min-h-[360px] lg:min-h-0, order-1 lg:order-2). Do NOT put bg/border/rounded/padding/gap/overflow-y-auto here.',
        },
        {
          selector: 'JSXAttribute[name.name="className"] Literal[value=/(?:^|[\\s:!])rounded-\\[(?:2\\.5|3(?:\\.5)?|4(?:\\.5)?|5|6)rem\\]/]',
          message: 'Avoid hardcoded oversized border radii (2.5rem–6rem). Use theme tokens `rounded-main`, `rounded-card`, or `rounded-inner` (or `<ToolCard>`) so all themes stay consistent.',
        },
        {
          selector: 'JSXAttribute[name.name="className"] TemplateElement[value.raw=/(?:^|[\\s:!])rounded-\\[(?:2\\.5|3(?:\\.5)?|4(?:\\.5)?|5|6)rem\\]/]',
          message: 'Avoid hardcoded oversized border radii (2.5rem–6rem). Use theme tokens `rounded-main`, `rounded-card`, or `rounded-inner` (or `<ToolCard>`) so all themes stay consistent.',
        },
      ],
      'react-hooks/purity': 'off',
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/immutability': 'off',
    },
  },
  {
    files: ['src/utils/storage.ts'],
    rules: {
      'no-restricted-globals': 'off',
      'no-restricted-properties': 'off',
    },
  },
  {
    files: ['src/components/shared/ToolErrorBoundary.tsx', '**/*.d.ts'],
    rules: {
      'no-restricted-syntax': 'off',
    },
  },
  {
    files: ['src/tests/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      'no-restricted-globals': 'off',
      'no-restricted-properties': 'off',
      'no-restricted-syntax': 'off',
    },
  },
)

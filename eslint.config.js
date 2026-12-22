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
          selector: 'JSXOpeningElement[name.name="ToolPanel"] > JSXAttribute[name.name="className"] Literal[value=/\\b(flex-col|flex-row|overflow-y-auto)\\b|\\bgap-/]',
          message: 'ToolPanel className styles the outer clipped card, not the scaled content wrapper. Use alignTop + an inner flex-col/overflow-y-auto wrapper div (or contentClassName) instead.',
        },
        {
          selector: 'JSXOpeningElement[name.name="ToolPanel"] > JSXAttribute[name.name="className"] TemplateElement[value.raw=/\\b(flex-col|flex-row|overflow-y-auto)\\b|\\bgap-/]',
          message: 'ToolPanel className styles the outer clipped card, not the scaled content wrapper. Use alignTop + an inner flex-col/overflow-y-auto wrapper div (or contentClassName) instead.',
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

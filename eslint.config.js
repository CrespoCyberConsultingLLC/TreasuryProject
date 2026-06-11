import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import prettier from 'eslint-config-prettier'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'coverage', '.vercel']),

  // Browser app code (React SPA).
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
      prettier,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      // Constitution §1 — no `any`.
      '@typescript-eslint/no-explicit-any': 'error',
      // Match tsconfig: underscore-prefixed args are intentionally unused.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
    },
  },

  // Server (Vercel functions) + tooling run under Node.
  {
    files: ['api/**/*.ts', '*.config.{ts,js}', 'scripts/**/*.ts'],
    extends: [js.configs.recommended, tseslint.configs.recommended, prettier],
    languageOptions: {
      globals: globals.node,
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
    },
  },

  // Comparator core is pure (ADR-0002): no DOM, no Node, no timers.
  {
    files: ['src/lib/comparator/**/*.ts'],
    languageOptions: {
      globals: {},
    },
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'comparator must be pure (ADR-0002)' },
        { name: 'document', message: 'comparator must be pure (ADR-0002)' },
        { name: 'fetch', message: 'comparator must be pure (ADR-0002)' },
        { name: 'Date', message: 'comparator must be deterministic (ADR-0002)' },
      ],
    },
  },

  // Test files may use vitest globals.
  {
    files: ['**/*.test.{ts,tsx}', 'vitest.setup.ts'],
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
    },
  },
])

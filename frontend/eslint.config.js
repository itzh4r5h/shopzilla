import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs['recommended-latest'],
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    rules: {
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]', argsIgnorePattern: '^[A-Z_]' }],
      // Route modules export these next to Component (React Router data mode).
      'react-refresh/only-export-components': [
        'warn',
        { allowExportNames: ['loader', 'action', 'shouldRevalidate', 'ErrorBoundary', 'HydrateFallback', 'handle', 'middleware'] },
      ],
    },
  },
  {
    files: ['vite.config.js', 'scripts/**/*.{js,mjs,cjs}', 'design-system/**/*.{js,mjs,cjs}'],
    languageOptions: { globals: globals.node },
  },
])

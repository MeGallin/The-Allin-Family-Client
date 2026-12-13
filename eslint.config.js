import babelParser from '@babel/eslint-parser'
import reactHooks from 'eslint-plugin-react-hooks'

// Babel parses TypeScript syntax without depending on the installed TS compiler API.
// Type correctness remains owned by `npm run typecheck`; this gate owns Hooks.
export default [
  {
    files: ['**/*.{js,mjs,ts,tsx,mts}'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
  },
  {
    files: ['**/*.{ts,tsx,mts}'],
    languageOptions: {
      parser: babelParser,
      parserOptions: {
        requireConfigFile: false,
        babelOptions: {
          babelrc: false,
          configFile: false,
          plugins: ['@babel/plugin-syntax-typescript'],
          parserOpts: { plugins: ['typescript', 'jsx'] },
        },
      },
    },
  },
  {
    files: ['**/*.d.{ts,mts}'],
    languageOptions: {
      parserOptions: {
        babelOptions: { parserOpts: { plugins: [['typescript', { dts: true }], 'jsx'] } },
      },
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
    },
  },
]

'use strict';

const js = require('@eslint/js');
const globals = require('globals');

const unusedVars = [
  'error',
  {
    argsIgnorePattern: '^_',
    caughtErrorsIgnorePattern: '^_',
    varsIgnorePattern: '^_',
    ignoreRestSiblings: true
  }
];

module.exports = [
  {
    ignores: ['dist/**', 'node_modules/**', '.wrangler/**', 'backups/**']
  },
  js.configs.recommended,
  {
    files: ['**/*.mjs', 'functions/**/*.js'],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      globals: {
        ...globals.node,
        ...globals.worker
      }
    },
    rules: {
      'no-unused-vars': unusedVars
    }
  },
  {
    files: ['**/*.{js,cjs}'],
    ignores: ['functions/**', 'public/**'],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'commonjs',
      globals: globals.node
    },
    rules: {
      'no-unused-vars': unusedVars
    }
  },
  {
    files: ['public/**/*.js'],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'script',
      globals: {
        ...globals.browser,
        ...globals.serviceworker,
        module: 'writable'
      }
    },
    rules: {
      'no-unused-vars': unusedVars
    }
  }
];

export default [
  {
    ignores: [
      'node_modules/**',
      'vendor/**',
      'inland-depth/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**'
    ]
  },
  {
    files: ['**/*.js', '**/*.mjs'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module'
    },
    rules: {
      'no-unused-vars': ['error', { caughtErrors: 'none' }],
      'no-constant-binary-expression': 'error',
      'no-dupe-else-if': 'error',
      'no-fallthrough': 'error',
      'no-self-assign': 'error',
      'no-dupe-keys': 'error',
      'no-unreachable': 'error'
    }
  }
];

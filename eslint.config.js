import js from '@eslint/js';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

export default [
  { ignores: ['dist', 'public/math-department/vendor/**', 'tools/math-department/teams/dist/**'] },
  js.configs.recommended,
  {
    // مكونات الواجهة (تعمل في المتصفح)
    files: ['src/**/*.{js,jsx}'],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { react, 'react-hooks': reactHooks },
    settings: { react: { version: 'detect' } },
    rules: {
      ...react.configs.recommended.rules,
      ...react.configs['jsx-runtime'].rules,
      ...reactHooks.configs.recommended.rules,
      'react/prop-types': 'off',
    },
  },
  {
    // ملفات الإعداد والسكربتات (تعمل في Node.js)
    files: ['*.js', 'scripts/**/*.mjs'],
    languageOptions: { globals: globals.node },
  },
  {
    // منصة قسم الرياضيات: صفحة ثابتة تعمل في المتصفح
    files: ['public/math-department/**/*.js'],
    languageOptions: { sourceType: 'script', globals: globals.browser },
    rules: {
      'no-unused-vars': ['error', { caughtErrors: 'none', args: 'none' }],
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  },
  {
    // أدوات واختبارات منصة قسم الرياضيات (Node.js)
    files: ['tools/math-department/**/*.mjs', 'tests/math-department/**/*.{cjs,mjs}'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: {
      'no-unused-vars': ['error', { caughtErrors: 'none', args: 'none' }],
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  },
];

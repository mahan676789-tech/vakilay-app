import coreWebVitals from 'eslint-config-next/core-web-vitals';
import typescript from 'eslint-config-next/typescript';

const eslintConfig = [
  {
    ignores: [
      '**/.bak-*/**',
      '**/.backup/**',
      '_removed-*/**',
      '**/_removed-*/**',
      '**/node_modules/**',
      '**/.next/**',
      '**/build/**',
      '**/out/**',
      '**/coverage/**',
      'public/sw.js',
      'reference/v167-patches/**', // archived historical patches, not application source
    ],
  },
  ...coreWebVitals,
  ...typescript,
  {
    files: ['**/*.cjs'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    files: ['**/*.{ts,tsx}'],
    // Keep legacy repository patterns visible without making the initial lint
    // setup fail on the existing backlog. New rules can be promoted gradually.
    rules: {
      '@typescript-eslint/ban-ts-comment': 'warn',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-require-imports': 'warn',
      '@next/next/no-html-link-for-pages': 'warn',
      'prefer-const': 'warn',
      'react-hooks/immutability': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/static-components': 'warn',
      'react/no-unescaped-entities': 'warn',
    },
  },
];

export default eslintConfig;

import react from '@social/config/eslint/react';

export default [
  // Next.js generates these; not ours to lint.
  { ignores: ['next-env.d.ts', '.next/**', 'next.config.mjs'] },
  ...react,
];

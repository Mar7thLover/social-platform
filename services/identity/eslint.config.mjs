import base from '@social/config/eslint/base';

export default [
  ...base,
  {
    rules: {
      // NestJS relies on runtime type metadata for DI; forcing type-only imports
      // would erase the references it needs.
      '@typescript-eslint/consistent-type-imports': 'off',
    },
  },
];

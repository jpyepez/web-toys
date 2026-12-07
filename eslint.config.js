// Lint for oracle tests only (@tanstack/oracles). The repo has no other ESLint rules.
// `recommended` checks oracle files; `production` checks the probe form in src/.
// `lint:oracles` passes --no-inline-config: existing disable comments in src/ name
// react-hooks rules this config does not load.
import oracles from '@tanstack/eslint-plugin-oracles';
import tsParser from '@typescript-eslint/parser';

export default [
  { files: ['**/*.{ts,tsx}'], languageOptions: { parser: tsParser } },
  { ignores: ['dist/**', 'dev-dist/**', 'test-results/**', '.dmux/**'] },
  oracles.configs.recommended,
  oracles.configs.production,
];

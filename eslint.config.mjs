import next from 'eslint-config-next/core-web-vitals'
import ts from 'eslint-config-next/typescript'
const config = [...next, ...ts, { ignores: ['.next/**', '.next-*/**', 'node_modules/**', 'art/**', 'brand/**', 'public/**', 'next-env.d.ts', 'src/generated/**'] }, { rules: { '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }] } }]
export default config

import base from './vitest.config.mts'

const config = { ...base, test: { ...base.test, include: ['tests/db/**/*.test.ts'] } }
export default config

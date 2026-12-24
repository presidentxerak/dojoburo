import base from './vitest.config.mts'
import { mergeConfig } from 'vitest/config'
export default mergeConfig(base, { test: { include: ['tests/db/**/*.test.ts'] } }) as object

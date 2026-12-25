import { describe, expect, it } from 'vitest'
import { smooth, ticks } from '@/lib/curve'
describe('charts', () => {
  it('never draws a figure that did not exist', () => {
    const p = [[0, 100], [10, 100], [20, 0], [30, 0], [40, 80], [50, 20]] as const
    const n = [...smooth([...p]).matchAll(/-?[\d.]+ (-?[\d.]+)/g)].map((m) => Number(m[1]))
    expect(Math.min(...n)).toBeGreaterThanOrEqual(0); expect(Math.max(...n)).toBeLessThanOrEqual(100)
    expect(smooth([[0, 5], [10, 5]])).not.toContain('NaN')
  })
  it('graduates in round numbers, up to the highest value', () => {
    expect(ticks(136, true)).toEqual([0, 50, 100, 150])
    expect(ticks(0, true)).toEqual([0, 1])
    expect(ticks(3, true)).toEqual([0, 1, 2, 3])
    for (const v of [0.0004, 0.13, 7, 1234567]) expect(ticks(v, false).at(-1)).toBeGreaterThanOrEqual(v)
  })
})

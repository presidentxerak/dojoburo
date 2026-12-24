import type { Posture } from './types'

/** How many attacks were stopped in the last ten minutes decides how strict the
 *  guard is. It relaxes on its own when the pressure drops. */
export const POSTURE_WINDOW_MIN = 10
export function postureFrom(stoppedInWindow: number): Posture {
  if (stoppedInWindow >= 25) return 'critical'
  if (stoppedInWindow >= 8) return 'elevated'
  return 'normal'
}

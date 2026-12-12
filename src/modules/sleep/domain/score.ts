import { dayMs, toCalendarDay } from '../../../shared/calendar'
import { clockMinutes, wall } from '../../../shared/wall-time'
export { clockMinutes, resolveClock } from '../../../shared/wall-time'
import { defaultTarget, type Night } from './night'

const minute = 60000
export function sleepScore(row: Night | null) {
  if (!row || row.kind === 'duration') return null
  const target = row.target ?? defaultTarget
  const midnight = toCalendarDay(row.date) * dayMs
  const bed = clockMinutes(target.bed)
  const bedGoal = midnight + bed * minute - (bed >= 720 ? dayMs : 0)
  const wakeGoal = midnight + clockMinutes(target.wake) * minute
  const lateBed = Math.max(0, wall(row.start, row.zone) - bedGoal)
  const lateWake = Math.max(0, wall(row.end, row.zone) - wakeGoal)
  const short = Math.max(0, 420 * minute - (row.end - row.start))
  // Integer milliseconds until the final rounding (one tenth per three minutes).
  return (
    Math.round(
      (Math.max(0, 150 * minute - lateBed) + Math.max(0, 150 * minute - lateWake - short)) / (3 * minute),
    ) / 10
  )
}

export function nightRating(row: Night | null) {
  return row?.rating ?? sleepScore(row)
}

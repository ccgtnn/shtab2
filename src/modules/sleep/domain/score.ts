import { clock, localDate } from '../../../shared/daily'
import { dayMs, toCalendarDay } from '../../../shared/calendar'
import { defaultTarget, localTime, type Night } from './night'

const minute = 60000
export function clockMinutes(time: string) {
  clock.parse(time)
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
}

// Wall clock represented on a linear calendar axis, independent of the host zone.
function wall(ms: number, zone: string) {
  const { date, minutes } = localTime(ms, zone)
  return toCalendarDay(date) * dayMs + Math.round(minutes * minute) + (((ms % 1000) + 1000) % 1000)
}

// Try the offsets on both sides of a transition. Only exact round trips survive.
export function resolveClock(date: string, time: string, zone: string) {
  const requested = toCalendarDay(localDate.parse(date)) * dayMs + clockMinutes(time) * minute
  const matches = new Set<number>()
  for (const delta of [-dayMs, 0, dayMs]) {
    const sample = requested + delta
    const candidate = requested - (wall(sample, zone) - sample)
    if (wall(candidate, zone) === requested) matches.add(candidate)
  }
  return [...matches].sort((a, b) => a - b)
}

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

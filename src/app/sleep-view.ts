import { clockMinutes, localTime, type Night, type Target } from '../modules/sleep'
import { toCalendarDay } from '../shared/calendar'
import { time } from '../shared/format'

export function times(row: Night | null) {
  if (row?.kind !== 'interval') return { bed: '—', wake: '—' }
  return {
    bed: time(localTime(row.start, row.zone).minutes),
    wake: time(localTime(row.end, row.zone).minutes),
  }
}
export function timeline(row: Night | null, target: Target) {
  const goal = clockMinutes(target.bed)
  const left = goal >= 720 ? goal - 1440 : goal
  const right = clockMinutes(target.wake)
  let start = left,
    end = right
  if (row?.kind === 'interval') {
    const bed = localTime(row.start, row.zone)
    start = bed.minutes + (toCalendarDay(bed.date) - toCalendarDay(row.date)) * 1440
    end = localTime(row.end, row.zone).minutes
  }
  const min = Math.floor(Math.min(-180, start, left) / 180) * 180
  const max = Math.ceil(Math.max(720, end, right) / 180) * 180
  const pos = (v: number) => ((v - min) / (max - min)) * 100 + '%'
  const bar = (a: number, b: number) => ({ left: pos(a), width: pos(b + min - a) })
  return {
    goal: bar(left, right),
    actual: bar(start, Math.max(start, end)),
    ticks: Array.from({ length: 6 }, (_, i) => time(min + (i * (max - min)) / 5)),
  }
}

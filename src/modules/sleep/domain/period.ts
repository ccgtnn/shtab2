import { nightRating } from './score'
import { dayMs, fromCalendarDay, toCalendarDay } from '../../../shared/calendar'
import { mean, series, type Period } from '../../../shared/daily'
import { duration, localTime, type Night } from './night'

const cycle = 1440
const radians = (2 * Math.PI) / cycle

function circularMean(values: readonly (number | null)[]) {
  let x = 0,
    y = 0
  for (const value of values) {
    if (value === null) continue
    x += Math.cos(value * radians)
    y += Math.sin(value * radians)
  }
  if (Math.hypot(x, y) < 1e-12) return null
  return (Math.atan2(y, x) / radians + cycle) % cycle
}

// Выбираем ближайший виток суточной шкалы независимо для каждого ряда.
function unwrap() {
  let previous: number | null = null
  return (value: number | null): number | null => {
    if (value === null) return null
    previous = previous === null ? value : value + cycle * Math.round((previous - value) / cycle)
    return previous
  }
}

export function sleepPeriod(rows: readonly Night[], end: string, period: Period) {
  const bed = unwrap()
  const wake = unwrap()
  const result = series(rows, end, period, (row) => {
    const night = row?.kind === 'interval' ? row : null
    return {
      minutes: duration(row),
      rating: nightRating(row),
      bed: bed(night ? localTime(night.start, night.zone).minutes : null),
      wake: wake(night ? localTime(night.end, night.zone).minutes : null),
    }
  })
  return {
    ...result,
    minutes: mean(result.days.map((d) => d.minutes)),
    rating: mean(result.days.map((d) => d.rating)),
    bed: circularMean(result.days.map((d) => d.bed)),
    wake: circularMean(result.days.map((d) => d.wake)),
  }
}

export function monthCalendar(rows: readonly Night[], month: string) {
  const start = month + '-01'
  const last = new Date(start + 'T00:00:00Z')
  toCalendarDay(start)
  last.setUTCMonth(last.getUTCMonth() + 1, 0)
  return sleepPeriod(rows, fromCalendarDay(last.getTime() / dayMs), start).days
}

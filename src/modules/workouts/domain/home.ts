import { fromCalendarDay, toCalendarDay } from '../../../shared/calendar'
import { bounds } from '../../../shared/daily'
import type { HomeSet, Workouts } from './model'

type Kind = HomeSet['exercise']

export function homeSeries(data: Workouts, kind: Kind, start: string, end: string) {
  bounds(end, start)
  const days = new Map<string, number>()
  for (const { exercise, date, reps } of data.home) {
    if (exercise === kind && date >= start && date <= end)
      days.set(date, (days.get(date) ?? 0) + reps)
  }
  return Array.from(days, ([date, reps]) => ({ date, reps }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

export function homeTotal(data: Workouts, kind: Kind, start: string, end: string) {
  const points = homeSeries(data, kind, start, end)
  return points.length ? points.reduce((sum, point) => sum + point.reps, 0) : null
}

function week(data: Workouts, kind: Kind, date: string, offset: number) {
  const day = toCalendarDay(date)
  // Calendar day 0 was Thursday. Normalize the remainder for dates before 1970.
  const monday = day - ((day + 3) % 7 + 7) % 7 + offset
  const start = Math.max(monday, toCalendarDay('0001-01-01'))
  const end = Math.min(monday + 6, toCalendarDay('9999-12-31'))
  if (start > end) return []
  return homeSeries(data, kind, fromCalendarDay(start), fromCalendarDay(end)).map(p => p.reps)
}

export function homeWeek(data: Workouts, kind: Kind, date: string) {
  const totals = week(data, kind, date, 0)
  return totals.length ? totals.reduce((a, b) => a + b, 0) : null
}

export function homeDay(data: Workouts, kind: Kind, date: string) {
  const previous = week(data, kind, date, -7)
  return { reps: homeTotal(data, kind, date, date), target: previous.length ? Math.max(...previous) : 20 }
}

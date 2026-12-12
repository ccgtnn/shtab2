import { lastNight, sleepPeriod, type Night } from '../modules/sleep'
import { score, wellbeing, wellbeingPeriod, type Wellbeing } from '../modules/wellbeing'
import { historyWithChanges, type Weight } from '../modules/weight'
import { series } from '../shared/daily'

export type HeatDay = { date: string; value: number | null; record: boolean }

export function heat(score: number | null, record: boolean, compact=false) {
  if (score === null) return record ? '#35394c' : compact ? '#292e3b' : '#202432'
  if (score < 5) return '#593640'
  if (score < 7) return compact ? '#52402d' : '#5e4e33'
  if (score < 9) return compact ? '#33594d' : '#3d5949'
  return compact ? '#80d6b8' : '#286556'
}

export function sleepSummary(rows: readonly Night[], date: string) {
  const week = sleepPeriod(rows, date, 7)
  return {
    last: lastNight(rows, date),
    days: week.days.map(day => ({ date: day.date, value: day.rating, record: day.minutes !== null })),
  }
}

export function wellbeingSummary(rows: readonly Wellbeing[], date: string) {
  const row = wellbeing.on(rows, date)
  const week = wellbeingPeriod(rows, date, 7)
  const recorded = new Set(rows.map(r => r.date))
  return {
    row, rating: score(row), average: week.average,
    days: week.days.map(day => ({ date: day.date, value: day.score, record: recorded.has(day.date) })),
  }
}

export function weightSummary(rows: readonly Weight[], date: string) {
  const last = historyWithChanges(rows).find(item => item.row.date <= date) ?? null
  const { days } = series(rows, date, 30, row => ({ record: row !== null }))
  return { last, days }
}

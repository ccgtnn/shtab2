import { lastNight, sleepPeriod, type Night } from '../modules/sleep'
import { score, wellbeing, wellbeingPeriod, type Wellbeing } from '../modules/wellbeing'
import { historyWithChanges, type Weight } from '../modules/weight'
import { series } from '../shared/daily'

export type HeatDay = { date: string; value: number | null; record: boolean }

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

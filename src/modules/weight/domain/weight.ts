import { toCalendarDay } from '../../../shared/calendar'
import { z } from 'zod'
import { bounds, daily, localDate, mean, uuid, type Period } from '../../../shared/daily'

const schema = z.strictObject({ id: uuid, date: localDate, grams: z.int().positive() })
export type Weight = Readonly<z.infer<typeof schema>>
type Rows = readonly Weight[]
export const weight = daily<Weight>((value) => schema.parse(value))

export function history(rows: Rows) {
  return [...rows].sort((a, b) => b.date.localeCompare(a.date))
}

export function recent(rows: Rows, end: string, count: number) {
  localDate.parse(end)
  z.int().nonnegative().parse(count)
  return history(rows.filter((r) => r.date <= end)).slice(0, count)
}

export function latest(rows: Rows, end: string) {
  return recent(rows, end, 1)[0] ?? null
}

export function previous(rows: Rows, end: string) {
  return recent(rows, end, 2)[1] ?? null
}

export function chart(rows: Rows, end: string, period: Period) {
  const { start } = bounds(end, period)
  return history(rows.filter((r) => r.date >= start && r.date <= end)).reverse()
}

export function change(rows: Rows, end: string, period: Period) {
  return difference(chart(rows, end, period))
}

function difference(points: Rows) {
  return points.length < 2 ? null : points.at(-1)!.grams - points[0]!.grams
}

export function historyWithChanges(rows: Rows) {
  const sorted = history(rows)
  return sorted.map((row, i) => {
    const prior = sorted[i + 1]
    return { row, delta: prior ? row.grams - prior.grams : null }
  })
}

export type WeightPeriod = 7 | 30 | 'all'

export function trend(rows: Rows, end: string, period: WeightPeriod) {
  const earliest = period === 'all'
    ? rows.reduce((date, row) => row.date < date ? row.date : date, end)
    : period
  const data = chart(rows, end, earliest)
  const { start, count } = bounds(end, earliest)
  const origin = toCalendarDay(start)
  return {
    start, end,
    delta: difference(data),
    average: mean(data.map(row => row.grams)),
    points: data.map(row => ({
      row,
      position: count === 1 ? 0.5 : (toCalendarDay(row.date) - origin) / (count - 1),
    })),
  }
}

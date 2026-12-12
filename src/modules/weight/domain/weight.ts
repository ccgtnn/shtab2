import { z } from 'zod'
import { bounds, daily, localDate, uuid, type Period } from '../../../shared/daily'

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
  const points = chart(rows, end, period)
  return points.length < 2 ? null : points.at(-1)!.grams - points[0]!.grams
}

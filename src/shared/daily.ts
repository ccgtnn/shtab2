import { z } from 'zod'
import { fromCalendarDay, toCalendarDay } from './calendar'

export const uuid = z.uuid().toLowerCase()
export const localDate = z.iso.date().refine((date) => !date.startsWith('0000'))
export const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
export const rating = z.number().min(0).max(10)
export type Period = 7 | 14 | 30 | string

export function bounds(end: string, period: Period) {
  const last = toCalendarDay(end)
  if (typeof period === 'number' && ![7, 14, 30].includes(period)) throw new RangeError('Период')
  const first = typeof period === 'string' ? toCalendarDay(period) : last - period + 1
  if (first > last || first < toCalendarDay('0001-01-01')) throw new RangeError('Границы периода')
  return { start: fromCalendarDay(first), end, count: last - first + 1 }
}

type Fact = { readonly date: string; readonly id: string }

export function daily<T extends Fact, Input = T>(parse: (value: Input) => T) {
  function create(rows: readonly T[], value: Input) {
    const row = parse(value)
    if (rows.some((r) => r.date === row.date || r.id === row.id))
      throw new RangeError('Дата или UUID уже заняты')
    return [...rows, row]
  }

  function remove(rows: readonly T[], id: string) {
    const key = uuid.parse(id)
    const rest = rows.filter((r) => r.id !== key)
    if (rest.length === rows.length) throw new RangeError('Запись не найдена')
    return rest
  }

  function edit(rows: readonly T[], id: string, value: Input) {
    const next = create(remove(rows, id), value)
    if (next.at(-1)!.id !== uuid.parse(id)) throw new RangeError('Нельзя изменить UUID')
    return next
  }

  function on(rows: readonly T[], date: string) {
    localDate.parse(date)
    return rows.find((r) => r.date === date) ?? null
  }

  return { create, edit, remove, restore: create, on }
}

export function series<T extends Fact, R>(
  rows: readonly T[],
  end: string,
  period: Period,
  point: (row: T | null) => R,
) {
  const { start, count } = bounds(end, period)
  const first = toCalendarDay(start)
  const index = new Map(rows.map((row) => [row.date, row]))
  let covered = 0
  const days = Array.from({ length: count }, (_, i) => {
    const date = fromCalendarDay(first + i)
    const row = index.get(date) ?? null
    if (row) covered++
    return { date, ...point(row) }
  })
  return { days, coverage: covered / count }
}

export function mean(values: readonly (number | null)[]) {
  const known = values.filter((value) => value !== null)
  return known.length ? known.reduce((sum, v) => sum + v, 0) / known.length : null
}

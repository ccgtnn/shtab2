import { z } from 'zod'
import { clock, daily, localDate, rating, uuid } from '../../../shared/daily'

const instant = z.int().refine((ms) => ms >= -62135596800000 && ms <= 253402300799999)
const base = { id: uuid, rating: rating.nullish() }
const interval = z.strictObject({
  ...base,
  kind: z.literal('interval'),
  target: z.strictObject({ bed: clock, wake: clock }).optional(),
  start: instant,
  end: instant,
  zone: z
    .string()
    .min(1)
    .regex(/^[A-Za-z]/),
  date: localDate.optional(),
})
const legacy = z.strictObject({
  ...base,
  kind: z.literal('duration'),
  date: localDate,
  minutes: z.number().positive(),
})
const schema = z.discriminatedUnion('kind', [interval, legacy])
export type SleepInput = Readonly<z.infer<typeof schema>>
export type Night = SleepInput & { readonly date: string }

export function localTime(ms: number, zone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    era: 'short',
  }).formatToParts(ms)
  const get = (type: string) => parts.find((p) => p.type === type)!.value
  if (get('era') !== 'AD') throw new RangeError('Дата вне диапазона')
  const date = localDate.parse([get('year').padStart(4, '0'), get('month'), get('day')].join('-'))
  return { date, minutes: Number(get('hour')) * 60 + Number(get('minute')) + Number(get('second')) / 60 }
}

const entries = daily<Night, SleepInput>((value) => {
  const row = schema.parse(value)
  if (row.kind === 'duration') return row
  if (row.start >= row.end) throw new RangeError('Пробуждение должно быть позже отбоя')
  const { date } = localTime(row.end, row.zone)
  localTime(row.start, row.zone)
  if (row.date !== undefined && row.date !== date) throw new RangeError('Дата не соответствует пробуждению')
  return { ...row, date }
})

export function targetWindow(bed: string, wake: string) {
  return { bed: clock.parse(bed), wake: clock.parse(wake) }
}

export function duration(row: Night | null) {
  if (!row) return null
  return row.kind === 'duration' ? row.minutes : (row.end - row.start) / 60000
}

export function lastNight(rows: readonly Night[], end: string) {
  localDate.parse(end)
  return rows.reduce<Night | null>(
    (last, row) => (row.date <= end && (!last || row.date > last.date) ? row : last),
    null,
  )
}

export type Target = ReturnType<typeof targetWindow>
export const defaultTarget = Object.freeze(targetWindow('23:00', '09:00'))

// Самый поздний конец нужен и для вложенных интервалов.
export function overlappingNights(rows: readonly Night[]) {
  const sorted = rows.filter((row) => row.kind === 'interval').sort((a, b) => a.start - b.start)
  const conflicts = new Set<string>()
  let longest: typeof sorted[number] | undefined
  for (const row of sorted) {
    if (longest && row.start < longest.end) {
      conflicts.add(longest.id)
      conflicts.add(row.id)
    }
    if (!longest || row.end > longest.end) longest = row
  }
  return conflicts
}

export function assertSeparate(rows: readonly Night[]) {
  if (overlappingNights(rows).size) throw new RangeError('Время пересекается с другой ночью.')
  return rows
}

// daily добавляет созданную или изменённую запись в конец.
// Старые конфликты между остальными ночами не мешают исправлять их по одной.
function checked(rows: Night[]) {
  const next = rows.at(-1)!
  if (next.kind === 'interval' && rows.some(row => row !== next && row.kind === 'interval' &&
    next.start < row.end && row.start < next.end)) {
    throw new RangeError('Время пересекается с другой ночью.')
  }
  return rows
}

export const sleep = {
  on: entries.on,
  remove: entries.remove,
  create: (rows: readonly Night[], value: SleepInput) => checked(entries.create(rows, value)),
  restore: (rows: readonly Night[], value: SleepInput) => checked(entries.restore(rows, value)),
  edit(rows: readonly Night[], id: string, value: SleepInput) {
    const old = rows.find((row) => row.id === id.toLowerCase())
    if (old?.kind === 'interval' && value.kind === 'duration')
      throw new RangeError('Нельзя потерять интервал сна.')
    const input =
      old?.kind === 'interval' && value.kind === 'interval'
        ? { ...value, target: old.target ?? value.target, rating: old.rating ?? value.rating }
        : value
    return checked(entries.edit(rows, id, input))
  },
}

import { z } from 'zod'
import { isHabitActiveOn } from '../domain/habit'
import { isValidHabitMarkValue } from '../domain/marks'
import { parseHabitId, type Habit, type HabitId, type HabitMark, type HabitRating } from '../domain/model'
import { setHabitSchedule } from '../domain/schedule'

export interface HabitData {
  readonly habits: readonly Habit[]
  readonly marks: readonly HabitMark[]
}

const id = z.string().transform((value, ctx) => {
  try {
    return parseHabitId(value)
  } catch {
    ctx.addIssue({ code: 'custom', message: 'Ожидается UUID привычки' })
    return z.NEVER
  }
})
const date = z.iso.date().refine(value => !value.startsWith('0000'))
const weekday = z.literal([1, 2, 3, 4, 5, 6, 7])
const schedule = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('daily') }),
  z.strictObject({ kind: z.literal('weekly'), weekdays: z.tuple([weekday], weekday) }),
  z.strictObject({ kind: z.literal('interval'), every: z.int().positive() }),
])
const version = z.strictObject({
  effectiveFrom: date, schedule,
  pauses: z.array(z.strictObject({ from: date, until: date })).optional(),
})
const metadata = {
  name: z.string().trim().min(1),
  color: z.string().trim().min(1),
  iconId: z.string().trim().min(1),
}
export const habitMetadataPatch = z.strictObject(metadata).partial()

const habit = z.strictObject({
  id, ...metadata,
  markType: z.enum(['check', 'rating']),
  direction: z.enum(['helpful', 'harmful']),
  startsOn: date,
  archivedOn: date.nullable(),
  scheduleVersions: z.array(version).min(1),
}).refine(item => {
  if (item.archivedOn !== null && item.archivedOn < item.startsOn) return false
  let validated: Habit = { ...item, archivedOn: null, scheduleVersions: [] }
  try {
    for (const entry of item.scheduleVersions) {
      const last = validated.scheduleVersions.at(-1)
      if (last && last.effectiveFrom >= entry.effectiveFrom) return false
      validated = setHabitSchedule(validated, entry, entry.effectiveFrom)
    }
    return true
  } catch {
    return false
  }
}, 'Недопустимый период действия или версии расписания')

const mark = z.strictObject({
  habitId: id, date,
  value: z.union([z.boolean(), z.custom<HabitRating>(value => isValidHabitMarkValue('rating', value))]),
})

export const habitDataSchema = z.strictObject({ habits: z.array(habit), marks: z.array(mark) }).refine(data => {
  const habits = new Map(data.habits.map(item => [item.id, item]))
  if (habits.size !== data.habits.length) return false
  const datesByHabit = new Map<HabitId, Set<string>>()
  for (const mark of data.marks) {
    const owner = habits.get(mark.habitId)
    if (!owner || !isHabitActiveOn(owner, mark.date) || !isValidHabitMarkValue(owner.markType, mark.value)) return false
    const dates = datesByHabit.get(mark.habitId) ?? new Set<string>()
    if (dates.has(mark.date)) return false
    dates.add(mark.date)
    datesByHabit.set(mark.habitId, dates)
  }
  return true
}, 'Дублирующиеся привычки или недопустимые дневные отметки')

export function assertHabitIdentity(data: HabitData, previous: HabitData): void {
  const oldById = new Map(previous.habits.map(item => [item.id, item]))
  for (const item of data.habits) {
    const old = oldById.get(item.id)
    if (old && (item.markType !== old.markType || item.direction !== old.direction)) {
      throw new RangeError('Тип отметки и направление действующей привычки изменить нельзя')
    }
  }
}

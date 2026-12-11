import { z } from 'zod'
import {
  assertHabitIdentity, habitDataSchema, habitRepository, parseHabitId, setHabitMark,
  type Habit, type HabitData, type HabitMark,
} from '../modules/habits'
import { localStore } from '../shared/storage/local'

const number = (min: number, max: number) => z.int().min(min).max(max)
const flag = number(1, 1).nullable()
const label = z.string().trim().min(1).max(60)
const day = z.strictObject({
  sleep: number(0, 1439),
  values: z.tuple([
    number(1, 10).nullable(), flag, number(1, 1440).nullable(),
    number(0, 100).nullable(), flag, flag, number(1, 10).nullable(),
  ]),
  tasks: z.array(z.strictObject({ name: label, done: z.boolean(), main: z.boolean() }))
    .refine(list => list.every((task, index) => !task.main || index === 0)),
  expenses: z.array(z.strictObject({ title: label, amount: number(1, 9999999999) })),
})
const fields = { app: z.literal('shtab2'), days: z.record(z.iso.date(), day) }
const legacySchema = z.strictObject({ ...fields, schemaVersion: z.literal(1) })
const currentSchema = z.strictObject({ ...fields, schemaVersion: z.literal(2), habitData: habitDataSchema })
const backupSchema = z.discriminatedUnion('schemaVersion', [legacySchema, currentSchema])

type LegacyBackup = z.infer<typeof legacySchema>
type CurrentBackup = Omit<z.infer<typeof currentSchema>, 'habitData'> & { habitData: HabitData }
export type Backup = LegacyBackup | CurrentBackup

const legacyHabits = [
  { index: 4, id: parseHabitId('da5f02e9-9027-45a8-a86b-70f6d3087901'), name: 'Чтение', markType: 'check' },
  { index: 5, id: parseHabitId('da5f02e9-9027-45a8-a86b-70f6d3087902'), name: 'Английский', markType: 'check' },
  { index: 6, id: parseHabitId('da5f02e9-9027-45a8-a86b-70f6d3087903'), name: 'Концентрация', markType: 'rating' },
] as const

function migrateV2(backup: LegacyBackup): CurrentBackup {
  const habits: Habit[] = []
  const marks: HabitMark[] = []
  const dates = Object.keys(backup.days).sort()
  for (const { index, id, name, markType } of legacyHabits) {
    let habit: Habit | undefined
    for (const date of dates) {
      const value = backup.days[date]?.values[index]
      if (value == null) continue
      if (!habit) {
        habit = {
          id, name, markType, direction: 'helpful', startsOn: date, archivedOn: null,
          scheduleVersions: [{ effectiveFrom: date, schedule: { kind: 'daily' } }],
          iconId: 'check', color: '#c0a3ff',
        }
        habits.push(habit)
      }
      marks.push(...setHabitMark(habit, [], date, markType === 'check' ? true : value, date))
    }
  }
  return { ...backup, schemaVersion: 2, habitData: { habits, marks } }
}

export function parseBackup(data: unknown): CurrentBackup {
  const parsed = backupSchema.parse(data)
  return parsed.schemaVersion === 1 ? migrateV2(parsed) : parsed
}

export function emptyBackup(): CurrentBackup {
  return { app: 'shtab2', schemaVersion: 2, days: {}, habitData: { habits: [], marks: [] } }
}

export function openHistory(name = 'shtab2-local') {
  const storage = localStore<CurrentBackup>(name, {
    migrate: parseBackup,
    validate(data, previous) {
      const parsed = currentSchema.parse(data)
      if (previous) assertHabitIdentity(parsed.habitData, previous.habitData)
      return parsed
    },
  })
  return { storage, habits: habitRepository(storage, emptyBackup) }
}

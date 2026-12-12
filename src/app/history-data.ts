import { goalsSchema, type Goal } from '../modules/goals'
import { z } from 'zod'
import { calculateDiscipline } from '../modules/discipline'
import {
  assertHabitIdentity, clearHabitMark, habitDataSchema, habitRepository, parseHabitId, setHabitMark,
  type Habit, type HabitData, type HabitMark, type LocalDate,
} from '../modules/habits'
import { taskDataSchema, taskRepository, timerSchema, validTimers, type TaskData, type Segment } from '../modules/tasks'
import { migrateTasks, storedPlans } from './task-history'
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
const previousSchema = z.strictObject({ ...fields, schemaVersion: z.literal(2), habitData: habitDataSchema })
const trackingDate = z.iso.date().refine(date => !date.startsWith('0000'))
const v3Schema = z.strictObject({
  ...fields, schemaVersion: z.literal(3), habitData: habitDataSchema, trackingFrom: trackingDate.nullable(),
})
const storedDay = day.omit({ tasks: true })
const v4Schema = v3Schema.extend({
  schemaVersion: z.literal(4), days: z.record(z.iso.date(), storedDay), taskData: taskDataSchema,
})
const timed = v4Schema.extend({timers:timerSchema})
const v5Schema = timed.extend({schemaVersion:z.literal(5)})
  .refine(data=>validTimers(data.taskData,data.timers),'Нарушена история таймеров')
const currentSchema = timed.extend({schemaVersion:z.literal(6), goals:goalsSchema})
  .refine(data=>validTimers(data.taskData,data.timers),'Нарушена история таймеров')
  .refine(data=>{
    const tasks=new Set<string>(data.taskData.tasks.map(t=>t.id))
    const habits=new Set<string>(data.habitData.habits.map(h=>h.id))
    return data.goals.every(g=>g.tasks.every(id=>tasks.has(id)) && g.habits.every(id=>habits.has(id)))
  },'Не найдены связанные дела или привычки')
const backupSchema = z.discriminatedUnion('schemaVersion', [legacySchema, previousSchema, v3Schema, v4Schema, v5Schema, currentSchema])

type LegacyBackup = z.infer<typeof legacySchema>
type PreviousBackup = Omit<z.infer<typeof previousSchema>, 'habitData'> & { habitData: HabitData }
type V3Backup = Omit<z.infer<typeof v3Schema>, 'habitData'> & { habitData: HabitData }
type CurrentBackup = Omit<z.infer<typeof currentSchema>, 'habitData' | 'taskData'> & {
  habitData: HabitData
  taskData: TaskData
}
export type Backup = LegacyBackup | PreviousBackup | V3Backup | CurrentBackup

const legacyHabits = [
  { index: 4, id: parseHabitId('da5f02e9-9027-45a8-a86b-70f6d3087901'), name: 'Чтение', markType: 'check' },
  { index: 5, id: parseHabitId('da5f02e9-9027-45a8-a86b-70f6d3087902'), name: 'Английский', markType: 'check' },
  { index: 6, id: parseHabitId('da5f02e9-9027-45a8-a86b-70f6d3087903'), name: 'Концентрация', markType: 'rating' },
] as const

export function legacyHabitIndex(id: Habit['id']): number | undefined {
  return legacyHabits.find(item => item.id === id)?.index
}

function newLegacyHabit({ id, name, markType }: typeof legacyHabits[number], date: string): Habit {
  return {
    id, name, markType, direction: 'helpful', startsOn: date, archivedOn: null,
    scheduleVersions: [{ effectiveFrom: date, schedule: { kind: 'daily' } }],
    iconId: 'check', color: '#c0a3ff',
  }
}

export function legacyHabitData(
  days: Readonly<Record<string, {values: readonly (number | null)[]}>>, demoStart?: LocalDate,
): HabitData {
  const habits: Habit[] = []
  const marks: HabitMark[] = []
  const dates = Object.keys(days).sort()
  for (const metric of legacyHabits) {
    let habit = demoStart ? newLegacyHabit(metric, demoStart) : undefined
    if (habit) habits.push(habit)
    for (const date of dates) {
      if (demoStart && date < demoStart) continue
      const value = days[date]?.values[metric.index]
      if (value == null) continue
      if (!habit) {
        habit = newLegacyHabit(metric, date)
        habits.push(habit)
      }
      marks.push(...setHabitMark(habit, [], date, metric.markType === 'check' ? true : value, date))
    }
  }
  return { habits, marks }
}

function migrateV2(backup: LegacyBackup): PreviousBackup {
  return { ...backup, schemaVersion: 2, habitData: legacyHabitData(backup.days) }
}

function canonicalBackup(backup: CurrentBackup): CurrentBackup {
  const days = Object.fromEntries(Object.entries(backup.days).flatMap(([date, entry]) => {
    const values: typeof entry.values = [...entry.values]
    for (const { index } of legacyHabits) values[index] = null
    if (!entry.sleep && !entry.expenses.length && values.every(value => value === null)) return []
    return [[date, { ...entry, values }]]
  }))
  return { ...backup, days }
}

export function parseBackup(data: unknown, today: LocalDate): CurrentBackup {
  const parsed = backupSchema.parse(data)
  if (parsed.schemaVersion === 6) return canonicalBackup(parsed)
  if (parsed.schemaVersion === 5) return canonicalBackup({...parsed,schemaVersion:6,goals:[]})
  if (parsed.schemaVersion === 4) return canonicalBackup({...parsed,schemaVersion:6,goals:[],timers:[]})
  const migrated = parsed.schemaVersion === 1 ? migrateV2(parsed) : parsed
  const trackingFrom = migrated.schemaVersion === 3 ? migrated.trackingFrom : trackingDate.parse(today)
  return snapshotBackup(migrated.days, migrated.habitData, trackingFrom, migrateTasks(migrated.days))
}

export function snapshotBackup(
  projected: Record<string, { sleep: number, values: (number | null)[], expenses: unknown[] }>,
  habitData: HabitData, trackingFrom: LocalDate | null, taskData: TaskData, timers:Segment[] = [], goals:Goal[] = [],
): CurrentBackup {
  const days = Object.fromEntries(Object.entries(projected).map(([date, { sleep, values, expenses }]) =>
    [date, { sleep, values, expenses }]))
  return canonicalBackup(currentSchema.parse({ app: 'shtab2', schemaVersion: 6, goals, timers, days, habitData, trackingFrom, taskData }))
}

export function projectDays(backup: CurrentBackup): LegacyBackup['days'] {
  const days: LegacyBackup['days'] = {}
  for (const [date, entry] of Object.entries(backup.days)) days[date] = { ...structuredClone(entry), tasks: [] }
  for (const [date, tasks] of storedPlans(backup.taskData)) {
    const entry = days[date] ??= {
      sleep: 0, values: [null, null, null, null, null, null, null], tasks: [], expenses: [],
    }
    entry.tasks = tasks
  }
  for (const mark of backup.habitData.marks) {
    const index = legacyHabitIndex(mark.habitId)
    if (index === undefined || mark.value === false) continue
    const entry = days[mark.date] ??= {
      sleep: 0, values: [null, null, null, null, null, null, null], tasks: [], expenses: [],
    }
    entry.values[index] = mark.value === true ? 1 : mark.value
  }
  return days
}

export function setLegacyHabitValue(
  data: HabitData, index: number, date: string, value: number | null, today: string,
): HabitData {
  const metric = legacyHabits.find(item => item.index === index)
  if (!metric) throw new RangeError('Неизвестная привычка старого интерфейса')
  const previous = data.habits.find(item => item.id === metric.id)
  if (value === null) {
    return previous ? { ...data, marks: clearHabitMark(previous, data.marks, date, today) } : data
  }
  if (metric.markType === 'check' && value !== 1) throw new RangeError('Недопустимое значение отметки')

  let habit = previous ?? newLegacyHabit(metric, date)
  const initial = habit.scheduleVersions[0]
  // Старый календарь позволяет вносить более ранние факты для ежедневных трекеров.
  if (date < habit.startsOn && habit.archivedOn === null && habit.scheduleVersions.length === 1 &&
      initial?.effectiveFrom === habit.startsOn && initial.schedule.kind === 'daily' && !initial.pauses?.length) {
    habit = { ...habit, startsOn: date, scheduleVersions: [{ ...initial, effectiveFrom: date }] }
  }
  const marks = setHabitMark(habit, data.marks, date, metric.markType === 'check' ? true : value, today)
  const habits = previous
    ? data.habits.map(item => item.id === habit.id ? habit : item)
    : [...data.habits, habit]
  return { habits, marks }
}

export function emptyBackup(): CurrentBackup {
  return { app: 'shtab2', schemaVersion: 6, goals: [], timers: [], days: {}, taskData: { tasks: [], occurrences: [] }, habitData: { habits: [], marks: [] }, trackingFrom: null }
}

export function openHistory(name: string, currentDate: () => LocalDate) {
  const storage = localStore<CurrentBackup>(name, {
    migrationVersion: 6,
    migrate: data => parseBackup(data, currentDate()),
    validate(data, previous) {
      const parsed = canonicalBackup(currentSchema.parse(data))
      if (previous) assertHabitIdentity(parsed.habitData, previous.habitData)
      return parsed
    },
  })
  return {
    storage,
    tasks: taskRepository(storage, emptyBackup),
    habits: habitRepository(storage, emptyBackup),
    async readDiscipline(today: LocalDate) {
      const backup = (await storage.read())?.data ?? emptyBackup()
      return calculateDiscipline(backup.habitData, { today, trackingFrom: backup.trackingFrom })
    },
  }
}

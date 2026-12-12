import { countdownSchema } from '../modules/countdowns'
import { parseOcd } from '../modules/ocd'
import { parseMeditation } from '../modules/meditation'
import { emptyMedicine, validateMedicine } from './medicine-history'
import { emptyWorkouts, validateWorkouts } from './workout-history'
import { bodySchema, emptyBody } from './body-history'
import { goalsSchema, type Goal } from '../modules/goals'
import { z } from 'zod'
import { habitDataSchema, type HabitData } from '../modules/habits'
import { taskDataSchema, timerSchema, validTimers, type TaskData, type Segment } from '../modules/tasks'

export const number = (min: number, max: number) => z.int().min(min).max(max)
export const flag = number(1, 1).nullable()
export const label = z.string().trim().min(1).max(60)
export const expenses = z.array(z.strictObject({ title: label, amount: number(1, 9999999999) }))
export const trackingDate = z.iso.date().refine(date => !date.startsWith('0000'))
export const validLog = (data:{taskData:TaskData,timers:Segment[]}) => validTimers(data.taskData,data.timers)
export const timerError = 'Нарушена история таймеров'
export function validLinks(data:{taskData:TaskData,habitData:HabitData,goals:Goal[]}) {
  const tasks=new Set<string>(data.taskData.tasks.map(t=>t.id))
  const habits=new Set<string>(data.habitData.habits.map(h=>h.id))
  return data.goals.every(g=>g.tasks.every(id=>tasks.has(id)) && g.habits.every(id=>habits.has(id)))
}
export const linkError = 'Не найдены связанные дела или привычки'
// The first value is the legacy daily flag. It has no medicine or slot identity.
export const remainingDay = z.strictObject({
  values: z.tuple([flag, number(1, 1440).nullable(), number(0, 100).nullable()]),
  expenses,
})

export const schemaVersion = 13
const fields = {
  app: z.literal('shtab2'),
  habitData: habitDataSchema, trackingFrom: trackingDate.nullable(),
  taskData: taskDataSchema, timers: timerSchema, goals: goalsSchema,
  body: bodySchema, workouts: z.unknown().transform(validateWorkouts),
  medicine: z.unknown().transform(validateMedicine),
  meditation:z.unknown().transform(parseMeditation),ocd:z.unknown().transform(parseOcd),
  days:z.record(trackingDate,remainingDay.extend({values:z.tuple([flag,z.null(),z.null()])})),
}
export const v12Schema=z.strictObject({...fields,schemaVersion:z.literal(12)}).refine(validLog,timerError).refine(validLinks,linkError)
export const currentSchema=z.strictObject({...fields,schemaVersion:z.literal(schemaVersion),countdowns:countdownSchema})
  .refine(validLog,timerError).refine(validLinks,linkError)

export type CurrentBackup = Omit<z.infer<typeof currentSchema>, 'habitData' | 'taskData'> & {
  habitData: HabitData
  taskData: TaskData
}

export function canonicalBackup(backup: CurrentBackup): CurrentBackup {
  const days = Object.fromEntries(Object.entries(backup.days).filter(([,entry]) =>
    entry.expenses.length || entry.values.some(value => value !== null)))
  return { ...backup, days }
}

export function emptyBackup(): CurrentBackup {
  return { app: 'shtab2', schemaVersion, countdowns:[], ocd:[], meditation:[], medicine: emptyMedicine(), workouts: emptyWorkouts(), body: emptyBody(), goals: [], timers: [], days: {}, taskData: { tasks: [], occurrences: [] }, habitData: { habits: [], marks: [] }, trackingFrom: null }
}

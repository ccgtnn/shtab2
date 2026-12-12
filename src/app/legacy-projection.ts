import type { Workouts } from '../modules/workouts'
import type { MedicineData } from '../modules/medicine'
import { type Entry as OcdEntry } from '../modules/ocd'
import { dailyMinutes, type Session as Meditation } from '../modules/meditation'
import { emptyMedicine } from './medicine-history'
import { emptyWorkouts } from './workout-history'
import { type BodyData } from './body-history'
import { duration } from '../modules/sleep'
import { score } from '../modules/wellbeing'
import { type Goal } from '../modules/goals'
import { z } from 'zod'
import { clearHabitMark, parseHabitId, setHabitMark, type Habit, type HabitData, type HabitMark, type LocalDate } from '../modules/habits'
import { type TaskData, type Segment } from '../modules/tasks'
import { storedPlans } from './task-history'

import { number, flag, label, expenses, canonicalBackup, currentSchema, schemaVersion, type CurrentBackup } from './snapshot-schema'

export const day = z.strictObject({
  sleep: number(0, 1439),
  values: z.tuple([
    number(0, 10).nullable(), flag, number(1, 1440).nullable(),
    number(0, 100).nullable(), flag, flag, number(1, 10).nullable(),
  ]),
  tasks: z.array(z.strictObject({ name: label, done: z.boolean(), main: z.boolean() }))
    .refine(list => list.every((task, index) => !task.main || index === 0)),
  expenses,
})
type Days = Record<string,z.infer<typeof day>>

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

export function snapshotDraft(
  projected: Record<string, { sleep: number, values: (number | null)[], expenses: { title:string, amount:number }[] }>,
  habitData: HabitData, trackingFrom: LocalDate | null, taskData: TaskData, body: BodyData, timers:Segment[] = [], goals:Goal[] = [],
  workouts:Workouts = emptyWorkouts(), medicine:MedicineData = emptyMedicine(),
  meditation:readonly Meditation[] = [], ocd:readonly OcdEntry[] = [], countdowns:CurrentBackup['countdowns']=[],
): CurrentBackup {
  const days: CurrentBackup['days'] = {}
  for(const [date,{values,expenses}] of Object.entries(projected)){
    days[date]={values:[values[1]!,null,null],expenses:expenses.map(item=>({...item}))}
  }
  return { app:'shtab2',schemaVersion,countdowns,ocd,meditation,medicine,workouts,body,goals,timers,days,habitData,trackingFrom,taskData }
}

export function snapshotBackup(...args:Parameters<typeof snapshotDraft>):CurrentBackup {
  return canonicalBackup(currentSchema.parse(snapshotDraft(...args)))
}

export function emptyLegacyDay(): Days[string] {
  return { sleep:0, values:[null,null,null,null,null,null,null], tasks:[], expenses:[] }
}

export function projectDays(backup: CurrentBackup): Days {
  const days: Days = {}
  const at = (date:string) => days[date] ??= emptyLegacyDay()
  for (const [date, entry] of Object.entries(backup.days)) {
    const target = at(date)
    target.values.splice(1,3,...entry.values)
    target.expenses = structuredClone(entry.expenses)
  }
  for(const row of backup.ocd)at(row.date).values[3]=row.score
  for(const [date,minutes] of dailyMinutes(backup.meditation))at(date).values[2]=minutes
  for (const row of backup.body.sleep) at(row.date).sleep = duration(row)!
  for (const row of backup.body.wellbeing) at(row.date).values[0] = score(row)
  for (const [date, tasks] of storedPlans(backup.taskData)) at(date).tasks = tasks
  for (const mark of backup.habitData.marks) {
    const index = legacyHabitIndex(mark.habitId)
    if (index === undefined || mark.value === false) continue
    const entry = at(mark.date)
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

import {applyOcd,parseOcd,type Entry as OcdEntry,type Action as OcdAction} from '../modules/ocd'
import {parseMeditation,applyMeditation,dailyMinutes,type Action as MeditationAction,type Session as Meditation} from '../modules/meditation'
import {emptyMedicine,medicineRepository,validateMedicine} from './medicine-history'
import type {MedicineData} from '../modules/medicine'
import { emptyWorkouts, validateWorkouts, workoutRepository } from './workout-history'
import type { Workouts } from '../modules/workouts'
import { bodyRepository, legacySleepKeys, bodySchema, previousBodySchema, emptyBody, migrateBody, type BodyData } from './body-history'
import { duration, defaultTarget } from '../modules/sleep'
import { score } from '../modules/wellbeing'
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
    number(0, 10).nullable(), flag, number(1, 1440).nullable(),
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
const withTimers = v4Schema.omit({schemaVersion:true}).extend({timers:timerSchema})
const validLog = (data:{taskData:TaskData,timers:Segment[]}) => validTimers(data.taskData,data.timers)
const timerError = 'Нарушена история таймеров'
const v5Schema = withTimers.extend({schemaVersion:z.literal(5)}).refine(validLog,timerError)
const withGoals = withTimers.extend({goals:goalsSchema})
function validLinks(data:{taskData:TaskData,habitData:HabitData,goals:Goal[]}) {
  const tasks=new Set<string>(data.taskData.tasks.map(t=>t.id))
  const habits=new Set<string>(data.habitData.habits.map(h=>h.id))
  return data.goals.every(g=>g.tasks.every(id=>tasks.has(id)) && g.habits.every(id=>habits.has(id)))
}
const linkError = 'Не найдены связанные дела или привычки'
const v6Schema = withGoals.extend({schemaVersion:z.literal(6)})
  .refine(validLog,timerError).refine(validLinks,linkError)
// The first value is the legacy daily flag. It has no medicine or slot identity.
const remainingDay = z.strictObject({
  values: z.tuple([flag, number(1, 1440).nullable(), number(0, 100).nullable()]),
  expenses: day.shape.expenses,
})
const v7Schema = withGoals.extend({
  schemaVersion:z.literal(7), days:z.record(trackingDate,remainingDay), body:previousBodySchema,
}).refine(validLog,timerError).refine(validLinks,linkError)
const withBody = withGoals.extend({days:z.record(trackingDate,remainingDay), body:bodySchema})
const v8Schema = withBody.extend({schemaVersion:z.literal(8)})
  .refine(validLog,timerError).refine(validLinks,linkError)
const withWorkouts = withBody.extend({workouts:z.unknown().transform(validateWorkouts)})
const v9Schema = withWorkouts.extend({schemaVersion:z.literal(9)})
  .refine(validLog,timerError).refine(validLinks,linkError)
const v10Schema = withWorkouts.extend({
  schemaVersion:z.literal(10), medicine:z.unknown().transform(validateMedicine),
}).refine(validLog,timerError).refine(validLinks,linkError)
const v11Schema = withWorkouts.extend({
  schemaVersion:z.literal(11),medicine:z.unknown().transform(validateMedicine),
  meditation:z.unknown().transform(parseMeditation),
  days:z.record(trackingDate,remainingDay.extend({values:z.tuple([flag,z.null(),number(0,100).nullable()])})),
}).refine(validLog,timerError).refine(validLinks,linkError)
const currentSchema = withWorkouts.extend({
  schemaVersion:z.literal(12),medicine:z.unknown().transform(validateMedicine),
  meditation:z.unknown().transform(parseMeditation),ocd:z.unknown().transform(parseOcd),
  days:z.record(trackingDate,remainingDay.extend({values:z.tuple([flag,z.null(),z.null()])})),
}).refine(validLog,timerError).refine(validLinks,linkError)
const backupSchema = z.discriminatedUnion('schemaVersion', [legacySchema, previousSchema, v3Schema, v4Schema, v5Schema, v6Schema, v7Schema, v8Schema, v9Schema, v10Schema, v11Schema, currentSchema])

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
  const days = Object.fromEntries(Object.entries(backup.days).filter(([,entry]) =>
    entry.expenses.length || entry.values.some(value => value !== null)))
  return { ...backup, days }
}

function legacyMinutes(days:Record<string,{values:(number|null)[]}>,index:number){
  return Object.entries(days).flatMap(([date,entry])=>{
    const minutes=entry.values[index]
    return minutes==null?[]:[{date,minutes,id:'e01bd65f-6291-8efa-a201-0000'+date.replaceAll('-','')}]
  })
}
function legacyRatings(days:Record<string,{values:(number|null)[]}>,index:number){
  return Object.entries(days).flatMap(([date,entry])=>{
    const score=entry.values[index]
    return score==null?[]:[{date,score,id:'b3fbe76d-029b-8e11-8521-0000'+date.replaceAll('-','')}]
  })
}
function upgradeDaily(data:z.output<typeof v10Schema>|z.output<typeof v11Schema>):CurrentBackup{
  const meditation=data.schemaVersion===11?data.meditation:parseMeditation(legacyMinutes(data.days,1))
  const ocd=parseOcd(legacyRatings(data.days,2))
  const days:CurrentBackup['days']={}
  for(const [date,{values,expenses}] of Object.entries(data.days)){
    days[date]={expenses,values:[values[0],null,null]}
  }
  return canonicalBackup({...data,schemaVersion:12,meditation,ocd,days})
}

function upgrade(data: z.output<typeof v6Schema>) {
  return snapshotBackup(data.days,data.habitData,data.trackingFrom,data.taskData,
    migrateBody(data.days),data.timers,data.goals,emptyWorkouts(),emptyMedicine(),legacyMinutes(data.days,2),legacyRatings(data.days,3))
}

export function parseBackup(data: unknown, today: LocalDate): CurrentBackup {
  const parsed = backupSchema.parse(data)
  if (parsed.schemaVersion === 12) return canonicalBackup(parsed)
  if (parsed.schemaVersion === 11) return upgradeDaily(parsed)
  if (parsed.schemaVersion === 10) return upgradeDaily(parsed)
  if (parsed.schemaVersion === 9) return upgradeDaily({...parsed,schemaVersion:10,medicine:emptyMedicine()})
  if (parsed.schemaVersion === 8) return upgradeDaily({...parsed,schemaVersion:10,medicine:emptyMedicine(),workouts:emptyWorkouts()})
  if (parsed.schemaVersion === 7) {
    const body=parsed.body
    const sleep=body.sleep.map(row=>row.kind==='interval'
      ? {...row,target:row.target??body.target??defaultTarget} : row)
    return upgradeDaily(v10Schema.parse({...parsed,schemaVersion:10,medicine:emptyMedicine(),workouts:emptyWorkouts(),body:{...body,sleep,legacySleep:legacySleepKeys(sleep)}}))
  }
  if (parsed.schemaVersion === 6) return upgrade(parsed)
  if (parsed.schemaVersion === 5) return upgrade({...parsed,schemaVersion:6,goals:[]})
  if (parsed.schemaVersion === 4) return upgrade({...parsed,schemaVersion:6,goals:[],timers:[]})
  const migrated = parsed.schemaVersion === 1 ? migrateV2(parsed) : parsed
  const trackingFrom = migrated.schemaVersion === 3 ? migrated.trackingFrom : trackingDate.parse(today)
  return snapshotBackup(migrated.days, migrated.habitData, trackingFrom, migrateTasks(migrated.days),
    migrateBody(migrated.days),[],[],emptyWorkouts(),emptyMedicine(),legacyMinutes(migrated.days,2),legacyRatings(migrated.days,3))
}

export function snapshotDraft(
  projected: Record<string, { sleep: number, values: (number | null)[], expenses: { title:string, amount:number }[] }>,
  habitData: HabitData, trackingFrom: LocalDate | null, taskData: TaskData, body: BodyData, timers:Segment[] = [], goals:Goal[] = [],
  workouts:Workouts = emptyWorkouts(), medicine:MedicineData = emptyMedicine(),
  meditation:readonly Meditation[] = [], ocd:readonly OcdEntry[] = [],
): CurrentBackup {
  const days: CurrentBackup['days'] = {}
  for(const [date,{values,expenses}] of Object.entries(projected)){
    days[date]={values:[values[1]!,null,null],expenses:expenses.map(item=>({...item}))}
  }
  return { app:'shtab2',schemaVersion:12,ocd,meditation,medicine,workouts,body,goals,timers,days,habitData,trackingFrom,taskData }
}

export function snapshotBackup(...args:Parameters<typeof snapshotDraft>):CurrentBackup {
  return canonicalBackup(currentSchema.parse(snapshotDraft(...args)))
}

export function emptyLegacyDay(): LegacyBackup['days'][string] {
  return { sleep:0, values:[null,null,null,null,null,null,null], tasks:[], expenses:[] }
}

export function projectDays(backup: CurrentBackup): LegacyBackup['days'] {
  const days: LegacyBackup['days'] = {}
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

export function emptyBackup(): CurrentBackup {
  return { app: 'shtab2', schemaVersion: 12, ocd:[], meditation:[], medicine: emptyMedicine(), workouts: emptyWorkouts(), body: emptyBody(), goals: [], timers: [], days: {}, taskData: { tasks: [], occurrences: [] }, habitData: { habits: [], marks: [] }, trackingFrom: null }
}

type Publish = (data: CurrentBackup, revision: number, changed?: ReadonlySet<keyof CurrentBackup>) => void

export function openHistory(name: string, currentDate: () => LocalDate, publish?: Publish) {
  const db = localStore<CurrentBackup>(name, {
    migrationVersion: 12,
    migrate: data => parseBackup(data, currentDate()),
    validate(data, previous) {
      const parsed = canonicalBackup(currentSchema.parse(data))
      if (previous) assertHabitIdentity(parsed.habitData, previous.habitData)
      return parsed
    },
  })
  // Repository commands replace branches immutably. Capture identities before
  // validation clones them. Full replacements (restore and queue) publish separately.
  async function update(transform: Parameters<typeof db.update>[0], version: number, mutation: string) {
    if (!publish) return db.update(transform, version, mutation)
    const changed = new Set<keyof CurrentBackup>()
    const result = await db.updateRecord(previous => {
      const next = transform(previous)
      for (const key of Object.keys(next) as (keyof CurrentBackup)[]) {
        if (next[key] !== previous?.[key]) changed.add(key)
      }
      return next
    }, version, mutation)
    if (result.changed) publish(result.data, result.version, changed)
    else publish(parseBackup(result.data, currentDate()), result.version)
    return result.version
  }
  const storage = { ...db, update }
  return {
    storage,
    ocd:(action:OcdAction,version:number,mutation:string)=>storage.update(raw=>{
      const data=raw??emptyBackup()
      return {...data,ocd:applyOcd(data.ocd,action,currentDate())}
    },version,mutation),
    meditation:(action:MeditationAction,version:number,mutation:string)=>storage.update(raw=>{
      const data=raw??emptyBackup()
      return {...data,meditation:applyMeditation(data.meditation,action,currentDate())}
    },version,mutation),
    medicine: medicineRepository(storage, emptyBackup, currentDate),
    workouts: workoutRepository(storage, emptyBackup),
    body: bodyRepository(storage, emptyBackup),
    tasks: taskRepository(storage, emptyBackup),
    habits: habitRepository(storage, emptyBackup),
    async readDiscipline(today: LocalDate) {
      const backup = (await storage.read())?.data ?? emptyBackup()
      return calculateDiscipline(backup.habitData, { today, trackingFrom: backup.trackingFrom })
    },
  }
}

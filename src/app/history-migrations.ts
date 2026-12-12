import { parseOcd } from '../modules/ocd'
import { parseMeditation } from '../modules/meditation'
import { emptyMedicine, validateMedicine } from './medicine-history'
import { emptyWorkouts, validateWorkouts } from './workout-history'
import { legacySleepKeys, bodySchema, previousBodySchema, migrateBody } from './body-history'
import { defaultTarget } from '../modules/sleep'
import { goalsSchema } from '../modules/goals'
import { z } from 'zod'
import { habitDataSchema, type HabitData, type LocalDate } from '../modules/habits'
import { taskDataSchema, timerSchema } from '../modules/tasks'
import { migrateTasks } from './task-history'

import { canonicalBackup, v12Schema, currentSchema, flag, number, trackingDate, remainingDay, validLog, timerError, validLinks, linkError, type CurrentBackup } from './snapshot-schema'
import { day, legacyHabitData, snapshotBackup } from './legacy-projection'

const fields = { app: z.literal('shtab2'), days: z.record(z.iso.date(), day) }
const legacySchema = z.strictObject({ ...fields, schemaVersion: z.literal(1) })
const previousSchema = z.strictObject({ ...fields, schemaVersion: z.literal(2), habitData: habitDataSchema })
const v3Schema = z.strictObject({
  ...fields, schemaVersion: z.literal(3), habitData: habitDataSchema, trackingFrom: trackingDate.nullable(),
})
const storedDay = day.omit({ tasks: true })
const v4Schema = v3Schema.extend({
  schemaVersion: z.literal(4), days: z.record(z.iso.date(), storedDay), taskData: taskDataSchema,
})
const withTimers = v4Schema.omit({schemaVersion:true}).extend({timers:timerSchema})
const v5Schema = withTimers.extend({schemaVersion:z.literal(5)}).refine(validLog,timerError)
const withGoals = withTimers.extend({goals:goalsSchema})
const v6Schema = withGoals.extend({schemaVersion:z.literal(6)})
  .refine(validLog,timerError).refine(validLinks,linkError)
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
const backupSchema = z.discriminatedUnion('schemaVersion', [legacySchema, previousSchema, v3Schema, v4Schema, v5Schema, v6Schema, v7Schema, v8Schema, v9Schema, v10Schema, v11Schema, v12Schema, currentSchema])

type LegacyBackup = z.infer<typeof legacySchema>
type PreviousBackup = Omit<z.infer<typeof previousSchema>, 'habitData'> & { habitData: HabitData }
type V3Backup = Omit<z.infer<typeof v3Schema>, 'habitData'> & { habitData: HabitData }
export type Backup = LegacyBackup | PreviousBackup | V3Backup | CurrentBackup

function migrateV2(backup: LegacyBackup): PreviousBackup {
  return { ...backup, schemaVersion: 2, habitData: legacyHabitData(backup.days) }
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
  return canonicalBackup({...data,schemaVersion:13,countdowns:[],meditation,ocd,days})
}

function upgrade(data: z.output<typeof v6Schema>) {
  return snapshotBackup(data.days,data.habitData,data.trackingFrom,data.taskData,
    migrateBody(data.days),data.timers,data.goals,emptyWorkouts(),emptyMedicine(),legacyMinutes(data.days,2),legacyRatings(data.days,3))
}

export function parseBackup(data: unknown, today: LocalDate): CurrentBackup {
  const parsed = backupSchema.parse(data)
  if (parsed.schemaVersion === 13) return canonicalBackup(parsed)
  if (parsed.schemaVersion === 12) return canonicalBackup({...parsed,schemaVersion:13,countdowns:[]})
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

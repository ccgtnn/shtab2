import { applyOcd, type Action as OcdAction } from '../modules/ocd'
import { applyMeditation, type Action as MeditationAction } from '../modules/meditation'
import { medicineRepository } from './medicine-history'
import { workoutRepository } from './workout-history'
import { bodyRepository } from './body-history'
import { calculateDiscipline } from '../modules/discipline'
import { assertHabitIdentity, habitRepository, type LocalDate } from '../modules/habits'
import { taskRepository } from '../modules/tasks'
import { localStore } from '../shared/storage/local'

import { currentSchema, canonicalBackup, emptyBackup, schemaVersion, type CurrentBackup } from './snapshot-schema'
import { parseBackup } from './history-migrations'

type Publish = (data: CurrentBackup, revision: number, changed?: ReadonlySet<keyof CurrentBackup>) => void

export function openHistory(
  name: string, currentDate: () => LocalDate, publish?: Publish,
  journalsAt?: (version:number)=>Pick<CurrentBackup,'medicine'|'workouts'>|undefined,
) {
  const db = localStore<CurrentBackup>(name, {
    migrationVersion: schemaVersion,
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
      // Only locally committed, deeply frozen journals of the exact CAS revision
      // may be reused. Imports, restores and remote reads always parse the input.
      if(changed.size===1 && changed.has('habitData')){
        const journals=journalsAt?.(version)
        if(journals)return {...next,...journals}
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

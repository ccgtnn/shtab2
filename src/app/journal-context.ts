import type { Ref } from 'vue'
import type { emptyBackup, openHistory } from './history-data'

type Snapshot = ReturnType<typeof emptyBackup>
type Repositories = ReturnType<typeof openHistory>
export type Baseline = { version: number, isLocal: boolean }
type Source<T> = Readonly<Ref<T>>

// Only history.ts publishes a committed snapshot or advances its revision.
export interface JournalContext {
  local: Source<boolean>
  localDate: () => string
  planBaseline: () => Baseline
  commitRevision: (save: () => Promise<number>, conflict: string) => Promise<void>
  commitActivity: (transform: (data: Snapshot) => Partial<Snapshot>, base: Baseline, conflict: string) => Promise<void>
  taskData: Source<Snapshot['taskData']>
  localGoals: Source<Snapshot['goals']>
  localTimers: Source<Snapshot['timers']>
  localBody: Source<Snapshot['body']>
  localWorkouts: Source<Snapshot['workouts']>
  localMedicine: Source<Snapshot['medicine']>
  localMeditation: Source<Snapshot['meditation']>
  localOcd: Source<Snapshot['ocd']>
  workouts: Repositories['workouts']
  medicine: Repositories['medicine']
  meditation: Repositories['meditation']
  ocd: Repositories['ocd']
}

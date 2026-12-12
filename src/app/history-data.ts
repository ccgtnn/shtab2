export { emptyBackup } from './snapshot-schema'
export { parseBackup, type Backup } from './history-migrations'
export {
  emptyLegacyDay, legacyHabitData, legacyHabitIndex, projectDays,
  setLegacyHabitValue, snapshotBackup, snapshotDraft,
} from './legacy-projection'
export { openHistory } from './history-store'

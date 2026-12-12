import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, vi } from 'vitest'
import { parseHabitId, type Habit } from '../modules/habits'
import { openHistory, parseBackup } from './history-data'

export const today = '2024-03-01'
export const earlier = '2024-02-29'
export const legacy = {
  app: 'shtab2', schemaVersion: 1,
  days: {
    [today]: { sleep: 500, values: [7, 1, 3, 0, null, 1, 10], tasks: [], expenses: [] },
    '2024-02-28': {
      sleep: 0, values: [null, null, null, null, 1, null, null],
      tasks: [{ name: 'Тестовая задача', done: true, main: true }],
      expenses: [{ title: 'Тестовая покупка', amount: 25 }],
    },
    [earlier]: { sleep: 390, values: [null, 1, null, 25, null, null, null], tasks: [], expenses: [] },
  },
}

export const example: Habit = {
  id: parseHabitId('f0fc4d93-dde2-4a04-a931-1bcc3e98c201'),
  name: 'Тестовая привычка',
  markType: 'check',
  direction: 'helpful',
  startsOn: earlier,
  archivedOn: null,
  scheduleVersions: [{ effectiveFrom: earlier, schedule: { kind: 'daily' } }],
  color: '#2468ac',
  iconId: 'check',
}

const names = new Set<string>()
export const connections: { close: () => void }[] = []
export const name = () => {
  const id = crypto.randomUUID()
  names.add(id)
  return id
}
export const open = (id: string) => {
  const db = openHistory(id, () => today)
  connections.push(db.storage)
  return db
}
export const write = (version: number, mutation: string) => ({ version, mutation })

afterEach(async () => {
  vi.unstubAllGlobals()
  for (const connection of connections.splice(0)) connection.close()
  for (const id of names) await Dexie.delete(id)
  names.clear()
})

export function oldDays() {
  return Object.fromEntries(Object.entries(legacy.days).map(([date,{sleep,values,expenses}]) =>
    [date,{sleep,values:[...values.slice(0,4),null,null,null],expenses}]))
}

export function timerBackupV5() {
  const { app, habitData, taskData, trackingFrom } = parseBackup(legacy, today)
  const days=oldDays()
  const taskId = taskData.tasks[0]!.id
  const row = { ...taskData.occurrences[0]!, completed: false }
  const start = Date.parse('2024-02-28T10:00Z')
  const first = { id: crypto.randomUUID(), taskId, origin: null, zone: 'UTC', start, end: start + 1000 }
  const active = { ...first, id: crypto.randomUUID(), start: first.end, end: null }
  return {
    app, days, habitData, trackingFrom, schemaVersion: 5,
    taskData: { ...taskData, occurrences: [row] }, timers: [first, active] as const,
  }
}

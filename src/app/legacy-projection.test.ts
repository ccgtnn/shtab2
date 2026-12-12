import 'fake-indexeddb/auto'
import { parseTaskId } from '../modules/tasks'
import { expect, it, vi } from 'vitest'
import { pack, unpack } from '../shared/storage/backup'
import { localStore } from '../shared/storage/local'
import { parseBackup, projectDays, setLegacyHabitValue, snapshotBackup } from './history-data'
import { today, earlier, legacy, example, connections, name, open } from './history-fixtures'

it('сохраняет создание, изменение и снятие отметок старого интерфейса после миграции, запуска и восстановления', async () => {
  const id = name()
  const old = localStore(id)
  connections.push(old)
  await old.replace(legacy, 0, 'legacy-write')
  old.close()

  const first = open(id)
  const migrated = (await first.storage.read())!
  const reading = '2024-02-28'
  const days = structuredClone(legacy.days)
  days[reading].values[4] = null
  days[today].values[4] = 1
  days[today].values[6] = 7

  const api=await import('./history-data')
  const factory=api.openHistory
  const connection=vi.spyOn(api,'openHistory').mockImplementation((_,now,publish,journals)=>{
    const db=factory(id,now,publish,journals)
    connections.push(db.storage)
    return db
  })
  vi.stubGlobal('window', new EventTarget())
  const ui = await import('./history').finally(() => connection.mockRestore())
  const calendar = await import('./calendar')
  const projection = await import('./legacy-days')
  const demoBaseline = ui.planBaseline()
  ui.addExpense({title:'Только демо',amount:123})
  ui.setMetric(6, 3)
  const draft = {kind:'create' as const,id:parseTaskId(crypto.randomUUID()),title:'Демо',date:calendar.today.value}
  await ui.commitPlan(draft, demoBaseline)
  await ui.start()
  await expect(ui.commitPlan(draft, demoBaseline)).rejects.toThrow(/План изменился/)
  expect((await first.storage.read())?.version).toBe(migrated.version)
  expect(projection.days).toEqual(legacy.days)
  calendar.today.value = today
  calendar.selected.value = reading
  ui.setMetric(4, null)
  calendar.selected.value = today
  ui.setMetric(4, 1)
  ui.setMetric(6, 7)
  await vi.waitFor(async () => {
    expect((await first.storage.read())?.version).toBe(migrated.version + 1)
  })
  ui.addExpense({title:'Билет',amount:100})
  Object.assign(days[today],{expenses:[{title:'Билет',amount:100}]})
  await vi.waitFor(async()=>expect((await first.storage.read())?.version).toBe(migrated.version+2))
  expect(projection.days).toEqual(days)
  const changed = ui.snapshot()
  expect(changed.days[today]?.values).toEqual([1, null, null])
  expect(projectDays(changed)).toEqual(days)
  first.storage.close()

  const reopened = open(id)
  const reloaded = (await reopened.storage.read())!.data
  expect(reloaded).toEqual(changed)
  const exported = snapshotBackup(projectDays(reloaded), reloaded.habitData, reloaded.trackingFrom, reloaded.taskData, reloaded.body,
    reloaded.timers,reloaded.goals,reloaded.workouts,reloaded.medicine,reloaded.meditation,reloaded.ocd)
  const restored = parseBackup(await unpack(await pack(exported, ''), ''), today)
  const fresh = open(name())
  await fresh.storage.replace(restored, 0, 'restore-edited')
  const recovered = (await fresh.storage.read())!.data
  expect(recovered).toEqual(changed)
  expect(projectDays(recovered)).toEqual(days)
})

it('создаёт отсутствующий трекер и принимает более раннюю отметку старого календаря', () => {
  const first = setLegacyHabitValue({ habits: [], marks: [] }, 5, today, 1, today)
  const edited = setLegacyHabitValue(first, 5, earlier, 1, today)
  expect(edited.habits).toMatchObject([{
    id: first.habits[0]?.id, startsOn: earlier,
    scheduleVersions: [{ effectiveFrom: earlier, schedule: { kind: 'daily' } }],
  }])
  expect(edited.marks.map(mark => mark.date)).toEqual([today, earlier])
  expect(snapshotBackup({}, edited, null, { tasks: [], occurrences: [] }, parseBackup(legacy,today).body).habitData).toEqual(edited)
})

it('в копии новой схемы проецирует только habitData, включая дни без прочих записей', () => {
  const datedMark = { habitId: example.id, date: earlier, value: true }
  const legacyHabit = parseBackup(legacy, today).habitData.habits[0]!
  const parsed = parseBackup({
    app: 'shtab2', schemaVersion: 2, days: legacy.days,
    habitData: {
      habits: [legacyHabit, example],
      marks: [{ ...datedMark, date: '2024-03-02', habitId: legacyHabit.id },
        { ...datedMark, habitId: legacyHabit.id }],
    },
  }, today)
  expect(projectDays(parsed)['2024-02-28']?.values[4]).toBeNull()
  expect(projectDays(parsed)[today]?.values).toEqual([7, 1, 3, 0, null, null, null])
  expect(projectDays(parsed)['2024-03-02']?.values).toEqual([null, null, null, null, 1, null, null])
})

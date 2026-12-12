import { applyGoal } from "../modules/goals"
import { getDayPlan, getPile, parseTaskId } from '../modules/tasks'
import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, expect, it, vi } from 'vitest'
import { getHabitDisciplineInput, getHabitsForDate, parseHabitId, type Habit } from '../modules/habits'
import { pack, unpack } from '../shared/storage/backup'
import { localStore } from '../shared/storage/local'
import { openHistory, parseBackup, projectDays, setLegacyHabitValue, snapshotBackup } from './history-data'

const today = '2024-03-01'
const earlier = '2024-02-29'
const legacy = {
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

const example: Habit = {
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
const connections: { close: () => void }[] = []
const name = () => {
  const id = crypto.randomUUID()
  names.add(id)
  return id
}
const open = (id: string) => {
  const db = openHistory(id, () => today)
  connections.push(db.storage)
  return db
}
const write = (version: number, mutation: string) => ({ version, mutation })

afterEach(async () => {
  vi.unstubAllGlobals()
  for (const connection of connections.splice(0)) connection.close()
  for (const id of names) await Dexie.delete(id)
  names.clear()
})

it('фиксирует начало дисциплины при миграции и сохраняет его при переносе копии', async () => {
  const id = name()
  const old = localStore(id)
  connections.push(old)
  await old.replace(legacy, 0, 'v2')
  old.close()

  const migrated = openHistory(id, () => '2024-03-03')
  connections.push(migrated.storage)
  const before = await migrated.readDiscipline('2024-03-02')
  expect(before.currentIndex).toBeNull()
  const now = await migrated.readDiscipline('2024-03-03')
  expect(now.currentIndex).toBe(50)
  expect(now.history(today, '2024-03-03').map(({ date }) => date)).toEqual(['2024-03-03'])
  expect((await migrated.habits.read()).marks).toHaveLength(3)
  const record = (await migrated.storage.read())!
  expect(record.data).toMatchObject({ schemaVersion: 12, trackingFrom: '2024-03-03' })
  migrated.storage.close()

  const restarted = openHistory(id, () => '2024-03-04')
  connections.push(restarted.storage)
  expect(await restarted.storage.read()).toEqual(record)
  const next = await restarted.readDiscipline('2024-03-04')
  expect(next.currentIndex).toBe(45)
  const restored = parseBackup(await unpack(await pack(record.data, ''), ''), '2024-03-20')
  const fresh = open(name())
  await fresh.storage.replace(restored, 0, 'restore')
  expect((await fresh.readDiscipline('2024-03-04')).history(today, '2024-03-04'))
    .toEqual(next.history(today, '2024-03-04'))
})

it('обновляет базу с привычками и принимает старые копии без границы дисциплины', async () => {
  const id = name()
  const old = localStore(id, { migrate: data => data })
  connections.push(old)
  const { habitData } = parseBackup(legacy, earlier)
  const days = legacy.days
  const backup = { app: 'shtab2', schemaVersion: 2, days, habitData }
  await old.replace(backup, 0, 'v3-2')
  old.close()

  const upgraded = open(id)
  const record = (await upgraded.storage.read())!
  expect(record.version).toBe(2)
  expect(record.data).toEqual(parseBackup(legacy, today))
  expect(parseBackup(backup, '2024-03-02').trackingFrom).toBe('2024-03-02')
  expect(parseBackup({ ...legacy, days: {} }, today).trackingFrom).toBe(today)
})

it('мигрирует V2 один раз и переносит только сохранённые отметки', async () => {
  const id = name()
  const old = localStore(id)
  connections.push(old)
  await old.replace(legacy, 0, 'legacy-write')
  old.close()

  const first = open(id)
  const record = await first.storage.read()
  expect(record).toMatchObject({ version: 2, data: { schemaVersion: 12, trackingFrom: today } })
  expect(projectDays(record!.data)).toEqual(legacy.days)
  const state = await first.habits.read()
  expect(state.habits.map(habit => [habit.name, habit.startsOn, habit.markType])).toEqual([
    ['Чтение', '2024-02-28', 'check'],
    ['Английский', today, 'check'],
    ['Концентрация', today, 'rating'],
  ])
  expect(state.marks.map(mark => [mark.date, mark.value])).toEqual([
    ['2024-02-28', true], [today, true], [today, 10],
  ])
  first.storage.close()
  expect(await open(id).storage.read()).toEqual(record)
})

it('восстанавливает старые и новые резервные копии, в том числе защищённые паролем', async () => {
  const { storage, habits } = open(name())
  const fromLegacy = parseBackup(await unpack(await pack(legacy, ''), ''), today)
  expect(await storage.replace(fromLegacy, 0, 'restore-legacy')).toBe(1)
  await habits.create(example, write(1, 'create'))
  await habits.setMark(example.id, today, true, today, write(2, 'mark'))

  const current = (await storage.read())?.data
  const restored = parseBackup(await unpack(await pack(current, 'example'), 'example'), today)
  const fresh = open(name())
  await fresh.storage.replace(restored, 0, 'restore-current')
  expect((await fresh.storage.read())?.data).toEqual(current)
  expect(projectDays(restored)).toEqual(legacy.days)
  expect(restored.habitData.marks).toHaveLength(4)
})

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

  const connection = vi.spyOn(await import('./history-data'), 'openHistory').mockReturnValue(first)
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

it('отклоняет повреждённые копии без замены текущих данных', async () => {
  const { storage } = open(name())
  await storage.replace(parseBackup(legacy, today), 0, 'restore-legacy')
  const before = await storage.read()
  const mark = { habitId: example.id, date: earlier, value: true }
  const corrupt = [
    { habits: [{ ...example, scheduleVersions: [] }], marks: [] },
    { habits: [example], marks: [{ ...mark, date: '2024-02-28' }] },
    { habits: [{ ...example, archivedOn: earlier }], marks: [mark] },
    { habits: [{ ...example, archivedOn: earlier }], marks: [{ ...mark, date: today }] },
  ]
  for (const habitData of corrupt) {
    const candidate = { ...before!.data, habitData }
    const contents = await unpack(await pack(candidate, ''), '')
    expect(() => parseBackup(contents, today)).toThrow()
    await expect(storage.replace(candidate, 1, 'restore-corrupt')).rejects.toThrow()
    expect(await storage.read()).toEqual(before)
  }

  const harmful = {
    app: 'shtab2', schemaVersion: 2, days: {},
    habitData: {
      habits: [{
        ...example, archivedOn: '2024-03-02', direction: 'harmful',
        scheduleVersions: [{
          effectiveFrom: earlier, schedule: { kind: 'weekly', weekdays: [1] },
          pauses: [{ from: earlier, until: today }],
        }],
      }],
      marks: [mark, { ...mark, date: today }],
    },
  }
  const restored = parseBackup(harmful, today)
  await storage.replace(restored, 1, 'restore-harmful')
  expect((await storage.read())?.data).toEqual(restored)
})

it('откатывает обновление базы, если миграция повреждённого снимка завершается ошибкой', async () => {
  const id = name()
  const old = localStore(id)
  connections.push(old)
  const invalid = { ...legacy, schemaVersion: 12 }
  await old.replace(invalid, 0, 'legacy-write')
  old.close()

  const bad = open(id)
  await expect(bad.storage.read()).rejects.toThrow()
  bad.storage.close()

  const reopened = localStore(id)
  connections.push(reopened)
  expect(await reopened.read()).toMatchObject({ version: 1, data: invalid })
  await reopened.replace(legacy, 1, 'repair')
  reopened.close()
  expect((await open(id).storage.read())?.data).toEqual(parseBackup(legacy, today))
})

it('разрешает одну запись при конфликте вкладок и безопасно повторяет ту же мутацию', async () => {
  const id = name()
  const a = open(id)
  const b = open(id)
  await a.habits.create(example, write(0, 'create'))
  const results = await Promise.allSettled([
    a.habits.setMark(example.id, today, true, today, write(1, 'check')),
    b.habits.setMark(example.id, today, false, today, write(1, 'uncheck')),
  ])
  const [winner] = results.flatMap((result, index) => result.status === 'fulfilled' ? [index] : [])
  expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1)
  expect(results.find(result => result.status === 'rejected')).toMatchObject({ reason: { message: 'conflict' } })
  const winningValue = winner === 0
  const retry = winningValue ? 'check' : 'uncheck'
  expect(await b.habits.setMark(example.id, today, !winningValue, today, write(1, retry))).toBe(2)
  expect(await b.habits.read()).toMatchObject({ version: 2, marks: [{ date: today, value: winningValue }] })
  await expect(b.storage.replace(parseBackup(legacy, today), 1, 'stale-restore')).rejects.toThrow('conflict')
  await a.habits.setMark(example.id, today, !winningValue, today, write(2, 'edit-mark'))
  expect((await b.habits.read()).marks).toHaveLength(1)
  await b.habits.clearMark(example.id, today, today, write(3, 'clear'))
  expect((await a.habits.read()).marks).toEqual([])
})

it('сохраняет расписание и историю при редактировании, замене и архивировании', async () => {
  const { habits, storage } = open(name())
  await habits.create(example, write(0, 'create'))
  await habits.setMark(example.id, earlier, true, today, write(1, 'mark'))
  await habits.edit(example.id, { name: 'Новое имя' }, write(2, 'edit'))
  const pause = {
    effectiveFrom: today, schedule: { kind: 'daily' },
    pauses: [{ from: today, until: '2024-03-02' }],
  } as const
  await habits.schedule(example.id, pause, today, write(3, 'schedule'))
  await expect(habits.setMark(example.id, today, true, today, write(4, 'during-pause'))).rejects.toThrow()

  const before = await habits.read()
  const data = (await storage.read())!.data
  const invalid: typeof data = {
    ...data, habitData: { ...data.habitData, habits: [{ ...before.habits[0]!, direction: 'harmful' }] },
  }
  await expect(storage.replace(invalid, 4, 'rewrite')).rejects.toThrow('Тип отметки и направление')
  const duplicateMark = { ...data, habitData: { ...data.habitData, marks: [...before.marks, ...before.marks] } }
  await expect(storage.replace(duplicateMark, 4, 'duplicate-mark')).rejects.toThrow()

  const next: Habit = {
    ...example, id: parseHabitId('f0fc4d93-dde2-4a04-a931-1bcc3e98c202'), startsOn: today,
    markType: 'rating', direction: 'harmful',
    scheduleVersions: [{ effectiveFrom: today, schedule: { kind: 'daily' } }],
  }
  await habits.create(next, write(4, 'create-next'))
  const beforeReplace = await habits.read()
  const current = (await storage.read())!.data
  const changedType = [{ ...next, markType: 'check' } as const]
  await expect(storage.replace({
    ...current,
    habitData: { ...current.habitData, habits: [...before.habits, ...changedType] },
  }, 5, 'rewrite-type')).rejects.toThrow('Тип отметки и направление')
  await expect(habits.replace(example.id, next, today, write(5, 'duplicate'))).rejects.toThrow()
  expect(await habits.read()).toEqual(beforeReplace)

  const replacement = { ...next, id: parseHabitId('f0fc4d93-dde2-4a04-a931-1bcc3e98c203') }
  await habits.replace(example.id, replacement, today, write(5, 'replace'))
  const after = await habits.read()
  expect(after).toMatchObject({
    version: 6, habits: [
      { id: example.id, name: 'Новое имя', archivedOn: today, markType: 'check', direction: 'helpful' },
      { id: next.id }, { id: replacement.id, markType: 'rating', direction: 'harmful' },
    ], marks: before.marks,
  })
  expect(after.habits[0]?.scheduleVersions).toEqual([...example.scheduleVersions, pause])
  await habits.archive(replacement.id, '2024-03-02', today, write(6, 'archive'))
  expect((await habits.read()).habits[2]?.archivedOn).toBe('2024-03-02')
})

it('меняет имя и расписание одной ревизией, при ошибке не сохраняет ни одно поле', async () => {
  const { habits } = open(name())
  await habits.create(example, write(0, 'create'))
  const before = await habits.read()
  await expect(habits.edit(example.id, { name: 'Отменённое имя' }, write(1, 'invalid'), {
    version: { effectiveFrom: earlier, schedule: { kind: 'daily' } }, today,
  })).rejects.toThrow()
  expect(await habits.read()).toEqual(before)

  const version = { effectiveFrom: today, schedule: { kind: 'interval', every: 3 } } as const
  await habits.edit(example.id, { name: 'Новое имя' }, write(1, 'configure'), { version, today })
  expect(await habits.read()).toMatchObject({
    version: 2, habits: [{ name: 'Новое имя', scheduleVersions: [...example.scheduleVersions, version] }],
  })
})

it.each(['замена', 'архивирование'] as const)('сохраняет назначенную границу при более ранней замене (%s)', async (plannedEnd) => {
  const id = name()
  const { habits, storage } = open(id)
  const date = '2026-12-11'
  const earlierReplacement = '2026-12-12'
  const originalEnd = '2026-12-15'
  const makeHabit = (key: number, habitName: string, startsOn: string): Habit => ({
    ...example, id: parseHabitId(`f0fc4d93-dde2-4a04-a931-1bcc3e98c20${key}`), name: habitName, startsOn,
    scheduleVersions: [{ effectiveFrom: startsOn, schedule: { kind: 'daily' } }],
  })
  const a = makeHabit(1, 'A', date)
  const b = makeHabit(2, 'B', originalEnd)
  const c = makeHabit(3, 'C', earlierReplacement)
  await habits.create(a, write(0, 'create-a'))
  await habits.setMark(a.id, date, true, date, write(1, 'mark-a'))
  if (plannedEnd === 'замена') {
    await habits.replace(a.id, b, date, write(2, 'replace-a-with-b'))
  } else {
    await habits.archive(a.id, originalEnd, date, write(2, 'archive-a'))
  }
  await habits.replace(a.id, c, date, write(3, 'replace-a-with-c'))
  storage.close()

  const saved = await open(id).habits.read()
  const dates = saved.habits.map(({ id, startsOn, archivedOn }) => ({ id, startsOn, archivedOn }))
  const expected: typeof dates = [
    { id: a.id, startsOn: date, archivedOn: earlierReplacement },
    { id: c.id, startsOn: earlierReplacement, archivedOn: originalEnd },
  ]
  if (plannedEnd === 'замена') expected.splice(1, 0, { id: b.id, startsOn: originalEnd, archivedOn: null })
  expect(dates).toEqual(expected)
  expect(saved.marks).toEqual([{ habitId: a.id, date, value: true }])

  for (const day of [earlierReplacement, '2026-12-14', originalEnd]) {
    const scheduled = getHabitsForDate(saved.habits, saved.marks, day, date)
    const expectedIds = day < originalEnd ? [c.id] : plannedEnd === 'замена' ? [b.id] : []
    expect(scheduled.map(item => item.habit.id)).toEqual(expectedIds)
    expect(getHabitDisciplineInput(scheduled).planned).toBe(expectedIds.length)
  }
})

it('мигрирует схему 3 один раз, сохраняя порядок, одинаковые названия и остальные данные', async () => {
  const id = name()
  const old = localStore(id, { migrationVersion: 3, migrate: data => data })
  const days = structuredClone(legacy.days)
  const entries = [
    { name: 'Тестовая задача', done: false, main: true },
    { name: 'Б', done: true, main: false },
    { name: 'А', done: false, main: false },
  ]
  const sourceDays = { ...days, [today]: { ...days[today], tasks: entries } }
  const habitData = parseBackup(legacy, today).habitData
  const source = { ...legacy, schemaVersion: 3, trackingFrom: earlier, habitData, days: sourceDays }
  await old.replace(source, 0, 'old')
  old.close()
  const first = open(id)
  const record = (await first.storage.read())!
  expect(record.data).toMatchObject({ schemaVersion: 12, habitData, trackingFrom: earlier })
  expect(record.data.days[today]).not.toHaveProperty('tasks')
  expect(projectDays(record.data)).toEqual(sourceDays)
  expect(getDayPlan(record.data.taskData, today).map(row => row.taskId))
    .toEqual(record.data.taskData.tasks.slice(-3).map(task => task.id))
  expect(new Set(record.data.taskData.tasks.map(task => task.id)).size).toBe(4)
  expect(record.data).toEqual(parseBackup(source, today))
  first.storage.close()
  expect(await open(id).storage.read()).toEqual(record)
})

it('использует общую ревизию, повторяет команду и сохраняет перенос серии после перезапуска', async () => {
  const id = name()
  const a = open(id)
  const b = open(id)
  expect(await a.tasks.read()).toEqual({ version: 0, tasks: [], occurrences: [] })
  const taskId = parseTaskId(crypto.randomUUID())
  const input = { id: taskId, date: earlier, everyDays: 2, title: 'А' }
  const key = { taskId, origin: earlier }
  expect(await a.tasks.create(input, write(0, 'add'))).toBe(1)
  expect(await b.tasks.create(input, write(0, 'add'))).toBe(1)
  await expect(b.habits.create(example, write(0, 'stale'))).rejects.toThrow('conflict')
  await b.habits.create(example, write(1, 'habit'))
  await expect(a.tasks.edit(taskId, 'Б', write(1, 'stale-task'))).rejects.toThrow('conflict')
  await a.tasks.edit(taskId, 'Б', write(2, 'edit'))
  await a.tasks.setDate(key, null, write(3, 'pile'))
  expect(getPile(await a.tasks.read())).toHaveLength(1)
  await a.tasks.setDate(key, today, write(4, 'move'))
  await a.tasks.setMain(key, write(5, 'main'))
  await a.tasks.setCompleted(key, true, write(6, 'done'))
  a.storage.close()
  b.storage.close()
  const db = open(id)
  const data = await db.tasks.read()
  expect(data.occurrences).toHaveLength(1)
  expect(getDayPlan(data, earlier)).toEqual([])
  expect(getDayPlan(data, today)).toMatchObject([{ originalDate: earlier, completed: true, main: true }])
  expect((await db.habits.read()).habits).toEqual([example])
  expect(projectDays((await db.storage.read())!.data)[today]?.tasks).toEqual([{ name: 'Б', main: true, done: true }])
  await db.tasks.setCompleted(key, false, write(7, 'undo'))
  await db.tasks.archive(taskId, write(8, 'archive'))
  expect(getDayPlan(await db.tasks.read(), today)).toEqual([])
})

it('отклоняет повреждённые вхождения до замены снимка', async () => {
  const { storage } = open(name())
  const backup = parseBackup(legacy, today)
  await storage.replace(backup, 0, 'valid')
  const before = await storage.read()
  const { tasks, occurrences } = backup.taskData
  const row = occurrences[0]!
  for (const taskData of [
    { tasks, occurrences: [] }, { tasks: [], occurrences }, { tasks, occurrences: [row, row] },
    { tasks, occurrences: [{ ...row, date: null }] }, { tasks: [...tasks, ...tasks], occurrences },
    { tasks: [{ ...tasks[0]!, repeat: { start: earlier, everyDays: 1 } }],
      occurrences: [{ ...row, origin: earlier, originalDate: earlier, date: today }] },
  ]) {
    const candidate = { ...backup, taskData }
    expect(() => parseBackup(candidate, today)).toThrow()
    await expect(storage.replace(candidate, 1, 'bad')).rejects.toThrow()
    expect(await storage.read()).toEqual(before)
  }
})

it('откатывает обновление Dexie при повреждённом плане схемы 3', async () => {
  const id = name()
  const options = { migrationVersion: 3, migrate: (data: unknown) => data }
  const old = localStore(id, options)
  const invalid = {
    ...legacy, schemaVersion: 3, trackingFrom: earlier, habitData: parseBackup(legacy, today).habitData,
    days: { ...legacy.days, [today]: { ...legacy.days[today], tasks: [{ name: '', done: false, main: false }] } },
  }
  await old.replace(invalid, 0, 'original')
  const before = await old.read()
  old.close()
  const attempt = open(id)
  await expect(attempt.storage.read()).rejects.toThrow()
  attempt.storage.close()
  const reopened = localStore(id, options)
  connections.push(reopened)
  expect(await reopened.read()).toEqual(before)
})

function oldDays() {
  return Object.fromEntries(Object.entries(legacy.days).map(([date,{sleep,values,expenses}]) =>
    [date,{sleep,values:[...values.slice(0,4),null,null,null],expenses}]))
}

it('4 → 8, один запуск из двух вкладок, перезапуск и обе формы копии', async()=>{
  const id = name()
  const old = localStore(id,{migrationVersion:4,migrate:x=>x})
  const initial = parseBackup(legacy,today)
  initial.taskData = {...initial.taskData,occurrences:initial.taskData.occurrences.map(row=>({...row,completed:false}))}
  const {app,trackingFrom,habitData,taskData} = initial
  const days=oldDays()
  await old.replace({app,days,trackingFrom,habitData,taskData,schemaVersion:4},0,'old')
  old.close()
  const one = open(id), two = open(id)
  const record = (await one.storage.read())!
  expect(record.data).toEqual({...initial,schemaVersion: 12,timers:[]})
  const taskId = taskData.tasks[0]!.id
  const segment = {taskId,origin:null,id:taskId,start:Date.parse('2024-02-28T10:00Z'),end:null,zone:'UTC'}
  const data = {...record.data,timers:[segment]}
  const results = await Promise.allSettled([one,two].map((db,i)=>db.storage.replace(data,record.version,'tab'+i)))
  expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1)
  one.storage.close()
  two.storage.close()
  const saved = (await open(id).storage.read())!.data
  expect(saved.timers).toEqual([segment])
  for(const password of ['','test']) expect(parseBackup(await unpack(await pack(saved,password),password),today)).toEqual(saved)
  for(const timers of [[segment,segment],[{...segment,end:0}],[{...segment,zone:'bad'}],
    [{...segment,end:segment.start+100},{...segment,id:parseTaskId('cccccccc-cccc-4ccc-8ccc-cccccccccccc')}]]){
    expect(()=>parseBackup({...saved,timers},today)).toThrow()
  }
})

it('5 → 8 сохраняет таймеры, защищает ревизию целей и проверяет связи в копиях',async()=>{
  const dbName=name()
  const old=localStore(dbName,{migrationVersion:5,migrate:x=>x})
  const {app,habitData,taskData,trackingFrom}=parseBackup(legacy,today)
  const days=oldDays()
  const taskId=taskData.tasks[0]!.id
  const timers=[{id:crypto.randomUUID(),taskId,origin:null,start:100,end:200,zone:'UTC'}]
  const v5={app,days,habitData,taskData,trackingFrom,timers,schemaVersion:5}
  await old.replace(v5,0,'seed')
  old.close()
  const a=open(dbName), b=open(dbName)
  const record=(await a.storage.read())!
  expect(record.data).toEqual({...parseBackup(legacy,today), timers})
  const id=crypto.randomUUID()
  let goals=applyGoal([],{kind:'create',id,title:'Курс',due:null},today)
  goals=applyGoal(goals,{kind:'link',id,target:'tasks',object:taskId,linked:true},today)
  goals=applyGoal(goals,{kind:'link',id,target:'habits',object:habitData.habits[0]!.id,linked:true},today)
  const data={...record.data,goals}
  await a.storage.replace(data,record.version,'save')
  await expect(b.storage.replace(record.data,record.version,'stale')).rejects.toThrow('conflict')
  a.storage.close()
  b.storage.close()
  const reopened=open(dbName)
  expect((await reopened.storage.read())?.data).toEqual(data)
  for(const password of ['','example']) expect(parseBackup(await unpack(await pack(data,password),password),today)).toEqual(data)
  for(const target of ['tasks','habits']) {
    const broken={...data,goals:[{...goals[0]!,[target]:[crypto.randomUUID()]}]}
    expect(()=>parseBackup(broken,today)).toThrow()
    await expect(reopened.storage.replace(broken,record.version+1,'bad')).rejects.toThrow()
  }
  expect((await reopened.storage.read())?.data).toEqual(data)
})

function timerBackupV5() {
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

it('5 → 8 сохраняет завершённый и активный отрезки на общей границе', async () => {
  const id = name()
  const v5 = timerBackupV5()
  const old = localStore(id, { migrationVersion: 5, migrate: data => data })
  await old.replace(v5, 0, 'original')
  old.close()
  const expected = { ...parseBackup(legacy,today), timers:v5.timers, taskData:v5.taskData }
  expect(parseBackup(v5, today)).toEqual(expected)
  expect((await open(id).storage.read())?.data).toEqual(expected)
})

it.each(['два активных таймера', 'пересечение отрезков', 'отсутствующее дело'])(
  'схема 5 отклоняет копию и откатывает миграцию — %s', async reason => {
    const v5 = timerBackupV5()
    const [first, active] = v5.timers
    const broken = { ...v5, timers: [
      reason === 'два активных таймера' ? { ...first, end: null } :
      reason === 'пересечение отрезков' ? { ...first, end: active.start + 1 } :
      { ...first, taskId: crypto.randomUUID() },
      active,
    ] }
    expect(() => parseBackup(broken, today)).toThrow(/Нарушена история таймеров/)
    const id = name()
    const options = { migrationVersion: 5, migrate: (data: unknown) => data }
    const old = localStore(id, options)
    await old.replace(broken, 0, 'original')
    const before = await old.read()
    old.close()
    const attempt = open(id)
    await expect(attempt.storage.read()).rejects.toThrow(/Нарушена история таймеров/)
    attempt.storage.close()
    const reopened = localStore(id, options)
    connections.push(reopened)
    expect(await reopened.read()).toEqual(before)
  },
)

it('архив связанных объектов сохраняет этапы, UUID и время при восстановлении',async()=>{
  const db=open(name())
  const {taskData,habitData,timers}=timerBackupV5()
  const task=taskData.tasks[0]!
  const habit=habitData.habits[0]!
  const id=crypto.randomUUID(),stage=crypto.randomUUID()
  let goals=applyGoal([],{kind:'create',id,title:'Курс',due:null},today)
  goals=applyGoal(goals,{kind:'add',id,stage,title:'Урок',weight:3},today)
  goals=applyGoal(goals,{kind:'mark',id,stage,done:true},today)
  goals=applyGoal(goals,{kind:'link',id,target:'tasks',object:task.id,linked:true},today)
  goals=applyGoal(goals,{kind:'link',id,target:'habits',object:habit.id,linked:true},today)
  const data=parseBackup({...parseBackup(legacy,today),goals,taskData,habitData,timers:[timers[0]]},today)
  await db.storage.replace(data,0,'initial')
  await db.tasks.archive(task.id,write(1,'task'))
  await db.habits.archive(habit.id,'2024-03-02',today,write(2,'habit'))
  const saved=(await db.storage.read())!.data
  const restored=parseBackup(await unpack(await pack(saved,'example'),'example'),today)
  expect(restored).toMatchObject({goals,timers:data.timers})
  expect(restored.taskData.tasks[0]?.archived).toBe(true)
  expect(restored.habitData.habits[0]?.archivedOn).toBe('2024-03-02')
})

it('6 → 8 переносит отдельные дни, ноль, активный таймер и связи без дублей', async () => {
  const id = name()
  const old = localStore(id, { migrationVersion: 6, migrate: x => x })
  const v5 = timerBackupV5()
  const goal = crypto.randomUUID()
  let goals = applyGoal([], {kind:'create',id:goal,title:'Тест',due:null}, today)
  goals = applyGoal(goals,{kind:'link',id:goal,target:'tasks',object:v5.taskData.tasks[0]!.id,linked:true},today)
  goals = applyGoal(goals,{kind:'link',id:goal,target:'habits',object:v5.habitData.habits[0]!.id,linked:true},today)
  const only = (sleep:number, rating:number|null) =>
    ({sleep, values:[rating,null,null,null,null,null,null],expenses:[]})
  const v6 = {...v5, schemaVersion:6, goals, days:{...v5.days,
    '2024-02-24':only(0,0), '2024-02-25':only(321,null), '2024-02-26':only(0,null)}}
  await old.replace(v6,0,'old')
  old.close()
  const db = open(id)
  const data = (await db.storage.read())!.data
  expect(data).toEqual(parseBackup(v6,today))
  expect(parseBackup(data,today)).toEqual(data)
  expect(data).toMatchObject({schemaVersion: 12, goals,timers:v5.timers, taskData:v5.taskData, habitData:v5.habitData})
  expect(data.body.sleep).toHaveLength(3)
  expect(data.body.wellbeing).toHaveLength(2)
  expect(data.body.weight).toEqual([])
  expect(data.body.sleep[2]).toEqual({kind:'duration',minutes:321,date:'2024-02-25',id:expect.any(String)})
  expect(data.body.wellbeing[1]).toEqual({kind:'overall',rating:0,date:'2024-02-24',id:expect.any(String)})
  expect(new Set([...data.body.sleep,...data.body.wellbeing].map(r=>r.id)).size).toBe(5)
  expect(Object.keys(data.days)).toEqual(Object.keys(legacy.days))
  expect(projectDays(data)['2024-02-24']?.values[0]).toBe(0)
  expect(projectDays(data)['2024-02-26']).toBeUndefined()
  await db.body.weight.create({id:crypto.randomUUID(),date:today,grams:70100},write(2,'weight'))
  expect((await db.storage.read())!.data).toMatchObject({goals,timers:v5.timers})
})

it('ошибка перехода 6 → 8 не изменяет старую базу', async()=>{
  const id=name()
  const options={migrationVersion:6,migrate:(x:unknown)=>x}
  const old=localStore(id,options)
  const broken={...timerBackupV5(),schemaVersion:6,goals:[],days:{...oldDays(),[today]:{...oldDays()[today],sleep:-1}}}
  await old.replace(broken,0,'seed')
  old.close()
  const db=open(id)
  await expect(db.storage.read()).rejects.toThrow()
  db.storage.close()
  const again=localStore(id,options)
  connections.push(again)
  expect(await again.read()).toMatchObject({version:1,data:broken})
})

it('тело использует общую ревизию, сохраняет детали и отклоняет повреждённые копии', async()=>{
  const id=name()
  const a=open(id), b=open(id)
  const night={kind:'interval' as const,id:crypto.randomUUID(),zone:'UTC',rating:7.5,
    start:Date.parse('2024-02-29T23:40Z'),end:Date.parse('2024-03-01T07:20Z')}
  const metrics={kind:'metrics' as const,id:crypto.randomUUID(),date:today,energy:0,mood:8.5,
    symptoms:['A'],notes:'Тест'}
  const mass={date:today,id:crypto.randomUUID(),grams:70123}
  await a.body.sleep.create(night,write(0,'sleep'))
  expect(await b.body.sleep.create(night,write(0,'sleep'))).toBe(1)
  await expect(b.body.weight.create(mass,write(0,'other'))).rejects.toThrow('conflict')
  await a.body.wellbeing.create(metrics,write(1,'metrics'))
  await a.body.weight.create(mass,write(2,'mass'))
  await a.body.weight.edit(mass.id,{...mass,grams:70500},write(3,'edit'))
  expect((await a.body.read()).weight[0]?.grams).toBe(70500)
  await a.body.weight.remove(mass.id,write(4,'delete'))
  await a.body.weight.restore(mass,write(5,'restore'))
  for(const row of [{...mass,date:earlier},{...mass,id:crypto.randomUUID()}])
    await expect(a.body.weight.restore(row,write(6,'collision'))).rejects.toThrow()
  await a.body.setTarget('23:00','07:30',write(6,'window'))
  const source=(await a.storage.read())!.data
  expect(source.body).toEqual({sleep:[{...night,date:today,target:{bed:"23:00",wake:"09:00"}}],wellbeing:[metrics],weight:[mass],target:{bed:'23:00',wake:'07:30'}})
  const view=projectDays(source)
  expect(view[today]).toMatchObject({sleep:460,values:[4.25,null,null,null,null,null,null]})
  view[today]!.values[2]=20 // A projected total must not create a session.
  const next=snapshotBackup(view,source.habitData,null,source.taskData,source.body)
  expect(next.body).toEqual(source.body)
  expect(next.meditation).toEqual([])
  await a.storage.replace(next,7,'meditation')
  for(const bad of [{sleep:[night]}, {sleep:[{...night,date:earlier}]},{sleep:[{...night,date:today,zone:'bad'}]},
    {sleep:[{...night,date:today,start:night.end}]},{weight:[mass,mass]}, {weight:[{...mass,grams:1.1}]},
    {target:{bed:'25:00',wake:'07:30'}},{wellbeing:[{...metrics,energy:null,mood:null,notes:' ',symptoms:[]}]}]){
    const broken={...next,body:{...next.body,...bad}}
    expect(()=>parseBackup(broken,today)).toThrow()
    await expect(a.storage.replace(broken as typeof next,8,'invalid')).rejects.toThrow()
  }
  expect((await b.storage.read())!.data).toEqual(next)
  for(const password of ['', 'example']){
    const copy=parseBackup(await unpack(await pack(next,password),password),today)
    const dest=name()
    const db=open(dest)
    await db.storage.replace(copy,0,'import')
    db.storage.close()
    expect((await open(dest).storage.read())!.data).toEqual(next)
  }
})

it('7 → 8 фиксирует режим, сохраняет прежнюю оценку и не пересчитывает прошлое',async()=>{
  const id=name()
  const old=localStore(id,{migrationVersion:7,migrate:x=>x})
  const target={bed:'00:15',wake:'08:00'}
  const row={kind:'interval' as const,id:crypto.randomUUID(),date:today,zone:'UTC',rating:6.2,
    start:Date.parse(today+'T00:30Z'),end:Date.parse(today+'T08:00Z')}
  const before={...v7Base(),schemaVersion:7,body:{target,weight:[],wellbeing:[],sleep:[row]}}
  await old.replace(before,0,'old')
  old.close()
  const db=open(id)
  const migrated=parseBackup(before,today)
  expect(migrated.body.sleep).toEqual([{...row,target}])
  expect((await db.storage.read())!.data).toEqual(migrated)
  await db.body.setTarget('22:00','06:00',write(2,'target'))
  await db.body.sleep.edit(row.id,{...row,end:row.end+60000},write(3,'edit'))
  const saved=(await db.storage.read())!.data
  expect(saved.body.sleep[0]).toMatchObject({rating:6.2,target,end:row.end+60000})
  for(const password of ['','test']) expect(parseBackup(await unpack(await pack(saved,password),password),today)).toEqual(saved)
  expect(()=>parseBackup({...saved,body:{...saved.body,sleep:[row]}},today)).toThrow()
})

it.each([false,true])('7 → 8 сохраняет пересечения, откат только при повреждении (%s)',async broken=>{
  const id=name()
  const options={migrationVersion:7,migrate:(x:unknown)=>x}
  const old=localStore(id,options)
  const row={kind:'interval' as const,id:crypto.randomUUID(),date:earlier,zone:'UTC',
    start:Date.parse(earlier+'T00:00Z'),end:Date.parse(earlier+'T07:00Z')}
  const overlap={...row,id:crypto.randomUUID(),date:today,rating:6.5,start:row.end-1,
    end:broken?row.start:Date.parse(today+'T07:00Z')}
  const source={...v7Base(),schemaVersion:7,body:{target:null,weight:[],wellbeing:[],sleep:[row,overlap]}}
  await old.replace(source,0,'seed')
  old.close()
  const db=open(id)
  if(!broken){
    const migrated=(await db.storage.read())!.data
    expect(migrated.body.sleep).toMatchObject([row,overlap])
    expect(migrated).toEqual(parseBackup(source,today))
    for(const password of ['','test']){
      const restored=parseBackup(await unpack(await pack(migrated,password),password),today)
      const dest=open(name())
      await dest.storage.replace(restored,0,'restore')
      expect((await dest.storage.read())!.data).toEqual(migrated)
    }
    const extra={...row,id:crypto.randomUUID(),date:'2024-03-02',start:overlap.end,end:Date.parse('2024-03-02T06:00Z')}
    await db.body.sleep.create(extra,write(2,'unrelated'))
    const conflict={...extra,start:extra.start-1}
    await expect(db.body.sleep.edit(extra.id,conflict,write(3,'bad'))).rejects.toThrow()
    expect(()=>parseBackup({...migrated,body:{...migrated.body,sleep:[
      ...migrated.body.sleep,{...conflict,target:{bed:'23:00',wake:'09:00'}}]}},today)).toThrow()
    await db.body.sleep.edit(overlap.id,{...overlap,start:row.end},write(3,'fix'))
    const fixed=(await db.storage.read())!.data
    expect(fixed.body).not.toHaveProperty("legacySleep")
    expect(fixed.body.sleep.find(r=>r.id===overlap.id)).toMatchObject({...overlap,start:row.end})
    await expect(db.body.sleep.edit(overlap.id,overlap,write(4,'reintroduce'))).rejects.toThrow()
    db.storage.close()
    expect((await open(id).storage.read())!.data).toEqual(fixed)
    return
  }
  await expect(db.storage.read()).rejects.toThrow()
  db.storage.close()
  const again=localStore(id,options)
  connections.push(again)
  expect(await again.read()).toMatchObject({version:1,data:source})
})

function v7Base() {
  const {workouts, medicine, meditation, ocd, ...base} = parseBackup(legacy,today)
  expect(ocd).toHaveLength(2)
  expect(meditation).toHaveLength(1)
  expect(medicine).toEqual({medicines:[],marks:[]})
  expect(workouts).toEqual({home:[],sessions:[]})
  return base
}

it('схема 12 восстанавливает все журналы и активный таймер из обеих копий при смене дня',async()=>{
  const data=parseBackup(timerBackupV5(),today)
  const medicineId=crypto.randomUUID(),slotId=crypto.randomUUID()
  const full=parseBackup({...data,
    goals:applyGoal([],{kind:'create',id:crypto.randomUUID(),title:'Пример',due:null},today),
    body:{...data.body,weight:[{date:today,id:crypto.randomUUID(),grams:70000}]},
    workouts:{sessions:[],home:[{id:crypto.randomUUID(),exercise:'pushups',date:today,reps:15}]},
    medicine:{medicines:[{id:medicineId,startsOn:today,endsOn:null,archivedOn:null,
      versions:[{effectiveFrom:today,name:'Пример',dosage:'А',weekdays:null,slots:[{id:slotId,time:'10:00'}]}]}],
      marks:[{medicineId,slotId,date:today}]},
  },today)
  expect(full.meditation).toHaveLength(1)
  expect(full.ocd).toContainEqual(expect.objectContaining({score:0}))
  for(const pass of ['','test-password']){
    const db=open(name())
    const copy=parseBackup(await unpack(await pack(full,pass),pass),earlier)
    await db.storage.replace(copy,0,'restore')
    const saved=(await db.storage.read())!
    expect(saved.data).toEqual(full)
    expect(saved.data.timers.at(-1)?.end).toBeNull()
    await expect(db.storage.replace({...copy,ocd:[...copy.ocd,...copy.ocd]},1,'broken')).rejects.toThrow()
    expect(await db.storage.read()).toEqual(saved)
  }
})

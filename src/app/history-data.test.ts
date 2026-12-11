import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, expect, it } from 'vitest'
import { parseHabitId, type Habit } from '../modules/habits'
import { pack, unpack } from '../shared/storage/backup'
import { localStore } from '../shared/storage/local'
import { openHistory, parseBackup } from './history-data'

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
  const db = openHistory(id)
  connections.push(db.storage)
  return db
}
const write = (version: number, mutation: string) => ({ version, mutation })

afterEach(async () => {
  for (const connection of connections.splice(0)) connection.close()
  for (const id of names) await Dexie.delete(id)
  names.clear()
})

it('мигрирует V2 один раз и переносит только сохранённые отметки', async () => {
  const id = name()
  const old = localStore(id)
  connections.push(old)
  await old.replace(legacy, 0, 'legacy-write')
  old.close()

  const first = open(id)
  const record = await first.storage.read()
  expect(record).toMatchObject({ version: 2, data: { schemaVersion: 2, days: legacy.days } })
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
  const fromLegacy = parseBackup(await unpack(await pack(legacy, ''), ''))
  expect(await storage.replace(fromLegacy, 0, 'restore-legacy')).toBe(1)
  await habits.create(example, write(1, 'create'))
  await habits.setMark(example.id, today, true, today, write(2, 'mark'))

  const current = (await storage.read())?.data
  const restored = parseBackup(await unpack(await pack(current, 'example'), 'example'))
  const fresh = open(name())
  await fresh.storage.replace(restored, 0, 'restore-current')
  expect((await fresh.storage.read())?.data).toEqual(current)
  expect(restored.days).toEqual(legacy.days)
  expect(restored.habitData.marks).toHaveLength(4)
})

it('откатывает обновление базы, если миграция повреждённого снимка завершается ошибкой', async () => {
  const id = name()
  const old = localStore(id)
  connections.push(old)
  const invalid = { ...legacy, schemaVersion: 9 }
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
  expect((await open(id).storage.read())?.data).toEqual(parseBackup(legacy))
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
  await expect(b.storage.replace(parseBackup(legacy), 1, 'stale-restore')).rejects.toThrow('conflict')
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

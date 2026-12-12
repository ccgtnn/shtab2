import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { pack, unpack } from '../shared/storage/backup'
import { localStore } from '../shared/storage/local'
import { parseBackup } from './history-data'
import { today, earlier, legacy, example, connections, name, open, oldDays, timerBackupV5 } from './history-fixtures'

it('отклоняет повреждённые копии без замены текущих данных', async () => {
  const { storage } = open(name())
  await storage.replace(parseBackup(legacy, today), 0, 'restore-legacy')
  const before = await storage.read()
  const mark = { habitId: example.id, date: earlier, value: true }
  expect(()=>parseBackup({...before!.data,habitData:{habits:[{...example,id:"broken"}],marks:[]}},today)).toThrow()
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

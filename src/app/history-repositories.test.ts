import 'fake-indexeddb/auto'
import { applyGoal } from "../modules/goals"
import { getDayPlan, getPile, parseTaskId } from '../modules/tasks'
import { expect, it } from 'vitest'
import { getHabitDisciplineInput, getHabitsForDate, parseHabitId, type Habit } from '../modules/habits'
import { pack, unpack } from '../shared/storage/backup'
import { localStore } from '../shared/storage/local'
import { parseBackup, projectDays, snapshotBackup } from './history-data'
import { today, earlier, legacy, example, name, open, write, oldDays, timerBackupV5 } from './history-fixtures'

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

import 'fake-indexeddb/auto'
import { applyGoal } from "../modules/goals"
import { getDayPlan, parseTaskId } from '../modules/tasks'
import { expect, it } from 'vitest'
import { pack, unpack } from '../shared/storage/backup'
import { localStore } from '../shared/storage/local'
import { openHistory, parseBackup, projectDays } from './history-data'
import { today, earlier, legacy, connections, name, open, write, oldDays, timerBackupV5 } from './history-fixtures'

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
  expect(record.data).toMatchObject({ schemaVersion: 13, trackingFrom: '2024-03-03' })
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
  expect(record).toMatchObject({ version: 2, data: { schemaVersion: 13, trackingFrom: today } })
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
  expect(record.data).toMatchObject({ schemaVersion: 13, habitData, trackingFrom: earlier })
  expect(record.data.days[today]).not.toHaveProperty('tasks')
  expect(projectDays(record.data)).toEqual(sourceDays)
  expect(getDayPlan(record.data.taskData, today).map(row => row.taskId))
    .toEqual(record.data.taskData.tasks.slice(-3).map(task => task.id))
  expect(new Set(record.data.taskData.tasks.map(task => task.id)).size).toBe(4)
  expect(record.data).toEqual(parseBackup(source, today))
  first.storage.close()
  expect(await open(id).storage.read()).toEqual(record)
})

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
  expect(record.data).toEqual({...initial,schemaVersion: 13,countdowns:[],timers:[]})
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
  expect(data).toMatchObject({schemaVersion: 13, goals,timers:v5.timers, taskData:v5.taskData, habitData:v5.habitData})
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
  const {workouts, medicine, meditation, ocd, countdowns, ...base} = parseBackup(legacy,today)
  expect(countdowns).toEqual([])
  expect(ocd).toHaveLength(2)
  expect(meditation).toHaveLength(1)
  expect(medicine).toEqual({medicines:[],marks:[]})
  expect(workouts).toEqual({home:[],sessions:[]})
  return base
}


it.each([1,2,3,4,5,6,7,8,9,10,11,12])('версия %i повторно открывается без дублирования',version=>{
  const {app,habitData,trackingFrom,taskData,body,workouts,medicine,meditation}=parseBackup(legacy,today)
  const source:Record<string,unknown>={app,schemaVersion:version,days:legacy.days}
  if(version>=2)source.habitData=habitData
  if(version>=3)source.trackingFrom=trackingFrom
  if(version>=4)Object.assign(source,{days:oldDays(),taskData})
  if(version>=5)source.timers=[]
  if(version>=6)source.goals=[]
  if(version>=7)Object.assign(source,{
    body:version===7?{target:null,sleep:[],weight:[],wellbeing:[]}:body,
    days:{[today]:{expenses:legacy.days[today].expenses,values:[1,version<11?3:null,version<12?100:null]}},
  })
  if(version>=9)source.workouts=workouts
  if(version>=10)source.medicine=medicine
  if(version>=11)source.meditation=meditation
  if(version===12)source.ocd=[]
  const migrated=parseBackup(source,today)
  expect(migrated.schemaVersion).toBe(13)
  expect(parseBackup(structuredClone(source),today)).toEqual(migrated)
  expect(parseBackup(structuredClone(migrated),earlier)).toEqual(migrated)
  if(version>=7 && version<12)expect(migrated.ocd[0]?.score).toBe(100)
})

import 'fake-indexeddb/auto'
import { applyGoal } from "../modules/goals"
import { expect, it } from 'vitest'
import { pack, unpack } from '../shared/storage/backup'
import { parseBackup, projectDays } from './history-data'
import { today, earlier, legacy, example, name, open, write, timerBackupV5 } from './history-fixtures'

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

it('схема 13 восстанавливает все журналы и активный таймер из обеих копий при смене дня',async()=>{
  const data=parseBackup(timerBackupV5(),today)
  const medicineId=crypto.randomUUID(),slotId=crypto.randomUUID()
  const full=parseBackup({...data,
    countdowns:[{id:crypto.randomUUID(),title:'Поездка',zone:'UTC',target:0,color:'mint',archived:false}],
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
    const exported=await unpack(await pack(saved.data,pass),pass)
    expect(parseBackup(exported,today)).toEqual(full)
    expect(saved.data.timers.at(-1)?.end).toBeNull()
    await expect(db.storage.replace({...copy,ocd:[...copy.ocd,...copy.ocd]},1,'broken')).rejects.toThrow()
    expect(await db.storage.read()).toEqual(saved)
  }
})

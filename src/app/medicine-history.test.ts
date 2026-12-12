import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import {afterEach,expect,it} from 'vitest'
import {getIntakeHistory,getMedicineTotals,type Medicine} from '../modules/medicine'
import {pack,unpack} from '../shared/storage/backup'
import {localStore} from '../shared/storage/local'
import {emptyBackup,openHistory,parseBackup,projectDays} from './history-data'

const id=()=>crypto.randomUUID()
const first='2026-12-09',second='2026-12-10'
const version={effectiveFrom:first,name:'Пример',dosage:'А',weekdays:null,
  slots:[{id:id(),time:'08:00'},{id:id(),time:'20:00'}]}
const course:Medicine={id:id(),startsOn:first,endsOn:null,archivedOn:null,versions:[version]}
const key={medicineId:course.id,date:first,slotId:version.slots[0]!.id}
const write=(version:number)=>({version,mutation:id()})
const opened=new Map<string,ReturnType<typeof openHistory>[]>()
function open(name:string=id(),today:()=>string=()=>first){
  const db=openHistory(name,today)
  opened.set(name,[...(opened.get(name)??[]),db])
  return db
}
afterEach(async()=>{
  for(const [name,connections] of opened){
    for(const db of connections)db.storage.close()
    await Dexie.delete(name)
  }
  opened.clear()
})

const {medicine:blank,meditation,ocd,countdowns,...base}=emptyBackup()
  expect(countdowns).toEqual([])
const v9={...base,schemaVersion:9,trackingFrom:first,
  days:{[first]:{values:[1,12,0],expenses:[{title:'Тест',amount:120}]}},
  body:{...base.body,weight:[{id:id(),date:first,grams:70000}]},
  workouts:{sessions:[],home:[{id:id(),date:first,exercise:'squats',reps:14}]}}
const legacyOptions={migrationVersion:9,migrate:(x:unknown)=>x}

it('обновляет базу 9 один раз, отделяет старый факт и сохраняет остальные разделы',async()=>{
  const name=id(),old=localStore(name,legacyOptions)
  await old.replace(v9,0,id())
  old.close()
  const db=open(name)
  expect(meditation).toEqual([])
  expect(ocd).toEqual([])
  const expected={...v9,schemaVersion:13,countdowns,ocd:[{id:expect.any(String),date:first,score:0}],medicine:blank,meditation:[{id:expect.any(String),date:first,minutes:12}],days:{[first]:{...v9.days[first],values:[1,null,null]}}}
  expect(await db.storage.read()).toMatchObject({version:2,data:expected})
  expect(parseBackup(v9,first)).toEqual(expected)
  expect(getMedicineTotals(blank,first,first,first)).toEqual({planned:0,taken:0})
  await db.medicine.create(course,write(2))
  await db.medicine.setIntake(key,true,write(3))
  db.storage.close()
  const record=await open(name).storage.read()
  expect(record?.version).toBe(4)
  expect(record?.data).toEqual({...expected,medicine:{medicines:[course],marks:[key]}})
  expect(projectDays(record!.data)[first]?.values[1]).toBe(1)
})

it('переносит флаг схемы 1 без вымышленного расписания',()=>{
  const parsed=parseBackup({app:'shtab2',schemaVersion:1,days:{
    [first]:{values:[null,1,null,null,null,null,null],sleep:0,expenses:[],tasks:[]},
  }},first)
  expect(parsed.days[first]?.values).toEqual([1,null,null])
  expect(parsed.medicine).toEqual({medicines:[],marks:[]})
  expect(projectDays(parsed)[first]?.values[1]).toBe(1)
})

it('разделяет приёмы и защищает общую ревизию от повторов и конфликтов',async()=>{
  const name=id(),a=open(name),b=open(name)
  const create=write(0)
  expect(await a.medicine.create(course,create)).toBe(1)
  expect(await b.medicine.create(course,create)).toBe(1)
  const take=write(1)
  expect(await a.medicine.setIntake(key,true,take)).toBe(2)
  expect(await b.medicine.setIntake(key,true,take)).toBe(2)
  await expect(b.body.setTarget('22:00','07:00',write(1))).rejects.toThrow('conflict')
  await expect(b.medicine.setIntake(key,false,write(1))).rejects.toThrow('conflict')
  const evening={...key,slotId:version.slots[1]!.id}
  await b.medicine.setIntake(evening,true,write(2))
  await a.medicine.setIntake(key,false,write(3))
  expect(await b.medicine.read()).toEqual({version:4,medicines:[course],marks:[evening]})
})

it.each(['','synthetic'])('восстанавливает версии, архив и отметки после перевода часов (%s)',async password=>{
  let today=first
  const db=open(id(),()=>today)
  await db.medicine.create(course,write(0))
  await db.medicine.setIntake(key,true,write(1))
  const later={...version,effectiveFrom:second,dosage:'Б',slots:[{id:key.slotId,time:'09:00'}]}
  await db.medicine.revise(course.id,later,write(2))
  today=second
  const next={...key,date:second}
  await db.medicine.setIntake(next,true,write(3))
  await db.medicine.archive(course.id,write(4))
  today=first
  const snapshot=(await db.storage.read())!.data
  const restored=parseBackup(await unpack(await pack(snapshot,password),password),today)
  const dest=open()
  await dest.storage.replace(restored,0,id())
  expect((await dest.storage.read())?.data).toEqual(snapshot)
  const journal=await dest.medicine.read()
  expect(journal.medicines).toEqual([{...course,versions:[version,later],archivedOn:second}])
  expect(journal.marks).toEqual([key,next])
  expect(getIntakeHistory(journal,first,second,second).map(r=>r.dosage)).toEqual(['Б','А'])
  expect(getMedicineTotals(journal,first,second,first)).toEqual({planned:2,taken:1})
  await expect(dest.medicine.setIntake(next,false,write(1))).rejects.toThrow()
  await dest.medicine.setIntake(key,false,write(1))
  expect((await dest.medicine.read()).marks).toEqual([next])
})

it('отклоняет повреждённые связи и будущие команды без изменения базы',async()=>{
  const db=open()
  await db.storage.replace(parseBackup(v9,first),0,id())
  await db.medicine.create(course,write(1))
  const before=await db.storage.read()
  await expect(db.medicine.setIntake({...key,date:second},true,write(2))).rejects.toThrow()
  for(const medicine of [
    {medicines:[course],marks:[{...key,slotId:id()}]},
    {medicines:[course,course],marks:[]},
    {medicines:[{...course,versions:[version,version]}],marks:[]},
    {medicines:[{...course,versions:[{...version,slots:[]}]}],marks:[]},
  ]){
    const bad={...emptyBackup(),medicine}
    expect(()=>parseBackup(bad,first)).toThrow()
    await expect(db.storage.replace(bad,2,id())).rejects.toThrow()
  }
  expect(()=>parseBackup({...emptyBackup(),medicine:undefined},first)).toThrow()
  expect(await db.storage.read()).toEqual(before)
})

it('откатывает миграцию повреждённой схемы 9 без сброса данных',async()=>{
  const name=id(),old=localStore(name,legacyOptions)
  await old.replace({...v9,days:{[first]:{values:[2,12,0],expenses:[]}}},0,id())
  const before=await old.read()
  old.close()
  const db=open(name)
  await expect(db.storage.read()).rejects.toThrow()
  db.storage.close()
  const previous=localStore(name,legacyOptions)
  try{expect(await previous.read()).toEqual(before)}
  finally{previous.close()}
})

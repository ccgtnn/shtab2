import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, expect, it } from 'vitest'
import { progress, type HomeSet, type Session } from '../modules/workouts'
import { pack, unpack } from '../shared/storage/backup'
import { localStore } from '../shared/storage/local'
import { emptyBackup, openHistory, parseBackup } from './history-data'

const date = '2026-01-02'
const id = () => crypto.randomUUID()
const row: HomeSet = { id:id(), date, exercise:'pushups', reps:23 }
const exerciseId = id()
function session(date:string, grams:number): Session {
  return { id:id(), date, exercises:[
    {exerciseId, name:'Жим', grams, sets:[{id:id(),reps:8},{id:id(),reps:4}]},
    {exerciseId:id(), name:'Тяга', grams:null, sets:[{id:id(),reps:5}]},
  ] }
}
const last = session(date,12340)
const write = (version:number) => ({version,mutation:id()})
const opened = new Map<string, ReturnType<typeof openHistory>[]>()
function open(name:string = id()) {
  const db = openHistory(name,()=>date)
  opened.set(name,[...(opened.get(name) ?? []), db])
  return db
}
afterEach(async()=>{
  for(const [name,list] of opened) {
    for(const db of list) db.storage.close()
    await Dexie.delete(name)
  }
  opened.clear()
})

it('upgrades an existing v8 database once and preserves every other section',async()=>{
  const name=id()
  const old=localStore(name,{migrationVersion:8,migrate:x=>x})
  const {workouts,medicine,meditation,ocd,countdowns,...base}=emptyBackup()
  expect(countdowns).toEqual([])
  const source={...base,schemaVersion:8,trackingFrom:date,
    body:{...base.body,weight:[{id:id(),date,grams:71000}]},
    days:{[date]:{values:[1,null,null],expenses:[{title:'Билет',amount:100}]}}}
  await old.replace(source,0,id())
  old.close()
  const db=open(name)
  const expected={...source,schemaVersion:13,countdowns,workouts,medicine,meditation,ocd}
  expect(parseBackup(source,date)).toEqual(expected)
  expect(await db.storage.read()).toMatchObject({version:2,data:expected})
  await db.workouts.home.create(row,write(2))
  db.storage.close()
  expect(await open(name).storage.read()).toMatchObject({version:3,data:{...expected,workouts:{home:[row],sessions:[]}}})
})

it('shares revisions across tabs and body, retries the last command and undoes both deletions',async()=>{
  const name=id(), a=open(name), b=open(name)
  const {home,strength}=a.workouts
  const first=write(0)
  expect(await home.create(row,first)).toBe(1)
  expect(await b.workouts.home.create(row,first)).toBe(1)
  await expect(b.workouts.strength.create(last,write(0))).rejects.toThrow('conflict')
  await home.edit(row.id,{...row,reps:42},write(1))
  expect((await b.workouts.read()).home[0]?.reps).toBe(42)
  await home.remove(row.id,write(2))
  await home.restore(row,write(3))
  await strength.create(last,write(4))
  await strength.edit(last.id,{...last,exercises:[...last.exercises].reverse()},write(5))
  expect((await b.workouts.read()).sessions[0]?.exercises[1]?.exerciseId).toBe(exerciseId)
  await strength.remove(last.id,write(6))
  await strength.restore(last,write(7))
  await expect(b.body.setTarget('23:00','07:00',write(7))).rejects.toThrow('conflict')
  await b.body.setTarget('23:00','07:00',write(8))
  expect(await a.workouts.read()).toEqual({version:9,home:[row],sessions:[last]})
})

it.each(['','synthetic'])('restores ordered facts and recomputes records, rejects corrupt input (%s)',async password=>{
  const db=open()
  const data={...emptyBackup(),workouts:{home:[row],sessions:[last,session('2026-01-01',12000)]}}
  const copy=async (value:unknown)=>unpack(await pack(value,password),password)
  await db.storage.replace(parseBackup(await copy(data),date),0,id())
  const before=await db.storage.read()
  expect(before?.data).toEqual(data)
  expect(progress(await db.workouts.read(),exerciseId,date,date).points[0]).toMatchObject({isRecord:true,value:12340})
  const bad={...emptyBackup(),workouts:{home:[row,row],sessions:[]}}
  const decoded=await copy(bad)
  expect(()=>parseBackup(decoded,date)).toThrow()
  await expect(db.storage.replace(bad,1,id())).rejects.toThrow()
  expect(await db.storage.read()).toEqual(before)
})

it('rejects a missing journal and rolls back a corrupt v8 upgrade',async()=>{
  expect(()=>parseBackup({...emptyBackup(),workouts:undefined},date)).toThrow()
  const name=id()
  const options={migrationVersion:8,migrate:(x:unknown)=>x}
  const old=localStore(name,options)
  const {workouts,medicine,meditation,ocd,countdowns,...base}=emptyBackup()
  expect(countdowns).toEqual([])
  expect(meditation).toEqual([])
  expect(ocd).toEqual([])
  expect(workouts.sessions).toEqual([])
  expect(medicine.marks).toEqual([])
  const broken={...base,schemaVersion:8,body:{...base.body,weight:[{id:id(),date,grams:-1}]}}
  await old.replace(broken,0,id())
  const before=await old.read()
  old.close()
  const db=open(name)
  await expect(db.storage.read()).rejects.toThrow()
  db.storage.close()
  const previous=localStore(name,options)
  try { expect(await previous.read()).toEqual(before) }
  finally { previous.close() }
})

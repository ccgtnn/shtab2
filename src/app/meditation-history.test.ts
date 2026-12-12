import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import {expect,it} from 'vitest'
import {pack,unpack} from '../shared/storage/backup'
import {localStore} from '../shared/storage/local'
import {emptyBackup,openHistory,parseBackup,projectDays} from './history-data'
const date='2026-12-10',past='2026-12-09'
const {meditation,ocd,countdowns,...base}=emptyBackup()
  expect(countdowns).toEqual([])
const old={...base,schemaVersion:10,days:{
  [date]:{values:[1,12,0],expenses:[]},[past]:{values:[null,null,null],expenses:[]},
}}
it('10 → 12 сохраняет минуты один раз, пропуски и остальные разделы',async()=>{
  expect(meditation).toEqual([])
  expect(ocd).toEqual([])
  const data=parseBackup(old,past)
  expect(data.meditation).toEqual([{date,minutes:12,id:expect.any(String)}])
  expect(data.days).toEqual({[date]:{values:[1,null,null],expenses:[]}})
  expect(parseBackup(old,date)).toEqual(data)
  expect(parseBackup(data,past)).toEqual(data)
  expect(()=>parseBackup({...data,days:old.days},date)).toThrow()
  expect(projectDays(data)[date]?.values[2]).toBe(12)
  for(const pass of ['','test-password'])expect(parseBackup(await unpack(await pack(data,pass),pass),past)).toEqual(data)
})
it('общая ревизия, повтор, откат и перезапуск',async()=>{
  const name=crypto.randomUUID(),legacy=localStore(name,{migrationVersion:10,migrate:x=>x})
  await legacy.replace(old,0,'old')
  legacy.close()
  const a=openHistory(name,()=>date),b=openHistory(name,()=>date)
  try{
    const row={date,minutes:8,id:crypto.randomUUID()}
    const action={kind:'create' as const,row}
    expect(await a.meditation(action,2,'add')).toBe(3)
    expect(await b.meditation(action,2,'add')).toBe(3)
    await expect(b.meditation(action,2,'other')).rejects.toThrow('conflict')
    const data=(await a.storage.read())!.data
    expect(projectDays(data)[date]?.values[2]).toBe(20)
    for(const pass of ['','test-password']){
      const restored=parseBackup(await unpack(await pack(data,pass),pass),past)
      expect(restored).toEqual(data)
    }
    await expect(a.storage.replace({...data,meditation:[row,row]},3,'bad')).rejects.toThrow()
    expect(await b.storage.read()).toMatchObject({version:3,data})
  }finally{a.storage.close();b.storage.close();await Dexie.delete(name)}
})
it('ошибка миграции 10 → 12 оставляет исходный снимок и ревизию',async()=>{
  const name=crypto.randomUUID(),options={migrationVersion:10,migrate:(x:unknown)=>x}
  const oldDb=localStore(name,options)
  const broken={...old,days:{[date]:{values:[null,0,null],expenses:[]}}}
  await oldDb.replace(broken,0,'bad')
  oldDb.close()
  const db=openHistory(name,()=>date)
  await expect(db.storage.read()).rejects.toThrow()
  db.storage.close()
  const reopened=localStore(name,options)
  try{expect(await reopened.read()).toMatchObject({version:1,data:broken})}
  finally{reopened.close();await Dexie.delete(name)}
})

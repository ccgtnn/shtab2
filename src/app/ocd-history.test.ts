import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import {expect,it} from 'vitest'
import {localStore} from '../shared/storage/local'
import {pack,unpack} from '../shared/storage/backup'
import {emptyBackup,openHistory,parseBackup,projectDays} from './history-data'
const date='2026-12-10',before='2026-12-09',gap='2026-12-08'
const {ocd,countdowns,...base}=emptyBackup()
  expect(countdowns).toEqual([])
const old={...base,schemaVersion:11,days:{
  [date]:{values:[null,null,100],expenses:[]},[before]:{values:[1,null,0],expenses:[]},
  [gap]:{values:[null,null,null],expenses:[]},
}}
it('1 и 11 → 12 детерминированно переносят ноль и 100, пропуск не создаёт запись',()=>{
  expect(ocd).toEqual([])
  const data=parseBackup(old,before)
  const legacy={app:'shtab2',schemaVersion:1,days:Object.fromEntries(Object.entries(old.days).map(([key,d])=>[key,
    {...d,sleep:0,tasks:[],values:[null,...d.values,null,null,null]}]))}
  expect(parseBackup(legacy,date).ocd).toEqual(data.ocd)
  expect(data.ocd.map(r=>r.score)).toEqual([100,0])
  expect(data.days).toEqual({[before]:{values:[1,null,null],expenses:[]}})
  expect(projectDays(data)[before]?.values[3]).toBe(0)
  expect(parseBackup(data,before)).toEqual(data)
  expect(()=>parseBackup({...data,days:old.days},date)).toThrow()
})
it('общая ревизия, повтор, конфликт, перевод часов, копии и откат',async()=>{
  const name=crypto.randomUUID(),db=localStore(name,{migrationVersion:11,migrate:x=>x})
  await db.replace(old,0,'old')
  db.close()
  let clock=date
  const a=openHistory(name,()=>clock),b=openHistory(name,()=>clock)
  try{
    const row=parseBackup(old,date).ocd[0]!
    const change={kind:'save' as const,row:{...row,score:50}}
    expect(await a.ocd(change,2,'edit')).toBe(3)
    expect(await b.ocd(change,2,'edit')).toBe(3)
    await expect(b.ocd(change,2,'other')).rejects.toThrow('conflict')
    clock=before
    const data=(await b.storage.read())!.data
    expect(data.ocd).toContainEqual(change.row)
    await expect(a.ocd(change,3,'future')).rejects.toThrow()
    for(const pass of ['','test-password']){
      const copy=parseBackup(await unpack(await pack(data,pass),pass),before)
      expect(copy).toEqual(data)
    }
    await expect(a.storage.replace({...data,ocd:[row,row]},3,'broken')).rejects.toThrow()
    expect(await b.storage.read()).toMatchObject({version:3,data})
  }finally{a.storage.close();b.storage.close();await Dexie.delete(name)}
})

it('повреждённая схема 11 откатывается вместе с ревизией',async()=>{
  const name=crypto.randomUUID(),options={migrationVersion:11,migrate:(x:unknown)=>x}
  const broken={...old,days:{[date]:{values:[null,null,100.5],expenses:[]}}}
  const source=localStore(name,options)
  await source.replace(broken,0,'old')
  source.close()
  const dest=openHistory(name,()=>date)
  await expect(dest.storage.read()).rejects.toThrow()
  dest.storage.close()
  const reopened=localStore(name,options)
  try{expect(await reopened.read()).toMatchObject({version:1,data:broken})}
  finally{reopened.close();await Dexie.delete(name)}
})

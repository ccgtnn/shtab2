import 'fake-indexeddb/auto'
import {it,expect} from 'vitest'
import {localStore} from '../shared/storage/local'
import {emptyBackup,parseBackup,openHistory} from './history-data'

it('upgrades v12, retries once, rejects stale writes and rolls back invalid events',async()=>{
  const name=crypto.randomUUID(),today=()=>'2026-12-10'
  const {countdowns,...rest}=emptyBackup()
  const old={...rest,schemaVersion:12}
  const db=localStore(name,{migrationVersion:12,migrate:data=>data})
  await db.replace(old,0,'old')
  db.close()
  const {storage}=openHistory(name,today)
  const record=await storage.read()
  expect(record?.data).toEqual({...old,schemaVersion:13,countdowns})
  const version=record!.version
  const event={id:crypto.randomUUID(),title:'Тест',zone:'UTC',target:0,color:'mint',archived:false} as const
  const next={...emptyBackup(),countdowns:[event]}
  expect(await storage.replace(next,version,'new')).toBe(version+1)
  expect(await storage.replace(next,version,'new')).toBe(version+1)
  await expect(storage.replace(next,version,'stale')).rejects.toThrow('conflict')
  await expect(storage.replace({...next,countdowns:[event,event]},version+1,'bad')).rejects.toThrow()
  expect(()=>parseBackup({...next,countdowns:[{...event,zone:'Invalid'}]},today())).toThrow()
  expect((await storage.read())?.data).toEqual(next)
  storage.close()
})

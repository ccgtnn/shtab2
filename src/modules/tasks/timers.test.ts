import { expect, it } from 'vitest'
import { archiveTask, createTask, parseTaskId, setCompleted, setTaskDate,
  applyTimer, dayWindow, elapsed, reconcileTimer, timerIssue, type Segment } from './index'

const date = '2026-03-08'
const hour = 3600000
const now = Date.parse(date+'T12:00Z')
const a = parseTaskId('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
const b = parseTaskId('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')
const series = createTask({tasks:[], occurrences:[]},{id:a,title:'А',date,everyDays:1})
const tasks = createTask(series,{id:b,title:'Б',date})
const key = {taskId:a,origin:date}
const start = { kind:'start', ...key, id:a, zone:'UTC' } as const
const log = applyTimer(tasks,[],start,now)
const stop = {kind:'stop',id:a} as const

it('пауза, продолжение, переключение и повторы команд',()=>{
  expect(applyTimer(tasks,log,start,now+1)).toBe(log)
  const paused = applyTimer(tasks,log,stop,now+10)
  expect(applyTimer(tasks,paused,stop,now+20)).toBe(paused)
  expect(applyTimer(tasks,paused,start,now+20)).toBe(paused)
  const resumed = applyTimer(tasks,paused,{...start,id:b},now+30)
  const switched = applyTimer(tasks,resumed,{...start,id:parseTaskId('cccccccc-cccc-4ccc-8ccc-cccccccccccc'),taskId:b,origin:null},now+50)
  expect(switched.filter(s=>s.end===null)).toHaveLength(1)
  expect(switched.filter(s=>s.taskId===a).reduce((n,s)=>n+elapsed(s,now+80),0)).toBe(30)
  expect(()=>applyTimer(tasks,paused,{...start,id:b},now+5)).toThrow()
})

it('остановка при изменении вхождения и всей серии, независимый следующий повтор',()=>{
  const tomorrow = '2026-03-09'
  for(const changed of [setCompleted(tasks,key,true),setTaskDate(tasks,key,null),
    setTaskDate(tasks,key,'2026-03-07'),archiveTask(tasks,a)]){
    expect(reconcileTimer(changed,log,now+12)[0]?.end).toBe(now+12)
  }
  expect(reconcileTimer(setTaskDate(tasks,{taskId:a,origin:tomorrow},null),log,now+1)).toBe(log)
  expect(()=>applyTimer(tasks,[],{...start,origin:tomorrow},now)).toThrow()
  const paused = applyTimer(tasks,log,stop,now+10)
  const next = applyTimer(tasks,paused,{...start,id:b,origin:tomorrow},now+24*hour)
  expect(next.map(s=>s.origin)).toEqual([date,tomorrow])
})

it('полночь и DST по зоне старта независимо от зоны устройства',()=>{
  const zone = 'America/New_York'
  const s:Segment = {...log[0]!,zone,start:Date.parse('2026-03-08T04:30Z'),end:Date.parse('2026-03-10T05:00Z')}
  expect(['2026-03-07',date,'2026-03-09','2026-03-10'].map(d=>elapsed(s,now,dayWindow(d,zone))/hour)).toEqual([0.5,23,24,1])
  expect(elapsed({...s,end:null},s.start+hour,dayWindow(date,zone))).toBe(hour/2)
  const [from,to] = dayWindow('2026-11-01',zone)
  expect(to-from).toBe(25*hour)
})

it('не списывает время без подтверждения при откате часов и долгой работе',()=>{
  expect(timerIssue(log[0]!,now-1)).toBe('clock')
  expect(timerIssue(log[0]!,now+8*hour)).toBe('forgotten')
  expect(elapsed(log[0]!,now-1)).toBe(0)
  expect(()=>applyTimer(tasks,log,stop,now-1)).toThrow()
  expect(()=>applyTimer(tasks,log,stop,now+9*hour)).toThrow()
  expect(applyTimer(tasks,log,{...stop,end:now+hour},now+9*hour)[0]?.end).toBe(now+hour)
})

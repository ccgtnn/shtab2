import {expect,it} from 'vitest'
import {parseTaskId, type Segment} from '../modules/tasks'
import {weeklyTime} from './activity-week'

const id=parseTaskId('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
const start=Date.parse('2026-03-08T04:30Z')
const hour=3600000
const work:Segment={id,taskId:id,origin:null,start,end:null,zone:'America/New_York'}
it('интервал D−6…D включает полночь и учитывает DST в зоне старта',()=>{
  const at=weeklyTime([work],'2026-03-08','2026-03-14')
  expect(at(start+hour)).toBe(hour/2)
  expect(at(start+200*hour)).toBe(167*hour)
  const end=start+hour
  const next={...work,id:parseTaskId('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),start:end,zone:'UTC'}
  const switched=weeklyTime([{...work,end},next],'2026-03-08','2026-03-14')
  expect(switched(end+hour)).toBe(1.5*hour)
  expect(switched(end+2*hour)).toBe(2.5*hour)
})
it('различает отсутствие работы и отрезок нулевой длины',()=>{
  const zero={...work,end:start}
  expect(weeklyTime([zero],'2026-03-01','2026-03-07')(start)).toBe(0)
  expect(weeklyTime([zero],'2026-03-08','2026-03-14')(start)).toBeNull()
  expect(weeklyTime([],'2026-03-01','2026-03-07')(start)).toBeNull()
})

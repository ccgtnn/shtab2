import {it,expect} from 'vitest'
import {remaining,applyCountdown,activeEvents} from './events'
import {resolveClock,localTime} from '../../../shared/wall-time'

it('rounds once and never underflows at boundaries',()=>{
  for(const [ms,...units] of [[-1,0,0,0,0],[0,0,0,0,0],[1,0,0,0,1],[59000,0,0,0,59],[59001,0,0,1,0],[3600000,0,1,0,0],[86399000,0,23,59,59],[86400000,1,0,0,0],[9999*86400000,9999,0,0,0]]){
    expect(remaining(100+ms!,100)).toEqual(units)
  }
})
it('DST gap, repeated hour, leap day and device zone',()=>{
  const zone='America/New_York'
  expect(resolveClock('2024-03-10','02:30',zone)).toEqual([])
  const fold=resolveClock('2024-11-03','01:30',zone)
  expect(fold).toEqual([Date.UTC(2024,10,3,5,30),Date.UTC(2024,10,3,6,30)])
  const instant=resolveClock('2024-02-29','22:00',zone)[0]!
  expect(localTime(instant,'UTC').date).toBe('2024-03-01')
  expect(localTime(instant,zone).date).toBe('2024-02-29')
})
it('orders, edits, archives, restores and deletes by identity',()=>{
  const a={id:crypto.randomUUID(),title:'А',target:60000,zone:'UTC',color:'mint',archived:false} as const
  const b={...a,id:crypto.randomUUID(),target:0}
  const list=applyCountdown([a],{kind:'create',event:b})
  expect(activeEvents(list)).toEqual([b,a])
  const edit=applyCountdown(list,{kind:'edit',event:{...a,title:'Б'}})
  expect(edit[0]).toEqual({...a,title:'Б'})
  const archive=applyCountdown(edit,{kind:'archive',id:a.id})
  expect(activeEvents(archive)).toEqual([b])
  expect(applyCountdown(archive,{kind:'restore',id:a.id})).toEqual(edit)
  expect(applyCountdown(archive,{kind:'delete',id:a.id})).toEqual([b])
})

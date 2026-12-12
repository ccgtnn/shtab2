import {expect,it} from 'vitest'
import {applyEntry, symptomsOf} from './wellbeing-entry'
import {score,type Wellbeing} from '../modules/wellbeing'

const date='2026-12-10', id=crypto.randomUUID()
const old:Wellbeing={kind:'overall',date,id,rating:0,notes:'A',symptoms:['A']}
const write=(rows:Wellbeing[],row:Wellbeing,convert=false,time='19:00')=>
  applyEntry(rows,{kind:'save',row,convert},date,time)

it('правка заметки сохраняет старый балл, замена требует подтверждения и оценки',()=>{
  const row={...old,notes:'Текст\nстрока'}
  expect(write([old],row,false,'10:00')).toEqual([row])
  const detailed:Wellbeing={kind:'metrics',id,date,notes:row.notes,symptoms:row.symptoms,mood:7}
  expect(()=>write([old],detailed)).toThrow()
  expect(()=>write([old],{...detailed,mood:null},true)).toThrow()
  expect(()=>write([old],detailed,true,'18:59')).toThrow()
  expect(write([old],detailed,true)).toEqual([detailed])
  expect(()=>write([detailed],old)).toThrow()
})
it('наблюдения доступны днём, оценки с 19:00, повторная правка не меняет UUID',()=>{
  expect(symptomsOf(['  ','ТЕСТ  1','тест 1','  А '])).toEqual(['ТЕСТ 1','А'])
  const blank={kind:'metrics' as const,id,date}
  const row={...blank,symptoms:['A'],notes:'две\nстроки'}
  const rows=write([],row,false,'18:59')
  expect(()=>write([],blank)).toThrow()
  expect(()=>write([],{...row,date:'2026-12-11'})).toThrow()
  expect(()=>write(rows,{...row,mood:0},false,'18:59')).toThrow()
  const partial=write(rows,{...row,mood:7,energy:5,physical:8})
  expect(score(partial[0]!)).toBe(20/3)
  const full=write(partial,{...row,mood:7,energy:5,physical:8,effectiveness:0})
  expect(score(full[0]!)).toBe(5)
  expect(write(full,{...row,mood:0})).toEqual([{...row,mood:0}])
  expect(()=>write(full,{...row,id:crypto.randomUUID()})).toThrow()
  const removed=applyEntry(full,{kind:'remove',id},date,'19:00')
  expect(applyEntry(removed,{kind:'restore',row:full[0]!},date,'19:00')).toEqual(full)
})

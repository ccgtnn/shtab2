import {expect,it} from 'vitest'
import {applyOcd,parseOcd,scoreOn,trend,statistics} from './index'
const date='2026-12-31',today='2027-01-01'
const row={id:crypto.randomUUID(),date,score:0}
it('границы шкалы и стабильный UUID при повторной оценке',()=>{
  const original=parseOcd([row])
  for(const score of [0,1,50,99,100]){
    const next=applyOcd(original,{kind:'save',row:{...row,score}},today)
    expect(next).toEqual([{...row,score}])
    expect(scoreOn(next,date)).toBe(score)
  }
  const repeated=applyOcd(original,{kind:'save',row:{...row,id:crypto.randomUUID(),score:99}},today)
  expect(repeated).toEqual([{...row,score:99}])
  expect(original[0]?.score).toBe(0)
  for(const score of [-1,0.5,101])expect(()=>applyOcd([],{kind:'save',row:{...row,score}},today)).toThrow()
})
it('различает ноль, пропуски и будущее на границе года, не округляет среднее',()=>{
  const rows=parseOcd([row,{...row,id:crypto.randomUUID(),date:today,score:1},
    {...row,id:crypto.randomUUID(),date:'2026-12-29',score:100}])
  expect(scoreOn(rows,'2026-12-30')).toBeNull()
  expect(trend(rows,'2026-12-30',today,date).map(d=>[d.score,d.future])).toEqual([[null,false],[0,false],[null,true]])
  expect(statistics(rows,'2026-12-28',today,today)).toEqual({count:3,min:0,max:100,average:101/3})
  expect(statistics(rows,date,today,date).average).toBe(0)
  expect(statistics([],date,today,today)).toEqual({count:0,min:null,max:null,average:null})
})
it('удаление, восстановление, конфликты идентичности и перевод часов',()=>{
  const rows=applyOcd([],{kind:'save',row},today)
  const removed=applyOcd(rows,{kind:'remove',id:row.id},today)
  expect(scoreOn(removed,date)).toBeNull()
  expect(applyOcd(removed,{kind:'restore',row},today)).toEqual(rows)
  expect(()=>applyOcd(rows,{kind:'restore',row},today)).toThrow()
  expect(()=>applyOcd([],{kind:'save',row},'2026-12-30')).toThrow()
  for(const other of [{...row,id:crypto.randomUUID()},{...row,date:today}])
    expect(()=>parseOcd([row,other])).toThrow()
  expect(()=>parseOcd([{...row,id:'x'}])).toThrow()
})

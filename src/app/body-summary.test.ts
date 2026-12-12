import {expect,it} from 'vitest'
import {sleepSummary,weightSummary,wellbeingSummary} from './body-summary'
import {parseBackup} from './history-data'
import type {Wellbeing} from '../modules/wellbeing'

const day='2026-12-10'
const prev='2026-12-09'
const later='2026-12-11'
const id=()=>crypto.randomUUID()

it('пустая история сохраняет календарные пропуски',()=>{
  expect(sleepSummary([],day).last).toBeNull()
  expect(wellbeingSummary([],day).rating).toBeNull()
  const mass=weightSummary([],day)
  expect(mass.last).toBeNull()
  expect(mass.days).toHaveLength(30)
  expect(mass.days.every(d=>!d.record)).toBe(true)
})

it('старые длительности, ноль и наблюдения различимы на выбранную дату',()=>{
  const legacy=(sleep:number,rating:number|null)=>({
    sleep,values:[rating,null,null,null,null,null,null],tasks:[],expenses:[],
  })
  const {body}=parseBackup({app:'shtab2',schemaVersion:1,days:{
    [prev]:legacy(421,0),[later]:legacy(450,8),
  }},later)
  const sleep=sleepSummary(body.sleep,day)
  expect(sleep.last).toMatchObject({kind:'duration',date:prev,minutes:421})
  expect(sleep.days.slice(-2)).toEqual([
    {date:prev,record:true,value:null},{date:day,record:false,value:null},
  ])
  const note:Wellbeing={date:day,id:id(),kind:'metrics',notes:'Тест'}
  const result=wellbeingSummary([...body.wellbeing,note],day)
  expect(result.rating).toBeNull()
  expect(result.average).toBe(0)
  expect(result.days.slice(-3)).toEqual([
    {date:'2026-12-08',record:false,value:null},{date:prev,record:true,value:0},{date:day,record:true,value:null},
  ])
})

it('вес берёт факты за 30 дней и сравнивает с предыдущим даже за границей окна',()=>{
  const rows=[['2026-11-10',70000],['2026-11-11',70100],[prev,70800],[later,71600]]
    .map(([date,grams])=>({id:id(),date:String(date),grams:Number(grams)}))
  const result=weightSummary(rows,day)
  expect(result.last).toMatchObject({row:{date:prev},delta:700})
  expect(result.days.map(d=>d.record)).toEqual([true,...Array(27).fill(false),true,false])
  expect(weightSummary(rows,'2026-11-11').last?.delta).toBe(100)
  expect(weightSummary(rows,'2026-11-10').last?.delta).toBeNull()
  expect(weightSummary(rows,'2026-11-09').last).toBeNull()
})

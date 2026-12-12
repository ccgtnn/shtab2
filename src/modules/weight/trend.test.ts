import { expect, it } from 'vitest'
import { applyWeight, historyWithChanges, parseKilograms, trend, type Weight } from './index'

const first = { id: crypto.randomUUID(), date: '2024-02-01', grams: 72401 }
const middle = { id: crypto.randomUUID(), date: '2024-02-08', grams: 72650 }
const last = { id: crypto.randomUUID(), date: '2024-03-01', grams: 71950 }
const rows = Object.freeze([last, first, middle])

it('разбирает десятичные килограммы с точностью до грамма без округления', () => {
  for (const [input, grams] of [[' 72,4 ',72400],['72.401',72401],['0,001',1],['1.005',1005],['73',73000]] as const)
    expect(parseKilograms(input)).toBe(grams)
  for (const input of ['', ' ', '0', '-1', '0.000', '7,1.2', '7e2', '73.', '72,2345', '9007199254741'])
    expect(parseKilograms(input)).toBeNull()
})

it('учитывает только фактические точки, расстояния и границы високосного февраля', () => {
  const result = trend(rows,last.date,30)
  expect(result.points.map(p=>p.position)).toEqual([0,7/29,1])
  expect(result.average).toBe((72401+72650+71950)/3)
  expect(result.delta).toBe(-451)
  expect(trend(rows,'2024-03-02',30).delta).toBe(-700)
  expect(trend(rows,first.date,7)).toMatchObject({average:72401,delta:null})
  expect(trend(rows,'2024-02-29',7)).toMatchObject({points:[],average:null,delta:null})
  expect(trend([],'2024-03-01','all')).toMatchObject({points:[],average:null,delta:null})
  expect(trend([first],first.date,'all').points[0]?.position).toBe(0.5)
  expect(historyWithChanges(rows).map(r=>r.delta)).toEqual([-700,249,null])
})

it('правка сохраняет UUID, удаление обратимо, занятая и будущая даты запрещены', () => {
  const run=(list:readonly Weight[],row:Weight)=>applyWeight(list,{kind:'create',row},last.date)
  const created=run([],first)
  const edited=applyWeight(created,{kind:'edit',id:first.id,row:{...first,grams:70299}},last.date)
  expect(edited[0]).toEqual({...first,grams:70299})
  const removed=applyWeight(edited,{kind:'remove',id:first.id},last.date)
  expect(removed).toEqual([])
  expect(applyWeight(removed,{kind:'restore',row:edited[0]!},last.date)).toEqual(edited)
  expect(()=>run([], {...last,date:'2024-03-02'})).toThrow()
  expect(()=>run(created,{...middle,date:first.date})).toThrow()
  expect(()=>applyWeight(rows,{kind:'edit',id:first.id,row:{...first,date:last.date}},last.date)).toThrow()
  expect(()=>applyWeight(rows,{kind:'restore',row:first},last.date)).toThrow()
})

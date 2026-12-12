import { expect, it } from 'vitest'
import { applyGoal, goalProgress, goalState, goalsSchema, type Goal, type GoalAction } from './index'

const today = '2026-12-12'
const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const key = (n:number)=>id.slice(0,-1)+n
const base = applyGoal([], {kind:'create',id,title:'Курс',due:today},today)[0]!
function change(goal:Goal,action:GoalAction) {
  return applyGoal([goal],action,today)[0]!
}
const stages = [1,2,3].reduce((goal,weight)=>change(goal,
  {kind:'add',id,stage:key(weight),title:'Этап',weight}),base)
const mark = (goal:Goal,n:number,done=true)=>change(goal,{kind:'mark',id,stage:key(n),done})

it('взвешенный прогресс без округления и автоматического завершения',()=>{
  expect(goalProgress(base).percent).toBeNull()
  expect(goalProgress(stages).percent).toBe(0)
  const partial = mark(mark(stages,1),3)
  expect(goalProgress(partial)).toEqual({done:2,percent:4/6*100})
  const full = mark(partial,2)
  expect(goalProgress(full).percent).toBe(100)
  expect(goalState(full,today)).toBe('active')
  expect(mark(full,2,false)).toEqual(partial)
  const edited = change(partial,{kind:'stage',id,stage:key(2),weight:1,title:'Б'})
  expect(goalProgress(edited).percent).toBe(80)
  const removed = change(edited,{kind:'remove',id,stage:key(2)})
  expect(goalProgress(removed).percent).toBe(100)
  expect(change(removed,{kind:'add',id,stage:key(4),title:'В'}).stages.at(-1)?.weight).toBe(1)
  for (const weight of [0,1.5,4,NaN]) expect(()=>change(base,{kind:'add',id,stage:key(1),title:'Шаг',weight})).toThrow()
})

it('срок включителен, перенос и архив сохраняют этапы и завершение',()=>{
  const tomorrow = '2026-12-13'
  expect(goalState(base,today)).toBe('active')
  expect(goalState(base,tomorrow)).toBe('overdue')
  expect(goalState(change(base,{kind:'edit',id,title:'Курс',due:tomorrow}),tomorrow)).toBe('active')
  const done = change(stages,{kind:'finish',id})
  expect(done.completedOn).toBe(today)
  const archived = change(done,{kind:'archive',id})
  expect(goalState(archived,tomorrow)).toBe('archived')
  expect(change(archived,{kind:'restore',id})).toEqual(done)
  expect(change(done,{kind:'reopen',id})).toEqual(stages)
})

it('связи уникальны и не влияют на вес, порядок стабилен',()=>{
  const goal = mark(stages,1)
  const link = {kind:'link',id,target:'tasks',object:key(8),linked:true} as const
  const linked = change(change(goal,link),link)
  expect(linked.tasks).toEqual([key(8)])
  expect(goalProgress(linked)).toEqual(goalProgress(goal))
  expect(change(linked,{...link,linked:false})).toEqual(goal)
  expect(change(goal,{kind:'move',id,stage:key(2),by:-1}).stages[0]?.id).toBe(key(2))
  expect(()=>goalsSchema.parse([{...goal,tasks:[key(8),key(8)]}])).toThrow()
  expect(()=>goalsSchema.parse([goal,{...goal,id:key(9)}])).toThrow()
})

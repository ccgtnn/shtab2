import {expect,it} from 'vitest'
import {home,strength,type Workouts} from '../modules/workouts'
import {stats,demoExercises,weekToDate} from './home-view'
import {dailyWorkouts,weeklyWorkouts} from './workout-summary'
import {strip} from './strength-view'

const empty:Workouts={home:[],sessions:[]}
const end='2026-12-10'
it('keeps missing reps distinct from a recorded session without records',()=>{
  expect(dailyWorkouts(empty,end)).toEqual({pushups:null,squats:null,trained:false})
  expect(weeklyWorkouts(empty,end)).toEqual({pushups:null,squats:null,workouts:0,records:0})
  expect(strip(empty,end).some(d=>d.done)).toBe(false)
  const one=strength.create(empty,demoExercises(end).sessions[0]!)
  expect(weeklyWorkouts(one,end)).toMatchObject({workouts:1,records:0})
})

it('separates Monday through the selected day from the trailing seven across New Year',()=>{
  const data:Workouts={sessions:[],home:['2024-12-25','2024-12-26','2024-12-29','2024-12-30','2025-01-01','2025-01-02']
    .map((date,i)=>({id:crypto.randomUUID(),exercise:'pushups',date,reps:2**i}))}
  expect(weekToDate(data,'pushups','2024-12-30')).toBe(8)
  expect(weekToDate(data,'pushups','2025-01-01')).toBe(24)
  expect(weeklyWorkouts(data,'2025-01-01').pushups).toBe(30)
  expect(stats(data,'pushups','2025-01-01')).toMatchObject({week:24,month:16})
  expect(dailyWorkouts(data,'2025-01-01').pushups).toBe(16)
})

it('recomputes both periods, heat and records on changes and undo',()=>{
  const data=demoExercises(end)
  const row=data.home[0]!
  const edited=home.edit(data,row.id,{...row,reps:112})
  expect(weekToDate(edited,'pushups',end)).toBe(160)
  const removed=home.remove(edited,row.id)
  expect(weeklyWorkouts(removed,end).pushups).toBe(100)
  expect(weeklyWorkouts(home.restore(removed,row),end)).toEqual(weeklyWorkouts(data,end))
  const latest=data.sessions[0]!
  const without=strength.remove(data,latest.id)
  expect(weeklyWorkouts(data,end)).toMatchObject({workouts:3,records:5})
  expect(weeklyWorkouts(without,end)).toMatchObject({workouts:2,records:3})
  expect(strip(without,end).at(-1)?.done).toBe(false)
  expect(dailyWorkouts(strength.restore(without,latest),end).trained).toBe(true)
  expect(weeklyWorkouts(data,'2026-12-09')).toEqual(weeklyWorkouts(without,'2026-12-09'))
})

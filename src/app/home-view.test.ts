import {expect,it} from 'vitest'
import {home,homeDay} from '../modules/workouts'
import {chartData,demoExercises,stats} from './home-view'

it('recalculates last week after editing and distinguishes a real 20 from fallback',()=>{
  const data=demoExercises('2026-12-10')
  const best=data.home.find(r=>r.reps===36)!
  const changed=home.edit(data,best.id,{...best,reps:20})
  expect(stats(changed,'pushups','2026-12-10')).toMatchObject({target:20,previous:true})
  expect(stats(data,'squats','2026-12-10')).toMatchObject({target:20,previous:false})
  expect(homeDay(data,'pushups','2026-12-10').target).toBe(36)
})
it('uses calendar gaps, includes only past records and scales sparse series',()=>{
  const points=[{date:'2020-01-01',reps:20},{date:'2026-01-01',reps:20}]
  expect(chartData([], '2026-01-01',5).bars).toHaveLength(0)
  expect(chartData(points,'2026-01-01',0).bars).toHaveLength(1)
  expect([0,1,2,3,4].map(i=>chartData(points,'2026-01-01',i).days)).toEqual([7,14,30,90,365])
  const all=chartData(points,'2026-01-01',5)
  expect(all.days).toBe(2193)
  expect(all.bars[0]!.height).toBe(all.bars[1]!.height)
  expect(all.bars[1]!.x-all.bars[0]!.x).toBeGreaterThan(240)
})

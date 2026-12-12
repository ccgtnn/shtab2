import { expect, it } from 'vitest'
import { parseHabitId, replaceHabit, type Habit, type HabitMark } from '../modules/habits'
import { getHabitStats } from './habit-stats'

const today = '2026-12-10'
const habit: Habit = {
  id:parseHabitId('a0f00000-0000-4000-8000-000000000001'),
  name:'Концентрация', markType:'rating', direction:'helpful', color:'#c5b7ff', iconId:'check',
  startsOn:'2026-12-01', archivedOn:null,
  scheduleVersions:[
    {effectiveFrom:'2026-12-01',schedule:{kind:'daily'}},
    {effectiveFrom:'2026-12-06',schedule:{kind:'weekly',weekdays:[1,3,4,5]},
      pauses:[{from:'2026-12-08',until:'2026-12-10'}]},
  ],
}
const replacementId = parseHabitId('a0f00000-0000-4000-8000-000000000002')

it('считает записи за 7 и 30 дней по UUID, сохраняет оценки и использует расписание каждого дня', () => {
  const marks: HabitMark[] = [
    {habitId:habit.id,date:'2026-12-02',value:3},
    {habitId:habit.id,date:'2026-12-04',value:6},
    {habitId:habit.id,date:'2026-12-07',value:10},
    {habitId:replacementId,date:'2026-12-10',value:9},
    {habitId:habit.id,date:'2026-12-11',value:8},
  ]
  const stats = getHabitStats(habit,marks,today)
  const day = (date:string) => stats.days.find(item=>item.date===date)
  expect(stats.days).toHaveLength(84)
  expect(stats.days.at(-7)?.date).toBe('2026-12-07')
  expect(stats.days.at(-1)?.date).toBe('2026-12-13')
  expect(stats.recorded7).toBe(2)
  expect(stats.recorded30).toBe(3)
  expect(day('2026-11-30')).toMatchObject({status:'unplanned',mark:null})
  expect(day('2026-12-02')?.mark?.value).toBe(3)
  expect(day('2026-12-03')?.status).toBe('missed')
  expect(day('2026-12-05')?.status).toBe('missed')
  expect(day('2026-12-06')?.status).toBe('unplanned')
  expect(day('2026-12-07')?.mark?.value).toBe(10)
  expect(day('2026-12-09')).toMatchObject({scheduled:false,status:'unplanned'})
  expect(stats.today).toMatchObject({relation:'today',status:'pending',mark:null})
  expect(day('2026-12-11')).toMatchObject({relation:'future',status:'pending',mark:null})
})

it('сохраняет вредный факт вне расписания и не переносит отметки на UUID замены', () => {
  const harmful: Habit = {
    ...habit,direction:'harmful',markType:'check',
    scheduleVersions:[{effectiveFrom:habit.startsOn,schedule:{kind:'weekly',weekdays:[1]}}],
  }
  const {archived,replacement} = replaceHabit(harmful,{
    ...habit,id:replacementId,startsOn:'2026-12-09',
    scheduleVersions:[{effectiveFrom:'2026-12-09',schedule:{kind:'daily'}}],
  },'2026-12-08')
  const marks: HabitMark[] = [
    {habitId:harmful.id,date:'2026-12-08',value:true},
    {habitId:replacement.id,date:'2026-12-09',value:9},
  ]
  const old = getHabitStats(archived,marks,today)
  expect(old.recorded7).toBe(1)
  expect(old.days.find(day=>day.date==='2026-12-08')).toMatchObject({scheduled:false,status:'harmful',mark:{value:true}})
  expect(old.days.find(day=>day.date==='2026-12-09')).toMatchObject({scheduled:false,status:'unplanned',mark:null})
  const next = getHabitStats(replacement,marks,today)
  expect(next.recorded7).toBe(1)
  expect(next.days.find(day=>day.date==='2026-12-08')).toMatchObject({status:'unplanned',mark:null})
  expect(next.days.find(day=>day.date==='2026-12-09')?.mark?.value).toBe(9)
})

it('считает явный пропуск записью, а выполнение засчитывает только по галочке', () => {
  const check: Habit = {...habit,markType:'check',scheduleVersions:[{effectiveFrom:habit.startsOn,schedule:{kind:'daily'}}]}
  const marks: HabitMark[] = [
    {habitId:check.id,date:'2026-12-07',value:true},
    {habitId:check.id,date:'2026-12-08',value:false},
  ]
  const stats = getHabitStats(check,marks,'2026-12-09')
  expect(stats.recorded7).toBe(2)
  expect(stats.recorded30).toBe(2)
  expect(stats.days.filter(day=>day.status==='done')).toHaveLength(1)
  expect(stats.days.find(day=>day.date==='2026-12-08')).toMatchObject({mark:{value:false},status:'missed'})
  expect(stats.today).toMatchObject({mark:null,status:'pending'})
})

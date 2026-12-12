import { expect, it } from 'vitest'
import { createTask, getDayPlan, getPile, getUpcoming, getUnfinished, parseTaskId } from '../modules/tasks'
import { applyPlanEdit } from './plan-actions'

const id = parseTaskId('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
const today = '2026-12-12'
const tomorrow = '2026-12-13'
const data = createTask({ tasks: [], occurrences: [] }, { id, date: today, everyDays: 2, title: 'Дело' })
const row = getDayPlan(data, today)[0]!

it('проверяет фактическую дату вхождения перед выполнением', () => {
  const moved = applyPlanEdit(data, { kind: 'date', row, date: tomorrow }, today)
  expect(() => applyPlanEdit(moved, { kind: 'complete', row, completed: true }, today)).toThrow()
  const future = getDayPlan(moved, tomorrow)[0]!
  expect(() => applyPlanEdit(moved, { kind: 'complete', row: future, completed: true }, today)).toThrow(/будущ/)
  const done = applyPlanEdit(moved, { kind: 'complete', row: future, completed: true }, tomorrow)
  const undone = applyPlanEdit(done, { kind: 'complete', row: future, completed: false }, today)
  expect(getDayPlan(undone, tomorrow)[0]?.completed).toBe(false)
})

it('отправляет в Кучу только выбранное вхождение', () => {
  const moved = applyPlanEdit(data, { kind: 'date', row, date: null }, today)
  expect(getPile(moved)).toMatchObject([{ originalDate: today }])
  expect(getDayPlan(moved, today)).toEqual([])
  expect(getDayPlan(moved, '2026-12-14')).toHaveLength(1)
})

it('сохраняет правку серии и перенос одного повтора как одну операцию', () => {
  const edit = { kind: 'edit', row, title: 'Новое название', date: tomorrow } as const
  expect(() => applyPlanEdit(data, { ...edit, date: '2026-12-14' }, today)).toThrow(/уже есть/)
  expect(data.tasks[0]?.title).toBe('Дело')
  const changed = applyPlanEdit(data, edit, today)
  expect(changed.tasks[0]?.title).toBe(edit.title)
  expect(getDayPlan(changed, today)).toEqual([])
  expect(getDayPlan(changed, tomorrow)).toMatchObject([{ originalDate: today }])
  expect(getDayPlan(changed, '2026-12-14')).toHaveLength(1)
})

it('Куча и серия сохраняют ключ, дату выполнения и историю после архива', () => {
  const series = applyPlanEdit({tasks:[], occurrences:[]}, {kind:'create', id, date:today, title:'Парк', everyDays:2}, today)
  expect(series.occurrences).toHaveLength(0)
  const pile = applyPlanEdit(series, {kind:'date', row, date:null}, today)
  const entry = getPile(pile)[0]!
  expect(() => applyPlanEdit(pile, {kind:'complete', row:entry, completed:true}, today)).toThrow(/дату/)
  expect(() => applyPlanEdit(pile, {kind:'date', row:entry, date:'2026-12-14'}, today)).toThrow(/уже/)
  const moved = applyPlanEdit(pile, {kind:'date', row:entry, date:tomorrow}, today)
  expect(getDayPlan(moved, today)).toHaveLength(0)
  expect(getDayPlan(moved, '2026-12-14')).toHaveLength(1)
  const next = getDayPlan(moved, tomorrow)[0]!
  const done = applyPlanEdit(moved, {kind:'complete', row:next, completed:true}, '2026-12-15')
  const archived = applyPlanEdit(done, {kind:'archive', row:next}, '2026-12-15')
  expect(getDayPlan(archived, tomorrow)).toMatchObject([{completed:true, origin:today}])
  expect(getDayPlan(archived, '2026-12-14')).toHaveLength(0)
})

it('граница 14 дней, далёкая запись и смена дня без копирования', () => {
  const daily = createTask({tasks:[],occurrences:[]},{id,title:'А',date:today,everyDays:1})
  const all = createTask(daily,{id:parseTaskId('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),title:'Б',date:'2031-01-01'})
  const {soon,later,next} = getUpcoming(all,today,'2026-12-27',true)
  expect(soon).toHaveLength(14)
  expect(later.map(r=>r.date)).toEqual(['2026-12-27','2031-01-01'])
  expect(next).toBe('2026-12-28')
  expect(getUnfinished(all,tomorrow).map(r=>r.date)).toEqual([today])
  expect(getUnfinished(all,'2026-12-14').map(r=>r.date)).toEqual([today,tomorrow])
})

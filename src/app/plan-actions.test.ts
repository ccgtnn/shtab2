import { expect, it } from 'vitest'
import { createTask, getDayPlan, getPile, parseTaskId } from '../modules/tasks'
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

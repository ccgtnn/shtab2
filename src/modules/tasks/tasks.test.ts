import { expect, it } from 'vitest'
import {
  archiveTask, createTask, editTask, getDayPlan, getDayProgress, getMainTask,
  getPile, getUnfinished, getUpcoming, parseTaskId, setCompleted, setMainTask,
  setTaskDate, type TaskData,
} from './index'

const a = parseTaskId('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
const b = parseTaskId('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')
const start = '2028-02-28'
const leap = '2028-02-29'
const next = '2028-03-01'
const empty: TaskData = { tasks: [], occurrences: [] }
const pile = createTask(empty, { id: a, title: ' A ', date: null })
const single = { taskId: a, origin: null }
const series = createTask(empty, { id: a, title: 'A', date: start, everyDays: 2 })
const first = { taskId: a, origin: start }

it('validates identities, dates, titles and repeat intervals', () => {
  expect(parseTaskId(a.toUpperCase())).toBe(a)
  expect(() => parseTaskId('bad')).toThrow()
  expect(() => createTask(pile, { id: a, title: 'B', date: next })).toThrow()
  expect(() => editTask(pile, a, ' ')).toThrow()
  expect(() => setTaskDate(pile, single, '2027-02-29')).toThrow()
  for (const everyDays of [0, -1, 1.5]) {
    expect(() => createTask(empty, { id: b, title: 'B', date: start, everyDays })).toThrow()
  }
})

it('retains the first assigned date through the pile and edits', () => {
  const dated = setTaskDate(pile, single, start)
  const back = setTaskDate(setMainTask(dated, single), single, null)
  expect(getPile(back)).toMatchObject([{ originalDate: start, main: false }])
  const moved = setTaskDate(editTask(back, a, ' New '), single, next)
  expect(moved.tasks[0]).toMatchObject({ id: a, title: 'New' })
  expect(getDayPlan(moved, next)).toMatchObject([{ originalDate: start }])
  expect(getPile(moved)).toEqual([])
  expect(getPile(pile)).toMatchObject([{ originalDate: null }])
  expect(() => setMainTask(pile, single)).toThrow()
})

it('counts the main occurrence once and replaces it only on that date', () => {
  const both = createTask(series, { id: b, title: 'B', date: start })
  const other = { taskId: b, origin: null }
  const marked = setMainTask(setMainTask(both, { taskId: a, origin: next }), first)
  const changed = setMainTask(marked, other)
  expect(getMainTask(changed, start)?.taskId).toBe(b)
  expect(getMainTask(changed, next)?.taskId).toBe(a)
  expect(getDayPlan(changed, start).filter(row => row.main)).toHaveLength(1)
  expect(setMainTask(changed, other)).toEqual(changed)
  const done = setCompleted(changed, other, true)
  expect(getDayProgress(done, start)).toEqual({ completed: 1, planned: 2 })
  expect(getDayProgress(done, leap)).toEqual({ completed: 0, planned: 0 })
  expect(setCompleted(done, other, true)).toEqual(done)
  expect(setCompleted(done, other, false)).toEqual(changed)
})

it('suppresses the source across repeated moves and rejects collisions', () => {
  const moved = setTaskDate(setMainTask(series, first), first, leap)
  expect(getDayPlan(moved, start)).toEqual([])
  expect(getDayPlan(moved, leap)).toMatchObject([{ originalDate: start, main: false }])
  expect(setTaskDate(moved, first, leap)).toEqual(moved)
  expect(() => setTaskDate(moved, first, next)).toThrow()
  expect(() => setTaskDate(moved, { taskId: a, origin: next }, leap)).toThrow()
  expect(() => setCompleted(series, { taskId: a, origin: leap }, true)).toThrow()
  const back = setTaskDate(moved, first, null)
  expect(getPile(back)).toHaveLength(1)
  expect(getUnfinished(back, next)).toEqual([])
  expect(getDayPlan(setTaskDate(back, first, start), start)).toHaveLength(1)
})

it('derives overdue rows without copying and preserves completed history on archive', () => {
  const moved = setTaskDate(series, first, leap)
  expect(getUnfinished(moved, leap)).toEqual([])
  expect(getUnfinished(moved, next)).toMatchObject([{ originalDate: start, date: leap }])
  expect(getUnfinished(moved, '2028-03-02')).toHaveLength(2)
  expect(moved.occurrences).toHaveLength(1)
  const done = setCompleted(moved, first, true)
  expect(getUnfinished(done, next)).toEqual([])
  expect(() => setTaskDate(done, first, null)).toThrow()
  const archived = archiveTask(done, a)
  expect(archiveTask(archived, a)).toEqual(archived)
  expect(getDayPlan(archived, leap)).toEqual(getDayPlan(done, leap))
  expect(getDayPlan(archived, next)).toEqual([])
  expect(getUnfinished(archived, '2028-04-01')).toEqual([])
  expect(getPile(archiveTask(pile, a))).toEqual([])
})

it('splits tomorrow through day 14 from later dates through an inclusive horizon', () => {
  const daily = createTask(empty, { id: a, title: 'A', date: start, everyDays: 1 })
  const { soon, later } = getUpcoming(daily, start, '2028-03-14')
  expect(soon).toHaveLength(14)
  expect(soon[0]?.date).toBe(leap)
  expect(later).toMatchObject([{ date: '2028-03-14' }])
  expect(getUpcoming(setCompleted(series, first, true), '2028-02-27', leap).soon).toEqual([])
})

it('archives without deleting stored entries or blocking a replacement main task', () => {
  const marked = setMainTask(series, first)
  const archived = archiveTask(marked, a)
  expect(archived.occurrences).toHaveLength(1)
  expect(getMainTask(archived, start)).toBeNull()
  expect(() => setCompleted(archived, first, true)).toThrow()
  const added = createTask(archived, { id: b, title: 'B', date: start })
  const changed = setMainTask(added, { taskId: b, origin: null })
  expect(getDayPlan(changed, start)).toMatchObject([{ taskId: b, main: true }])
})

it('includes a future repeat moved across the year into the requested window exactly once', () => {
  const moved = setTaskDate(series, first, '2027-12-31')
  const upcoming = getUpcoming(moved, '2027-12-30', start)
  expect(upcoming.soon).toMatchObject([{ date: '2027-12-31', originalDate: start }])
  expect(upcoming.later).toEqual([])
  expect(getUnfinished(moved, '2028-01-01')).toEqual(upcoming.soon)
})

it('requires a date for completion but allows undo in the pile', () => {
  expect(() => setCompleted(pile, single, true)).toThrow(new RangeError('Сначала назначьте делу дату'))
  const legacy = { ...pile, occurrences: pile.occurrences.map(row => ({ ...row, completed: true })) }
  expect(setCompleted(legacy, single, false)).toEqual(pile)
})

it('shows a completed pile task in day history until undone and returned', () => {
  const both = createTask(pile, { id: b, title: 'B', date: null })
  const dated = setTaskDate(both, single, start)
  const done = setCompleted(dated, single, true)
  expect(getPile(done)).toMatchObject([{ taskId: b }])
  expect(getDayPlan(done, start)).toMatchObject([{ taskId: a, completed: true }])
  expect(getDayProgress(done, start)).toEqual({ completed: 1, planned: 1 })
  const undone = setCompleted(done, single, false)
  expect(getDayPlan(undone, start)).toMatchObject([{ taskId: a, completed: false }])
  const back = setTaskDate(undone, single, null)
  expect(getDayPlan(back, start)).toEqual([])
  expect(getPile(back)).toMatchObject([{ taskId: a, originalDate: start }, { taskId: b }])
})

it('раскрывает многолетнюю серию с исключениями от старых дат без дублей', () => {
  const daily = createTask(empty, {id:a, title:'Чтение', date:'2020-01-01', everyDays:1})
  const moved = setTaskDate(daily, {taskId:a, origin:'2020-01-02'}, null)
  const done = setCompleted(moved, {taskId:a, origin:'2020-01-03'}, true)
  const data = createTask(done, {id:b, title:'Разовое', date:'2020-01-12'})
  const through = '2026-01-01'
  const all = getUnfinished(data, through).filter(row => row.date !== '2020-01-04')
  expect(all).toHaveLength(2190)
  expect(all[0]?.date).toBe('2020-01-01')
  expect(all.at(-1)?.date).toBe('2025-12-31')
  for (const limit of [10, 30, 50, 2210]) {
    const rows = getUnfinished(data, through, {limit, exclude:'2020-01-04'})
    expect(rows).toEqual(all.slice(0,limit))
    expect(new Set(rows.map(row => row.taskId + row.origin)).size).toBe(rows.length)
  }
})

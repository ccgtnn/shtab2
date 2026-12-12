import { expect, it } from 'vitest'
import {
  home, strength, parseWorkouts, homeSeries, homeTotal, homeWeek, homeDay,
  history, trainingDates, progress, summary, type HomeSet, type Session,
} from './index'

const id = (n: number) => 'abcdef00-0000-4000-8000-' + String(n).padStart(12, '0')
const date = '2025-01-06'
const sunday = '2025-01-05'
const monday = '2024-12-30'
const empty = { home: [], sessions: [] }
const row: HomeSet = { id: id(1), date, exercise: 'pushups', reps: 35 }
const data = parseWorkouts({ ...empty, home: [
  row, { ...row, id: id(2), date: sunday, reps: 12 },
  { ...row, id: id(3), date: sunday, reps: 15 },
  { ...row, id: id(4), date: monday, reps: 24 },
  { ...row, id: id(5), date: monday, exercise: 'squats', reps: 10 },
  { ...row, id: id(6), date: '2024-12-29' },
] })

it('uses daily maxima from Monday through Sunday across years', () => {
  expect(homeDay(data, 'pushups', date)).toEqual({ reps: 35, target: 27 })
  expect(homeDay(data, 'squats', date)).toEqual({ reps: null, target: 10 })
  expect(homeDay(data, 'squats', monday)).toEqual({ reps: 10, target: 20 })
  expect(homeWeek(data, 'pushups', '2025-01-01')).toBe(51)
  expect(homeTotal(data, 'pushups', sunday, date)).toBe(62)
  expect(homeSeries(data, 'pushups', monday, sunday)).toEqual([
    { date: monday, reps: 24 }, { date: sunday, reps: 27 },
  ])
})

it('recalculates after edits and undo without mutating inputs', () => {
  const before = structuredClone(data)
  const added = home.create(data, { ...row, id: id(7) })
  const edited = home.edit(added, row.id, { ...row, reps: 1 })
  const removed = home.remove(edited, row.id)
  expect(homeDay(edited, 'pushups', date).reps).toBe(36)
  expect(homeDay(removed, 'pushups', date).reps).toBe(35)
  expect(homeDay(home.restore(removed, row), 'pushups', date).reps).toBe(70)
  expect(data).toEqual(before)
  expect(() => home.edit(data, row.id, { ...row, id: id(8) })).toThrow()
  expect(() => home.restore(data, row)).toThrow()
})

function session(n: number, date: string, grams: number): Session {
  return { id: id(n), date, exercises: [
    { exerciseId: id(90), name: 'Жим', grams, sets: [
      { id: id(n+1), reps: 7 }, { id: id(n+2), reps: 3 },
    ] },
    { exerciseId: id(91), name: 'Тяга без веса', grams: null, sets: [{ id: id(n+3), reps: n }] },
  ] }
}
const last = session(30, date, 12110)
const log = parseWorkouts({ home: [], sessions: [last, session(10, monday, 100), session(20, sunday, 12110)] })

it('orders history, keeps set order and distinguishes first results, improvements and ties', () => {
  expect(trainingDates(log, monday, date)).toEqual([monday, sunday, date])
  expect(history(log, monday, date)[0]).toEqual(last)
  const chart = progress(log, id(90), sunday, date)
  expect(chart.best).toEqual({ date: sunday, value: 12110 })
  expect(chart.points.map(p => [p.volumeGrams, p.isRecord])).toEqual([[121100,true],[121100,false]])
  expect(progress(log, id(91), monday, date).points[0]).toMatchObject({ value: 10, volumeGrams: null, isRecord: false })
  expect(summary(log, monday, date)).toEqual({ workouts: 3, sets: 9, records: 3 })
  const changed = strength.edit(log, last.id, session(30, date, 12220))
  expect(summary(changed, date, date).records).toBe(2)
  const removed = strength.remove(changed, last.id)
  expect(history(removed, date, date)).toEqual([])
  expect(history(strength.restore(removed, last), monday, date)).toEqual(history(log, monday, date))
  expect(log.sessions[0]).toEqual(last)
})

it('rejects invalid facts, duplicate identities and incompatible exercise units', () => {
  for (const patch of [{ date: '2025-02-29' }, { reps: 0 }, { reps: 1.5 }, { id: 'x' }])
    expect(() => home.create(empty, { ...row, ...patch })).toThrow()
  const exercise = last.exercises[0]!
  for (const patch of [{ grams: -10 }, { grams: 10.1 }, { grams: 11 }, { sets: [] },
    { sets: [exercise.sets[0], exercise.sets[0]] }, { sets: [{ id: last.id, reps: 1 }] }])
    expect(() => parseWorkouts({ ...empty, sessions: [{ ...last, exercises: [{ ...exercise, ...patch }] }] })).toThrow()
  expect(() => strength.create(log, session(40, date, 100))).toThrow()
  expect(() => strength.edit(log, last.id, { ...last, exercises: [{ ...exercise, grams: null }] })).toThrow()
  expect(() => home.create(log, { ...row, id: last.id.toUpperCase() })).toThrow()
  expect(() => homeTotal(data, 'pushups', date, monday)).toThrow()
})

it('keeps gaps sparse and handles leap dates and the first calendar week', () => {
  const leap = home.create(empty, { ...row, date: '2024-02-29' })
  expect(homeWeek(leap, 'pushups', '2024-03-01')).toBe(35)
  expect(homeWeek(leap, 'squats', '2024-03-01')).toBeNull()
  expect(homeDay(leap, 'pushups', '0001-01-01')).toEqual({ reps: null, target: 20 })
  expect(homeSeries(leap, 'pushups', '0001-01-01', '9999-12-31')).toHaveLength(1)
  expect(progress(log, id(90), '2024-01-01', '2024-02-01')).toEqual({ best: null, points: [] })
})

it('round-trips ordered facts and validates the entire snapshot', () => {
  expect(parseWorkouts(JSON.parse(JSON.stringify(log)))).toEqual(log)
  const first = last.exercises[0]!
  const duplicate = { ...first, sets: [{ id: id(55), reps: 1 }] }
  expect(() => strength.create(empty, { ...last, exercises: [first, duplicate] })).toThrow()
  expect(() => strength.create(empty, { ...last, exercises: [] })).toThrow()
  expect(() => strength.remove(log, id(77))).toThrow()
  expect(() => strength.edit(log, last.id, session(40, date, 100))).toThrow()
  expect(() => parseWorkouts({ ...log, home: [{ ...row, id: first.sets[0]!.id }] })).toThrow()
  expect(() => parseWorkouts({ ...log, records: 42 })).toThrow()
})

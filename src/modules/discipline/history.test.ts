import { expect, it } from 'vitest'
import { parseHabitId, setHabitMark, setHabitSchedule, type Habit, type HabitMark } from '../habits'
import { calculateDiscipline, disciplineDay } from './index'

const start = '2024-02-28'
const leapDay = '2024-02-29'
const march = '2024-03-01'
const tomorrow = '2024-03-02'

const daily: Habit = {
  id: parseHabitId('8a32cf32-1e07-4908-b8fd-403221000001'),
  name: 'Чтение', direction: 'helpful', markType: 'check', color: '#000000', iconId: 'check',
  startsOn: start, archivedOn: null,
  scheduleVersions: [{ effectiveFrom: start, schedule: { kind: 'daily' } }],
}
const harmful: Habit = {
  ...daily, id: parseHabitId('8a32cf32-1e07-4908-b8fd-403221000002'),
  direction: 'harmful',
  scheduleVersions: [{ effectiveFrom: start, schedule: { kind: 'weekly', weekdays: [1] } }],
}

it('начинает ряд с пятничного плана для привычки, действующей со среды', () => {
  const friday: Habit = {
    ...daily, scheduleVersions: [{ effectiveFrom: start, schedule: { kind: 'weekly', weekdays: [5] } }],
  }
  const source = { habits: [friday], marks: [] }
  const before = calculateDiscipline(source, { today: leapDay })
  expect([before.currentIndex, before.dayChange, before.change7, before.change30]).toEqual([null, null, null, null])
  expect(before.day(start)).toBeNull()
  expect(before.history(start, leapDay)).toEqual([])
  expect(before.heatmap(start, leapDay)).toEqual([])

  const onFriday = calculateDiscipline(source, { today: march })
  expect(onFriday.day(march)).toMatchObject({ previous: 50, index: 50, planned: 1 })
  const weekend = calculateDiscipline(source, { today: tomorrow })
  expect(weekend.history(start, tomorrow).map(({ date }) => date)).toEqual([march, tomorrow])
  expect(weekend.day(tomorrow)).toMatchObject({ planned: 0, harmful: 0, change: 0 })
})

it('начинает ряд с первой вредной отметки даже вне её расписания', () => {
  const marks = setHabitMark(harmful, [], march, true, march)
  const source = { habits: [harmful], marks }
  const before = calculateDiscipline(source, { today: leapDay })
  expect(before.currentIndex).toBeNull()
  expect(before.history(start, march)).toEqual([])

  const withMark = calculateDiscipline(source, { today: march })
  expect(withMark.currentIndex).toBe(47)
  expect(withMark.dayChange).toBe(-3)
  expect(withMark.day(march)).toMatchObject({ previous: 50, planned: 0, harmful: 1 })
  expect(withMark.heatmap(start, march).map(({ date }) => date)).toEqual([march])
})

it('пропускает пустую границу после прежнего плана до следующего плана или вредной отметки', () => {
  const wednesday: Habit = {
    ...daily, scheduleVersions: [{ effectiveFrom: start, schedule: { kind: 'weekly', weekdays: [3] } }],
  }
  const nextPlan = '2024-03-06'
  const options = { today: nextPlan, trackingFrom: leapDay }
  const scheduled = calculateDiscipline({ habits: [wednesday], marks: [] }, options)
  expect(scheduled.day(start)).toBeNull()
  expect(scheduled.day(leapDay)).toBeNull()
  expect(scheduled.history(leapDay, nextPlan).map(({ date }) => date)).toEqual([nextPlan])
  expect(scheduled.day(nextPlan)).toMatchObject({ previous: 50, planned: 1 })

  const marks = setHabitMark(harmful, [], march, true, nextPlan)
  const withMark = calculateDiscipline({ habits: [wednesday, harmful], marks }, options)
  expect(withMark.day(leapDay)).toBeNull()
  expect(withMark.heatmap(start, nextPlan)[0]).toMatchObject({ date: march, index: 47, harmful: 1 })
  expect(withMark.day(nextPlan)).toMatchObject({ previous: 47, planned: 1 })
})

it('возвращает историю и детализацию по реальным отметкам, закрывая день после полуночи', () => {
  const marks = setHabitMark(harmful, setHabitMark(daily, [], start, true, leapDay), leapDay, true, leapDay)
  const input = { habits: [daily, harmful], marks }
  const before = calculateDiscipline(input, { today: leapDay })
  expect(before.currentIndex).toBe(52)
  expect(before.dayChange).toBe(-3)
  expect(before.day(leapDay)).toMatchObject({
    previous: 55, index: 52, closed: false, helpfulChange: 0, harmfulChange: -3,
    planned: 1, done: 0, harmful: 1, missed: 0,
  })
  expect(before.day(march)).toBeNull()
  expect(before.day('2024-02-27')).toBeNull()

  const after = calculateDiscipline(input, { today: march })
  const closed = disciplineDay({ previous: 55, planned: 1, done: 0, harmful: 1, closed: true })
  expect(after.currentIndex).toBe(closed)
  expect(after.dayChange).toBe(0)
  expect(after.day(leapDay)).toMatchObject({ index: closed, closed: true, missed: 1 })
  expect(after.history('2024-02-27', tomorrow).map(item => item.date)).toEqual([start, leapDay, march])
  expect(after.heatmap(leapDay, tomorrow)).toEqual([
    { date: leapDay, index: closed, change: closed - 55, planned: 1, done: 0, harmful: 1 },
    { date: march, index: closed, change: 0, planned: 1, done: 0, harmful: 0 },
  ])
})

it('сохраняет индекс в выходные, на паузе и после архива и ограничивает штраф до 10', () => {
  const weekly: Habit = {
    ...daily, archivedOn: tomorrow,
    scheduleVersions: [{ effectiveFrom: start, schedule: { kind: 'weekly', weekdays: [3] } }],
  }
  const changed = setHabitSchedule(weekly, {
    effectiveFrom: march, schedule: { kind: 'daily' },
    pauses: [{ from: march, until: tomorrow }],
  }, march)
  const completed = setHabitMark(changed, [], start, true, tomorrow)
  const badHabits = Array.from({ length: 5 }, (_, n) => ({
    ...harmful, id: parseHabitId('8a32cf32-1e07-4908-b8fd-40322100001' + n),
  }))
  const marks = badHabits.reduce<readonly HabitMark[]>(
    (all, habit) => setHabitMark(habit, all, march, true, tomorrow), completed,
  )
  const series = calculateDiscipline({ habits: [changed, ...badHabits], marks }, { today: tomorrow })
  expect(series.history(start, tomorrow).map(day => [day.planned, day.harmful, day.index])).toEqual([
    [1, 0, 55], [0, 0, 55], [0, 5, 45], [0, 0, 45],
  ])
})

it('пересчитывает следующие дни после исправления, не округляя промежуточные значения', () => {
  const first = setHabitMark(daily, [], start, true, march)
  const marks = setHabitMark(daily, first, march, true, march)
  const options = { today: march }
  const initial = calculateDiscipline({ habits: [daily], marks }, options)
  const corrected = setHabitMark(daily, marks, leapDay, true, march)
  const calculate = () => calculateDiscipline({ habits: [daily], marks: corrected }, options)
  const final = calculate()
  expect(initial.currentIndex).toBeCloseTo(54.55, 12)
  expect(final.currentIndex).toBeCloseTo(63.55, 12)
  expect(final.history(start, march)).toEqual(calculate().history(start, march))
  expect(final.change7).toBeCloseTo(13.55, 12)
  expect(final.change30).toBe(final.change7)
})

it('сравнивает календарные окна с индексом перед ними и учитывает границу наблюдения', () => {
  const today = '2024-04-01'
  const options = { today, trackingFrom: march }
  const source = { habits: [daily], marks: setHabitMark(daily, [], leapDay, true, today) }
  const series = calculateDiscipline(source, options)
  expect(series.day(leapDay)).toBeNull()
  expect(series.day(march)?.previous).toBe(50)
  expect(series.change7).toBe(series.currentIndex! - series.day('2024-03-25')!.index)
  expect(series.change30).toBe(series.currentIndex! - series.day('2024-03-02')!.index)
  const empty = calculateDiscipline(source, { today: leapDay, trackingFrom: march })
  expect([empty.currentIndex, empty.dayChange, empty.change7, empty.change30]).toEqual([null, null, null, null])
  expect(empty.heatmap(start, tomorrow)).toEqual([])
})
